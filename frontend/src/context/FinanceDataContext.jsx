import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { accountHasMovements, calculateAccountBalance, calculateCardBalance, calculateDebtRemaining, calculateGoalSaved, calculateSummary, getCurrentPeriodKey, getPeriodKey } from '../utils/financeCalculations.js';

const STORAGE_KEY = 'verdia.frontend.finance.v2';

const initialMovements = [
  { id: 'm1', date: '2026-11-09', name: 'Walmart', category: 'Alimentación', type: 'expense', amount: 15500, currency: 'CRC', status: 'confirmed', paymentMethod: 'credit_card', cardId: 'c1' },
  { id: 'm2', date: '2026-11-09', name: 'ICE', category: 'Servicios', type: 'expense', amount: 28350, currency: 'CRC', status: 'confirmed', originAccountId: 'a1' },
  { id: 'm3', date: '2026-11-03', name: 'Salario', category: 'Salario', type: 'income', amount: 620000, currency: 'CRC', status: 'confirmed', destinationAccountId: 'a1' },
  { id: 'm4', date: '2026-11-02', name: 'Uber', category: 'Transporte', type: 'expense', amount: 6200, currency: 'CRC', status: 'confirmed', originAccountId: 'a1' },
];

const LEGACY_BUDGET_PERIOD = getPeriodKey(initialMovements[0]?.date);

const initialData = {
  settings: { baseCurrency: 'CRC' },
  accounts: [
    { id: 'a1', name: 'BAC Principal', type: 'bank', currency: 'CRC', initialBalance: 425000, openingDate: '2026-11-01', archived: false },
    { id: 'a2', name: 'Efectivo', type: 'cash', currency: 'CRC', initialBalance: 0, openingDate: '2026-11-01', archived: false },
  ],
  movements: initialMovements,
  budgets: [
    { id: 'b1', name: 'Alimentación', spent: 0, limit: 100000, currency: 'CRC', period: LEGACY_BUDGET_PERIOD, type: 'FIJO', adjustments: [] },
    { id: 'b2', name: 'Transporte', spent: 0, limit: 60000, currency: 'CRC', period: LEGACY_BUDGET_PERIOD, type: 'TEMPORAL', adjustments: [] },
    { id: 'b3', name: 'Entretenimiento', spent: 0, limit: 40000, currency: 'CRC', period: LEGACY_BUDGET_PERIOD, type: 'TEMPORAL', adjustments: [] },
  ],
  goals: [
    { id: 'g1', title: 'Viaje a la playa', category: 'Viajes', target: 600000, saved: 360000, currency: 'CRC' },
    { id: 'g2', title: 'Laptop', category: 'Tecnología', target: 600000, saved: 250000, currency: 'CRC' },
  ],
  debts: [
    { id: 'd1', title: 'Préstamo personal', category: 'Préstamos', total: 850000, remaining: 493000, detail: 'Faltan 6 meses', direction: 'owed', currency: 'CRC' },
    { id: 'd2', title: 'Dinero prestado', category: 'Préstamos', total: 200000, remaining: 120000, detail: 'Pendiente de cobro', direction: 'receivable', currency: 'CRC' },
  ],
  cards: [
    { id: 'c1', marca: 'VISA', tipo: 'Crédito', ultimosCuatro: '1234', balanceOwed: 104500, limit: 500000, pagoMinimo: 12000, fechaCorte: '25 nov', fechaVencimiento: '05 dic', currency: 'CRC' },
  ],
};

function inferOpeningDate(account, movements) {
  const dates = movements
    .filter((movement) => movement.originAccountId === account.id || movement.destinationAccountId === account.id)
    .map((movement) => movement.date)
    .filter(Boolean)
    .sort();
  return account.openingDate || dates[0] || new Date().toISOString().slice(0, 10);
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('verdia.frontend.finance.v1');
    if (!raw) return initialData;
    const saved = JSON.parse(raw);
    const savedMovements = saved.movements || initialData.movements;
    const latestMovementPeriod = [...savedMovements].filter((movement) => movement?.date).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]?.date;
    const legacyBudgetPeriod = latestMovementPeriod ? getPeriodKey(latestMovementPeriod) : LEGACY_BUDGET_PERIOD;
    const legacyMovements = savedMovements.map((movement) => ({
      ...movement,
      type: movement.type === 'card_expense' ? 'expense' : movement.type,
      paymentMethod: movement.type === 'card_expense' ? 'credit_card' : (movement.paymentMethod || undefined),
      originAccountId: movement.type === 'expense' && movement.paymentMethod !== 'credit_card' ? (movement.originAccountId || 'a1') : movement.originAccountId,
      destinationAccountId: movement.type === 'income' ? (movement.destinationAccountId || 'a1') : movement.destinationAccountId,
    }));
    const accounts = (saved.accounts || initialData.accounts).map((account) => ({
      ...account,
      openingDate: inferOpeningDate(account, legacyMovements),
      archived: Boolean(account.archived),
    }));
    return {
      ...initialData,
      ...saved,
      settings: { ...initialData.settings, ...(saved.settings || {}) },
      accounts,
      movements: legacyMovements.length ? legacyMovements : initialData.movements,
      goals: (saved.goals || initialData.goals).map((goal) => ({ ...goal, category: goal.category || 'Otros', initialSaved: Number(goal.initialSaved ?? goal.saved ?? 0) })),
      debts: (saved.debts || initialData.debts).map((debt) => ({ ...debt, category: debt.category || 'Otros', initialRemaining: Number(debt.initialRemaining ?? debt.remaining ?? 0) })),
      budgets: (saved.budgets || initialData.budgets).map((budget) => ({
        ...budget,
        period: budget.period || legacyBudgetPeriod,
        type: budget.type === 'TEMPORAL' ? 'TEMPORAL' : 'FIJO',
        adjustments: Array.isArray(budget.adjustments) ? budget.adjustments : [],
      })),
    };
  } catch {
    return initialData;
  }
}

