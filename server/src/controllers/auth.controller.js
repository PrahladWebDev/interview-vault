import crypto from 'crypto';
import User from '../models/User.js';
import Question from '../models/Question.js';
import Collection from '../models/Collection.js';
import Activity from '../models/Activity.js';
import { AnswerCheck, Interview, MockInterview } from '../models/index.js';
import { emailReady, sendEmail } from '../services/mailer.js';
import { findChatByCode, telegramReady } from '../services/telegram.js';
import { deliver, reminderText } from '../services/reminders.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  setRefreshCookie,
  clearRefreshCookie,
  hashToken,
  REFRESH_COOKIE_NAME,
} from '../utils/tokens.js';

const MAX_SESSIONS = 5;

function describeRequest(req) {
  return {
    userAgent: (req.headers['user-agent'] || '').slice(0, 300),
    ip: req.ip || req.socket?.remoteAddress || '',
  };
}

async function issueTokens(res, user, req) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const { userAgent, ip } = describeRequest(req);

  // Keep a rolling window of active sessions per user so logout / rotation
  // can invalidate one session without invalidating every device.
  user.sessions = [
    ...(user.sessions || []),
    { tokenHash: hashToken(refreshToken), userAgent, ip, createdAt: new Date(), lastUsedAt: new Date() },
  ].slice(-MAX_SESSIONS);
  await user.save();

  setRefreshCookie(res, refreshToken);
  return accessToken;
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw ApiError.conflict('An account with this email already exists');

  const user = await User.create({ name, email, password });
  const accessToken = await issueTokens(res, user, req);

  res.status(201).json({ success: true, accessToken, user: user.toSafeObject() });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password +sessions');
  if (!user) throw ApiError.unauthorized('Invalid email or password');

  const valid = await user.comparePassword(password);
  if (!valid) throw ApiError.unauthorized('Invalid email or password');

  const accessToken = await issueTokens(res, user, req);

  res.json({ success: true, accessToken, user: user.toSafeObject() });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!token) throw ApiError.unauthorized('Missing refresh token');

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch (err) {
    clearRefreshCookie(res);
    throw ApiError.unauthorized('Refresh token expired or invalid');
  }

  const tokenHash = hashToken(token);
  const user = await User.findById(payload.sub).select('+sessions');
  const matched = user?.sessions?.find((s) => s.tokenHash === tokenHash);
  if (!user || !matched) {
    clearRefreshCookie(res);
    throw ApiError.unauthorized('Refresh token not recognized');
  }

  // Rotate: drop the used session entry, issue a new pair (and a fresh entry).
  user.sessions = user.sessions.filter((s) => s.tokenHash !== tokenHash);
  const accessToken = await issueTokens(res, user, req);

  res.json({ success: true, accessToken, user: user.toSafeObject() });
});

export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];

  if (token) {
    try {
      const payload = verifyRefreshToken(token);
      const tokenHash = hashToken(token);
      const user = await User.findById(payload.sub).select('+sessions');
      if (user) {
        user.sessions = (user.sessions || []).filter((s) => s.tokenHash !== tokenHash);
        await user.save();
      }
    } catch {
      // token already invalid - nothing to clean up
    }
  }

  clearRefreshCookie(res);
  res.json({ success: true, message: 'Logged out' });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user.toSafeObject() });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, avatarUrl, theme } = req.body;

  if (name !== undefined) req.user.name = name;
  if (avatarUrl !== undefined) req.user.avatarUrl = avatarUrl;
  if (theme !== undefined) req.user.theme = theme;

  await req.user.save();
  res.json({ success: true, user: req.user.toSafeObject() });
});

// --- Session management ---------------------------------------------------

// Lists every active session (device/browser + IP + timestamps) for the
// signed-in user, flagging which one is the current browser session.
export const listSessions = asyncHandler(async (req, res) => {
  const currentToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const currentHash = currentToken ? hashToken(currentToken) : null;

  const user = await User.findById(req.user._id).select('+sessions');
  const sessions = (user.sessions || [])
    .map((s) => ({
      id: s._id,
      userAgent: s.userAgent,
      ip: s.ip,
      createdAt: s.createdAt,
      lastUsedAt: s.lastUsedAt,
      current: s.tokenHash === currentHash,
    }))
    .sort((a, b) => new Date(b.lastUsedAt) - new Date(a.lastUsedAt));

  res.json({ success: true, sessions });
});

// Revokes a single session by id. Revoking the current session logs this
// browser out too (its refresh cookie stops being recognized).
export const revokeSession = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+sessions');
  const before = user.sessions.length;
  user.sessions = user.sessions.filter((s) => s._id.toString() !== req.params.sessionId);

  if (user.sessions.length === before) throw ApiError.notFound('Session not found');

  await user.save();
  res.json({ success: true, message: 'Session revoked' });
});

