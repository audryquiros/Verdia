import { Router } from 'express';
import { accountPreferences, closeAccount, closureReport, restoreClosedAccount, saveAccountPassword, saveAccountPreferences, saveAccountProfile } from '../controllers/account.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { createRateLimiter } from '../middlewares/security.middleware.js';
import { validateAccountPreferences, validateAccountProfile, validatePasswordChange } from '../middlewares/validate.middleware.js';

const router = Router();
const restoreRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 });
const passwordRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 });

router.get('/preferences', requireAuth, accountPreferences);
router.put('/preferences', requireAuth, validateAccountPreferences, saveAccountPreferences);
router.patch('/profile', requireAuth, validateAccountProfile, saveAccountProfile);
router.post('/password', requireAuth, passwordRateLimiter, validatePasswordChange, saveAccountPassword);
router.get('/closure-report', requireAuth, closureReport);
router.post('/closure', requireAuth, closeAccount);
router.post('/restore', restoreRateLimiter, restoreClosedAccount);

export default router;
