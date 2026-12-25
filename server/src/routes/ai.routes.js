import { Router } from 'express';
import { body, param } from 'express-validator';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { aiLimit } from '../middleware/aiLimit.js';
import { validate } from '../middleware/validate.js';
import { LANGUAGES, DIFFICULTIES } from '../models/Question.js';
import {
  explainCode,
  suggestSimilarQuestions,
  checkAnswer,
  listChecks,
  parseQuestions,
  generateQuiz,
  summarizeNotes,
} from '../controllers/ai.controller.js';

const router = Router();

// Every AI feature calls out to Gemini, so all of them share one moderately
// tight limit on top of the global limiter in index.js.
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many AI requests — slow down a bit and try again.' },
});

const idParam = [param('id').isMongoId().withMessage('Invalid question id')];

router.get('/checks/:id', requireAuth, idParam, validate, listChecks); // reading old results is free
router.use(requireAuth, aiLimiter, aiLimit);

router.post(
  '/explain-code/:id',
  [...idParam, body('language').optional().isIn(LANGUAGES)],
  validate,
  explainCode
);

router.post('/similar-questions/:id', idParam, validate, suggestSimilarQuestions);

router.post('/check-answer/:id', idParam, validate, checkAnswer);
router.post('/parse-questions', parseQuestions);

router.post(
  '/quiz',
  [
    body('topic').optional().isString(),
    body('company').optional().isString(),
    body('difficulty').optional().isIn(DIFFICULTIES),
    body('count').optional().isInt({ min: 1, max: 10 }),
  ],
  validate,
  generateQuiz
);

router.post('/summarize-notes/:id', idParam, validate, summarizeNotes);

export default router;
