import { readFinanceState } from './financeState.service.js';
import {
  calculateFinanceSummary,
  calculateGoalSaved,
  calculatePlanBreakdown,
  calculatePlanExecution,
  getFinancePeriodKey,
} from '../utils/financeCalculations.js';

function getBestActiveGoal(goals = []) {
  const active = goals.filter((goal) => goal.status !== 'completed');
  if (!active.length) return null;
  const goal = active.reduce((best, current) => {
    const bestProgress = Number(best.target) > 0 ? Number(best.saved || 0) / Number(best.target) : 0;
    const currentProgress = Number(current.target) > 0 ? Number(current.saved || 0) / Number(current.target) : 0;
    return currentProgress > bestProgress ? current : best;
  });
  const target = Number(goal.target || 0);
  const saved = Number(goal.saved || 0);
  return {
    id: goal.id,
    nombre: goal.title,
    montoActual: saved,
    montoObjetivo: target,
    progress: target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0,
    moneda: goal.currency,
  };
}

export async function getDashboardSummary(userId, db, { now = new Date(), periodKey = getFinancePeriodKey(now), currency = null } = {}) {
  const data = await readFinanceState(userId, db);
  const summary = calculateFinanceSummary(data, periodKey);
  const summaryCurrency = currency || summary.baseCurrency;
  const currencySummary = calculateFinanceSummary(data, periodKey, summaryCurrency);
  const planExecution = calculatePlanExecution(data, periodKey, summary.baseCurrency);
  const planBreakdown = calculatePlanBreakdown(data, periodKey, summary.baseCurrency);
  const goals = (data.goals || []).map((goal) => {
    const saved = calculateGoalSaved(goal, data.movements || []);
    const target = Number(goal.target || 0);
    return {
      ...goal,
      saved,
      progress: target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0,
    };
  });
  const user = await db.Usuario.findByPk(userId, { attributes: ['id', 'nombre', 'apellido', 'email', 'foto_url'] });
  const [periodYear, periodMonth] = periodKey.split('-').map(Number);
  const monthStart = new Date(periodYear, periodMonth - 1, 1);
  const monthEnd = new Date(periodYear, periodMonth, 1);
  const categoryExpenses = Object.entries(currencySummary.spentByCategory)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, value]) => ({
      name,
      value,
      percent: Math.round((value / (Object.values(currencySummary.spentByCategory).reduce((total, amount) => total + amount, 0) || 1)) * 100),
    }));
  const budgetCategories = new Set((data.budgets || [])
    .filter((budget) => budget.currency === summary.baseCurrency && budget.period === periodKey)
    .map((budget) => budget.name || budget.category));
  const spent = Object.entries(summary.spentByCategory)
    .filter(([category]) => budgetCategories.has(category))
    .reduce((total, [, value]) => total + value, 0);
  const recentMovements = [...summary.periodConfirmed]
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    .slice(0, 5)
    .map((movement) => ({
      id: movement.id,
      comercio: movement.name || 'Movimiento',
      descripcion: movement.name || '',
      categoria: movement.category || 'Sin categoría',
      fecha: movement.date,
      tipo: movement.type,
      monto: Number(movement.amount || 0),
      moneda: movement.currency,
    }));

  return {
    user: user ? {
      id: user.id,
      nombre: user.nombre,
      apellido: user.apellido,
      email: user.email,
      foto_url: user.foto_url,
    } : null,
    month: {
      label: monthStart.toLocaleDateString('es-CR', { month: 'long', year: 'numeric' }),
      start: monthStart.toISOString(),
      end: monthEnd.toISOString(),
    },
    balance: summary.tengo,
    income: summary.income,
    expenses: summary.expenses,
    goal: getBestActiveGoal(goals),
    budget: {
      total: summary.budget,
      spent,
      available: Math.max(0, summary.budget - spent),
      progress: summary.budget ? Math.min(100, Math.round((spent / summary.budget) * 100)) : 0,
    },
    categoryExpenses,
    recentMovements,
    summary,
    currencySummary,
    planExecution,
    planBreakdown,
    goals,
  };
}
