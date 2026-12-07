import { Router } from 'express';
import healthRoutes from './health.routes.js';
import ragRoutes from './rag.routes.js';
import authRoutes from './auth.routes.js';
import adminRoutes from './admin.routes.js';
import supportRoutes from './support.routes.js';
import cardCatalogRoutes from './cardCatalog.routes.js';
import financeStateRoutes from './financeState.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import exchangeRateRoutes from './exchangeRate.routes.js';
import accountRoutes from './account.routes.js';
import veraRoutes from './vera.routes.js';
import mailRoutes from './mail.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/rag', ragRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/support', supportRoutes);
router.use('/card-catalog', cardCatalogRoutes);
router.use('/finance', financeStateRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/exchange-rate', exchangeRateRoutes);
router.use('/account', accountRoutes);
router.use('/vera', veraRoutes);
router.use('/mail', mailRoutes);

export default router;
