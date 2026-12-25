import mongoose from 'mongoose';

const { ObjectId, Mixed } = mongoose.Schema.Types;
const owner = { type: ObjectId, ref: 'User', required: true, index: true };

// An answer the user wrote, with the AI's marks
const answerCheckSchema = new mongoose.Schema({
  owner,
  question: { type: ObjectId, ref: 'Question', index: true },
  answer: String,
  score: { type: Number, min: 0, max: 10 },
  feedback: Mixed,
}, { timestamps: true });

const mockInterviewSchema = new mongoose.Schema({
  owner,
  question: { type: ObjectId, ref: 'Question' },
  title: String,
  topic: String,
  minutes: { type: Number, default: 30 },
  messages: [{ _id: false, role: { type: String, enum: ['interviewer', 'you'] }, text: String, at: { type: Date, default: Date.now } }],
  finishedAt: Date,
  report: Mixed,
}, { timestamps: true });
mockInterviewSchema.index({ owner: 1, createdAt: -1 });

export const INTERVIEW_STATUSES = ['upcoming', 'waiting', 'passed', 'rejected', 'offer'];
const interviewSchema = new mongoose.Schema({
  owner,
  company: { type: String, required: true, trim: true, maxlength: 100 },
  role: { type: String, trim: true, default: '', maxlength: 100 },
  round: { type: String, trim: true, default: '', maxlength: 60 },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // the user's local day
  time: { type: String, default: '', match: /^$|^\d{2}:\d{2}$/ },
  topics: [{ type: String, trim: true, maxlength: 100 }],
  status: { type: String, enum: INTERVIEW_STATUSES, default: 'upcoming' },
  notes: { type: String, default: '', maxlength: 10000 },
}, { timestamps: true });
interviewSchema.index({ owner: 1, date: 1 });

// AI requests per person per day. owner null = everybody together.
const aiUsageSchema = new mongoose.Schema({ key: { type: String, unique: true }, count: { type: Number, default: 0 }, at: { type: Date, default: Date.now, expires: 3 * 86400 } });

export const AnswerCheck = mongoose.model('AnswerCheck', answerCheckSchema);
export const MockInterview = mongoose.model('MockInterview', mockInterviewSchema);
export const Interview = mongoose.model('Interview', interviewSchema);
export const AiUsage = mongoose.model('AiUsage', aiUsageSchema);