// Revokes every session except the current browser's, i.e. "log out of all
// other devices".
export const revokeOtherSessions = asyncHandler(async (req, res) => {
  const currentToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const currentHash = currentToken ? hashToken(currentToken) : null;

  const user = await User.findById(req.user._id).select('+sessions');
  const removed = user.sessions.filter((s) => s.tokenHash !== currentHash).length;
  user.sessions = user.sessions.filter((s) => s.tokenHash === currentHash);
  await user.save();

  res.json({ success: true, message: `Revoked ${removed} other session(s)` });
});

// --- Password and account ---------------------------------------------------

const withPassword = async (req) => {
  const user = await User.findById(req.user._id).select('+password +sessions');
  if (!(await user.comparePassword(String(req.body.password || '')))) throw ApiError.badRequest('The current password is not right');
  return user;
};

export const changePassword = asyncHandler(async (req, res) => {
  const user = await withPassword(req);
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  user.password = req.body.newPassword;
  user.sessions = user.sessions.filter((s) => token && s.tokenHash === hashToken(token)); // other devices are logged out
  await user.save();
  res.json({ success: true, message: 'Password changed. Other devices were logged out.' });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  if (!emailReady()) throw new ApiError(503, 'Password reset by email is not set up on this site yet.');
  const user = await User.findOne({ email: String(req.body.email).toLowerCase() });
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    await User.updateOne({ _id: user._id }, { $set: { resetTokenHash: hashToken(token), resetExpires: new Date(Date.now() + 30 * 60 * 1000) } });
    const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password/${token}`;
    sendEmail({ to: user.email, subject: 'Reset your InterviewVault password', text: `Hi ${user.name},\n\nOpen this link to set a new password. It works for 30 minutes:\n${link}\n\nIf you did not ask for this, ignore this email.` })
      .catch((err) => console.error('[mail] reset email failed:', err.message));
  }
  // The same answer either way, so nobody can find out who has an account
  res.json({ success: true, message: 'If this email has an account, a reset link is on its way.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ resetTokenHash: hashToken(String(req.params.token)), resetExpires: { $gt: new Date() } }).select('+sessions');
  if (!user) throw ApiError.badRequest('This link has expired or was already used. Ask for a new one.');
  user.password = req.body.newPassword;
  user.resetTokenHash = undefined;
  user.resetExpires = undefined;
  user.sessions = [];
  await user.save();
  res.json({ success: true, message: 'Password changed. Log in with the new one.' });
});

export const deleteAccount = asyncHandler(async (req, res) => {
  const user = await withPassword(req);
  const mine = { owner: user._id };
  await Promise.all([Question, Collection, Activity, AnswerCheck, MockInterview, Interview].map((M) => M.deleteMany(mine)));
  await user.deleteOne();
  clearRefreshCookie(res);
  res.json({ success: true, message: 'Your account and everything in it were deleted.' });
});

// --- Daily reminder ----------------------------------------------------------

const reminderView = (u) => ({
  email: u.reminder.email, telegram: u.reminder.telegram, hour: u.reminder.hour, telegramLinked: !!u.reminder.telegramChatId,
  timezone: u.timezone, canEmail: emailReady(), canTelegram: telegramReady(),
});
export const getReminder = asyncHandler(async (req, res) => res.json({ success: true, reminder: reminderView(req.user) }));

export const saveReminder = asyncHandler(async (req, res) => {
  const { email, telegram, hour } = req.body;
  if (email !== undefined) req.user.reminder.email = email === true;
  if (telegram !== undefined) req.user.reminder.telegram = telegram === true && !!req.user.reminder.telegramChatId;
  if (hour !== undefined) req.user.reminder.hour = Number(hour);
  await req.user.save();
  res.json({ success: true, reminder: reminderView(req.user) });
});

export const linkTelegram = asyncHandler(async (req, res) => {
  if (!telegramReady()) throw new ApiError(503, 'Telegram is not set up on this site yet.');
  req.user.reminder.telegramCode = crypto.randomBytes(8).toString('hex');
  await req.user.save();
  res.json({ success: true, link: `https://t.me/${process.env.TELEGRAM_BOT_USERNAME}?start=${req.user.reminder.telegramCode}` });
});

export const confirmTelegram = asyncHandler(async (req, res) => {
  const code = req.user.reminder.telegramCode;
  const chatId = code && telegramReady() ? await findChatByCode(code) : null;
  if (!chatId) throw ApiError.badRequest('No message from you yet. Open the bot, press Start, then try again.');
  Object.assign(req.user.reminder, { telegramChatId: chatId, telegramCode: '', telegram: true });
  await req.user.save();
  res.json({ success: true, reminder: reminderView(req.user) });
});

export const testReminder = asyncHandler(async (req, res) => {
  if (!req.user.reminder.email && !req.user.reminder.telegram) throw ApiError.badRequest('Turn on email or Telegram first');
  const text = (await reminderText(req.user)) || 'This is a test. Nothing is due today, so there would be no reminder.';
  const errors = await deliver(req.user, text);
  if (errors.length) throw new ApiError(502, `The test could not be sent: ${errors[0].message}`);
  res.json({ success: true, message: 'Test sent' });
});
