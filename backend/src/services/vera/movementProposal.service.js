import { Op } from 'sequelize';
import { isFutureSystemDate } from '../../utils/financeCalculations.js';

const expenseIntent = /\b(gast[eé]|compr[eé]|pagu[eé]|consum[ií])\b/i;
const incomeIntent = /\b(recib[ií]|gan[eé]|ingres[eé]|me pagaron|me depositaron|vend[ií]|alquil[eé]|me reembolsaron)\b/i;
const DEFAULT_INCOME_CATEGORIES = [
  ['Salario', '#5876A8'], ['Freelance', '#8068B8'], ['Bonificaciones', '#5876A8'],
  ['Comisiones', '#5B9BD5'], ['Inversiones', '#3E9B8F'], ['Alquileres', '#8068B8'],
  ['Ventas', '#E28A3B'], ['Reembolsos', '#8FAF9A'], ['Otros ingresos', '#3E9B8F'],
];
const DEFAULT_EXPENSE_CATEGORIES = [
  ['Alimentación', '#D96845'], ['Servicios', '#D49A24'], ['Transporte', '#7658C7'],
  ['Entretenimiento', '#D9788E'], ['Salud', '#4F8FC4'], ['Hogar', '#B87945'],
  ['Viajes', '#E28A3B'], ['Tecnología', '#5876C9'], ['Educación', '#A65BB8'],
  ['Emergencias', '#D45C5C'], ['Préstamos', '#9A6247'], ['Tarjetas', '#5B7895'],
  ['Vivienda', '#8068B8'], ['Otros', '#7A7D85'],
];

async function ensureIncomeCategories(db, spaceId) {
  for (const [nombre, color] of DEFAULT_INCOME_CATEGORIES) {
    await db.Categoria.findOrCreate({
      where: { espacio_financiero_id: spaceId, nombre, tipo: 'INGRESO' },
      defaults: { sistema: false, activa: true, color, icono: null },
    });
  }
}

async function ensureExpenseCategories(db, spaceId) {
  const existing = await db.Categoria.findAll({
    where: { espacio_financiero_id: spaceId, tipo: 'GASTO' },
    attributes: ['nombre'],
    raw: true,
  });
  const existingNames = new Set(existing.map((category) => category.nombre));
  for (const [nombre, color] of DEFAULT_EXPENSE_CATEGORIES) {
    if (existingNames.has(nombre)) continue;
    await db.Categoria.findOrCreate({
      where: { espacio_financiero_id: spaceId, nombre, tipo: 'GASTO' },
      defaults: { sistema: false, activa: true, color, icono: null },
    });
  }
}

