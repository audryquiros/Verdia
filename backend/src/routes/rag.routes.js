import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireAdmin } from '../middlewares/admin.middleware.js';
import { queryRag, syncRagFromGoogleDrive } from '../controllers/rag.controller.js';
import { validateRagQuery, validateRagSync } from '../middlewares/validate.middleware.js';

const router = Router();
router.post('/query', requireAuth, validateRagQuery, queryRag);
router.post('/sync-drive', requireAuth, requireAdmin, validateRagSync, syncRagFromGoogleDrive);
export default router;
