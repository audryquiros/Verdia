import { Op } from 'sequelize';

function periodKey(date) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'America/Costa_Rica', year: 'numeric', month: '2-digit',
  }).formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  return `${year}-${month}`;
}

function shiftPeriod(key, offset) {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function periodStart(key) {
  return `${key}-01`;
}

function periodEnd(key) {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

function numeric(value) {
  const result = Number(value || 0);
  return Number.isFinite(result) ? result : 0;
}

function datePeriod(value) {
  if (value instanceof Date) return periodKey(value);
  return String(value || '').slice(0, 7);
}

function movementKind(row) {
  if (row.tipo_aplicacion) return row.tipo_aplicacion;
  if (row.tipo === 'INGRESO') return 'income';
  if (row.tipo === 'GASTO') return 'expense';
  return 'other';
}

function summarizeMovements(rows, categories, period) {
  const totals = {};
  for (const row of rows) {
    const rowPeriod = datePeriod(row.fecha);
    if (rowPeriod !== period) continue;
    const currency = row.moneda || 'CRC';
    const kind = movementKind(row);
    const current = totals[currency] || { income: 0, expenses: 0, byCategory: {} };
    if (kind === 'income') current.income += numeric(row.monto);
    if (kind === 'expense' || kind === 'card_expense') {
      current.expenses += numeric(row.monto);
      const category = categories.get(String(row.categoria_id)) || 'Otros';
      current.byCategory[category] = (current.byCategory[category] || 0) + numeric(row.monto);
    }
    totals[currency] = current;
  }

  return Object.fromEntries(Object.entries(totals).map(([currency, item]) => [currency, {
    income: item.income,
    expenses: item.expenses,
    balance: item.income - item.expenses,
    topCategories: Object.entries(item.byCategory)
      .sort((left, right) => right[1] - left[1])
      .slice(0, 5)
      .map(([category, amount]) => ({ category, amount })),
  }]));
}

async function readMovementSummaries(spaceId, db, periods) {
  const start = periodStart(periods[periods.length - 1]);
  const end = periodEnd(periods[0]);
  const rows = await db.Movimiento.findAll({
    where: {
      espacio_financiero_id: spaceId,
      estado: 'CONFIRMADO',
      fecha: { [Op.gte]: start, [Op.lt]: end },
    },
    attributes: ['fecha', 'tipo', 'tipo_aplicacion', 'monto', 'moneda', 'categoria_id'],
    raw: true,
  });
  const categoryIds = [...new Set(rows.map((row) => row.categoria_id).filter(Boolean))];
  const categoryRows = categoryIds.length ? await db.Categoria.findAll({
    where: { id: { [Op.in]: categoryIds }, espacio_financiero_id: spaceId },
    attributes: ['id', 'nombre'],
    raw: true,
  }) : [];
  const categories = new Map(categoryRows.map((row) => [String(row.id), row.nombre]));
  return { rows, categories };
}

export async function buildFinanceContext({ agentId, spaceId, db, query = '', now = new Date() }) {
  const current = periodKey(now);
  const periods = [0, -1, -2].map((offset) => shiftPeriod(current, offset));
  const needsMovements = ['spending_report_analyst', 'budget_assistant'].includes(agentId);

  if (['document_finance_ingestor', 'transaction_classifier', 'knowledge_guide', 'support_coordinator', 'account_settings_guide'].includes(agentId)) return null;

  let movementData = { rows: [], categories: new Map() };
  if (needsMovements) movementData = await readMovementSummaries(spaceId, db, periods);

  if (agentId === 'spending_report_analyst') {
    return {
      scope: 'Resumen de movimientos confirmados por periodo y moneda. Sin descripciones, comercios ni cuentas.',
      periods: periods.map((period) => ({
        period,
        totalsByCurrency: summarizeMovements(movementData.rows, movementData.categories, period),
      })),
    };
  }

  if (agentId === 'budget_assistant') {
    const [budgetRows, categoryRows] = await Promise.all([
      db.Presupuesto.findAll({
        where: { espacio_financiero_id: spaceId, activo: true, periodo_clave: current },
        attributes: ['categoria_id', 'categoria_nombre', 'monto_limite', 'moneda'],
        raw: true,
      }),
      db.Categoria.findAll({
        where: { espacio_financiero_id: spaceId }, attributes: ['id', 'nombre'], raw: true,
      }),
    ]);
    const categories = new Map(categoryRows.map((row) => [String(row.id), row.nombre]));
    const spentByCategory = new Map();
    for (const movement of movementData.rows) {
      if (datePeriod(movement.fecha) !== current) continue;
      const kind = movementKind(movement);
      if (kind !== 'expense' && kind !== 'card_expense') continue;
      const category = movementData.categories.get(String(movement.categoria_id)) || 'Otros';
      const key = `${movement.moneda || 'CRC'}:${category}`;
      spentByCategory.set(key, (spentByCategory.get(key) || 0) + numeric(movement.monto));
    }
    return {
      period: current,
      budgets: budgetRows.map((row) => {
        const category = row.categoria_nombre || categories.get(String(row.categoria_id)) || 'Otros';
        const currency = row.moneda || 'CRC';
        const spentAmount = spentByCategory.get(`${currency}:${category}`) || 0;
        return {
          category,
          currency,
          limit: numeric(row.monto_limite),
          confirmedSpent: spentAmount,
          available: numeric(row.monto_limite) - spentAmount,
        };
      }),
    };
  }

  if (agentId === 'savings_planner') {
    const goals = await db.Meta.findAll({
      where: { espacio_financiero_id: spaceId, estado: 'ACTIVA' },
      attributes: ['categoria_nombre', 'monto_objetivo', 'monto_actual', 'moneda', 'fecha_objetivo'],
      raw: true,
    });
    return {
      goals: goals.map((goal) => {
        const target = numeric(goal.monto_objetivo);
        const saved = numeric(goal.monto_actual);
        return {
          category: goal.categoria_nombre || 'Otros',
          currency: goal.moneda || 'CRC',
          target,
          saved,
          remaining: Math.max(0, target - saved),
          progressPercent: target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0,
          targetDate: goal.fecha_objetivo || null,
        };
      }),
    };
  }

  if (agentId === 'commitments_guide') {
    const wantsDebt = /deuda|pr[eé]stamo|debo|me deben|acreedor|cuota/i.test(query);
    const wantsService = /servicio|recibo|vencimiento|vence|electricidad|agua|internet|tel[eé]fono/i.test(query);
    const includeDebt = wantsDebt || !wantsService;
    const includeService = wantsService;
    const context = {};

    if (includeDebt) {
      const debts = await db.Deuda.findAll({
        where: { espacio_financiero_id: spaceId, estado: 'ACTIVA' },
        attributes: ['tipo', 'categoria_nombre', 'monto_original', 'saldo_actual', 'moneda', 'fecha_vencimiento'],
        raw: true,
      });
      const totals = {};
      for (const debt of debts) {
        const currency = debt.moneda || 'CRC';
        const direction = debt.tipo === 'POR_COBRAR' ? 'receivable' : 'payable';
        const key = `${direction}_${currency}`;
        totals[key] = (totals[key] || 0) + numeric(debt.saldo_actual);
      }
      context.debtTotalsByDirectionAndCurrency = totals;
      context.activeDebts = debts.map((debt) => ({
        direction: debt.tipo === 'POR_COBRAR' ? 'receivable' : 'payable',
        category: debt.categoria_nombre || 'Otros',
        originalAmount: numeric(debt.monto_original),
        remaining: numeric(debt.saldo_actual),
        currency: debt.moneda || 'CRC',
        dueDate: debt.fecha_vencimiento || null,
      }));
    }

    if (includeService) {
      const services = await db.Servicio.findAll({
        where: { espacio_financiero_id: spaceId, activa: true },
        attributes: ['categoria', 'monto_estimado', 'moneda', 'frecuencia', 'fecha_vencimiento', 'dias_recordatorio'],
        raw: true,
      });
      context.services = services.map((service) => ({
        category: service.categoria,
        estimatedAmount: numeric(service.monto_estimado),
        currency: service.moneda || 'CRC',
        frequency: service.frecuencia,
        dueDate: service.fecha_vencimiento || null,
        reminderDays: Number(service.dias_recordatorio || 0),
      }));
    }

    return context;
  }

  return null;
}
