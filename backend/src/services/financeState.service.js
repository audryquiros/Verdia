import { Op } from 'sequelize';
import { randomUUID } from 'node:crypto';
import { validateConfirmedMovementDate } from '../utils/financeCalculations.js';

const CATEGORY_COLORS = {
  'Alimentación': '#D96845', Servicios: '#D49A24', Transporte: '#7658C7',
  Entretenimiento: '#D9788E', Salud: '#4F8FC4', Hogar: '#B87945',
  Salario: '#5876A8', Viajes: '#E28A3B', Tecnología: '#5876C9',
  Educación: '#A65BB8', Emergencias: '#D45C5C', Préstamos: '#9A6247',
  Freelance: '#8068B8', Bonificaciones: '#5876A8', Comisiones: '#5B9BD5',
  Inversiones: '#3E9B8F', Alquileres: '#8068B8', Ventas: '#E28A3B', Reembolsos: '#8FAF9A',
  Tarjetas: '#5B7895', Vivienda: '#8068B8', Otros: '#7A7D85',
};

const accountTypeToDb = { cash: 'EFECTIVO', bank: 'BANCO', savings: 'AHORRO', other: 'OTRO' };
const accountTypeFromDb = { EFECTIVO: 'cash', BANCO: 'bank', AHORRO: 'savings', OTRO: 'other' };
const movementTypeToDb = {
  income: 'INGRESO', expense: 'GASTO', card_expense: 'GASTO', transfer: 'TRANSFERENCIA', adjustment: 'TRANSFERENCIA',
  goal_contribution: 'TRANSFERENCIA', goal_withdrawal: 'TRANSFERENCIA', debt_received: 'PRESTAMO_RECIBIDO',
  debt_origin_received: 'PRESTAMO_RECIBIDO', debt_given: 'PRESTAMO_DADO', debt_origin_given: 'PRESTAMO_DADO',
  debt_collection: 'COBRO_DEUDA', debt_payment: 'PAGO_DEUDA', card_payment: 'PAGO_DEUDA',
};
const movementStatusToDb = { planned: 'PLANIFICADO', overdue: 'PLANIFICADO', confirmed: 'CONFIRMADO', canceled: 'CANCELADO', voided: 'CANCELADO' };

const localKey = (row, index) => String(row?.id ?? `local-${index}`);
const dateOnly = (value) => value ? (value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10)) : null;
const asNumber = (value) => Number(value || 0);

async function findOrCreateWorkspace(userId, db, transaction, baseCurrency = 'CRC') {
  let workspace = await db.EspacioFinanciero.findOne({ where: { usuario_id: userId, activo: true }, order: [['id', 'ASC']], transaction, ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}) });
  if (!workspace) {
    workspace = await db.EspacioFinanciero.create({
      usuario_id: userId, nombre: 'Mis finanzas', tipo: 'PERSONAL', moneda_principal: baseCurrency,
      saldo_inicial: 0, saldo_inicial_fecha: new Date(), activo: true,
    }, { transaction });
  }
  return workspace;
}

async function upsertByLocalKey(Model, spaceId, rows, values, transaction) {
  const ids = new Map();
  const keys = [];
  for (const [index, row] of (rows || []).entries()) {
    const key = localKey(row, index);
    keys.push(key);
    const where = { espacio_financiero_id: spaceId, clave_local: key };
    let record = await Model.findOne({ where, transaction });
    const nextValues = await values(row, key);
    if (record) await record.update(nextValues, { transaction });
    else record = await Model.create({ ...where, ...nextValues }, { transaction });
    ids.set(key, record.id);
  }
  return { ids, keys };
}

async function removeStale(Model, spaceId, keys, transaction) {
  const where = { espacio_financiero_id: spaceId, clave_local: { [Op.not]: null } };
  if (keys.length) where.clave_local[Op.notIn] = keys;
  // Los movimientos confirmados por Vera son registros propios del servidor;
  // una copia local antigua no debe borrarlos por no conocer aún su clave.
  if (Model.tableName === 'movimientos') {
    where[Op.or] = [{ fuente_tipo: { [Op.ne]: 'VERA' } }, { fuente_tipo: null }];
  }
  await Model.destroy({ where, transaction });
}

