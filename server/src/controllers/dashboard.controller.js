import Question, { REVISION_INTERVALS_DAYS } from '../models/Question.js';
import { liveStreak } from '../models/User.js';
import { Interview } from '../models/index.js';
import { dueFilter } from './question.controller.js';
import { addDays, dayKey, endOfToday, startOfDay } from '../utils/day.js';
import Activity from '../models/Activity.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getSummary = asyncHandler(async (req, res) => {
  const owner = req.user._id;
  const today = dayKey(req.user.tz);
  const solvedIn = { owner, solved: true };
  const [total, solved, favorites, due, slots, mastered, tomorrow, nextInterview] = await Promise.all([
    Question.countDocuments({ owner }), Question.countDocuments(solvedIn), Question.countDocuments({ owner, favorite: true }),
    Question.countDocuments({ owner, ...dueFilter(req.user) }),
    // How many cards sit in each slot of the revision box, and how many of them are due
    Question.aggregate([
      { $match: { ...solvedIn, 'revision.status': { $in: ['learning', 'due'] } } },
      { $group: { _id: '$revision.stage', count: { $sum: 1 }, due: { $sum: { $cond: [{ $and: [{ $ne: ['$revision.nextRevisionDate', null] }, { $lt: ['$revision.nextRevisionDate', endOfToday(req.user.tz)] }] }, 1, 0] } } } },
    ]),
    Question.countDocuments({ ...solvedIn, 'revision.status': 'mastered' }),
    Question.countDocuments({ ...solvedIn, 'revision.nextRevisionDate': { $gte: endOfToday(req.user.tz), $lt: startOfDay(req.user.tz, addDays(today, 2)) } }),
    Interview.findOne({ owner, status: 'upcoming', date: { $gte: today } }).sort({ date: 1, time: 1 }).lean(),
  ]);
  const bySlot = new Map(slots.map((s) => [s._id, s]));
  res.json({
    success: true,
    summary: {
      total, solved, pending: total - solved, favorites, due, tomorrow, mastered, today,
      box: REVISION_INTERVALS_DAYS.map((days, stage) => ({ days, count: bySlot.get(stage)?.count || 0, due: bySlot.get(stage)?.due || 0 })),
      nextInterview, currentStreak: liveStreak(req.user), longestStreak: req.user.longestStreak,
    },
  });
});

export const getHeatmap = asyncHandler(async (req, res) => {
  const owner = req.user._id;
  const days = Math.min(parseInt(req.query.days, 10) || 365, 365);

  const sinceKey = addDays(dayKey(req.user.tz), -days);

  const rows = await Activity.find({ owner, date: { $gte: sinceKey } })
    .select('date count -_id')
    .sort({ date: 1 });

  res.json({ success: true, heatmap: rows });
});

export const getTopicProgress = asyncHandler(async (req, res) => {
  const owner = req.user._id;

  const rows = await Question.aggregate([
    { $match: { owner } },
    {
      $group: {
        _id: '$topic',
        total: { $sum: 1 },
        solved: { $sum: { $cond: ['$solved', 1, 0] } },
      },
    },
    { $match: { _id: { $ne: '' } } },
    { $sort: { total: -1 } },
    { $limit: 200 },
  ]);

  res.json({
    success: true,
    topics: rows.map((r) => ({ topic: r._id, total: r.total, solved: r.solved })),
  });
});

export const getCompanyProgress = asyncHandler(async (req, res) => {
  const owner = req.user._id;

  const rows = await Question.aggregate([
    { $match: { owner } },
    {
      $group: {
        _id: '$company',
        total: { $sum: 1 },
        solved: { $sum: { $cond: ['$solved', 1, 0] } },
        easy: { $sum: { $cond: [{ $eq: ['$difficulty', 'Easy'] }, 1, 0] } },
        medium: { $sum: { $cond: [{ $eq: ['$difficulty', 'Medium'] }, 1, 0] } },
        hard: { $sum: { $cond: [{ $eq: ['$difficulty', 'Hard'] }, 1, 0] } },
      },
    },
    { $match: { _id: { $ne: '' } } },
    { $sort: { total: -1 } },
    { $limit: 200 },
  ]);

  res.json({
    success: true,
    companies: rows.map((r) => ({
      company: r._id,
      total: r.total,
      solved: r.solved,
      difficulty: { easy: r.easy, medium: r.medium, hard: r.hard },
    })),
  });
});

export const getRecentActivity = asyncHandler(async (req, res) => {
  const owner = req.user._id;
  const limit = Math.min(parseInt(req.query.limit, 10) || 15, 50);

  const rows = await Activity.find({ owner }).sort({ date: -1 }).limit(10);

  const events = rows
    .flatMap((r) => r.events.map((e) => ({ ...e.toObject(), date: r.date })))
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, limit);

  res.json({ success: true, activity: events });
});
