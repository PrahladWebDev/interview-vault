import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { addDays, dayKey, DEFAULT_TZ } from '../utils/day.js';

// A streak is over once a whole day was missed, even if nothing was recorded since
export function liveStreak(user) {
  const last = user.lastActivityDate?.toISOString().slice(0, 10);
  return last && last >= addDays(dayKey(user.tz || user.timezone || DEFAULT_TZ), -1) ? user.currentStreak : 0;
}

// One entry per active refresh token / login session. The raw JWT is never
// stored - only its SHA-256 hash - so a database read can't be used to
// impersonate a session. Device/IP metadata powers the "active sessions" UI.
const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true },
  userAgent: { type: String, default: '' },
  ip: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  lastUsedAt: { type: Date, default: Date.now },
});

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email address'],
    },
    password: { type: String, required: true, minlength: 8, select: false },
    avatarUrl: { type: String, default: '' },
    theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
    timezone: { type: String, default: 'Asia/Kolkata' },
    resetTokenHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    reminder: {
      email: { type: Boolean, default: false },
      telegram: { type: Boolean, default: false },
      hour: { type: Number, min: 0, max: 23, default: 9 },
      telegramChatId: { type: String, default: '' },
      telegramCode: { type: String, default: '' },
      lastSent: { type: String, default: '' }, // day key, so one reminder a day
    },
    sessions: { type: [sessionSchema], select: false },
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    lastActivityDate: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    avatarUrl: this.avatarUrl,
    theme: this.theme,
    currentStreak: liveStreak(this),
    longestStreak: this.longestStreak,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('User', userSchema);