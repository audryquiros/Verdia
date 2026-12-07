import { Router } from 'express';
import { loginController, logoutController, meController, registerController } from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { createRateLimiter } from '../middlewares/security.middleware.js';
import { validateLoginPayload, validateRegisterPayload } from '../middlewares/validate.middleware.js';

const router = Router();
const loginRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 });
const registerRateLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5 });

router.post('/login', loginRateLimiter, validateLoginPayload, loginController);
router.post('/register', registerRateLimiter, validateRegisterPayload, registerController);
router.get('/me', meController);
router.post('/logout', requireAuth, logoutController);
export default router;
