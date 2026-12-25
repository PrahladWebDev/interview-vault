import Question from '../models/Question.js';
import { Interview, INTERVIEW_STATUSES } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { addDays, dayKey, daysBetween, endOfToday } from '../utils/day.js';
import { escapeRegex } from '../utils/search.js';

const FIELDS = ['company', 'role', 'round', 'date', 'time', 'topics', 'status', 'notes'];
const pick = (b) => Object.fromEntries(FIELDS.filter((f) => b[f] !== undefined).map((f) => [f, b[f]]));
const mine = async (req) => {
  const i = await Interview.findOne({ _id: req.params.id, owner: req.user._id });
  if (!i) throw ApiError.notFound('Interview not found');
  return i;
};

export const listInterviews = asyncHandler(async (req, res) => {
  const interviews = await Interview.find({ owner: req.user._id }).sort({ date: -1, time: -1 }).limit(300).lean();
  res.json({ success: true, interviews, today: dayKey(req.user.tz), statuses: INTERVIEW_STATUSES });
});
export const createInterview = asyncHandler(async (req, res) => res.status(201).json({ success: true, interview: await Interview.create({ ...pick(req.body), owner: req.user._id }) }));
export const updateInterview = asyncHandler(async (req, res) => {
  const i = await mine(req);
  i.set(pick(req.body));
  await i.save();
  res.json({ success: true, interview: i });
});
export const deleteInterview = asyncHandler(async (req, res) => { await (await mine(req)).deleteOne(); res.json({ success: true }); });

/**
 * What to do each day until the interview: questions with the same company or
 * topics, new ones first. The last day is only for going over them again.
 */
export const interviewPlan = asyncHandler(async (req, res) => {
  const i = await mine(req);
  const today = dayKey(req.user.tz);
  const left = daysBetween(today, i.date);
  if (left < 0) return res.json({ success: true, left, days: [], total: 0 });

  const same = (v) => new RegExp(`^${escapeRegex(v.trim())}$`, 'i');
  const match = [{ company: same(i.company) }, ...i.topics.filter(Boolean).flatMap((t) => [{ topic: same(t) }, { tags: same(t) }])];
  const all = await Question.find({ owner: req.user._id, $or: match }).select('title difficulty topic company solved revision').lean();
  const end = endOfToday(req.user.tz);
  const rank = { Easy: 0, Medium: 1, Hard: 2 };
  const need = (q) => (!q.solved ? 0 : q.revision?.nextRevisionDate && q.revision.nextRevisionDate < end ? 1 : 2);
  const todo = all.sort((a, b) => need(a) - need(b) || (same(i.company).test(b.company) - same(i.company).test(a.company)) || rank[a.difficulty] - rank[b.difficulty]);

  const workDays = Math.max(1, Math.min(left, 14)); // today up to the day before
  const perDay = Math.min(8, Math.ceil(todo.length / workDays)) || 0;
  const days = [];
  for (let d = 0; d < workDays && perDay; d++) {
    const questions = todo.slice(d * perDay, (d + 1) * perDay);
    if (questions.length) days.push({ date: addDays(today, d), questions });
  }
  return res.json({ success: true, left, days, total: all.length, planned: days.reduce((s, d) => s + d.questions.length, 0) });
});
