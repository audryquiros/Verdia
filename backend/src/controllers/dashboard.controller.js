import { getDashboardSummary } from '../services/dashboard.service.js';
import { getFinancePeriodKey } from '../utils/financeCalculations.js';

export async function getDashboard(req, res, next) {
  try {
    const periodKey = req.query.period || getFinancePeriodKey();
    const currency = req.query.currency || null;
    if (typeof periodKey !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periodKey)) {
      return res.status(400).json({ message: 'El periodo debe usar el formato AAAA-MM.' });
    }
    if (currency != null && !['CRC', 'USD'].includes(currency)) {
      return res.status(400).json({ message: 'La moneda debe ser CRC o USD.' });
    }
    const data = await getDashboardSummary(req.auth.user.id, req.app.locals.db, { periodKey, currency });
    return res.json(data);
  } catch (error) {
    return next(error);
  }
}
