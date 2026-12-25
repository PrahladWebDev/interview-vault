import { Router } from 'express';
import { param } from 'express-validator';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { aiLimit, getAiUsage } from '../middleware/aiLimit.js';
import * as mock from '../controllers/mock.controller.js';
import * as interview from '../controllers/interview.controller.js';
import * as library from '../controllers/library.controller.js';
import { weakTopics } from '../controllers/weak.controller.js';

const router = Router();
const id = [param('id').isMongoId().withMessage('Invalid id'), validate];

// Open to everybody who has the link
router.get('/public/collections/:shareId', library.getShared);

const slow = rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many requests. Wait a minute.' } });

router.get('/ai-usage', requireAuth, getAiUsage);
router.get('/weak-topics', requireAuth, weakTopics);

router.get('/mocks', requireAuth, mock.listMocks);
router.post('/mocks', requireAuth, slow, aiLimit, mock.startMock);
router.get('/mocks/:id', requireAuth, id, mock.getMock);
router.post('/mocks/:id/reply', requireAuth, id, slow, aiLimit, mock.replyMock);
router.post('/mocks/:id/finish', requireAuth, id, slow, aiLimit, mock.finishMock);
router.delete('/mocks/:id', requireAuth, id, mock.deleteMock);

router.get('/interviews', requireAuth, interview.listInterviews);
router.post('/interviews', requireAuth, interview.createInterview);
router.patch('/interviews/:id', requireAuth, id, interview.updateInterview);
router.delete('/interviews/:id', requireAuth, id, interview.deleteInterview);
router.get('/interviews/:id/plan', requireAuth, id, interview.interviewPlan);

router.get('/packs', requireAuth, library.listPacks);
router.post('/packs/:id', requireAuth, library.addPack);
router.post('/leetcode', requireAuth, slow, library.fromLeetcode);
router.post('/collections/:id/share', requireAuth, id, library.shareCollection);
router.delete('/collections/:id/share', requireAuth, id, library.unshareCollection);
router.post('/public/collections/:shareId/copy', requireAuth, library.copyShared);

export default router;
