import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { createSupport, mySupport, mySupportCase, mySupportReply } from '../controllers/admin.controller.js';
import { validateNumericId, validateSupportCasePayload, validateSupportMessagePayload } from '../middlewares/validate.middleware.js';

const router = Router();
router.use(requireAuth);
router.post('/cases', validateSupportCasePayload, createSupport);
router.get('/cases', mySupport);
router.get('/cases/:id', validateNumericId, mySupportCase);
router.post('/cases/:id/messages', validateNumericId, validateSupportMessagePayload, mySupportReply);
export default router;
