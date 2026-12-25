import Question, { DIFFICULTIES, REVISION_INTERVALS_DAYS } from '../models/Question.js';
import Collection from '../models/Collection.js';
import { AnswerCheck } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordActivity } from '../utils/activity.js';
import { addDays, dayKey, endOfToday, startOfDay } from '../utils/day.js';
import { searchFilter } from '../utils/search.js';

// name → [field, direction]
const SORTS = {
  newest: ['createdAt', -1], oldest: ['createdAt', 1], changed: ['updatedAt', -1], title: ['titleKey', 1],
  easiest: ['difficultyRank', 1], hardest: ['difficultyRank', -1], rating: ['personalRating', -1], due: ['revision.nextRevisionDate', 1],
};
const SEARCH_FIELDS = ['title', 'description', 'notes', 'theoryAnswer', 'tags', 'company', 'topic', 'subtopic'];
const list = (v) => [].concat(v).map(String);

export const dueFilter = (user) => ({ 'revision.nextRevisionDate': { $ne: null, $lt: endOfToday(user.tz) }, solved: true });

function buildFilter(user, query) {
  const filter = { owner: user._id };
  if (query.difficulty) filter.difficulty = { $in: list(query.difficulty) };
  if (query.company) filter.company = { $in: list(query.company) };
  if (query.topic) filter.topic = { $in: list(query.topic) };
  if (query.tags) filter.tags = { $in: list(query.tags) };
  if (query.language) filter['codeExamples.language'] = { $in: list(query.language) };
  if (query.favorite !== undefined) filter.favorite = query.favorite === 'true';
  if (query.status === 'solved') filter.solved = true;
  if (query.status === 'pending') filter.solved = false;
  if (query.status === 'due') Object.assign(filter, dueFilter(user));
  const search = searchFilter(query.search, SEARCH_FIELDS);
  return search ? { $and: [filter, search] } : filter;
}

export const listQuestions = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const [field, dir] = SORTS[req.query.sort] || SORTS.newest;
  const filter = buildFilter(req.user, req.query);

  const [items, total] = await Promise.all([
    Question.aggregate([
      { $match: filter },
      { $addFields: { titleKey: { $toLower: '$title' }, difficultyRank: { $indexOfArray: [DIFFICULTIES, '$difficulty'] } } },
      { $sort: { [field]: dir, _id: -1 } }, // _id: the same order on every page
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $project: { title: 1, difficulty: 1, company: 1, topic: 1, tags: 1, favorite: 1, solved: 1, personalRating: 1, revision: 1, createdAt: 1 } },
    ]).allowDiskUse(true),
    Question.countDocuments(filter),
  ]);

  res.json({ success: true, items, pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1), hasMore: page * limit < total } });
});

const owned = async (req) => {
  const question = await Question.findOne({ _id: req.params.id, owner: req.user._id });
  if (!question) throw ApiError.notFound('Question not found');
  return question;
};

export const getQuestion = asyncHandler(async (req, res) => res.json({ success: true, question: await owned(req) }));

const EDITABLE_FIELDS = [
  'title', 'description', 'company', 'experienceLevel', 'round', 'difficulty', 'topic', 'subtopic', 'tags', 'favorite',
  'personalRating', 'codeExamples', 'testCases', 'sourceUrl', 'explanation', 'resources', 'notes', 'theoryAnswer',
];

const isWebLink = (url) => /^https?:\/\/\S+$/i.test(String(url || '').trim());

// Copies only known fields, and keeps out links that are not web pages (javascript: and the like)
export function pickQuestion(body, fields = EDITABLE_FIELDS) {
  const out = {};
  for (const f of fields) if (body[f] !== undefined) out[f] = body[f];
  if (out.sourceUrl && !isWebLink(out.sourceUrl)) out.sourceUrl = '';
  if (out.resources && typeof out.resources === 'object') {
    out.resources = Object.fromEntries(['youtube', 'blog', 'docs', 'pdf'].map((k) => [k,
      (Array.isArray(out.resources[k]) ? out.resources[k] : []).filter((l) => isWebLink(l?.url)).slice(0, 50).map((l) => ({ url: l.url, label: l.label || l.url }))]));
  }
  return out;
}

