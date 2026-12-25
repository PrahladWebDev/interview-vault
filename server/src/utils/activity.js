import Activity from '../models/Activity.js';
import User from '../models/User.js';
import { DEFAULT_TZ, addDays, dayKey } from './day.js';

// Only real practice moves the heatmap and the streak. Editing is listed but not counted.
const COUNTS = new Set(['solved', 'reviewed', 'added', 'imported', 'practiced']);

// Each thing counts once a day per question: clicking the same button ten times is not practice.
export async function recordActivity(user, { type, question, remembered = null, title }) {
  const owner = user._id;
  const key = dayKey(user.tz || user.timezone || DEFAULT_TZ);
  const questionId = question?._id || null;

  const today = await Activity.findOne({ owner, date: key }).select('events');
  const repeated = !!questionId && today?.events.some((e) => e.type === type && String(e.question) === String(questionId));
  if (repeated) return;

  const counts = COUNTS.has(type);
  await Activity.updateOne(
    { owner, date: key },
    {
      $inc: { count: counts ? 1 : 0 },
      $push: { events: { $each: [{ type, question: questionId, title: question?.title || title, remembered, at: new Date() }], $slice: -300 } },
    },
    { upsert: true }
  );
  if (!counts) return;

  const fresh = await User.findById(owner).select('currentStreak longestStreak lastActivityDate');
  const last = fresh.lastActivityDate?.toISOString().slice(0, 10);
  if (last === key) return;
  const current = last === addDays(key, -1) ? fresh.currentStreak + 1 : 1;
  await User.updateOne({ _id: owner }, {
    $set: { currentStreak: current, longestStreak: Math.max(fresh.longestStreak, current), lastActivityDate: new Date(`${key}T00:00:00Z`) },
  });
}

