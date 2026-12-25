import Question from '../models/Question.js';
import Activity from '../models/Activity.js';
import { AnswerCheck } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { addDays, dayKey } from '../utils/day.js';

// Topics to work on, worst first, each with the reason in plain words
export const weakTopics = asyncHandler(async (req, res) => {
  const owner = req.user._id;
  const since = addDays(dayKey(req.user.tz), -90);
  const [questions, days, checks] = await Promise.all([
    Question.find({ owner, topic: { $ne: '' } }).select('topic solved').lean(),
    Activity.find({ owner, date: { $gte: since } }).select('events').lean(),
    AnswerCheck.find({ owner, createdAt: { $gte: new Date(`${since}T00:00:00Z`) } }).select('question score').lean(),
  ]);
  const topicOf = new Map(questions.map((q) => [String(q._id), q.topic]));
  const topics = new Map();
  const at = (t) => { if (!topics.has(t)) topics.set(t, { topic: t, total: 0, solved: 0, reviews: 0, forgot: 0, scores: [] }); return topics.get(t); };
  questions.forEach((q) => { const t = at(q.topic); t.total++; if (q.solved) t.solved++; });
  days.flatMap((d) => d.events).filter((e) => e.type === 'reviewed').forEach((e) => {
    const topic = topicOf.get(String(e.question));
    if (topic) { const t = at(topic); t.reviews++; if (e.remembered === false) t.forgot++; }
  });
  checks.forEach((c) => { const topic = topicOf.get(String(c.question)); if (topic) at(topic).scores.push(c.score); });

  const rows = [...topics.values()].map((t) => {
    const avg = t.scores.length ? t.scores.reduce((a, b) => a + b, 0) / t.scores.length : null;
    const forgot = t.reviews >= 2 ? t.forgot / t.reviews : 0;
    const open = (t.total - t.solved) / t.total;
    const reasons = [];
    if (avg !== null && avg < 7) reasons.push(`Answers average ${avg.toFixed(1)} out of 10`);
    if (forgot >= 0.3) reasons.push(`Forgot ${t.forgot} of ${t.reviews} revisions`);
    if (open >= 0.5) reasons.push(`${t.total - t.solved} of ${t.total} questions not solved yet`);
    return { topic: t.topic, total: t.total, solved: t.solved, weakness: (avg === null ? 0 : (10 - avg) / 10) * 1.2 + forgot + open * 0.6, reasons };
  }).filter((t) => t.reasons.length).sort((a, b) => b.weakness - a.weakness).slice(0, 6);
  res.json({ success: true, topics: rows });
});