function localDate(date = new Date(), offset = 0) {
  const local = new Date(date);
  local.setDate(local.getDate() + offset);
  return `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
}

function parseAmount(text) {
  const match = text.match(/(?:₡|\$|\bCRC\b|\bUSD\b)?\s*((?:\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,]\d{1,2})?)/i);
  if (!match) return null;
  const raw = match[1];
  const separators = [...raw.matchAll(/[.,]/g)].map((item) => item.index);
  if (!separators.length) return Number(raw);
  const lastIndex = separators[separators.length - 1];
  const digitsAfter = raw.length - lastIndex - 1;
  const useDecimal = digitsAfter > 0 && digitsAfter <= 2;
  const normalized = useDecimal
    ? `${raw.slice(0, lastIndex).replace(/[.,]/g, '')}.${raw.slice(lastIndex + 1)}`
    : raw.replace(/[.,]/g, '');
  const amount = Number(normalized);
  return Number.isFinite(amount) && amount > 0 && amount <= 1_000_000_000_000 ? amount : null;
}

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function findCategory(message, categories, kind) {
  const categoryType = kind === 'income' ? 'INGRESO' : 'GASTO';
  const candidates = categories.filter((category) => category.tipo === categoryType);
  const text = normalize(message);
  const exact = candidates
    .filter((category) => text.includes(normalize(category.nombre)))
    .sort((left, right) => right.nombre.length - left.nombre.length)[0];
  if (exact) return exact;

  const aliases = {
    alimentacion: ['comida', 'alimentos', 'supermercado', 'super'],
    transporte: ['uber', 'taxi', 'bus', 'gasolina', 'combustible'],
    servicios: ['recibo', 'electricidad', 'agua', 'internet', 'telefono'],
    entretenimiento: ['cine', 'juego', 'juegos'],
    salario: ['salario', 'sueldo', 'planilla'],
    bonificaciones: ['bono', 'bonificacion', 'bonificaciones'],
    comisiones: ['comision', 'comisiones'],
    inversiones: ['inversion', 'inversiones', 'dividendo', 'intereses'],
    alquileres: ['alquiler', 'renta'],
    ventas: ['venta', 'ventas'],
    reembolsos: ['reembolso', 'devolucion'],
    salud: ['farmacia', 'medicina', 'doctor'],
  };
  return candidates.find((category) => (aliases[normalize(category.nombre)] || [])
    .some((alias) => text.includes(alias))) || null;
}

function parseDraft(message, categories) {
  const explicitAction = /\b(registra|registrar|anota|anotar|agrega|agregar|crear movimiento)\b/i.test(message);
  if (!explicitAction && (/\?/.test(message) || /\b(cu[aá]nto|cu[aá]l|en qu[eé])\b/i.test(message))) return null;
  const kind = expenseIntent.test(message) || (explicitAction && /\b(gasto|compra|pago)\b/i.test(message))
    ? 'expense'
    : incomeIntent.test(message) || (explicitAction && /\b(ingreso|salario|sueldo)\b/i.test(message))
      ? 'income'
      : null;
  if (!kind) return null;
  const amount = parseAmount(message);
  if (!amount) return null;

  const currency = /\bUSD\b|\bd[oó]lares?\b|\$/i.test(message) ? 'USD' : 'CRC';
  const category = findCategory(message, categories, kind);
  const merchantMatch = message.match(/\b(?:en|por)\s+([^,.!?]+)/i);
  const merchantCandidate = merchantMatch?.[1]?.trim().slice(0, 120) || null;
  const genericPlace = /^(comida|alimentos?|supermercado|super|transporte|servicios?|salud|hogar|entretenimiento)$/i;
  const merchant = merchantCandidate && !genericPlace.test(merchantCandidate) ? merchantCandidate : null;
  const dateMatch = message.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  const date = dateMatch?.[1] || localDate(new Date(), /\bayer\b/i.test(message) ? -1 : 0);

  return {
    kind,
    amount,
    currency,
    date,
    description: merchant || category?.nombre || (kind === 'income' ? 'Ingreso' : 'Gasto'),
    merchant,
    categoryId: category?.id || null,
    categoryName: category?.nombre || null,
  };
}

function normalizedAmount(value) {
  const raw = String(value).replace(/\s/g, '');
  const separators = [...raw.matchAll(/[.,]/g)].map((item) => item.index);
  if (!separators.length) return Number(raw);
  const lastIndex = separators[separators.length - 1];
  const digitsAfter = raw.length - lastIndex - 1;
  const hasDecimal = digitsAfter > 0 && digitsAfter <= 2;
  return Number(hasDecimal
    ? `${raw.slice(0, lastIndex).replace(/[.,]/g, '')}.${raw.slice(lastIndex + 1)}`
    : raw.replace(/[.,]/g, ''));
}

function emailEvidenceSupports(amount, currency, text) {
  const candidates = /(?:(₡|\$|\bCRC\b|\bUSD\b)\s*)?(\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)/gi;
  let match;
  while ((match = candidates.exec(text)) !== null) {
    if (Math.abs(normalizedAmount(match[2]) - amount) > 0.009) continue;
    const context = text.slice(Math.max(0, match.index - 24), Math.min(text.length, candidates.lastIndex + 24));
    const marker = `${match[1] || ''} ${context}`.toLowerCase();
    const supportsCurrency = currency === 'CRC'
      ? /₡|\bcrc\b|col[oó]n(?:es)?/.test(marker) && !/\$|\busd\b|d[oó]lar(?:es)?/.test(marker)
      : /\$|\busd\b|d[oó]lar(?:es)?/.test(marker) && !/₡|\bcrc\b|col[oó]n(?:es)?/.test(marker);
    if (supportsCurrency) return true;
  }
  return false;
}

function normalizeAccountHint(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function extractEmailTransferSignal(movementDraft, evidenceText = '') {
  if (!movementDraft || !['transfer', 'income', 'expense'].includes(movementDraft.kind)) return null;
  const isMovementPair = movementDraft.kind !== 'transfer';
  const direction = isMovementPair
    ? movementDraft.kind === 'expense' ? 'outgoing' : 'incoming'
    : movementDraft.direction;
  const amount = Number(movementDraft.amount);
  const currency = movementDraft.currency;
  const date = String(movementDraft.date || '');
  const confidence = Number(movementDraft.confidence);
  const accountHint = typeof movementDraft.accountHint === 'string' ? movementDraft.accountHint.trim().slice(0, 100) : '';
  const matchHint = String(accountHint || (isMovementPair ? movementDraft.description || movementDraft.merchant : '') || '').trim().slice(0, 100);
  const normalizedText = normalizeAccountHint(evidenceText);
  const normalizedHint = normalizeAccountHint(matchHint);
  const parsedDate = new Date(`${date}T12:00:00Z`);
  const clearTransfer = /\btransfer(?:encia)?s?\b|\btraspas(?:o|ar)\b|\btraslado entre cuentas\b/i.test(evidenceText);
  const pairedMovementClue = /\btransfer(?:encia)?s?\b|\btraspas(?:o|ar)\b|\btraslado entre cuentas\b|\brecarg(?:a|ar|o|ado|ada)\b|\bdep[oó]sit(?:o|ar)\b/i.test(evidenceText);
  if (!['incoming', 'outgoing'].includes(direction)
    || !Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000_000
    || !['CRC', 'USD'].includes(currency)
    || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date
    || isFutureSystemDate(date)
    || !Number.isFinite(confidence) || confidence < (isMovementPair ? 0.85 : 0.9) || confidence > 1
    || !matchHint || !normalizedText.includes(normalizedHint)
    || !(isMovementPair ? pairedMovementClue : clearTransfer)
    || !emailEvidenceSupports(amount, currency, evidenceText)) return null;
  return { direction, amount, currency, date, confidence, accountHint, matchHint, ...(isMovementPair ? { signalType: 'movement' } : {}) };
}

function jsonValue(value) {
  if (typeof value !== 'string') return value || {};
  try { return JSON.parse(value); } catch { return {}; }
}

function transferSignalsMatch(first, second) {
  if (!first || !second || first.direction === second.direction
    || first.currency !== second.currency
    || Math.round(Number(first.amount) * 100) !== Math.round(Number(second.amount) * 100)
    || normalizeAccountHint(first.matchHint || first.accountHint) === normalizeAccountHint(second.matchHint || second.accountHint)) return false;
  const firstDate = new Date(`${first.date}T00:00:00Z`).getTime();
  const secondDate = new Date(`${second.date}T00:00:00Z`).getTime();
  return Number.isFinite(firstDate) && Number.isFinite(secondDate)
    && Math.abs(firstDate - secondDate) <= 24 * 60 * 60 * 1000;
}

export async function createPairedEmailTransferProposal(db, { userId, currentSourceId, messageId, signal, source }) {
  const since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  return db.sequelize.transaction(async (transaction) => {
    const recentSources = await db.FuenteMensaje.findAll({
      where: { usuario_id: userId, tipo: 'EMAIL', createdAt: { [Op.gte]: since } },
      order: [['id', 'ASC']],
      lock: transaction.LOCK.UPDATE,
      transaction,
    });
    const matchingSources = recentSources.filter((row) => {
      if (String(row.id) === String(currentSourceId)) return false;
      const metadata = jsonValue(row.metadatos);
      const priorSignal = metadata.transferSignal;
      return !priorSignal?.matchedProposalId && transferSignalsMatch(priorSignal, signal);
    });
    const candidates = [];
    for (const row of matchingSources) {
      const metadata = jsonValue(row.metadatos);
      const priorSignal = metadata.transferSignal;
      const pendingProposal = priorSignal.signalType === 'movement' && priorSignal.proposalId
        ? await db.PropuestaVera.findOne({
          where: { id: priorSignal.proposalId, tipo: 'MOVIMIENTO', estado: 'PENDIENTE' },
          transaction,
          lock: transaction.LOCK.UPDATE,
        })
        : null;
      if (priorSignal.signalType === 'movement' && !pendingProposal) continue;
      candidates.push({ row, pendingProposal });
    }
    if (candidates.length !== 1) return null;

    const { row: prior, pendingProposal } = candidates[0];
    const priorMetadata = jsonValue(prior.metadatos);
    const currentMetadata = jsonValue(source.metadata);
    const priorSignal = priorMetadata.transferSignal;
    const outgoing = signal.direction === 'outgoing' ? signal : priorSignal;
    const incoming = signal.direction === 'incoming' ? signal : priorSignal;
    const priorDetails = {
      provider: priorMetadata.provider,
      sender: priorMetadata.sender,
      subject: priorMetadata.subject,
      receivedAt: priorMetadata.receivedAt,
      accountHint: priorSignal.accountHint,
    };
    const currentDetails = {
      provider: source.provider,
      sender: source.sender,
      subject: source.subject || '(Sin asunto)',
      receivedAt: source.receivedAt || null,
      accountHint: signal.accountHint,
    };
    const transferDraft = {
      kind: 'transfer',
      amount: signal.amount,
      currency: signal.currency,
      date: signal.date,
      description: 'Transferencia entre tus cuentas',
      transfer: {
        originAccountHint: outgoing.accountHint,
        destinationAccountHint: incoming.accountHint,
      },
      source: { type: 'email_transfer', emails: [priorDetails, currentDetails] },
    };
    const proposal = pendingProposal
      ? await pendingProposal.update({
        contenido_estructurado: transferDraft,
        confianza: Math.min(Number(signal.confidence), Number(priorSignal.confidence)),
      }, { transaction })
      : await db.PropuestaVera.create({
        mensaje_id: messageId,
        tipo: 'MOVIMIENTO',
        contenido_estructurado: transferDraft,
        confianza: Math.min(Number(signal.confidence), Number(priorSignal.confidence)),
        estado: 'PENDIENTE',
        expira_en: new Date(Date.now() + 24 * 60 * 60 * 1000),
        version_modelo: 'groq-email-transfer-v1',
      }, { transaction });
    if (pendingProposal) {
      await db.Mensaje.update({
        contenido: 'Vera identificó una posible transferencia junto con otro aviso bancario. Selecciona las cuentas de origen y destino y confirma para registrarla.',
      }, { where: { id: prior.mensaje_id }, transaction });
    }

    await prior.update({ metadatos: { ...priorMetadata, transferSignal: { ...priorSignal, matchedProposalId: proposal.id } } }, { transaction });
    await db.FuenteMensaje.update({
      metadatos: { ...currentMetadata, transferSignal: { ...signal, matchedProposalId: proposal.id } },
    }, { where: { id: currentSourceId }, transaction });
    return {
      id: proposal.id,
      status: proposal.estado,
      kind: 'transfer',
      amount: signal.amount,
      currency: signal.currency,
      date: signal.date,
      description: 'Transferencia entre tus cuentas',
      transfer: { originAccountHint: outgoing.accountHint, destinationAccountHint: incoming.accountHint },
      source: { type: 'email_transfer', emails: [priorDetails, currentDetails] },
    };
  });
}

async function persistMovementProposal(db, { draft, messageId, confidence = 0.7, version = 'rules-v1' }) {
  if (isFutureSystemDate(draft?.date)) return null;
  const proposal = await db.PropuestaVera.create({
    mensaje_id: messageId,
    tipo: 'MOVIMIENTO',
    contenido_estructurado: draft,
    confianza: confidence,
    estado: 'PENDIENTE',
    expira_en: new Date(Date.now() + 24 * 60 * 60 * 1000),
    version_modelo: version,
  });
  return { id: proposal.id, status: proposal.estado, ...draft };
}

export async function createMovementProposal(db, { message, messageId, spaceId }) {
  if (incomeIntent.test(message)) await ensureIncomeCategories(db, spaceId);
  else if (expenseIntent.test(message)) await ensureExpenseCategories(db, spaceId);
  const categories = await db.Categoria.findAll({
    where: { espacio_financiero_id: spaceId, activa: true },
    attributes: ['id', 'nombre', 'tipo'],
    raw: true,
  });
  const draft = parseDraft(message, categories);
  if (!draft) return null;
  return persistMovementProposal(db, {
    draft,
    messageId,
    confidence: draft.categoryId ? 0.9 : 0.7,
    version: 'rules-v1',
  });
}

export async function createServiceProposal(db, { draft, messageId }) {
  const amount = Number(draft?.amount);
  const day = Number(draft?.dueDay);
  const validCategory = ['electricity', 'water', 'internet', 'phone', 'tv', 'other'].includes(draft?.category);
  if (!validCategory || !Number.isFinite(amount) || amount <= 0 || !['CRC', 'USD'].includes(draft.currency)
    || !['monthly', 'bimonthly', 'weekly', 'yearly'].includes(draft.frequency)
    || !Number.isInteger(day) || day < 1 || day > 31
    || !Number.isInteger(Number(draft.reminderDays)) || Number(draft.reminderDays) < 0 || Number(draft.reminderDays) > 30) return null;
  const now = new Date();
  const due = new Date(now.getFullYear(), now.getMonth(), Math.min(day, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()), 12);
  if (due < new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0)) {
    const step = draft.frequency === 'bimonthly' ? 2 : draft.frequency === 'yearly' ? 12 : 1;
    due.setMonth(due.getMonth() + step);
    due.setDate(Math.min(day, new Date(due.getFullYear(), due.getMonth() + 1, 0).getDate()));
  }
  const categoryNames = { electricity: 'Electricidad', water: 'Agua', internet: 'Internet', phone: 'Telefonía', tv: 'Cable / TV', other: 'Otros' };
  const serviceDraft = {
    name: String(draft.name || categoryNames[draft.category]).slice(0, 255),
    provider: draft.provider ? String(draft.provider).slice(0, 255) : null,
    category: draft.category,
    amount,
    currency: draft.currency,
    frequency: draft.frequency,
    dueDate: due.toISOString().slice(0, 10),
    dueDay: day,
    reminderDays: Number(draft.reminderDays),
  };
  const proposal = await db.PropuestaVera.create({
    mensaje_id: messageId,
    tipo: 'SERVICIO',
    contenido_estructurado: serviceDraft,
    confianza: 1,
    estado: 'PENDIENTE',
    expira_en: new Date(Date.now() + 24 * 60 * 60 * 1000),
    version_modelo: 'service-draft-rules-v1',
  });
  return { id: proposal.id, status: proposal.estado, type: 'service', ...serviceDraft };
}

const ENTITY_PROPOSAL_TYPES = new Set(['account', 'debt', 'goal', 'budget']);

export async function createEntityProposal(db, { draft, messageId }) {
  if (!draft || !ENTITY_PROPOSAL_TYPES.has(draft.type)) return null;
  const currency = ['CRC', 'USD'].includes(draft.currency) ? draft.currency : null;
  const amount = Number(draft.initialBalance ?? draft.total ?? draft.target ?? draft.limit);
  if (!currency || !Number.isFinite(amount) || amount < 0) return null;
  if (draft.type === 'account' && (!String(draft.name || '').trim() || !['bank', 'cash', 'savings', 'other'].includes(draft.accountType))) return null;
  if (draft.type === 'debt' && (!String(draft.title || '').trim() || !['owed', 'receivable'].includes(draft.direction) || amount <= 0)) return null;
  if (draft.type === 'goal' && (!String(draft.title || '').trim() || !String(draft.category || '').trim() || amount <= 0)) return null;
  if (draft.type === 'budget' && (!String(draft.category || '').trim() || amount <= 0
    || (draft.period != null && !/^\d{4}-(0[1-9]|1[0-2])$/.test(draft.period)))) return null;

  const normalized = { ...draft, currency };
  if (draft.type === 'debt') {
    normalized.remaining = Number.isFinite(Number(draft.remaining)) ? Number(draft.remaining) : amount;
    if (normalized.remaining < 0 || normalized.remaining > amount) return null;
  }
  if (draft.type === 'budget') {
    normalized.period = /^\d{4}-(0[1-9]|1[0-2])$/.test(draft.period) ? draft.period : new Date().toISOString().slice(0, 7);
  }
  if (draft.type === 'budget') normalized.budgetType = draft.budgetType === 'TEMPORAL' ? 'TEMPORAL' : 'FIJO';
  const proposal = await db.PropuestaVera.create({
    mensaje_id: messageId,
    tipo: draft.type.toUpperCase(),
    contenido_estructurado: normalized,
    confianza: 1,
    estado: 'PENDIENTE',
    expira_en: new Date(Date.now() + 24 * 60 * 60 * 1000),
    version_modelo: 'groq-entity-draft-v1',
  });
  return { id: proposal.id, status: proposal.estado, type: draft.type, ...normalized };
}

export async function confirmEntityProposal(db, { proposalId, userId, accountId = null }) {
  const result = await db.sequelize.transaction(async (transaction) => {
    const proposal = await db.PropuestaVera.findOne({
      where: { id: proposalId, tipo: { [Op.in]: [...ENTITY_PROPOSAL_TYPES].map((type) => type.toUpperCase()) } },
      include: [{ model: db.Mensaje, required: true, include: [{ model: db.Conversacion, required: true, where: { usuario_id: userId } }] }],
      transaction,
      lock: { level: transaction.LOCK.UPDATE, of: db.PropuestaVera },
    });
    if (!proposal) throw Object.assign(new Error('La propuesta no existe.'), { status: 404 });
    if (proposal.estado !== 'PENDIENTE') throw Object.assign(new Error('La propuesta ya fue resuelta.'), { status: 409 });
    if (proposal.expira_en && proposal.expira_en < new Date()) {
      await proposal.update({ estado: 'EXPIRADA' }, { transaction });
      return { expired: true };
    }
    const space = await db.EspacioFinanciero.findOne({ where: { usuario_id: userId, activo: true }, attributes: ['id'], transaction });
    if (!space) throw Object.assign(new Error('No tienes un espacio financiero activo.'), { status: 400 });
    const draft = typeof proposal.contenido_estructurado === 'string' ? JSON.parse(proposal.contenido_estructurado) : proposal.contenido_estructurado;
    let record;
    if (draft.type === 'account') {
      const accountType = { bank: 'BANCO', cash: 'EFECTIVO', savings: 'AHORRO', other: 'OTRO' }[draft.accountType];
      record = await db.Cuenta.create({
        espacio_financiero_id: space.id, clave_local: `vera-proposal-${proposal.id}`,
        nombre: String(draft.name).trim().slice(0, 120), tipo: accountType,
        institucion: draft.institution || null, moneda: draft.currency,
        saldo_inicial: Number(draft.initialBalance), fecha_apertura: new Date().toISOString().slice(0, 10), activa: true,
      }, { transaction });
    } else if (draft.type === 'debt') {
      const total = Number(draft.total);
      const remaining = Number(draft.remaining ?? total);
      if (remaining < 0 || remaining > total) throw Object.assign(new Error('El saldo pendiente debe estar entre cero y el monto total.'), { status: 400 });
      record = await db.Deuda.create({
        espacio_financiero_id: space.id, clave_local: `vera-proposal-${proposal.id}`,
        tipo: draft.direction === 'receivable' ? 'POR_COBRAR' : 'POR_PAGAR',
        nombre: String(draft.title).trim().slice(0, 160), tercero_alias: draft.counterparty || null,
        categoria_nombre: 'Préstamos', detalle: draft.detail || null, monto_original: total,
        moneda: draft.currency, saldo_actual: remaining, saldo_inicial: remaining,
        fecha_inicio: new Date().toISOString().slice(0, 10), estado: remaining <= 0 ? 'PAGADA' : 'ACTIVA',
      }, { transaction });
    } else if (draft.type === 'goal') {
      const targetDate = draft.targetDate || null;
      const parsedTargetDate = targetDate ? new Date(`${targetDate}T00:00:00.000Z`) : null;
      if (targetDate && (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate) || Number.isNaN(parsedTargetDate.valueOf()) || parsedTargetDate.toISOString().slice(0, 10) !== targetDate)) {
        throw Object.assign(new Error('La fecha objetivo no es válida.'), { status: 400 });
      }
      const account = accountId ? await db.Cuenta.findOne({ where: { id: accountId, espacio_financiero_id: space.id, activa: true }, transaction }) : null;
      if (!account) throw Object.assign(new Error('Selecciona una cuenta activa para guardar el dinero de la meta.'), { status: 400 });
      if (account.moneda !== draft.currency) throw Object.assign(new Error('La cuenta debe usar la misma moneda que la meta.'), { status: 400 });
      record = await db.Meta.create({
        espacio_financiero_id: space.id, clave_local: `vera-proposal-${proposal.id}`,
        nombre: String(draft.title).trim().slice(0, 160), categoria_nombre: String(draft.category).trim().slice(0, 100),
        descripcion: draft.description || null, monto_objetivo: Number(draft.target), monto_actual: 0,
        monto_inicial: 0, moneda: draft.currency, fecha_objetivo: targetDate,
        estado: 'ACTIVA', cuenta_id: account.id, datos_adicionales: { source: 'vera-chat' },
      }, { transaction });
    } else {
      const [year, month] = draft.period.split('-').map(Number);
      const start = `${draft.period}-01`;
      const endDate = new Date(Date.UTC(year, month, 0));
      const end = endDate.toISOString().slice(0, 10);
      const [category] = await db.Categoria.findOrCreate({
        where: { espacio_financiero_id: space.id, nombre: String(draft.category).trim().slice(0, 100), tipo: 'GASTO' },
        defaults: { sistema: false, activa: true, color: '#7A7D85' }, transaction,
      });
      record = await db.Presupuesto.create({
        espacio_financiero_id: space.id, categoria_id: category.id,
        categoria_nombre: category.nombre, clave_local: `vera-proposal-${proposal.id}`,
        periodo_clave: draft.period, tipo_presupuesto: draft.budgetType || 'FIJO',
        periodo_inicio: start, periodo_fin: end, monto_limite: Number(draft.limit), moneda: draft.currency,
        umbral_alerta_1: 80, umbral_alerta_2: 100, activo: true, ajustes: [], datos_adicionales: { source: 'vera-chat' },
      }, { transaction });
    }
    await proposal.update({ estado: 'CONFIRMADA', confirmada_por_usuario_id: userId, confirmada_at: new Date() }, { transaction });
    return { proposalId: proposal.id, entity: draft.type, record };
  });
  if (result.expired) throw Object.assign(new Error('La propuesta venció. Pídele a Vera que prepare una nueva.'), { status: 409 });
  return result;
}

export async function confirmServiceProposal(db, { proposalId, userId }) {
  const result = await db.sequelize.transaction(async (transaction) => {
    const proposal = await db.PropuestaVera.findOne({
      where: { id: proposalId, tipo: 'SERVICIO' },
      include: [{ model: db.Mensaje, required: true, include: [{ model: db.Conversacion, required: true, where: { usuario_id: userId } }] }],
      transaction,
      lock: { level: transaction.LOCK.UPDATE, of: db.PropuestaVera },
    });
    if (!proposal) throw Object.assign(new Error('La propuesta no existe.'), { status: 404 });
    if (proposal.estado !== 'PENDIENTE') throw Object.assign(new Error('La propuesta ya fue resuelta.'), { status: 409 });
    if (proposal.expira_en && proposal.expira_en < new Date()) {
      await proposal.update({ estado: 'EXPIRADA' }, { transaction });
      return { expired: true };
    }
    const space = await db.EspacioFinanciero.findOne({ where: { usuario_id: userId, activo: true }, attributes: ['id'], transaction });
    if (!space) throw Object.assign(new Error('No tienes un espacio financiero activo.'), { status: 400 });
    const draft = typeof proposal.contenido_estructurado === 'string' ? JSON.parse(proposal.contenido_estructurado) : proposal.contenido_estructurado;
    const service = await db.Servicio.create({
      espacio_financiero_id: space.id,
      clave_local: `vera-service-${proposal.id}`,
      nombre: draft.name,
      proveedor: draft.provider || null,
      categoria: draft.category,
      monto_estimado: draft.amount,
      moneda: draft.currency,
      frecuencia: draft.frequency,
      fecha_vencimiento: draft.dueDate,
      dias_recordatorio: draft.reminderDays,
      activa: true,
      datos_adicionales: { proposalId: proposal.id, source: 'vera-chat' },
    }, { transaction });
    await proposal.update({ estado: 'CONFIRMADA', confirmada_por_usuario_id: userId, confirmada_at: new Date() }, { transaction });
    return { proposalId: proposal.id, service };
  });
  if (result.expired) throw Object.assign(new Error('La propuesta venció. Pídele a Vera que prepare una nueva.'), { status: 409 });
  return result;
}

export async function createDocumentMovementProposal(db, { movementDraft, messageId, spaceId, source = null, evidenceText = '' }) {
  if (!movementDraft || typeof movementDraft !== 'object') return null;
  const kind = movementDraft.kind === 'income' || movementDraft.kind === 'expense' ? movementDraft.kind : null;
  const amount = Number(movementDraft.amount);
  const currency = movementDraft.currency;
  const date = String(movementDraft.date || '');
  const confidence = Number(movementDraft.confidence);
  const parsedDate = new Date(`${date}T12:00:00Z`);
  if (!kind || !Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000_000
    || !['CRC', 'USD'].includes(currency)
    || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date
    || !Number.isFinite(confidence) || confidence < 0.75 || confidence > 1) return null;
  if (source?.type === 'email' && (!emailEvidenceSupports(amount, currency, evidenceText)
    || confidence < 0.85)) return null;

  if (kind === 'income') await ensureIncomeCategories(db, spaceId);
  else await ensureExpenseCategories(db, spaceId);
  const categories = await db.Categoria.findAll({
    where: { espacio_financiero_id: spaceId, activa: true },
    attributes: ['id', 'nombre', 'tipo'],
    raw: true,
  });
  const suggestedCategory = typeof movementDraft.categoryName === 'string' ? movementDraft.categoryName.slice(0, 100) : '';
  const category = findCategory(`${suggestedCategory} ${String(movementDraft.description || '')}`, categories, kind);
  const merchant = typeof movementDraft.merchant === 'string' ? movementDraft.merchant.trim().slice(0, 120) || null : null;
  const description = typeof movementDraft.description === 'string' && movementDraft.description.trim()
    ? movementDraft.description.trim().slice(0, 255)
    : category?.nombre || (kind === 'income' ? 'Ingreso desde documento' : 'Gasto desde documento');
  const draft = {
    kind,
    amount,
    currency,
    date,
    description,
    merchant,
    categoryId: category?.id || null,
    categoryName: category?.nombre || suggestedCategory || null,
    ...(source ? { source } : {}),
  };
  return persistMovementProposal(db, { draft, messageId, confidence, version: 'groq-document-v1' });
}

export async function getMovementProposalOptions(db, spaceId) {
  await Promise.all([ensureIncomeCategories(db, spaceId), ensureExpenseCategories(db, spaceId)]);
  const [accounts, categories] = await Promise.all([
    db.Cuenta.findAll({
      where: { espacio_financiero_id: spaceId, activa: true },
      attributes: ['id', 'nombre', 'moneda'],
      order: [['nombre', 'ASC']],
      raw: true,
    }),
    db.Categoria.findAll({
      where: { espacio_financiero_id: spaceId, activa: true },
      attributes: ['id', 'nombre', 'tipo'],
      order: [['nombre', 'ASC']],
      raw: true,
    }),
  ]);
  return { accounts, categories };
}

export async function listPendingMovementProposals(db, userId) {
  const proposals = await db.PropuestaVera.findAll({
    where: { tipo: { [Op.in]: ['MOVIMIENTO', 'SERVICIO', 'ACCOUNT', 'DEBT', 'GOAL', 'BUDGET'] }, estado: 'PENDIENTE' },
    include: [{
      model: db.Mensaje,
      required: true,
      attributes: ['id', 'conversacion_id', 'contenido', 'createdAt'],
      include: [{ model: db.Conversacion, required: true, where: { usuario_id: userId }, attributes: ['id', 'titulo'] }],
    }],
    order: [['createdAt', 'DESC']],
  });
  const now = Date.now();
  const active = [];
  for (const proposal of proposals) {
    if (proposal.expira_en && new Date(proposal.expira_en).getTime() <= now) {
      await proposal.update({ estado: 'EXPIRADA' });
      continue;
    }
    const draft = typeof proposal.contenido_estructurado === 'string'
      ? JSON.parse(proposal.contenido_estructurado)
      : proposal.contenido_estructurado || {};
    const message = proposal.Mensaje;
    active.push({
      id: proposal.id,
      status: proposal.estado,
      type: ({ SERVICIO: 'service', ACCOUNT: 'account', DEBT: 'debt', GOAL: 'goal', BUDGET: 'budget' })[proposal.tipo] || 'movement',
      expiresAt: proposal.expira_en,
      conversationId: message.conversacion_id,
      conversationTitle: message.Conversacion?.titulo || 'Conversación con Vera',
      createdAt: proposal.createdAt,
      ...draft,
    });
  }
  const proposalDate = (proposal) => {
    const movementDate = /^\d{4}-\d{2}-\d{2}$/.test(String(proposal.date || ''))
      ? `${proposal.date}T00:00:00.000Z`
      : null;
    const receivedAt = proposal.source?.receivedAt
      || proposal.source?.emails?.map((email) => email.receivedAt).filter(Boolean).sort()[0]
      || null;
    const primary = movementDate || receivedAt || proposal.createdAt;
    const primaryTime = new Date(primary || 0).getTime();
    const emailTime = new Date(receivedAt || proposal.createdAt || 0).getTime();
    return { primaryTime: Number.isFinite(primaryTime) ? primaryTime : 0, emailTime: Number.isFinite(emailTime) ? emailTime : 0 };
  };
  active.sort((left, right) => {
    const leftDate = proposalDate(left);
    const rightDate = proposalDate(right);
    return leftDate.primaryTime - rightDate.primaryTime
      || leftDate.emailTime - rightDate.emailTime
      || new Date(left.createdAt || 0).getTime() - new Date(right.createdAt || 0).getTime();
  });
  const space = await db.EspacioFinanciero.findOne({ where: { usuario_id: userId, activo: true }, attributes: ['id'], order: [['id', 'ASC']] });
  const options = space ? await getMovementProposalOptions(db, space.id) : { accounts: [], categories: [] };
  return { proposals: active, count: active.length, options };
}

async function findOwnedProposal(db, proposalId, userId, transaction) {
  return db.PropuestaVera.findOne({
    where: { id: proposalId, tipo: { [Op.in]: ['MOVIMIENTO', 'SERVICIO', 'ACCOUNT', 'DEBT', 'GOAL', 'BUDGET'] } },
    include: [{
      model: db.Mensaje,
      required: true,
      include: [{ model: db.Conversacion, required: true, where: { usuario_id: userId } }],
    }],
    transaction,
    lock: transaction ? { level: transaction.LOCK.UPDATE, of: db.PropuestaVera } : undefined,
  });
}

export async function confirmMovementProposal(db, { proposalId, userId, accountId, categoryId, kind: requestedKind, originAccountId, destinationAccountId, date }) {
  const result = await db.sequelize.transaction(async (transaction) => {
    const proposal = await findOwnedProposal(db, proposalId, userId, transaction);
    if (!proposal) throw Object.assign(new Error('La propuesta no existe.'), { status: 404 });
    if (proposal.estado !== 'PENDIENTE') {
      throw Object.assign(new Error('La propuesta ya expiró o fue resuelta.'), { status: 409 });
    }
    if (proposal.expira_en && proposal.expira_en < new Date()) {
      await proposal.update({ estado: 'EXPIRADA' }, { transaction });
      return { expired: true };
    }

    const draft = proposal.contenido_estructurado || {};
    const space = await db.EspacioFinanciero.findOne({
      where: { usuario_id: userId, activo: true }, attributes: ['id'], transaction,
    });
    if (!space) throw Object.assign(new Error('No tienes un espacio financiero activo.'), { status: 400 });
    if (draft.kind === 'transfer') {
      if (!originAccountId || !destinationAccountId
        || !/^\d{1,20}$/.test(String(originAccountId)) || !/^\d{1,20}$/.test(String(destinationAccountId))
        || String(originAccountId) === String(destinationAccountId)) {
        throw Object.assign(new Error('Selecciona dos cuentas distintas para la transferencia.'), { status: 400 });
      }
      const transferAccounts = await db.Cuenta.findAll({
        where: { id: { [Op.in]: [originAccountId, destinationAccountId] }, espacio_financiero_id: space.id, activa: true },
        transaction,
      });
      const origin = transferAccounts.find((account) => String(account.id) === String(originAccountId));
      const destination = transferAccounts.find((account) => String(account.id) === String(destinationAccountId));
      if (!origin || !destination) throw Object.assign(new Error('Selecciona dos cuentas activas de tu espacio financiero.'), { status: 400 });
      if (origin.moneda !== draft.currency || destination.moneda !== draft.currency) {
        throw Object.assign(new Error('Las cuentas deben usar la moneda del aviso.'), { status: 400 });
      }
      const movementDate = date || draft.date;
      const parsedTransferDate = new Date(`${movementDate}T12:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(movementDate))
        || Number.isNaN(parsedTransferDate.getTime()) || parsedTransferDate.toISOString().slice(0, 10) !== movementDate) {
        throw Object.assign(new Error('La fecha de la transferencia no es válida.'), { status: 400 });
      }
      if (isFutureSystemDate(movementDate)) {
        throw Object.assign(new Error('La fecha de la transferencia no puede ser posterior a hoy.'), { status: 400 });
      }
      const movement = await db.Movimiento.create({
        espacio_financiero_id: space.id,
        cuenta_origen_id: origin.id,
        cuenta_destino_id: destination.id,
        categoria_id: null,
        clave_local: `vera-proposal-${proposal.id}`,
        tipo_aplicacion: 'transfer',
        estado_aplicacion: 'confirmed',
        tipo: 'TRANSFERENCIA',
        estado: 'CONFIRMADO',
        fecha: new Date(`${movementDate}T12:00:00`),
        descripcion: 'Transferencia entre cuentas',
        comercio: null,
        monto: draft.amount,
        moneda: draft.currency,
        fuente_tipo: 'VERA',
        datos_adicionales: { proposalId: proposal.id, source: 'paired-bank-email' },
      }, { transaction });
      await proposal.update({ estado: 'CONFIRMADA', confirmada_por_usuario_id: userId, confirmada_at: new Date() }, { transaction });
      return { proposalId: proposal.id, movement };
    }
    if (!accountId || !/^\d{1,20}$/.test(String(accountId))) {
      throw Object.assign(new Error('Selecciona una cuenta.'), { status: 400 });
    }
    const account = await db.Cuenta.findOne({
      where: { id: accountId, espacio_financiero_id: space.id, activa: true }, transaction,
    });
    if (!account) throw Object.assign(new Error('Selecciona una cuenta activa de tu espacio financiero.'), { status: 400 });
    if (account.moneda !== draft.currency) throw Object.assign(new Error('La moneda de la cuenta no coincide con la del movimiento.'), { status: 400 });

    const kind = requestedKind ?? (draft.kind === 'income' ? 'income' : 'expense');
    if (!['income', 'expense'].includes(kind)) {
      throw Object.assign(new Error('Selecciona si el movimiento es un ingreso o un gasto.'), { status: 400 });
    }
    const selectedCategoryId = categoryId || draft.categoryId;
    if (!selectedCategoryId || !/^\d{1,20}$/.test(String(selectedCategoryId))) {
      throw Object.assign(new Error('Selecciona una categoría.'), { status: 400 });
    }
    const category = await db.Categoria.findOne({
      where: { id: selectedCategoryId, espacio_financiero_id: space.id, tipo: kind === 'income' ? 'INGRESO' : 'GASTO', activa: true },
      transaction,
    });
    if (!category) throw Object.assign(new Error('Selecciona una categoría válida para el movimiento.'), { status: 400 });
    const movementDate = date || draft.date;
    const parsedDate = new Date(`${movementDate}T12:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(movementDate))
      || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== movementDate) {
      throw Object.assign(new Error('La fecha del movimiento no es válida.'), { status: 400 });
    }
    if (isFutureSystemDate(movementDate)) {
      throw Object.assign(new Error('La fecha del movimiento no puede ser posterior a hoy.'), { status: 400 });
    }

    const movement = await db.Movimiento.create({
      espacio_financiero_id: space.id,
      cuenta_origen_id: kind === 'expense' ? account.id : null,
      cuenta_destino_id: kind === 'income' ? account.id : null,
      categoria_id: category.id,
      clave_local: `vera-proposal-${proposal.id}`,
      tipo_aplicacion: kind,
      estado_aplicacion: 'confirmed',
      tipo: kind === 'income' ? 'INGRESO' : 'GASTO',
      estado: 'CONFIRMADO',
      fecha: new Date(`${movementDate}T12:00:00`),
      descripcion: String(draft.description || (kind === 'income' ? 'Ingreso' : 'Gasto')).slice(0, 255),
      comercio: draft.merchant || null,
      monto: draft.amount,
      moneda: draft.currency,
      fuente_tipo: 'VERA',
      datos_adicionales: { proposalId: proposal.id },
    }, { transaction });
    await proposal.update({
      estado: 'CONFIRMADA',
      confirmada_por_usuario_id: userId,
      confirmada_at: new Date(),
    }, { transaction });
    return { proposalId: proposal.id, movement };
  });
  if (result?.expired) {
    throw Object.assign(new Error('La propuesta venció. Pídele a Vera que prepare una nueva.'), { status: 409 });
  }
  return result;
}

export async function rejectMovementProposal(db, { proposalId, userId }) {
  const result = await db.sequelize.transaction(async (transaction) => {
    const proposal = await findOwnedProposal(db, proposalId, userId, transaction);
    if (!proposal) throw Object.assign(new Error('La propuesta no existe.'), { status: 404 });
    if (proposal.estado !== 'PENDIENTE') throw Object.assign(new Error('La propuesta ya fue resuelta.'), { status: 409 });
    if (proposal.expira_en && proposal.expira_en < new Date()) {
      await proposal.update({ estado: 'EXPIRADA' }, { transaction });
      return { expired: true };
    }
    await proposal.update({ estado: 'RECHAZADA' }, { transaction });
    return { proposalId: proposal.id, status: proposal.estado };
  });
  if (result?.expired) {
    throw Object.assign(new Error('La propuesta venció y ya no puede descartarse.'), { status: 409 });
  }
  return result;
}
