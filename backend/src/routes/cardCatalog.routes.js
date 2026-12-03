import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { getCardCatalog } from '../controllers/cardCatalog.controller.js';

const router = Router();
router.get('/', requireAuth, getCardCatalog);
export default router;
