import Question from '../models/Question.js';
import User from '../models/User.js';
import { Interview } from '../models/index.js';
import { addDays, dayKey, daysBetween, endOfToday, hourIn } from '../utils/day.js';
import { emailReady, sendEmail } from './mailer.js';
import { sendTelegram, telegramReady } from './telegram.js';

export async function reminderText(user) {
  const today = dayKey(user.timezone);
  const [due, interviews] = await Promise.all([
    Question.countDocuments({ owner: user._id, solved: true, 'revision.nextRevisionDate': { $ne: null, $lt: endOfToday(user.timezone) } }),
    Interview.find({ owner: user._id, status: 'upcoming', date: { $gte: today, $lte: addDays(today, 3) } }).sort({ date: 1 }).lean(),
  ]);
  const lines = [];
  if (due) lines.push(`${due} card${due === 1 ? ' is' : 's are'} due for revision today.`);
  for (const i of interviews) {
    const d = daysBetween(today, i.date);
    lines.push(`${i.company}${i.round ? `, ${i.round}` : ''}: interview ${d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`}${i.time ? ` at ${i.time}` : ''}.`);
  }
  if (!lines.length) return null; // nothing to do: no message
  return `Hi ${user.name.split(' ')[0]},\n\n${lines.join('\n')}\n\n${process.env.CLIENT_URL || ''}/revise`;
}

export async function deliver(user, text) {
  const errors = [];
  if (user.reminder.email && emailReady()) await sendEmail({ to: user.email, subject: 'Your interview practice today', text }).catch((e) => errors.push(e));
  if (user.reminder.telegram && user.reminder.telegramChatId && telegramReady()) await sendTelegram(user.reminder.telegramChatId, text).catch((e) => errors.push(e));
  return errors;
}

export async function runReminders(now = new Date()) {
  const users = await User.find({ $or: [{ 'reminder.email': true }, { 'reminder.telegram': true }] });
  let sent = 0;
  for (const user of users) {
    const key = dayKey(user.timezone, now);
    if (user.reminder.lastSent === key || hourIn(user.timezone, now) < user.reminder.hour) continue;
    // Claimed first, so two server processes never send the same reminder twice
    const mine = await User.updateOne({ _id: user._id, 'reminder.lastSent': { $ne: key } }, { $set: { 'reminder.lastSent': key } });
    if (!mine.modifiedCount) continue;
    try {
      const text = await reminderText(user);
      if (!text) continue;
      const errors = await deliver(user, text);
      errors.forEach((e) => console.error('[reminder]', String(user._id), e.message));
      sent++;
    } catch (e) { console.error('[reminder]', e.message); }
  }
  return sent;
}

export function startReminders() {
  if (!emailReady() && !telegramReady()) return;
  setInterval(() => runReminders().catch((e) => console.error('[reminder]', e.message)), 5 * 60 * 1000).unref();
}
