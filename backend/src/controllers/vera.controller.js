import { getConversation, listConversations, sendConversationMessage } from '../services/vera/conversation.service.js';
import { confirmEntityProposal, confirmMovementProposal, confirmServiceProposal, getMovementProposalOptions, listPendingMovementProposals, rejectMovementProposal } from '../services/vera/movementProposal.service.js';

async function getUserSpace(db, userId) {
  const space = await db.EspacioFinanciero.findOne({ where: { usuario_id: userId, activo: true }, attributes: ['id'], order: [['id', 'ASC']] });
  if (!space) throw Object.assign(new Error('No tienes un espacio financiero activo.'), { status: 400 });
  return space.id;
}

export async function chatWithVera(req, res, next) {
  try {
    const result = await sendConversationMessage(req.app.locals.db, {
      userId: req.auth.user.id,
      message: req.body.message,
      conversationId: req.body.conversationId || null,
      attachment: req.body.attachment || null,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function conversations(req, res, next) {
  try {
    const items = await listConversations(req.app.locals.db, req.auth.user.id);
    res.json({ conversations: items });
  } catch (error) {
    next(error);
  }
}

export async function proposalOptions(req, res, next) {
  try {
    const db = req.app.locals.db;
    const spaceId = await getUserSpace(db, req.auth.user.id);
    res.json(await getMovementProposalOptions(db, spaceId));
  } catch (error) {
    next(error);
  }
}

export async function pendingProposals(req, res, next) {
  try {
    res.json(await listPendingMovementProposals(req.app.locals.db, req.auth.user.id));
  } catch (error) {
    next(error);
  }
}

export async function pendingProposalCount(req, res, next) {
  try {
    const result = await listPendingMovementProposals(req.app.locals.db, req.auth.user.id);
    res.json({ count: result.count });
  } catch (error) {
    next(error);
  }
}

export async function conversationById(req, res, next) {
  try {
    const result = await getConversation(req.app.locals.db, {
      conversationId: req.params.id,
      userId: req.auth.user.id,
    });
    if (!result) return res.status(404).json({ message: 'Conversación no encontrada.' });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function closeConversation(req, res, next) {
  try {
    const conversation = await req.app.locals.db.Conversacion.findOne({
      where: { id: req.params.id, usuario_id: req.auth.user.id, estado: 'ACTIVA' },
    });
    if (!conversation) return res.status(404).json({ message: 'Conversación no encontrada o ya cerrada.' });
    await conversation.update({ estado: 'CERRADA' });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
}

export async function confirmProposal(req, res, next) {
  try {
    const db = req.app.locals.db;
    const proposalType = await db.PropuestaVera.findOne({ where: { id: req.params.id }, attributes: ['tipo'] });
    const result = proposalType?.tipo === 'SERVICIO'
      ? await confirmServiceProposal(db, { proposalId: req.params.id, userId: req.auth.user.id })
      : ['ACCOUNT', 'DEBT', 'GOAL', 'BUDGET'].includes(proposalType?.tipo)
        ? await confirmEntityProposal(db, { proposalId: req.params.id, userId: req.auth.user.id, accountId: req.body.accountId })
        : await confirmMovementProposal(db, {
        proposalId: req.params.id,
        userId: req.auth.user.id,
        accountId: req.body.accountId,
        categoryId: req.body.categoryId,
        kind: req.body.kind,
        originAccountId: req.body.originAccountId,
        destinationAccountId: req.body.destinationAccountId,
        date: req.body.date,
      });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function rejectProposal(req, res, next) {
  try {
    const result = await rejectMovementProposal(req.app.locals.db, {
      proposalId: req.params.id,
      userId: req.auth.user.id,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}
