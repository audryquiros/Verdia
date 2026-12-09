import { Router } from 'express';
import { loginController, blockedAccountReportController, logoutController, meController, oauthCallbackController, oauthIdentitiesController, oauthLinkStartController, oauthSessionController, oauthStartController, registerController, adminInvitationInfoController, acceptAdminInvitationController } from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { createRateLimiter } from '../middlewares/security.middleware.js';
import { validateAdminInvitationAcceptance, validateAdminInvitationToken, validateLoginPayload, validateRegisterPayload } from '../middlewares/validate.middleware.js';

const router = Router();
const loginRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 });
const blockedReportRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 });
const registerRateLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5 });
const oauthStartRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
const oauthSessionRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
const adminInviteRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 8 });

router.post('/login', loginRateLimiter, validateLoginPayload, loginController);
router.post('/permanent-ban-report', blockedReportRateLimiter, blockedAccountReportController);
router.post('/register', registerRateLimiter, validateRegisterPayload, registerController);
router.get('/admin-invitations/:token', adminInviteRateLimiter, validateAdminInvitationToken, adminInvitationInfoController);
router.post('/admin-invitations/:token/accept', adminInviteRateLimiter, validateAdminInvitationAcceptance, acceptAdminInvitationController);
router.get('/oauth/identities', requireAuth, oauthIdentitiesController);
router.post('/oauth/:provider/link', oauthStartRateLimiter, requireAuth, oauthLinkStartController);
router.get('/oauth/:provider', oauthStartRateLimiter, oauthStartController);
router.get('/oauth/:provider/callback', oauthCallbackController);
router.post('/oauth/session', oauthSessionRateLimiter, oauthSessionController);
router.get('/me', meController);
router.post('/logout', requireAuth, logoutController);
export default router;
