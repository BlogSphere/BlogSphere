import express from 'express';
import { getModerationQueue, resolveModerationItem } from '../controllers/adminModeration.controller';
import { auth, requireRole } from '../middleware/auth';

const router = express.Router();

// Admin moderation review queue & resolution endpoints
router.get('/moderation/queue', auth, requireRole(['admin']), getModerationQueue);
router.patch('/moderation/:type/:id', auth, requireRole(['admin']), resolveModerationItem);

export default router;
