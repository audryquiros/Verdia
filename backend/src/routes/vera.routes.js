import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { validateNumericId, validateVeraChat } from '../middlewares/validate.middleware.js';
import { chatWithVera, closeConversation, confirmProposal, conversationById, conversations, pendingProposalCount, pendingProposals, proposalOptions, rejectProposal } from '../controllers/vera.controller.js';
import { analyzeServiceReceipt } from '../services/vera/serviceReceipt.service.js';

const router = Router();
router.use(requireAuth);
router.post('/chat', validateVeraChat, chatWithVera);
router.post('/service-receipt', async (req, res) => {
  const result = await analyzeServiceReceipt(req.body || {});
  return res.status(result.status === 'invalid' ? 400 : 200).json(result);
});
router.get('/conversations', conversations);
router.get('/proposal-options', proposalOptions);
router.get('/proposals/pending', pendingProposals);
router.get('/proposals/pending/count', pendingProposalCount);
router.get('/conversations/:id', validateNumericId, conversationById);
router.post('/conversations/:id/close', validateNumericId, closeConversation);
router.post('/proposals/:id/confirm', validateNumericId, confirmProposal);
router.post('/proposals/:id/reject', validateNumericId, rejectProposal);

export default router;
