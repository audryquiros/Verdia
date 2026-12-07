import { Router } from 'express';
import { analyzeBankEmail, bankEmailMessages, disconnectEmail, emailConnections, emailOAuthCallback, startEmailAuthorization, syncBankEmail, updateEmailSenders } from '../controllers/mailIntegration.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { createRateLimiter } from '../middlewares/security.middleware.js';

const router = Router();
const messageListLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, max: 20 });
const messageAnalyzeLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, max: 10 });

// El callback valida un state firmado que identifica la sesión iniciadora.
router.get('/oauth/:provider/callback', emailOAuthCallback);
router.use(requireAuth);
router.get('/connections', emailConnections);
router.get('/:provider/connect', startEmailAuthorization);
router.delete('/:provider', disconnectEmail);
router.put('/:provider/senders', updateEmailSenders);
router.post('/:provider/sync', messageAnalyzeLimiter, syncBankEmail);
router.get('/:provider/messages', messageListLimiter, bankEmailMessages);
router.post('/:provider/messages/:messageId/analyze', messageAnalyzeLimiter, analyzeBankEmail);

export default router;
