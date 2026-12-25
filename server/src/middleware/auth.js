import { verifyAccessToken } from '../utils/tokens.js';
import { ApiError } from '../utils/ApiError.js';
import User from '../models/User.js';
import { validTz } from '../utils/day.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Requires a valid access token in the Authorization header.
export const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) throw ApiError.unauthorized('Missing access token');

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    throw ApiError.unauthorized('Access token expired or invalid');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('User no longer exists');

  // The browser says which time zone it is in; kept for the daily reminder
  const tz = req.headers['x-timezone'];
  user.tz = validTz(tz) ? tz : user.timezone;
  if (user.tz !== user.timezone) User.updateOne({ _id: user._id }, { $set: { timezone: user.tz } }).catch(() => {});

  req.user = user;
  next();
});
