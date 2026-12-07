import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { applyFinanceCommandController, getFinanceCalculations, getFinanceState, saveFinanceState, validateFinanceMovement } from '../controllers/financeState.controller.js';
import { validateFinanceState } from '../middlewares/validate.middleware.js';

const router = Router();
router.use(requireAuth);
router.get('/state', getFinanceState);
router.get('/calculations', getFinanceCalculations);
router.post('/movements/validate', validateFinanceMovement);
router.post('/commands', applyFinanceCommandController);
router.put('/state', validateFinanceState, saveFinanceState);

export default router;