export const createQuestion = asyncHandler(async (req, res) => {
  const question = await Question.create({ ...pickQuestion(req.body), owner: req.user._id });
  await recordActivity(req.user, { type: 'added', question });
  res.status(201).json({ success: true, question });
});

export const updateQuestion = asyncHandler(async (req, res) => {
  const question = await owned(req);
  question.set(pickQuestion(req.body));
  if (question.isModified()) {
    await question.save();
    await recordActivity(req.user, { type: 'updated', question });
  }
  res.json({ success: true, question });
});

export const deleteQuestion = asyncHandler(async (req, res) => {
  const question = await owned(req);
  await question.deleteOne();
  await Promise.all([
    Collection.updateMany({ owner: req.user._id, questions: question._id }, { $pull: { questions: question._id } }),
    AnswerCheck.deleteMany({ owner: req.user._id, question: question._id }),
  ]);
  res.json({ success: true, message: 'Question deleted' });
});

export const toggleFavorite = asyncHandler(async (req, res) => {
  const question = await owned(req);
  question.favorite = !question.favorite;
  await question.save();
  res.json({ success: true, question });
});

const dueIn = (user, days) => startOfDay(user.tz, addDays(dayKey(user.tz), days));

export const markSolved = asyncHandler(async (req, res) => {
  const question = await owned(req);
  question.solved = req.body.solved !== undefined ? Boolean(req.body.solved) : true;
  question.solvedAt = question.solved ? new Date() : null;
  if (question.solved && question.revision.status === 'new') {
    question.revision = { stage: 0, status: 'learning', lastReviewedAt: new Date(), nextRevisionDate: dueIn(req.user, REVISION_INTERVALS_DAYS[0]) };
  }
  await question.save();
  if (question.solved) await recordActivity(req.user, { type: 'solved', question });
  res.json({ success: true, question });
});

/**
 * Moves a card through the box: 1, 3, 7, 15, 30, 60, 90 days.
 *   forgot → back to the first slot   hard → same slot again   easy → next slot
 * A card moves only when it is due, so clicking again and again changes nothing.
 */
export const reviewQuestion = asyncHandler(async (req, res) => {
  const question = await owned(req);
  if (!question.solved) throw ApiError.badRequest('Mark this question as solved first. Then it enters your revision box.');
  const rating = req.body.rating || (req.body.remembered === false ? 'forgot' : 'easy');
  const due = question.revision.nextRevisionDate && question.revision.nextRevisionDate < endOfToday(req.user.tz);

  // Forgetting always counts, also for a card that is not due or already mastered
  if (!due && rating !== 'forgot') return res.json({ success: true, question, early: true });

  const last = REVISION_INTERVALS_DAYS.length - 1;
  const { stage } = question.revision;
  if (rating === 'easy' && stage >= last) {
    question.revision = { stage: last, status: 'mastered', lastReviewedAt: new Date(), nextRevisionDate: null };
  } else {
    const next = rating === 'forgot' ? 0 : rating === 'hard' ? stage : stage + 1;
    question.revision = { stage: next, status: 'learning', lastReviewedAt: new Date(), nextRevisionDate: dueIn(req.user, REVISION_INTERVALS_DAYS[next]) };
  }
  await question.save();
  await recordActivity(req.user, { type: 'reviewed', question, remembered: rating !== 'forgot' });
  return res.json({ success: true, question, early: false });
});

// Today's cards, with everything needed to check the answer
export const listDue = asyncHandler(async (req, res) => {
  const filter = { owner: req.user._id, ...dueFilter(req.user) };
  const [cards, total] = await Promise.all([
    Question.find(filter).sort({ 'revision.nextRevisionDate': 1 }).limit(100).select('-notes -resources').lean(), Question.countDocuments(filter),
  ]);
  res.json({ success: true, cards, total });
});

export const getFacets = asyncHandler(async (req, res) => {
  const owner = req.user._id;
  const [companies, topics, tags] = await Promise.all([
    Question.distinct('company', { owner, company: { $ne: '' } }), Question.distinct('topic', { owner, topic: { $ne: '' } }), Question.distinct('tags', { owner }),
  ]);
  res.json({ success: true, companies, topics, tags });
});