async function ensureCategory(db, spaceId, name, kind, transaction) {
  if (!name) return null;
  const type = kind === 'income' ? 'INGRESO' : 'GASTO';
  const [category] = await db.Categoria.findOrCreate({
    where: { espacio_financiero_id: spaceId, nombre: name, tipo: type },
    defaults: { sistema: false, activa: true, color: CATEGORY_COLORS[name] || null, icono: null },
    transaction,
  });
  return category.id;
}

export async function replaceFinanceState({ userId, data, db, transaction }) {
  for (const card of data?.cards || []) {
    const image = card?.customImageUrl;
    if (image && (typeof image !== 'string' || image.length > 850_000 || !/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(image))) {
      throw Object.assign(new Error('La imagen de la tarjeta no tiene un formato válido o supera el tamaño permitido.'), { status: 400 });
    }
  }
  for (const movement of data?.movements || []) {
    const validation = validateConfirmedMovementDate(movement);
    if (!validation.valid) throw Object.assign(new Error(validation.message), { status: 400 });
  }
  const workspace = await findOrCreateWorkspace(userId, db, transaction, data?.settings?.baseCurrency || 'CRC');
  await workspace.update({ moneda_principal: data?.settings?.baseCurrency || 'CRC' }, { transaction });
  const spaceId = workspace.id;

  const accounts = await upsertByLocalKey(db.Cuenta, spaceId, data?.accounts, (row) => ({
    nombre: row.name || 'Cuenta', tipo: accountTypeToDb[row.type] || 'OTRO', institucion: row.institution || null,
    moneda: row.currency || 'CRC', saldo_inicial: asNumber(row.initialBalance), fecha_apertura: dateOnly(row.openingDate),
    activa: !row.archived,
  }), transaction);
  const categoryIds = new Map();
  for (const movement of data?.movements || []) {
    if (!movement.category) continue;
    const id = await ensureCategory(db, spaceId, movement.category, movement.type, transaction);
    categoryIds.set(`${movement.type === 'income' ? 'INGRESO' : 'GASTO'}:${movement.category}`, id);
  }
  for (const budget of data?.budgets || []) {
    const id = await ensureCategory(db, spaceId, budget.name || budget.category, 'expense', transaction);
    categoryIds.set(`GASTO:${budget.name || budget.category}`, id);
  }

  const cards = await upsertByLocalKey(db.Tarjeta, spaceId, data?.cards, async (row) => {
    const catalogId = String(row.catalogId || '');
    const catalogEntry = /^\d+$/.test(catalogId)
      ? await db.CatalogoTarjeta.findByPk(catalogId, { transaction })
      : catalogId ? await db.CatalogoTarjeta.findOne({ where: { codigo: catalogId }, transaction }) : null;
    return {
      banco: row.banco || row.bank || 'Otro', alias: row.alias || row.name || 'Mi tarjeta', tipo: 'CREDITO',
      ultimos_4: row.ultimosCuatro || null, fecha_corte: Number.parseInt(row.fechaCorte, 10) || null,
      fecha_vencimiento_pago: Number.parseInt(row.fechaVencimiento, 10) || null,
      limite_credito: asNumber(row.limiteCredito), marca: row.marca || null, moneda: row.moneda || 'CRC',
      pago_minimo: asNumber(row.pagoMinimo), saldo_inicial: asNumber(row.saldoPendiente),
      vencimiento_mes: Number(row.vencimientoMes) || null, vencimiento_anio: Number(row.vencimientoAnio) || null,
      cuenta_id: accounts.ids.get(String(row.accountId)) || null,
      catalogo_tarjeta_id: catalogEntry?.id || null, catalogo_codigo: catalogEntry?.codigo || null,
      datos_adicionales: { imageUrl: row.imageUrl || null, customImageUrl: row.customImageUrl || null, color: row.color || null, pagoPeriodo: row.pagoPeriodo || null },
      activa: true,
    };
  }, transaction);

  const debts = await upsertByLocalKey(db.Deuda, spaceId, data?.debts, (row) => ({
    tipo: row.direction === 'receivable' ? 'POR_COBRAR' : 'POR_PAGAR', nombre: row.title || 'Deuda',
    tercero_alias: row.counterparty || null, categoria_nombre: row.category || 'Otros', detalle: row.detail || null,
    monto_original: asNumber(row.total), moneda: row.currency || 'CRC',
    saldo_actual: asNumber(row.remaining ?? row.initialRemaining), saldo_inicial: asNumber(row.initialRemaining ?? row.remaining),
    fecha_inicio: dateOnly(row.registeredAt), fecha_vencimiento: dateOnly(row.dueDate), estado: asNumber(row.remaining) <= 0 ? 'PAGADA' : 'ACTIVA',
    cuenta_id: accounts.ids.get(String(row.accountId)) || null,
  }), transaction);

  const goals = await upsertByLocalKey(db.Meta, spaceId, data?.goals, (row) => ({
    nombre: row.title || 'Meta', categoria_nombre: row.category || 'Otros', descripcion: row.description || null,
    monto_objetivo: asNumber(row.target), monto_actual: asNumber(row.saved), monto_inicial: asNumber(row.initialSaved ?? row.saved),
    moneda: row.currency || 'CRC', estado: row.status === 'completed' ? 'CUMPLIDA' : 'ACTIVA',
    fecha_objetivo: dateOnly(row.targetDate), datos_adicionales: { createdAt: row.createdAt || null },
    cuenta_id: accounts.ids.get(String(row.accountId)) || null,
  }), transaction);

  const services = await upsertByLocalKey(db.Servicio, spaceId, data?.services, (row) => ({
    nombre: row.name || 'Servicio', proveedor: row.provider || null, categoria: row.category || 'other',
    referencia: row.reference || null, monto_estimado: asNumber(row.amount), moneda: row.currency || 'CRC',
    frecuencia: row.frequency || 'monthly', fecha_vencimiento: dateOnly(row.dueDate),
    dias_recordatorio: asNumber(row.reminderDays ?? 3), url_pago: row.paymentUrl || null,
    activa: row.active !== false, datos_adicionales: { lastSubmittedPeriod: row.lastSubmittedPeriod || null },
  }), transaction);

  const budgets = await upsertByLocalKey(db.Presupuesto, spaceId, data?.budgets, async (row) => {
    const name = row.name || row.category || 'Otros';
    const categoryId = categoryIds.get(`GASTO:${name}`) || await ensureCategory(db, spaceId, name, 'expense', transaction);
    const [year, month] = String(row.period || '').split('-').map(Number);
    const start = year && month ? `${year}-${String(month).padStart(2, '0')}-01` : new Date().toISOString().slice(0, 10);
    const nextMonth = new Date(year || new Date().getFullYear(), (month || new Date().getMonth() + 1), 1);
    nextMonth.setDate(0);
    return {
      categoria_id: categoryId, categoria_nombre: name, periodo_clave: row.period || null,
      periodo_inicio: start, periodo_fin: year && month ? nextMonth.toISOString().slice(0, 10) : start,
      monto_limite: asNumber(row.limit), moneda: row.currency || 'CRC', tipo_presupuesto: row.type === 'TEMPORAL' ? 'TEMPORAL' : 'FIJO',
      umbral_alerta_1: 80, umbral_alerta_2: 100,
      ajustes: Array.isArray(row.adjustments) ? row.adjustments : [], activo: true,
      datos_adicionales: { carriedFromBudgetId: row.carriedFromBudgetId || null, carriedFromPeriod: row.carriedFromPeriod || null },
    };
  }, transaction);

  const movements = await upsertByLocalKey(db.Movimiento, spaceId, data?.movements, (row) => {
    const applicationType = row.type || 'expense';
    const dbType = movementTypeToDb[applicationType] || 'GASTO';
    const categoryId = categoryIds.get(`${applicationType === 'income' ? 'INGRESO' : 'GASTO'}:${row.category}`) || null;
    return {
      cuenta_origen_id: accounts.ids.get(String(row.originAccountId)) || null,
      cuenta_destino_id: accounts.ids.get(String(row.destinationAccountId)) || null,
      tarjeta_id: cards.ids.get(String(row.cardId)) || null,
      deuda_id: debts.ids.get(String(row.debtId)) || null,
      meta_id: goals.ids.get(String(row.goalId)) || null,
      servicio_id: services.ids.get(String(row.serviceId)) || null,
      pago_servicio_clave: row.servicePaymentId || null,
      categoria_id: categoryId,
      tipo: dbType,
      estado: movementStatusToDb[row.status] || 'PLANIFICADO',
      tipo_aplicacion: applicationType,
      estado_aplicacion: row.status || 'planned',
      fecha: row.date ? new Date(`${dateOnly(row.date)}T12:00:00`) : new Date(),
      descripcion: row.name || null, comercio: row.merchant || null,
      monto: asNumber(row.amount), moneda: row.currency || 'CRC', metodo_pago: row.paymentMethod || null,
      historial: Array.isArray(row.history) ? row.history : [],
      datos_adicionales: {
        reason: row.reason || null, note: row.note || null, receiptName: row.receiptName || null,
        destinationName: row.destinationName || null,
      },
    };
  }, transaction);

  const movementRows = await db.Movimiento.findAll({ where: { espacio_financiero_id: spaceId, clave_local: { [Op.in]: [...movements.ids.keys()] } }, transaction });
  const movementIds = new Map(movementRows.map((row) => [row.clave_local, row.id]));

  const paymentRows = [];
  for (const service of data?.services || []) {
    for (const [index, payment] of (service.payments || []).entries()) {
      const paymentKey = localKey(payment, index);
      paymentRows.push({ ...payment, serviceLocalId: String(service.id), id: `${service.id}::${paymentKey}` });
    }
  }
  const payments = await upsertByLocalKey(db.PagoServicio, spaceId, paymentRows, (row) => ({
    espacio_financiero_id: spaceId,
    servicio_id: services.ids.get(row.serviceLocalId),
    movimiento_id: movementIds.get(String(row.movementId)) || null,
    monto: asNumber(row.amount), fecha: dateOnly(row.date) || new Date().toISOString().slice(0, 10),
    moneda: row.currency || 'CRC', periodo_clave: row.periodKey || '',
    nombre_comprobante: row.receiptName || null, estado: row.status || 'pending_confirmation',
    enviado_at: row.submittedAt ? new Date(`${dateOnly(row.submittedAt)}T12:00:00`) : null,
    confirmado_at: row.confirmedAt ? new Date(`${dateOnly(row.confirmedAt)}T12:00:00`) : null,
  }), transaction);

  await removeStale(db.PagoServicio, spaceId, payments.keys, transaction);
  await removeStale(db.Movimiento, spaceId, movements.keys, transaction);
  await removeStale(db.Presupuesto, spaceId, budgets.keys, transaction);
  await removeStale(db.Meta, spaceId, goals.keys, transaction);
  await removeStale(db.Deuda, spaceId, debts.keys, transaction);
  await removeStale(db.Tarjeta, spaceId, cards.keys, transaction);
  await removeStale(db.Servicio, spaceId, services.keys, transaction);
  await removeStale(db.Cuenta, spaceId, accounts.keys, transaction);

  return { workspace, counts: {
    accounts: accounts.keys.length, movements: movements.keys.length, budgets: budgets.keys.length,
    goals: goals.keys.length, debts: debts.keys.length, cards: cards.keys.length,
    services: services.keys.length, servicePayments: payments.keys.length,
  } };
}

