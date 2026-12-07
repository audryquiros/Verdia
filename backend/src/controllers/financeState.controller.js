import { applyFinanceCommand, replaceFinanceState, readFinanceState } from '../services/financeState.service.js';
import { calculateFinanceCalculations, calculatePeriodAnalysis, getFinancePeriodKey, validateGoalMovement } from '../utils/financeCalculations.js';
import { Op } from 'sequelize';

const EMPTY_COLLECTIONS = ['Cuenta', 'Tarjeta', 'Deuda', 'Meta', 'Presupuesto', 'Movimiento', 'Servicio'];

export async function getFinanceState(req, res, next) {
  try {
    const db = req.app.locals.db;
    const data = await readFinanceState(req.auth.user.id, db);
    const workspace = await db.EspacioFinanciero.findOne({ where: { usuario_id: req.auth.user.id, activo: true }, order: [['id', 'ASC']] });
    if (!workspace) return res.json({ data: null, calculations: null });
    const counts = await Promise.all(EMPTY_COLLECTIONS.map((name) => db[name].count({ where: { espacio_financiero_id: workspace.id, clave_local: { [Op.not]: null } } })));
    const hasFinanceData = counts.some((count) => count > 0);
    const period = req.query.period || getFinancePeriodKey();
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      return res.status(400).json({ message: 'El periodo debe tener el formato AAAA-MM.' });
    }
    return res.json({
      data: hasFinanceData ? data : null,
      calculations: hasFinanceData ? calculateFinanceCalculations(data, period) : null,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getFinanceCalculations(req, res, next) {
  try {
    const periods = String(req.query.periods || req.query.period || getFinancePeriodKey()).split(',');
    const currency = req.query.currency || 'CRC';
    const evolutionType = req.query.evolutionType || 'expense';
    const evolutionCategory = req.query.evolutionCategory || 'all';
    const referenceDate = req.query.referenceDate || new Date().toISOString().slice(0, 10);
    if (periods.length > 8 || periods.some((period) => !/^\d{4}-(0[1-9]|1[0-2])$/.test(period))) {
      return res.status(400).json({ message: 'Los periodos deben tener formato AAAA-MM y no superar ocho.' });
    }
    if (!['CRC', 'USD'].includes(currency)) return res.status(400).json({ message: 'La moneda debe ser CRC o USD.' });
    if (!['expense', 'income'].includes(evolutionType)) return res.status(400).json({ message: 'El tipo de evolución no es válido.' });
    const parsedReferenceDate = new Date(`${referenceDate}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(referenceDate) || Number.isNaN(parsedReferenceDate.valueOf()) || parsedReferenceDate.toISOString().slice(0, 10) !== referenceDate) {
      return res.status(400).json({ message: 'La fecha de referencia debe tener el formato AAAA-MM-DD.' });
    }
    const data = await readFinanceState(req.auth.user.id, req.app.locals.db);
    return res.json(calculatePeriodAnalysis(data, periods, currency, { evolutionType, evolutionCategory, referenceDate }));
  } catch (error) {
    return next(error);
  }
}

export async function validateFinanceMovement(req, res, next) {
  try {
    const movement = req.body?.movement;
    if (!movement || typeof movement !== 'object' || Array.isArray(movement)) {
      return res.status(400).json({ valid: false, message: 'El movimiento debe ser un objeto.' });
    }
    const data = await readFinanceState(req.auth.user.id, req.app.locals.db);
    return res.json(validateGoalMovement(data, movement, req.body?.excludeMovementId || null));
  } catch (error) {
    return next(error);
  }
}

export async function applyFinanceCommandController(req, res, next) {
  try {
    const db = req.app.locals.db;
    const command = req.body || {};
    const result = await db.sequelize.transaction(async (transaction) => {
      const currentData = await readFinanceState(req.auth.user.id, db, transaction);
      const change = applyFinanceCommand(currentData, command);
      if (change.error) return { applied: false, valid: false, message: change.error };

      const candidate = change.movement;
      const initialGoalContribution = command.action === 'create_goal' && Number(command.goal?.saved || 0) > 0
        ? { type: 'goal_initial_contribution', status: 'confirmed', amount: Number(command.goal.saved), accountId: command.goal.accountId }
        : null;
      const validation = initialGoalContribution
        ? validateGoalMovement(currentData, initialGoalContribution)
        : candidate ? validateGoalMovement(currentData, candidate, change.excludeMovementId || null) : { valid: true };
      if (!validation.valid) return { applied: false, valid: false, message: validation.message };
      if (change.noChange) return { applied: true, data: currentData, calculations: calculateFinanceCalculations(currentData, getFinancePeriodKey()) };

      await replaceFinanceState({ userId: req.auth.user.id, data: change.data, db, transaction });
      const savedData = await readFinanceState(req.auth.user.id, db, transaction);
      return { applied: true, data: savedData, calculations: calculateFinanceCalculations(savedData, getFinancePeriodKey()) };
    });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

export async function saveFinanceState(req, res, next) {
  try {
    const data = req.body?.data;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return res.status(400).json({ message: 'El estado financiero debe ser un objeto.' });
    }
    const db = req.app.locals.db;
    const result = await db.sequelize.transaction((transaction) => replaceFinanceState({ userId: req.auth.user.id, data, db, transaction }));
    return res.json({ saved: true, counts: result.counts });
  } catch (error) {
    return next(error);
  }
}
