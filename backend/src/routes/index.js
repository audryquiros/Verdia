import { Router } from 'express';
import healthRoutes from './health.routes.js';
import ragRoutes from './rag.routes.js';
import authRoutes from './auth.routes.js';
import adminRoutes from './admin.routes.js';
import supportRoutes from './support.routes.js';
import cardCatalogRoutes from './cardCatalog.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/rag', ragRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/support', supportRoutes);
router.use('/card-catalog', cardCatalogRoutes);

export default router;