export async function readFinanceState(userId, db, transaction = null) {
  const workspace = await findOrCreateWorkspace(userId, db, transaction);
  const spaceId = workspace.id;
  const [accounts, cards, debts, goals, budgets, movements, services, payments, categories] = await Promise.all([
    db.Cuenta.findAll({ where: { espacio_financiero_id: spaceId, clave_local: { [Op.not]: null } }, order: [['id', 'ASC']], transaction }),
    db.Tarjeta.findAll({ where: { espacio_financiero_id: spaceId, clave_local: { [Op.not]: null }, activa: true }, order: [['id', 'ASC']], transaction }),
    db.Deuda.findAll({ where: { espacio_financiero_id: spaceId, clave_local: { [Op.not]: null } }, order: [['id', 'ASC']], transaction }),
    db.Meta.findAll({ where: { espacio_financiero_id: spaceId, clave_local: { [Op.not]: null } }, order: [['id', 'ASC']], transaction }),
    db.Presupuesto.findAll({ where: { espacio_financiero_id: spaceId, clave_local: { [Op.not]: null } }, order: [['id', 'ASC']], transaction }),
    db.Movimiento.findAll({ where: { espacio_financiero_id: spaceId, clave_local: { [Op.not]: null } }, order: [['fecha', 'DESC'], ['id', 'DESC']], transaction }),
    db.Servicio.findAll({ where: { espacio_financiero_id: spaceId, clave_local: { [Op.not]: null } }, order: [['id', 'ASC']], transaction }),
    db.PagoServicio.findAll({ where: { espacio_financiero_id: spaceId }, order: [['id', 'ASC']], transaction }),
    db.Categoria.findAll({ where: { espacio_financiero_id: spaceId }, transaction }),
  ]);

  const accountIds = new Map(accounts.map((row) => [String(row.id), row.clave_local]));
  const cardIds = new Map(cards.map((row) => [String(row.id), row.clave_local]));
  const debtIds = new Map(debts.map((row) => [String(row.id), row.clave_local]));
  const goalIds = new Map(goals.map((row) => [String(row.id), row.clave_local]));
  const serviceIds = new Map(services.map((row) => [String(row.id), row.clave_local]));
  const categoryIds = new Map(categories.map((row) => [String(row.id), row.nombre]));
  const movementKeys = new Map(movements.map((row) => [String(row.id), row.clave_local]));
  const paymentsByService = new Map();
  payments.forEach((payment) => {
    const key = serviceIds.get(String(payment.servicio_id));
    if (!key) return;
    const group = paymentsByService.get(key) || [];
    group.push({
      id: payment.clave_local.slice(payment.clave_local.indexOf('::') + 2), movementId: movementKeys.get(String(payment.movimiento_id)) || null,
      amount: asNumber(payment.monto), date: dateOnly(payment.fecha), currency: payment.moneda,
      periodKey: payment.periodo_clave, receiptName: payment.nombre_comprobante, status: payment.estado,
      submittedAt: dateOnly(payment.enviado_at), confirmedAt: dateOnly(payment.confirmado_at),
    });
    paymentsByService.set(key, group);
  });

  return {
    settings: { baseCurrency: workspace.moneda_principal || 'CRC' },
    accounts: accounts.map((row) => ({ id: row.clave_local, name: row.nombre, type: accountTypeFromDb[row.tipo] || 'other', institution: row.institucion || '', currency: row.moneda, initialBalance: asNumber(row.saldo_inicial), openingDate: dateOnly(row.fecha_apertura), archived: !row.activa })),
    cards: cards.map((row) => ({ id: row.clave_local, banco: row.banco, catalogId: row.catalogo_tarjeta_id ? String(row.catalogo_tarjeta_id) : row.catalogo_codigo || '', alias: row.alias, tipo: 'Crédito', marca: row.marca, moneda: row.moneda, ultimosCuatro: row.ultimos_4 || '', limiteCredito: asNumber(row.limite_credito), pagoMinimo: asNumber(row.pago_minimo), fechaCorte: row.fecha_corte ? String(row.fecha_corte) : '', fechaVencimiento: row.fecha_vencimiento_pago ? String(row.fecha_vencimiento_pago) : '', vencimientoMes: row.vencimiento_mes ? String(row.vencimiento_mes) : '', vencimientoAnio: row.vencimiento_anio ? String(row.vencimiento_anio) : '', ...(row.datos_adicionales || {}) })),
    debts: debts.map((row) => ({ id: row.clave_local, title: row.nombre, counterparty: row.tercero_alias || '', category: row.categoria_nombre || 'Otros', detail: row.detalle || '', direction: row.tipo === 'POR_COBRAR' ? 'receivable' : 'owed', total: asNumber(row.monto_original), remaining: asNumber(row.saldo_actual), initialRemaining: asNumber(row.saldo_inicial ?? row.saldo_actual), currency: row.moneda, registeredAt: dateOnly(row.fecha_inicio), dueDate: dateOnly(row.fecha_vencimiento), accountId: row.cuenta_id ? accountIds.get(String(row.cuenta_id)) || '' : '' })),
    goals: goals.map((row) => ({ id: row.clave_local, title: row.nombre, category: row.categoria_nombre || 'Otros', description: row.descripcion || '', target: asNumber(row.monto_objetivo), saved: asNumber(row.monto_actual), initialSaved: asNumber(row.monto_inicial), accountId: row.cuenta_id ? accountIds.get(String(row.cuenta_id)) || '' : '', currency: row.moneda, ...(row.datos_adicionales || {}) })),
    budgets: budgets.map((row) => ({ id: row.clave_local, name: row.categoria_nombre || categoryIds.get(String(row.categoria_id)) || 'Otros', category: row.categoria_nombre || categoryIds.get(String(row.categoria_id)) || 'Otros', limit: asNumber(row.monto_limite), spent: 0, currency: row.moneda, period: row.periodo_clave || dateOnly(row.periodo_inicio)?.slice(0, 7), type: row.tipo_presupuesto, adjustments: row.ajustes || [], ...(row.datos_adicionales || {}) })),
    movements: movements.map((row) => ({
      id: row.clave_local, date: dateOnly(row.fecha), name: row.descripcion || '', category: categoryIds.get(String(row.categoria_id)) || '',
      type: row.tipo_aplicacion || 'expense', amount: asNumber(row.monto), currency: row.moneda,
      status: row.estado_aplicacion || 'planned', paymentMethod: row.metodo_pago || undefined,
      originAccountId: row.cuenta_origen_id ? accountIds.get(String(row.cuenta_origen_id)) : undefined,
      destinationAccountId: row.cuenta_destino_id ? accountIds.get(String(row.cuenta_destino_id)) : undefined,
      cardId: row.tarjeta_id ? cardIds.get(String(row.tarjeta_id)) : undefined,
      debtId: row.deuda_id ? debtIds.get(String(row.deuda_id)) : undefined,
      goalId: row.meta_id ? goalIds.get(String(row.meta_id)) : undefined,
      serviceId: row.servicio_id ? serviceIds.get(String(row.servicio_id)) : undefined,
      servicePaymentId: row.pago_servicio_clave || undefined, history: row.historial || [], ...(row.datos_adicionales || {}),
    })),
    services: services.map((row) => ({ id: row.clave_local, name: row.nombre, provider: row.proveedor || '', category: row.categoria, reference: row.referencia || '', amount: asNumber(row.monto_estimado), currency: row.moneda, frequency: row.frecuencia, dueDate: dateOnly(row.fecha_vencimiento), reminderDays: row.dias_recordatorio, paymentUrl: row.url_pago || '', active: row.activa, payments: paymentsByService.get(row.clave_local) || [], ...(row.datos_adicionales || {}) })),
  };
}