function usePersistedState() {
  const [data, setData] = useState(loadData);
  const update = (next) => {
    setData((current) => {
      const value = typeof next === 'function' ? next(current) : next;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
      return value;
    });
  };
  return [data, update];
}

const uid = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const today = () => new Date().toISOString().slice(0, 10);
const FinanceDataContext = createContext(null);

export function FinanceDataProvider({ children }) {
  const [data, setData] = usePersistedState();
  const ensureFixedBudgetsForPeriod = useCallback((targetPeriod) => setData((current) => {
    const budgets = [...(current.budgets || [])];
    const [targetYear, targetMonth] = String(targetPeriod).split('-').map(Number);
    if (!targetYear || !targetMonth || String(targetPeriod) < getCurrentPeriodKey()) return current;

    const periods = budgets.map((item) => item.period).filter(Boolean).sort();
    if (!periods.length) return current;
    const earliestPeriod = periods[0];
    const [startYear, startMonth] = earliestPeriod.split('-').map(Number);
    let cursor = new Date(startYear, startMonth - 1, 1);
    const target = new Date(targetYear, targetMonth - 1, 1);

    while (cursor <= target) {
      const period = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
      const previousDate = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1);
      const previousPeriod = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, '0')}`;
      const existing = budgets.filter((item) => item.period === period);
      const previousFixed = budgets.filter((item) => item.period === previousPeriod && item.type === 'FIJO');

      previousFixed.forEach((source) => {
        const alreadyExists = existing.some((item) => item.name === source.name);
        if (!alreadyExists) {
          budgets.push({
            ...source,
            id: uid('b'),
            period,
            adjustments: [],
            carriedFromBudgetId: source.id,
            carriedFromPeriod: previousPeriod,
          });
        }
      });

      cursor.setMonth(cursor.getMonth() + 1);
    }

    return budgets.length === (current.budgets || []).length ? current : { ...current, budgets };
  }), [setData]);
  const api = useMemo(() => ({
    data: {
      ...data,
      goals: (data.goals || []).map((goal) => ({ ...goal, saved: calculateGoalSaved(goal, data.movements || []) })),
      debts: (data.debts || []).map((debt) => ({ ...debt, remaining: calculateDebtRemaining(debt, data.movements || []) })),
      cards: (data.cards || []).map((card) => ({ ...card, saldoPendiente: calculateCardBalance(card, data.movements || []), balanceOwed: calculateCardBalance(card, data.movements || []) })),
    },
    summary: calculateSummary(data),
    getAccountBalance: (accountId, throughDate = null) => {
      const account = (data.accounts || []).find((item) => item.id === accountId);
      return account ? calculateAccountBalance(account, data.movements || [], throughDate) : 0;
    },
    accountHasMovements: (accountId) => accountHasMovements(accountId, data.movements || []),
    addAccount: (account) => setData((current) => ({ ...current, accounts: [...(current.accounts || []), { ...account, id: uid('a'), archived: false, openingDate: account.openingDate || today() }] })),
    updateAccount: (id, account) => setData((current) => ({
      ...current,
      accounts: current.accounts.map((item) => {
        if (item.id !== id) return item;
        const hasMovements = accountHasMovements(id, current.movements || []);
        return {
          ...item,
          ...account,
          initialBalance: hasMovements ? item.initialBalance : account.initialBalance,
          currency: hasMovements ? item.currency : account.currency,
        };
      }),
    })),
    archiveAccount: (id) => setData((current) => {
      const account = current.accounts.find((item) => item.id === id);
      if (!account || Math.abs(calculateAccountBalance(account, current.movements || [])) > 0.000001) return current;
      return { ...current, accounts: current.accounts.map((item) => item.id === id ? { ...item, archived: true } : item) };
    }),
    reactivateAccount: (id) => setData((current) => ({ ...current, accounts: current.accounts.map((item) => item.id === id ? { ...item, archived: false } : item) })),
    deleteAccount: (id) => setData((current) => {
      if (accountHasMovements(id, current.movements || [])) return current;
      return { ...current, accounts: current.accounts.filter((item) => item.id !== id) };
    }),
    addMovement: (movement) => setData((current) => ({ ...current, movements: [{ ...movement, id: movement.id || uid('m'), history: movement.history || [] }, ...(current.movements || [])] })),
    updateMovement: (id, movement) => setData((current) => ({ ...current, movements: current.movements.map((item) => item.id === id ? { ...item, ...movement, history: [...(item.history || []), { changedAt: today(), snapshot: item }] } : item) })),
    confirmMovement: (id, changes = {}) => setData((current) => ({ ...current, movements: current.movements.map((item) => item.id === id && item.status === 'planned' ? { ...item, ...changes, status: 'confirmed', date: changes.date || today(), history: [...(item.history || []), { changedAt: today(), action: 'confirmed', snapshot: item }] } : item) })),
    cancelMovement: (id) => setData((current) => ({ ...current, movements: current.movements.map((item) => item.id === id ? { ...item, status: item.status === 'confirmed' ? 'voided' : 'canceled', history: [...(item.history || []), { changedAt: today(), action: item.status === 'confirmed' ? 'voided' : 'canceled', snapshot: item }] } : item) })),
    removeMovement: (id) => setData((current) => ({ ...current, movements: current.movements.map((item) => item.id === id ? { ...item, status: item.status === 'confirmed' ? 'voided' : 'canceled', history: [...(item.history || []), { changedAt: today(), action: item.status === 'confirmed' ? 'voided' : 'canceled', snapshot: item }] } : item) })),
    addBudget: (budget) => setData((current) => ({ ...current, budgets: [...current.budgets, { ...budget, id: uid('b') }] })),
    ensureFixedBudgetsForPeriod,
    updateBudget: (id, budget) => setData((current) => ({ ...current, budgets: current.budgets.map((item) => item.id === id ? { ...item, ...budget, adjustments: budget.adjustments || item.adjustments || [] } : item) })),
    adjustBudget: (id, adjustment) => setData((current) => ({
      ...current,
      budgets: current.budgets.map((item) => item.id === id ? {
        ...item,
        limit: Number(adjustment.newLimit),
        adjustments: [
          ...(item.adjustments || []),
          {
            id: uid('ba'),
            changedAt: today(),
            previousLimit: Number(item.limit),
            newLimit: Number(adjustment.newLimit),
            difference: Number(adjustment.newLimit) - Number(item.limit),
            reason: adjustment.reason || 'Corrección del presupuesto',
            note: adjustment.note || '',
          },
        ],
      } : item),
    })),
    removeBudget: (id) => setData((current) => ({ ...current, budgets: current.budgets.filter((item) => item.id !== id) })),
    addGoal: (goal) => setData((current) => ({ ...current, goals: [...current.goals, { ...goal, id: uid('g'), initialSaved: Number(goal.saved || 0) }] })),
    updateGoal: (id, goal) => setData((current) => ({ ...current, goals: current.goals.map((item) => item.id === id ? { ...item, ...goal, initialSaved: Number(goal.saved ?? item.initialSaved ?? item.saved ?? 0) } : item) })),
    removeGoal: (id) => setData((current) => ({ ...current, goals: current.goals.filter((item) => item.id !== id) })),
    addDebt: (debt) => setData((current) => ({ ...current, debts: [...current.debts, { ...debt, id: debt.id || uid('d'), initialRemaining: Number(debt.initialRemaining ?? debt.remaining ?? 0) }] })),
    updateDebt: (id, debt) => setData((current) => ({ ...current, debts: current.debts.map((item) => item.id === id ? { ...item, ...debt, initialRemaining: Number(debt.remaining ?? item.initialRemaining ?? item.remaining ?? 0) } : item) })),
    removeDebt: (id) => setData((current) => ({ ...current, debts: current.debts.filter((item) => item.id !== id) })),
    addCard: (card) => setData((current) => ({ ...current, cards: [...current.cards, { ...card, id: uid('c') }] })),
    updateCard: (id, card) => setData((current) => ({ ...current, cards: current.cards.map((item) => item.id === id ? { ...item, ...card } : item) })),
    removeCard: (id) => setData((current) => ({ ...current, cards: current.cards.filter((item) => item.id !== id) })),
  }), [data, setData]);
  return <FinanceDataContext.Provider value={api}>{children}</FinanceDataContext.Provider>;
}

export function useFinanceData() {
  const value = useContext(FinanceDataContext);
  if (!value) throw new Error('useFinanceData debe utilizarse dentro de FinanceDataProvider');
  return value;
}

export const formatMoney = (value, currency = 'CRC') => {
  const locale = currency === 'USD' ? 'en-US' : 'es-CR';
  const symbol = currency === 'USD' ? '$' : '₡';
  return `${symbol}${Number(value || 0).toLocaleString(locale, { maximumFractionDigits: 2 })}`;
};
