// Ways to fill the vault: question packs, a LeetCode link, somebody's shared collection
import crypto from 'crypto';
import Question, { DIFFICULTIES } from '../models/Question.js';
import Collection from '../models/Collection.js';
import User from '../models/User.js';
import { PACKS } from '../data/packs.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordActivity } from '../utils/activity.js';

// Adds the questions that are not there yet and puts all of them in one collection
async function addAsCollection(user, name, description, items) {
  const owner = user._id;
  const have = await Question.find({ owner, title: { $in: items.map((q) => q.title) } }).select('title');
  const ids = new Map(have.map((q) => [q.title, q._id]));
  const fresh = await Question.insertMany(items.filter((q) => !ids.has(q.title)).map((q) => ({ ...q, owner })));
  fresh.forEach((q) => ids.set(q.title, q._id));

  let collection = await Collection.findOne({ owner, name });
  if (!collection) collection = new Collection({ owner, name, description, color: '#2447B8' });
  const inside = new Set(collection.questions.map(String));
  for (const q of items) { const id = ids.get(q.title); if (!inside.has(String(id))) { collection.questions.push(id); inside.add(String(id)); } }
  await collection.save();
  if (fresh.length) await recordActivity(user, { type: 'imported', title: name });
  return { added: fresh.length, collectionId: collection._id };
}

export const listPacks = asyncHandler(async (req, res) => {
  const titles = PACKS.flatMap((p) => p.questions.map((q) => q.title));
  const have = new Set(await Question.distinct('title', { owner: req.user._id, title: { $in: titles } }));
  res.json({
    success: true,
    packs: PACKS.map(({ questions, ...p }) => ({ ...p, count: questions.length, have: questions.filter((q) => have.has(q.title)).length, sample: questions.slice(0, 3).map((q) => q.title) })),
  });
});

export const addPack = asyncHandler(async (req, res) => {
  const pack = PACKS.find((p) => p.id === req.params.id);
  if (!pack) throw ApiError.notFound('Pack not found');
  res.status(201).json({ success: true, ...(await addAsCollection(req.user, pack.name, pack.about, pack.questions)) });
});

// Only the facts about the problem and a link to it, not LeetCode's own text
export const fromLeetcode = asyncHandler(async (req, res) => {
  const slug = String(req.body.url || '').match(/^(?:https?:\/\/)?(?:www\.)?leetcode\.(?:com|cn)\/problems\/([a-z0-9-]{1,120})(?:[/?#]|$)/i)?.[1]?.toLowerCase();
  if (!slug) throw ApiError.badRequest('Paste a link like https://leetcode.com/problems/two-sum/');
  const question = {
    title: slug.split('-').map((w) => (/^[ivx]+$/.test(w) ? w.toUpperCase() : w[0]?.toUpperCase() + w.slice(1))).join(' '),
    difficulty: 'Medium', topic: 'DSA', tags: [], sourceUrl: `https://leetcode.com/problems/${slug}/`,
  };
  let complete = false;
  try {
    const r = await fetch(process.env.LEETCODE_URL || 'https://leetcode.com/graphql', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Referer: question.sourceUrl }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ query: 'query q($s: String!) { question(titleSlug: $s) { title difficulty topicTags { name } } }', variables: { s: slug } }),
    });
    const q = (await r.json()).data?.question;
    if (q?.title) {
      question.title = String(q.title).slice(0, 200);
      if (DIFFICULTIES.includes(q.difficulty)) question.difficulty = q.difficulty;
      question.tags = (q.topicTags || []).map((t) => String(t.name).toLowerCase()).slice(0, 10);
      complete = true;
    }
  } catch { /* LeetCode did not answer: the name from the link is still useful */ }
  res.json({ success: true, question, complete });
});

// ─── Public link of a collection ────────────────────────────────────────────────
const owned = async (req) => {
  const c = await Collection.findOne({ _id: req.params.id, owner: req.user._id });
  if (!c) throw ApiError.notFound('Collection not found');
  return c;
};
export const shareCollection = asyncHandler(async (req, res) => {
  const c = await owned(req);
  if (!c.shareId) { c.shareId = crypto.randomBytes(9).toString('base64url'); await c.save(); }
  res.json({ success: true, shareId: c.shareId });
});
export const unshareCollection = asyncHandler(async (req, res) => {
  await owned(req);
  await Collection.updateOne({ _id: req.params.id, owner: req.user._id }, { $unset: { shareId: 1 } });
  res.json({ success: true });
});

// Never the notes, company, ratings or progress: those are personal
const PUBLIC = 'title description difficulty topic subtopic tags theoryAnswer codeExamples explanation sourceUrl';
const readShared = async (shareId) => {
  const c = /^[\w-]{8,20}$/.test(shareId) && await Collection.findOne({ shareId }).populate('questions', PUBLIC).lean();
  if (!c) throw ApiError.notFound('This link does not work any more.');
  return { ...c, questions: c.questions.filter(Boolean) };
};
export const getShared = asyncHandler(async (req, res) => {
  const c = await readShared(req.params.shareId);
  const by = await User.findById(c.owner).select('name');
  res.json({ success: true, collection: { name: c.name, description: c.description, by: by?.name.split(' ')[0] || '', questions: c.questions } });
});
export const copyShared = asyncHandler(async (req, res) => {
  const c = await readShared(req.params.shareId);
  const items = c.questions.map(({ _id, ...q }) => q);
  res.status(201).json({ success: true, ...(await addAsCollection(req.user, c.name, c.description, items)) });
});
