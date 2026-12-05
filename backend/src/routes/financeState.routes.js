import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { getFinanceState, saveFinanceState } from '../controllers/financeState.controller.js';

const router = Router();
router.use(requireAuth);
router.get('/state', getFinanceState);
router.put('/state', saveFinanceState);

export default router;
