import { Router } from 'express';
import { exchangeRateController } from '../controllers/exchangeRate.controller.js';

const router = Router();
router.get('/', exchangeRateController);

export default router;
