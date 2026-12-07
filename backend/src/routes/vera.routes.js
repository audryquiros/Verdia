import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { validateNumericId, validateVeraChat } from '../middlewares/validate.middleware.js';
import { chatWithVera, closeConversation, confirmProposal, conversationById, conversations, pendingProposalCount, pendingProposals, proposalOptions, rejectProposal } from '../controllers/vera.controller.js';

const router = Router();
router.use(requireAuth);
router.post('/chat', validateVeraChat, chatWithVera);
router.get('/conversations', conversations);
router.get('/proposal-options', proposalOptions);
router.get('/proposals/pending', pendingProposals);
router.get('/proposals/pending/count', pendingProposalCount);
router.get('/conversations/:id', validateNumericId, conversationById);
router.post('/conversations/:id/close', validateNumericId, closeConversation);
router.post('/proposals/:id/confirm', validateNumericId, confirmProposal);
router.post('/proposals/:id/reject', validateNumericId, rejectProposal);

export default router;
