import { createSupportCase } from '../admin/admin.service.js';
import { answerWithRag } from '../../rag/ragService.js';
import { createDocumentMovementProposal, createEntityProposal, createMovementProposal, createPairedEmailTransferProposal, createServiceProposal, extractEmailTransferSignal, getMovementProposalOptions } from './movementProposal.service.js';
import { extractText } from '../../rag/textExtractor.js';

const HISTORY_LIMIT = 8;
const SUPPORT_REQUEST = /(?:crear|abrir|contact\w*|hablar con|escalar|conectar con).*(?:soporte|administrador|administradora|persona|humano)|(?:soporte|administrador|administradora|persona|humano).*(?:contact\w*|hablar|ayuda)/i;
const CANCEL_FLOW = /^\s*(?:cancelar(?: el registro| el flujo)?|cancela(?:r)?|olvidalo|olvídalo|dejalo|déjalo|mejor no|no quiero (?:seguir|continuar)|detener (?:el flujo|el registro)|no gracias|ahora no|mejor luego|luego|mas tarde|más tarde|despues|después)[.!\s]*$/i;
const SERVICE_REQUEST = /(?:agregar|crear|registrar|anadir|programar)\s+(?:un\s+)?servicio/i;

function isServiceRequest(message) {
  return SERVICE_REQUEST.test(String(message || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
}

function localCostaRicaDate(value) {
  if (!value) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Costa_Rica', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(value));
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function isTodayInCostaRica(value) {
  return localCostaRicaDate(value) === localCostaRicaDate(new Date());
}

function requestedCreationType(message, history) {
  const text = String(message || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const types = [
    ['account', /(?:agregar|anadir|crear|registrar|abrir)\s+(?:una?\s+)?(?:nueva?\s+)?cuentas?\b|\bcuenta\s+nueva\b/],
    ['debt', /(?:agregar|anadir|crear|registrar)\s+(?:una?\s+)?(?:nueva?\s+)?(?:deudas?|prestamos?)\b|\b(?:deuda|prestamo)\s+nueva\b/],
    ['goal', /(?:agregar|anadir|crear|registrar|hacer)\s+(?:una?\s+)?(?:nueva?\s+)?(?:metas?|objetivo de ahorro)\b|\bmeta\s+nueva\b/],
    ['budget', /(?:agregar|anadir|crear|registrar|hacer)\s+(?:un\s+)?(?:nuevo\s+)?presupuestos?\b|\bpresupuesto\s+nuevo\b/],
  ];
  const createVerb = /\b(?:agregar|anadir|crear|registrar|abrir|anotar|guardar|hacer|quiero|necesito)\b/;
  const direct = types.find(([, pattern]) => pattern.test(text))?.[0];
  if (direct && createVerb.test(text) && !/\?/.test(text)) return direct;
  const last = history.at(-1);
  if (last?.role !== 'VERA' || !(/\b(?:dime|indica|necesito|falta|para crear|para agregar|para registrar)\b/i.test(last.content || '')
    || (/[¿?]/.test(last.content || '') && /nombre|monto|saldo|moneda|cuenta|deuda|meta|presupuesto|periodo|categor[ií]a|acreedor/i.test(last.content || '')))) return null;
  const initiatingUser = [...history].reverse().find((item) => {
    if (item.role !== 'USUARIO') return false;
    const content = String(item.content || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return createVerb.test(content) && types.some(([, pattern]) => pattern.test(content));
  });
  const initiatingText = String(initiatingUser?.content || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return types.find(([, pattern]) => pattern.test(initiatingText))?.[0] || null;
}

function parseServiceDetails(message) {
  const text = String(message || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const categories = [
    ['electricity', /electricidad|luz|ice|cnfl/], ['water', /agua|aya|acueducto/],
    ['internet', /internet|wifi/], ['phone', /telefono|telefonia|celular/],
    ['tv', /cable|television|tv/], ['other', /\botro(?:s)?\b/],
  ];
  const category = categories.find(([, pattern]) => pattern.test(text))?.[0];
  const amountMatch = text.match(/(?:₡|\$)?\s*(\d[\d.,]*)\s*(?:colones|crc|dolares|usd)?/);
  const rawAmount = amountMatch?.[1]?.replace(/[.,]+$/, '') || '';
  const amount = rawAmount ? Number(rawAmount.replace(/[.,](?=\d{3}(?:\D|$))/g, '').replace(',', '.')) : 0;
  const currency = /dolares|\busd\b|\$/.test(text) ? 'USD' : /colones|\bcrc\b|₡/.test(text) ? 'CRC' : null;
  const frequency = /cada dos meses|bimestral|bimensual/.test(text) ? 'bimonthly'
    : /semanal|cada semana/.test(text) ? 'weekly'
      : /anual|cada ano|cada año/.test(text) ? 'yearly'
        : /mensual|cada mes/.test(text) ? 'monthly' : null;
  const dayMatch = text.match(/\b(?:dia|el|los|vence(?: el)?|vencimiento(?: el)?)\s*(?:de\s*)?(\d{1,2})\b|\b(?:mensual|bimestral|cada dos meses)\D{0,8}(\d{1,2})\b|\b(\d{1,2})\s+de cada mes\b/);
  const dueDay = Number(dayMatch?.[1] || dayMatch?.[2] || dayMatch?.[3] || 0);
  const numberWords = { uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
  const reminderMatch = text.match(/(?:recordar(?:me)?\s+)?(\d{1,2}|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+dias?(?:\s+antes)?/);
  const reminderDays = reminderMatch ? Number(numberWords[reminderMatch[1]] || reminderMatch[1]) : 3;
  const missing = [
    !category && 'categoría (por ejemplo, teléfono o internet)',
    !(amount > 0) && 'monto estimado',
    !currency && 'moneda (CRC o USD)',
    !frequency && 'frecuencia (mensual, bimestral, semanal o anual)',
    !(dueDay >= 1 && dueDay <= 31) && 'día de vencimiento (del 1 al 31)',
  ].filter(Boolean);
  const names = { electricity: 'Electricidad', water: 'Agua', internet: 'Internet', phone: 'Telefonía', tv: 'Cable / TV', other: 'Otros' };
  return {
    missing,
    draft: { category, name: names[category] || null, amount, currency, frequency, dueDay, reminderDays },
  };
}

function looksLikeServiceDetails(message, history = []) {
  const text = String(message || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/^(?:hola|buenas?(?: tardes| noches)?|hey|gracias|ok|okay|listo)[.!?\s]*$/i.test(text)) return false;
  if (/[¿?]/.test(text) && !/servicio|vencimiento|recordatorio|telefono|internet|electricidad|\bagua\b/i.test(text)) return false;
  const signals = [
    ['category', /\b(?:telefono|telefonia|celular|internet|wifi|electricidad|luz|agua|aya|acueducto|cable|television|tv)\b/.test(text)],
    ['amount', /\d/.test(text)],
    ['currency', /\b(?:crc|colones|usd|dolares)\b|[₡$]/.test(text)],
    ['frequency', /\b(?:mensual|bimestral|bimensual|semanal|anual)\b/.test(text)],
    ['date', /\b(?:vencimiento|dia|los\s+\d{1,2})\b/.test(text)],
    ['reminder', /\b(?:recordatorio|antes)\b/.test(text)],
  ].filter(([, matches]) => matches).map(([field]) => field);
  if (signals.length >= 2) return true;
  const latestPrompt = [...history].reverse().find((item) => item.role === 'VERA' && /agregar el nuevo servicio|datos b[aá]sicos|datos del servicio|falta(?:n)? .*servicio|monto estimado/i.test(item.content || ''))?.content || '';
  const prompt = latestPrompt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const expectedPrompt = {
    category: /categoria|tipo de servicio/.test(prompt),
    amount: /monto|cantidad/.test(prompt),
    currency: /moneda/.test(prompt),
    frequency: /frecuencia/.test(prompt),
    date: /vencimiento|dia del mes/.test(prompt),
    reminder: /recordatorio/.test(prompt),
  };
  return signals.length === 1 && expectedPrompt[signals[0]];
}

function hasPendingServiceFlow(history) {
  const startIndex = history.findLastIndex((item) => item.role === 'USUARIO' && isServiceRequest(item.content));
  if (startIndex < 0) return false;
  const flowMessages = history.slice(startIndex + 1);
  if (flowMessages.some((item) => item.role === 'USUARIO' && CANCEL_FLOW.test(item.content || ''))) return false;
  if (flowMessages.some((item) => item.role === 'VERA' && /prepar[eé] el servicio|servicio con los datos que me diste/i.test(item.content || ''))) return false;
  if (flowMessages.some((item) => item.role === 'USUARIO' && requestedCreationType(item.content, []) != null)) return false;
  return flowMessages.some((item) => item.role === 'VERA' && /agregar el nuevo servicio|datos b[aá]sicos|datos del servicio|falta(?:n)? .*servicio/i.test(item.content || ''));
}

export async function listConversations(db, userId) {
  const conversations = await db.Conversacion.findAll({
    where: { usuario_id: userId, estado: 'ACTIVA' },
    attributes: ['id', 'titulo', 'estado', 'createdAt', 'updatedAt'],
    order: [['updatedAt', 'DESC']],
    limit: 30,
    raw: true,
  });
  const currentConversations = [];
  for (const conversation of conversations) {
    if (!isTodayInCostaRica(conversation.updatedAt || conversation.createdAt)) {
      await db.Conversacion.update({ estado: 'CERRADA' }, { where: { id: conversation.id, usuario_id: userId, estado: 'ACTIVA' } });
      continue;
    }
    currentConversations.push(conversation);
  }
  return Promise.all(currentConversations.map(async (conversation) => {
    const lastMessage = await db.Mensaje.findOne({
      where: { conversacion_id: conversation.id },
      attributes: ['rol', 'contenido', 'createdAt'],
      order: [['createdAt', 'DESC']],
      raw: true,
    });
    return { ...conversation, lastMessage };
  }));
}

export async function getConversation(db, { conversationId, userId }) {
  const conversation = await db.Conversacion.findOne({ where: { id: conversationId, usuario_id: userId } });
  if (!conversation) return null;
  const messages = await db.Mensaje.findAll({
    where: { conversacion_id: conversation.id },
    attributes: ['id', 'rol', 'contenido', 'createdAt'],
    order: [['createdAt', 'ASC'], ['id', 'ASC']],
  });
  const proposals = messages.length ? await db.PropuestaVera.findAll({
    where: { mensaje_id: messages.map((message) => message.id), tipo: ['MOVIMIENTO', 'SERVICIO', 'ACCOUNT', 'DEBT', 'GOAL', 'BUDGET'] },
    attributes: ['id', 'mensaje_id', 'tipo', 'contenido_estructurado', 'estado', 'expira_en'],
    order: [['id', 'ASC']],
    raw: true,
  }) : [];
  const proposalsByMessage = new Map();
  for (const proposal of proposals) {
    let content = proposal.contenido_estructurado || {};
    if (typeof content === 'string') {
      try { content = JSON.parse(content); } catch { content = {}; }
    }
    const item = {
      id: proposal.id,
      type: ({ SERVICIO: 'service', ACCOUNT: 'account', DEBT: 'debt', GOAL: 'goal', BUDGET: 'budget' })[proposal.tipo] || 'movement',
      status: proposal.estado,
      expiresAt: proposal.expira_en,
      ...(content && typeof content === 'object' && !Array.isArray(content) ? content : {}),
    };
    const key = String(proposal.mensaje_id);
    proposalsByMessage.set(key, [...(proposalsByMessage.get(key) || []), item]);
  }
  const legacyEmailActivity = (content) => {
    if (!/^Analiza este aviso (?:de un remitente bancario|bancario)/i.test(content || '')) return null;
    const details = String(content).match(/Remitente:\s*(.*?)\.\s*Asunto:\s*(.*?)\.\s*Fecha de recepción:\s*(.*?)(?:\.\s*\[Documento adjunto|$)/s);
    return `Aviso bancario revisado por Vera${details ? `\nRemitente: ${details[1]}\nAsunto: ${details[2]}\nFecha: ${details[3]}` : ''}`;
  };
  return {
    conversation,
    messages: messages.map((message) => {
      const item = message.toJSON();
      const activity = item.rol === 'USUARIO' ? legacyEmailActivity(item.contenido) : null;
      if (activity) {
        item.rol = 'SISTEMA';
        item.contenido = activity;
      }
      const messageProposals = proposalsByMessage.get(String(message.id)) || [];
      return { ...item, proposal: messageProposals[0] || null, proposals: messageProposals };
    }),
  };
}

export async function sendConversationMessage(db, { userId, message, conversationId = null, attachment = null, emailSource = null, displayMessage = null, displayRole = null }) {
  const space = await db.EspacioFinanciero.findOne({
    where: { usuario_id: userId, activo: true },
    attributes: ['id'],
    order: [['id', 'ASC']],
  });
  if (!space) throw Object.assign(new Error('No tienes un espacio financiero activo para conversar con Vera.'), { status: 400 });

  let documentText = '';
  if (attachment) {
    const buffer = Buffer.from(attachment.contentBase64, 'base64');
    if (attachment.mimeType === 'application/pdf' && !buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
      throw Object.assign(new Error('El archivo no parece ser un PDF válido.'), { status: 400 });
    }
    try {
      documentText = (await extractText({ buffer, mimeType: attachment.mimeType, fileName: attachment.fileName })).replace(/\u0000/g, '').trim();
    } catch {
      throw Object.assign(new Error('No pude leer el documento. Verifica que no esté protegido y vuelve a intentarlo.'), { status: 422 });
    }
    if (!documentText) throw Object.assign(new Error('El documento no contiene texto que Vera pueda leer.'), { status: 422 });
  }

  let conversation;
  if (conversationId) {
    conversation = await db.Conversacion.findOne({
      where: { id: conversationId, usuario_id: userId, estado: 'ACTIVA' },
    });
    if (conversation && !isTodayInCostaRica(conversation.updatedAt || conversation.createdAt)) {
      await conversation.update({ estado: 'CERRADA' });
      conversation = null;
    }
    if (!conversation) {
      const ownedConversation = await db.Conversacion.findOne({ where: { id: conversationId, usuario_id: userId } });
      if (!ownedConversation || ownedConversation.estado === 'ACTIVA') {
        throw Object.assign(new Error('La conversación no existe o ya está cerrada.'), { status: 404 });
      }
    }
  }
  if (!conversation) {
    conversation = await db.Conversacion.create({
      usuario_id: userId,
      titulo: message.slice(0, 120),
      estado: 'ACTIVA',
    });
  }

  const previousMessages = await db.Mensaje.findAll({
    where: { conversacion_id: conversation.id },
    attributes: ['rol', 'contenido'],
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    limit: HISTORY_LIMIT,
    raw: true,
  });
  const history = previousMessages.filter((item) => item.rol !== 'SISTEMA').reverse()
    .map((item) => ({ role: item.rol, content: item.contenido }));
  const flowMessages = await db.Mensaje.findAll({
    where: { conversacion_id: conversation.id },
    attributes: ['rol', 'contenido'],
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    limit: 30,
    raw: true,
  });
  const flowHistory = flowMessages.filter((item) => item.rol !== 'SISTEMA').reverse()
    .map((item) => ({ role: item.rol, content: item.contenido }));
  const userMessage = await db.Mensaje.create({
    conversacion_id: conversation.id,
    rol: displayRole || 'USUARIO',
    contenido: displayMessage || (attachment ? `${message}\n\n[Documento adjunto: ${attachment.fileName}]` : message),
  });
  await conversation.update({ updatedAt: new Date() });

  const cancelFlow = CANCEL_FLOW.test(message);
  const serviceCreationIntent = isServiceRequest(message)
    || (hasPendingServiceFlow(flowHistory) && looksLikeServiceDetails(message, flowHistory));
  const entityCreationType = requestedCreationType(message, history);
  const serviceParsing = serviceCreationIntent ? parseServiceDetails(message) : null;
  const serviceDraft = serviceParsing && serviceParsing.missing.length === 0 ? serviceParsing.draft : null;
  let result;
  let supportCase = null;
  let navigation = null;
  if (cancelFlow && !attachment) {
    result = {
      answer: 'De acuerdo, dejamos ese registro por ahora. ¿En qué más puedo ayudarte?',
      sources: [], retrievedCount: 0, provider: 'flow-cancelled', model: null,
      agent: { id: 'commitments_guide', name: 'Guía de Verdia' }, needsSupport: false,
    };
  } else if (SUPPORT_REQUEST.test(message) && !attachment) {
    supportCase = await createSupportCase(db, {
      userId,
      asunto: `Solicitud desde Vera: ${message.slice(0, 140)}`,
      mensaje: message,
      origen: 'VERA',
    });
    result = {
      answer: `Creé una solicitud de soporte (#${supportCase.id}). Puedes continuar la conversación con el equipo desde la sección de soporte.`,
      sources: [],
      retrievedCount: 0,
      provider: 'support-case',
      model: null,
      agent: { id: 'support_coordinator', name: 'Asistente de soporte' },
      needsSupport: false,
    };
  } else if (/(?:registrar|agregar|anadir|crear|ingresar)\s+(?:una?\s+)?tarjeta/i.test(message) && !attachment) {
    navigation = { label: 'Ir a Tarjetas', to: '/tarjetas' };
    result = {
      answer: 'Claro. Para registrar una tarjeta, abre la sección Tarjetas y completa allí sus datos y diseño.',
      sources: [], retrievedCount: 0, provider: 'navigation', model: null,
      agent: { id: 'commitments_guide', name: 'Guía de Verdia' }, needsSupport: false,
    };
  } else if (serviceCreationIntent && !attachment) {
    const normalizedMessage = String(message || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const firstServiceRequest = /^\s*(?:(?:quiero|quisiera|me gustaria)\s+)?(?:agregar|crear|registrar|anadir|programar)\s+(?:un\s+)?servicio\s*[.!]?\s*$/i.test(normalizedMessage);
    result = {
      answer: serviceDraft
        ? 'Preparé el servicio con los datos que me diste. Revísalos antes de agregarlo.'
        : firstServiceRequest
          ? '¡Claro! Para poder agregar el nuevo servicio necesito algunos datos básicos:\n\n- **Categoría** del servicio (por ejemplo: agua, luz, internet, teléfono, etc.).\n- **Monto estimado** que sueles pagar.\n- **Moneda** (por ejemplo: CRC).\n- **Frecuencia** de pago (mensual, bimestral, etc.).\n- **Fecha de vencimiento** (día del mes).\n- **Días de recordatorio** antes del vencimiento (cuántos días antes deseas recibir la notificación).\n\nCon esa información podré registrar el servicio en tus registros. ¡Avísame los datos y lo añadimos!'
          : `No logré identificar ${serviceParsing?.missing.join(', ') || 'los datos del servicio'}. Puedes responder, por ejemplo: **teléfono, ₡7 500, CRC, mensual, día 15 y recordatorio 3 días antes**.`,
      sources: [], retrievedCount: 0, provider: 'service-draft', model: null,
      agent: { id: 'commitments_guide', name: 'Orientador de servicios' }, needsSupport: false,
    };
  } else if (entityCreationType && !attachment) {
    result = await answerWithRag({ query: message, spaceId: space.id, database: db, history, structuredActionType: entityCreationType });
  } else {
    result = await answerWithRag({
      query: message,
      spaceId: space.id,
      database: db,
      history,
      ...(attachment ? { agentId: 'document_finance_ingestor', documentText } : {}),
    });
  }

  let answer = result.answer;
  const veraMessage = await db.Mensaje.create({
    conversacion_id: conversation.id,
    rol: 'VERA',
    contenido: answer,
  });
  await conversation.update({ updatedAt: new Date() });
  if (cancelFlow && !attachment) await conversation.update({ estado: 'CERRADA' });
  const emailTransferSignal = emailSource
    ? extractEmailTransferSignal(result.movementDraft, documentText)
    : null;
  let emailSourceRow = null;
  if (emailSource?.idempotencyKey) {
    const metadata = {
      provider: emailSource.provider,
      sender: emailSource.sender,
      subject: emailSource.subject || '(Sin asunto)',
      receivedAt: emailSource.receivedAt || null,
      ...(emailTransferSignal ? { transferSignal: emailTransferSignal } : {}),
    };
    emailSourceRow = await db.FuenteMensaje.create({
      usuario_id: userId,
      mensaje_id: veraMessage.id,
      tipo: 'EMAIL',
      referencia: emailSource.subject || '(Sin asunto)',
      clave_idempotencia: emailSource.idempotencyKey,
      metadatos: metadata,
    });
  }
  let proposal = serviceDraft && !attachment
    ? await createServiceProposal(db, { draft: serviceDraft, messageId: veraMessage.id })
    : null;
  if (!proposal && result.actionDraft?.type === entityCreationType && !attachment) {
    proposal = await createEntityProposal(db, { draft: result.actionDraft, messageId: veraMessage.id });
  }
  if (!proposal) proposal = emailTransferSignal && emailSourceRow
    ? await createPairedEmailTransferProposal(db, {
      userId,
      currentSourceId: emailSourceRow.id,
      messageId: veraMessage.id,
      signal: emailTransferSignal,
      source: {
        provider: emailSource.provider,
        sender: emailSource.sender,
        subject: emailSource.subject || '(Sin asunto)',
        receivedAt: emailSource.receivedAt || null,
        metadata: emailSourceRow.metadatos,
      },
    })
    : null;
  if (!proposal) proposal = result.agent?.id === 'transaction_classifier'
    ? await createMovementProposal(db, { message, messageId: veraMessage.id, spaceId: space.id })
    : result.agent?.id === 'document_finance_ingestor' && result.movementDraft && result.movementDraft.kind !== 'transfer'
      ? await createDocumentMovementProposal(db, {
        movementDraft: result.movementDraft,
        messageId: veraMessage.id,
        spaceId: space.id,
        evidenceText: documentText,
        source: emailSource ? {
          type: 'email', provider: emailSource.provider, sender: emailSource.sender,
          subject: emailSource.subject || '(Sin asunto)', receivedAt: emailSource.receivedAt || null,
        } : attachment ? { type: 'document', name: attachment.fileName } : null,
      })
      : null;
  let documentProposals = proposal ? [proposal] : [];
  if (!proposal && result.agent?.id === 'document_finance_ingestor' && Array.isArray(result.movementDrafts) && result.movementDrafts.length) {
    for (const movementDraft of result.movementDrafts.slice(0, 150)) {
      const created = await createDocumentMovementProposal(db, {
        movementDraft,
        messageId: veraMessage.id,
        spaceId: space.id,
        evidenceText: documentText,
        source: attachment ? { type: 'document', name: attachment.fileName } : null,
      });
      if (created) documentProposals.push(created);
    }
  }
  if (!proposal && documentProposals.length === 1) proposal = documentProposals[0];
  if (emailSourceRow && emailTransferSignal?.signalType === 'movement' && proposal && proposal.kind !== 'transfer') {
    const metadata = typeof emailSourceRow.metadatos === 'string'
      ? (() => { try { return JSON.parse(emailSourceRow.metadatos); } catch { return {}; } })()
      : emailSourceRow.metadatos || {};
    await emailSourceRow.update({
      metadatos: {
        ...metadata,
        transferSignal: { ...emailTransferSignal, proposalId: proposal.id },
      },
    });
  }
  let proposalOptions = null;
  if (documentProposals.length > 1) {
    answer = `Revisé el documento y preparé ${documentProposals.length} propuestas de movimiento. Cada una necesita tu revisión y confirmación; puedes corregir el tipo, la cuenta, la categoría o la fecha antes de agregarla.`;
    await veraMessage.update({ contenido: answer });
    proposalOptions = await getMovementProposalOptions(db, space.id);
  } else if (proposal) {
    answer = proposal.type && proposal.type !== 'movement'
      ? 'Preparé el servicio con los datos que me diste. Revísalos y confirma para agregarlo a Verdia.'
      : proposal.kind === 'transfer'
      ? 'Emparejé los dos avisos como una posible transferencia entre cuentas. Elige las cuentas de origen y destino y confirma para registrarla una sola vez.'
      : result.agent?.id === 'document_finance_ingestor'
      ? `Identifiqué un posible ${proposal.kind === 'income' ? 'ingreso' : 'gasto'} en el documento y preparé un borrador. Revisa los datos y confirma para registrarlo; todavía no afecta tu saldo.`
      : `Preparé un borrador de ${proposal.kind === 'income' ? 'ingreso' : 'gasto'}. Revisa los datos y confirma para registrarlo; todavía no afecta tu saldo.`;
    await veraMessage.update({ contenido: answer });
    proposalOptions = await getMovementProposalOptions(db, space.id);
  } else if (emailTransferSignal) {
    answer = 'Este aviso parece indicar una transferencia entre cuentas. Lo guardaré para compararlo con el aviso de la otra cuenta; cuando coincidan, te pediré confirmar ambas cuentas antes de registrarla.';
    await veraMessage.update({ contenido: answer });
  } else if (emailSource) {
    answer = 'Revisé el aviso, pero no preparé un movimiento porque no pude verificar con suficiente claridad una sola transacción, su monto, moneda y fecha. Puedes revisar el correo y registrar el movimiento manualmente si corresponde.';
    await veraMessage.update({ contenido: answer });
  }
  if (result.sources?.length) {
    await db.FuenteMensaje.bulkCreate(result.sources.map((source) => ({
      mensaje_id: veraMessage.id,
      documento_version_id: source.documentVersionId || null,
      tipo: 'RAG',
      referencia: source.title || null,
      confianza: source.score == null ? null : Math.max(0, Math.min(1, Number(source.score))),
      metadatos: { uri: source.uri || null, fragmentId: source.id },
    })));
  }

  await conversation.update({ updatedAt: new Date() });
  return {
    conversationId: conversation.id,
    conversationClosed: Boolean(cancelFlow && !attachment),
    userMessage: { id: userMessage.id, role: userMessage.rol, content: userMessage.contenido },
    message: { id: veraMessage.id, role: 'VERA', content: answer },
    agent: result.agent,
    sources: result.sources,
    provider: result.provider,
    model: result.model,
    needsSupport: result.needsSupport,
    supportCase: supportCase ? { id: supportCase.id, status: supportCase.estado } : null,
    proposal: documentProposals[0] || null,
    proposals: documentProposals,
    proposalOptions,
    navigation,
  };
}
