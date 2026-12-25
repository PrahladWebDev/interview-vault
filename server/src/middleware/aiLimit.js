import { AiUsage } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { dayKey } from '../utils/day.js';

// Sign-up is open, so one person must not be able to use up the Gemini quota
export const perPerson = () => Number(process.env.AI_DAILY_LIMIT) || 50;
const everybody = () => Number(process.env.AI_DAILY_LIMIT_TOTAL) || 1000;

const bump = (key, by) => AiUsage.findOneAndUpdate({ key }, { $inc: { count: by }, $setOnInsert: { at: new Date() } }, { upsert: true, new: true });
const keysFor = (user) => [`${user._id}:${dayKey(user.tz)}`, `all:${dayKey('UTC')}`];

export const aiLimit = asyncHandler(async (req, res, next) => {
  const [mine, all] = keysFor(req.user);
  const used = await bump(mine, 1);
  if (used.count > perPerson()) {
    await bump(mine, -1);
    throw new ApiError(429, `You have used today's ${perPerson()} AI requests. They reset at midnight.`);
  }
  const total = await bump(all, 1);
  if (total.count > everybody()) {
    await Promise.all([bump(mine, -1), bump(all, -1)]);
    throw new ApiError(429, 'The AI is used up for today on this site. Please try again tomorrow.');
  }
  // A failed request does not cost anything
  res.on('finish', () => { if (res.statusCode >= 400) Promise.all([bump(mine, -1), bump(all, -1)]).catch(() => {}); });
  next();
});

export const getAiUsage = asyncHandler(async (req, res) => {
  const row = await AiUsage.findOne({ key: keysFor(req.user)[0] }).lean();
  res.json({ success: true, used: row?.count || 0, limit: perPerson() });
});