export function applyFinanceCommand(data, command) {
  const changedAt = dateOnly(command.changedAt) || new Date().toISOString().slice(0, 10);
  const makeId = (prefix) => `${prefix}-${randomUUID()}`;

  if (command.action === 'create_debt') {
    const input = command.debt;
    if (!input || typeof input !== 'object' || !String(input.title || '').trim()) return { error: 'La deuda necesita un nombre.' };
    const total = Number(input.total);
    const initialAmount = Number(command.initialAmount || 0);
    if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(initialAmount) || initialAmount < 0 || initialAmount > total) return { error: 'Los montos de la deuda no son válidos.' };
    const debtId = makeId('d');
    const debt = { ...input, id: debtId, remaining: ['payment_initial', 'collection_initial'].includes(command.initialAction) ? total - initialAmount : total, initialRemaining: ['given', 'received'].includes(command.initialAction) ? 0 : total };
    const account = input.accountId ? (data.accounts || []).find((item) => item.id === input.accountId && !item.archived) : null;
    if (command.initialAction && command.initialAction !== 'none' && !account) return { error: 'La cuenta seleccionada no está disponible.' };
    const movementTypes = { given: 'debt_origin_given', received: 'debt_origin_received', payment_initial: 'debt_payment', collection_initial: 'debt_collection' };
    const movement = movementTypes[command.initialAction] ? {
      id: makeId('m'), date: input.registeredAt || changedAt,
      name: `${({ given: 'Dinero prestado', received: 'Dinero recibido', payment_initial: 'Pago inicial', collection_initial: 'Cobro inicial' })[command.initialAction]} · ${debt.title}`,
      category: 'Préstamos', type: movementTypes[command.initialAction],
      amount: ['given', 'received'].includes(command.initialAction) ? total : initialAmount,
      currency: account.currency || input.currency || 'CRC', status: 'confirmed', debtId,
      ...(['given', 'payment_initial'].includes(command.initialAction) ? { originAccountId: account.id } : { destinationAccountId: account.id }), history: [],
    } : null;
    return { data: { ...data, debts: [...(data.debts || []), debt], movements: movement ? [movement, ...(data.movements || [])] : data.movements || [] }, movement };
  }

  if (command.action === 'save_debt') {
    const input = command.debt;
    if (!input || typeof input !== 'object' || !String(input.title || '').trim()) return { error: 'La deuda necesita un nombre.' };
    const debts = [...(data.debts || [])];
    const index = debts.findIndex((item) => item.id === command.id);
    if (index < 0) return { error: 'La deuda ya no está disponible.' };
    debts[index] = { ...debts[index], ...input, id: debts[index].id };
    return { data: { ...data, debts } };
  }

  if (command.action === 'delete_debt') {
    if ((data.movements || []).some((item) => item.debtId === command.id)) return { error: 'La deuda tiene movimientos relacionados y no se puede eliminar.' };
    const debts = (data.debts || []).filter((item) => item.id !== command.id);
    if (debts.length === (data.debts || []).length) return { error: 'La deuda ya no está disponible.' };
    return { data: { ...data, debts } };
  }

  if (['create_service_payment', 'update_service_payment', 'confirm_service_payment'].includes(command.action)) {
    const services = [...(data.services || [])];
    const serviceIndex = services.findIndex((item) => item.id === command.serviceId);
    if (serviceIndex < 0) return { error: 'El servicio ya no está disponible.' };
    const service = { ...services[serviceIndex], payments: [...(services[serviceIndex].payments || [])] };
    const movements = [...(data.movements || [])];
    if (command.action === 'create_service_payment') {
      const payment = command.payment;
      const movementInput = command.movement;
      if (!payment || !movementInput || !Number.isFinite(Number(payment.amount)) || Number(payment.amount) <= 0) return { error: 'Los datos del pago no son válidos.' };
      const date = dateOnly(payment.date);
      const dateValidation = validateConfirmedMovementDate({ date, status: 'confirmed' });
      if (!dateValidation.valid) return { error: dateValidation.message };
      const account = (data.accounts || []).find((item) => item.id === movementInput.originAccountId && !item.archived);
      if (!account) return { error: 'La cuenta seleccionada no está disponible.' };
      const paymentId = payment.id || makeId('sp');
      const existing = service.payments.find((item) => item.id === paymentId);
      if (existing) return { data, noChange: true };
      const movement = { ...movementInput, date, amount: Number(payment.amount), id: movementInput.id || makeId('m'), status: 'planned', serviceId: service.id, servicePaymentId: paymentId, history: movementInput.history || [] };
      service.payments.push({ ...payment, date, id: paymentId, movementId: movement.id, status: 'pending_confirmation', submittedAt: changedAt });
      service.lastSubmittedPeriod = payment.periodKey;
      movements.unshift(movement);
      services[serviceIndex] = service;
      return { data: { ...data, services, movements }, movement };
    }
    const paymentIndex = service.payments.findIndex((item) => item.id === command.paymentId);
    if (paymentIndex < 0) return { error: 'El pago del servicio ya no está disponible.' };
    const payment = service.payments[paymentIndex];
    const confirming = command.action === 'confirm_service_payment';
    if (payment.status === 'confirmed' && confirming) return { data, noChange: true };
    if (payment.status !== 'pending_confirmation') return { error: 'El pago ya no está pendiente de revisión.' };
    const movementIndex = movements.findIndex((item) => item.id === payment.movementId && item.status === 'planned');
    if (movementIndex < 0) return { error: 'El movimiento del pago ya no está disponible para revisar.' };
    const currentMovement = movements[movementIndex];
    const amount = command.amount === undefined && confirming ? Number(payment.amount) : command.amount;
    if (!Number.isFinite(amount) || amount <= 0 || amount >= 1e13) return { error: 'El monto pagado no es válido.' };
    const date = dateOnly(command.date ?? payment.date);
    const dateValidation = validateConfirmedMovementDate({ date, status: 'confirmed' });
    if (!dateValidation.valid) return { error: dateValidation.message };
    if (!confirming && amount === payment.amount && amount === currentMovement.amount
      && date === payment.date && date === currentMovement.date) return { data, noChange: true };
    const movement = {
      ...currentMovement,
      amount,
      date,
      ...(confirming ? { status: 'confirmed' } : {}),
      history: [...(currentMovement.history || []), { changedAt, ...(confirming ? { action: 'confirmed' } : {}), snapshot: currentMovement }],
    };
    movements[movementIndex] = movement;
    service.payments[paymentIndex] = { ...payment, amount, date, ...(confirming ? { status: 'confirmed', confirmedAt: changedAt } : {}) };
    services[serviceIndex] = service;
    return { data: { ...data, services, movements }, movement, excludeMovementId: currentMovement.id };
  }

  if (command.action === 'save_service') {
    const input = command.service;
    if (!input || typeof input !== 'object' || !String(input.name || '').trim()) return { error: 'El servicio necesita un nombre.' };
    const services = [...(data.services || [])];
    const index = services.findIndex((item) => item.id === command.id);
    const service = { ...input, id: index >= 0 ? services[index].id : input.id || makeId('s'), payments: index >= 0 ? services[index].payments || [] : [] };
    if (index >= 0) services[index] = service;
    else services.push({ ...service, active: true, createdAt: changedAt });
    return { data: { ...data, services } };
  }

  if (command.action === 'delete_service') {
    const service = (data.services || []).find((item) => item.id === command.id);
    if (!service) return { error: 'El servicio ya no está disponible.' };
    return { data: { ...data, services: data.services.filter((item) => item.id !== command.id) } };
  }

  if (command.action === 'create_goal') {
    const input = command.goal;
    if (!input || typeof input !== 'object' || !String(input.title || '').trim()) return { error: 'La meta necesita un nombre.' };
    const target = Number(input.target);
    const initialContribution = Number(input.saved || 0);
    const account = (data.accounts || []).find((item) => item.id === input.accountId && !item.archived);
    if (!Number.isFinite(target) || target <= 0) return { error: 'El objetivo de ahorro debe ser mayor que cero.' };
    if (!Number.isFinite(initialContribution) || initialContribution < 0) return { error: 'El aporte inicial no puede ser negativo.' };
    if (!account) return { error: 'La cuenta seleccionada no está disponible.' };

    const goalId = makeId('g');
    const goal = { ...input, id: goalId, accountId: account.id, currency: input.currency || account.currency, initialSaved: 0, saved: 0 };
    const movement = initialContribution > 0 ? {
      id: makeId('m'), date: changedAt, name: `Aporte inicial a meta: ${goal.title}`, category: 'Otros',
      type: 'goal_contribution', amount: initialContribution, currency: goal.currency || 'CRC', status: 'confirmed',
      originAccountId: account.id, goalId, history: [],
    } : null;
    return {
      data: {
        ...data,
        goals: [...(data.goals || []), goal],
        movements: movement ? [movement, ...(data.movements || [])] : data.movements || [],
      },
      movement,
    };
  }

  const movements = [...(data.movements || [])];
  if (command.action === 'create') {
    if (!command.movement || typeof command.movement !== 'object') return { error: 'El movimiento es obligatorio.' };
    const movement = { ...command.movement, id: command.movement.id || makeId('m'), history: command.movement.history || [] };
    return { data: { ...data, movements: [movement, ...movements] }, movement };
  }

  const index = movements.findIndex((item) => item.id === command.id);
  if (index < 0) return { error: 'El movimiento ya no está disponible.' };
  const current = movements[index];

  if (command.action === 'update') {
    if (!command.movement || typeof command.movement !== 'object') return { error: 'El movimiento es obligatorio.' };
    const movement = {
      ...current, ...command.movement, id: current.id,
      history: [...(current.history || []), { changedAt, snapshot: current }],
    };
    movements[index] = movement;
    return { data: { ...data, movements }, movement, excludeMovementId: current.id };
  }

  if (command.action === 'confirm') {
    if (current.status !== 'planned') return { data, movement: current, noChange: true };
    const movement = {
      ...current, status: 'confirmed', date: command.date || changedAt,
      history: [...(current.history || []), { changedAt, action: 'confirmed', snapshot: current }],
    };
    movements[index] = movement;
    return { data: { ...data, movements }, movement, excludeMovementId: current.id };
  }

  if (command.action === 'cancel') {
    if (['canceled', 'voided'].includes(current.status)) return { data, movement: current, noChange: true };
    const action = current.status === 'confirmed' ? 'voided' : 'canceled';
    const movement = {
      ...current, status: action,
      history: [...(current.history || []), { changedAt, action, snapshot: current }],
    };
    movements[index] = movement;
    return { data: { ...data, movements }, movement };
  }

  return { error: 'La acción financiera no es válida.' };
}

export { findOrCreateWorkspace };
