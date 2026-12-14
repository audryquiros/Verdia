import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getSession } from '../services/auth.js';
import { api as httpApi, apiFetch } from '../services/api.js';
import { acknowledgeFinanceSync, markFinanceSyncPending, readFinanceSyncPending } from '../services/financeSyncQueue.js';
import { accountHasMovements, calculateAccountBalance, calculateCardBalance, calculateDebtRemaining, calculateGoalSaved, calculateSummary, getCurrentPeriodKey, getPeriodKey } from '../utils/financeCalculations.js';

const STORAGE_KEY = 'verdia.frontend.finance.v2';
const STORAGE_OWNER_KEY = 'verdia.frontend.finance.v2.owner';

const LEGACY_BUDGET_PERIOD = getCurrentPeriodKey();

const emptyData = {
  settings: { baseCurrency: 'CRC' },
  accounts: [], movements: [], budgets: [], goals: [], debts: [], services: [], cards: [],
};

function inferOpeningDate(account, movements) {
  const dates = movements
    .filter((movement) => movement.originAccountId === account.id || movement.destinationAccountId === account.id)
    .map((movement) => movement.date)
    .filter(Boolean)
    .sort();
  return account.openingDate || dates[0] || new Date().toISOString().slice(0, 10);
}

function loadData(storageKey = STORAGE_KEY) {
  try {
    const raw = localStorage.getItem(storageKey) || (storageKey === STORAGE_KEY ? localStorage.getItem('verdia.frontend.finance.v1') : null);
    if (!raw) return emptyData;
    const parsed = JSON.parse(raw);
    const { cardStatements: _legacyCardStatements, ...saved } = parsed;
    const savedMovements = saved.movements || [];
    const latestMovementPeriod = [...savedMovements].filter((movement) => movement?.date).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]?.date;
    const legacyBudgetPeriod = latestMovementPeriod ? getPeriodKey(latestMovementPeriod) : LEGACY_BUDGET_PERIOD;
    let legacyMovements = savedMovements.map((movement) => ({
      ...movement,
      type: movement.type === 'card_expense' ? 'expense' : movement.type,
      paymentMethod: movement.type === 'card_expense' ? 'credit_card' : (movement.paymentMethod || undefined),
      originAccountId: movement.type === 'expense' && movement.paymentMethod !== 'credit_card' ? (movement.originAccountId || 'a1') : movement.originAccountId,
      destinationAccountId: movement.type === 'income' ? (movement.destinationAccountId || 'a1') : movement.destinationAccountId,
    }));
    let accounts = (saved.accounts || []).map((account) => ({
      ...account,
      openingDate: inferOpeningDate(account, legacyMovements),
      archived: Boolean(account.archived),
    }));
    let goals = (saved.goals || []).map((goal) => ({
      ...goal,
      category: goal.category || 'Otros',
      initialSaved: Number(goal.initialSaved ?? goal.saved ?? 0),
    }));

    // Migración local: las metas no crean cuentas propias.
    // El Sobre queda asociado a una cuenta existente y su saldo se descuenta
    // del saldo disponible de esa cuenta.
    const legacyGoalAccountIds = new Set(
      accounts.filter((account) => account.type === 'goal_sobre' || account.goalId).map((account) => account.id)
    );
    accounts = accounts.filter((account) => !legacyGoalAccountIds.has(account.id));

    goals = goals.map((goal) => ({
      ...goal,
      accountId: goal.accountId || null,
      sobreAccountId: undefined,
    }));

    // Migración: el saldo que una meta ya tenía guardado pasa a quedar
    // respaldado por un movimiento de aporte. Así el progreso del Sobre
    // queda reconstruible desde Movimientos y no depende de editar
    // manualmente el campo `saved`.
    const goalMovements = [...legacyMovements];
    goals = goals.map((goal) => {
      const hasGoalMovements = goalMovements.some((movement) => movement.goalId === goal.id);
      const baseline = Number(goal.initialSaved ?? goal.saved ?? 0);
      if (!hasGoalMovements && baseline > 0 && goal.accountId) {
        const account = accounts.find((item) => item.id === goal.accountId);
        goalMovements.push({
          id: uid('m'),
          date: goal.createdAt || account?.openingDate || new Date().toISOString().slice(0, 10),
          name: `Aporte inicial a meta: ${goal.title}`,
          category: 'Otros',
          type: 'goal_contribution',
          amount: baseline,
          currency: goal.currency || account?.currency || 'CRC',
          status: 'confirmed',
          originAccountId: goal.accountId,
          goalId: goal.id,
          history: [],
        });
        return { ...goal, initialSaved: 0, saved: 0 };
      }
      return goal;
    });

    return {
      ...emptyData,
      ...saved,
      settings: { ...emptyData.settings, ...(saved.settings || {}) },
      accounts,
      movements: goalMovements,
      goals,
      debts: (saved.debts || []).map((debt) => ({ ...debt, category: debt.category || 'Otros', initialRemaining: Number(debt.initialRemaining ?? debt.remaining ?? 0) })),
      budgets: (saved.budgets || []).map((budget) => ({
        ...budget,
        period: budget.period || legacyBudgetPeriod,
        type: budget.type === 'TEMPORAL' ? 'TEMPORAL' : 'FIJO',
        adjustments: Array.isArray(budget.adjustments) ? budget.adjustments : [],
      })),
      services: saved.services || [],
      cards: saved.cards || [],
    };
  } catch {
    return emptyData;
  }
}

function getUserStorageKey(userId) {
  return userId == null ? STORAGE_KEY : `${STORAGE_KEY}.user.${String(userId)}`;
}

function loadUserData(userId, storageKey) {
  if (userId == null) return loadData(storageKey);
  if (localStorage.getItem(storageKey)) return loadData(storageKey);

  const currentOwner = localStorage.getItem(STORAGE_OWNER_KEY);
  if (currentOwner && currentOwner !== String(userId)) return emptyData;

  const legacyData = loadData(STORAGE_KEY);
  localStorage.setItem(storageKey, JSON.stringify(legacyData));
  localStorage.setItem(STORAGE_OWNER_KEY, String(userId));
  return legacyData;
}

function usePersistedState(userId) {
  const storageKey = getUserStorageKey(userId);
  const [data, setData] = useState(() => loadUserData(userId, storageKey));
  const [serverCalculations, setServerCalculations] = useState(null);
  const dataRef = useRef(data);
  const syncQueueRef = useRef(Promise.resolve());
  const [readyToken, setReadyToken] = useState(null);
  const sessionToken = getSession()?.token || null;
  const update = useCallback((next) => {
    setServerCalculations(null);
    setData((current) => {
      const value = typeof next === 'function' ? next(current) : next;
      dataRef.current = value;
      localStorage.setItem(storageKey, JSON.stringify(value));
      if (userId != null) markFinanceSyncPending(userId);
      return value;
    });
  }, [storageKey, userId]);

  const hydrateRemoteData = useCallback((remoteData, calculations = null) => {
    dataRef.current = remoteData;
    localStorage.setItem(storageKey, JSON.stringify(remoteData));
    setServerCalculations(calculations);
    setData(remoteData);
  }, [storageKey]);

  const savePendingState = useCallback((token, ownerId, snapshot) => {
    const pending = readFinanceSyncPending(ownerId);
    if (!pending) return Promise.resolve();

    const save = syncQueueRef.current.catch(() => undefined)
      .then(() => apiFetchSave(token, snapshot));
    syncQueueRef.current = save;
    return save.then((result) => {
      if (acknowledgeFinanceSync(ownerId, pending.revision) && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('verdia:finance-sync-complete', { detail: { userId: ownerId } }));
      }
      return result;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    let loading = false;
    const readyTokenRef = { current: null };
    setReadyToken(null);
    if (!sessionToken || userId == null) return undefined;

    const markReady = () => {
      if (cancelled) return;
      readyTokenRef.current = sessionToken;
      setReadyToken(sessionToken);
    };

    const loadRemote = async () => {
      if (loading || cancelled) return;
      loading = true;
      try {
        if (readFinanceSyncPending(userId)) {
          markReady();
          return;
        }

        const { data: remoteData, calculations } = await httpApi.get(`/finance/state?period=${getCurrentPeriodKey()}`, { token: sessionToken });
        if (cancelled) return;

        // A local edit made while the GET was in flight takes priority and is uploaded next.
        if (readFinanceSyncPending(userId)) {
          markReady();
          return;
        }

        if (remoteData && typeof remoteData === 'object') {
          hydrateRemoteData(remoteData, calculations || null);
        } else {
          setServerCalculations(null);
          // Queue the first local-to-database copy; the normal save effect performs it.
          markFinanceSyncPending(userId);
        }
        markReady();
      } catch (error) {
        if (!cancelled) {
          console.error('No se pudo cargar el estado financiero remoto:', error);
          if (readFinanceSyncPending(userId)) markReady();
        }
      } finally {
        loading = false;
      }
    };

    const retryWhenOnline = () => {
      if (readFinanceSyncPending(userId) && readyTokenRef.current === sessionToken) {
        savePendingState(sessionToken, userId, dataRef.current)
          .catch((error) => console.error('No se pudo reintentar la sincronización financiera:', error));
      } else if (readyTokenRef.current !== sessionToken) {
        loadRemote();
      }
    };

    const refreshAfterSync = (event) => {
      if (String(event.detail?.userId) === String(userId) && !readFinanceSyncPending(userId)) loadRemote();
    };
    const refreshAfterVeraRecord = (event) => {
      if (String(event.detail?.userId) === String(userId) && !readFinanceSyncPending(userId)) loadRemote();
    };

    loadRemote();
    window.addEventListener('online', retryWhenOnline);
    window.addEventListener('verdia:finance-sync-complete', refreshAfterSync);
    window.addEventListener('verdia:finance-record-updated', refreshAfterVeraRecord);
    return () => {
      cancelled = true;
      window.removeEventListener('online', retryWhenOnline);
      window.removeEventListener('verdia:finance-sync-complete', refreshAfterSync);
      window.removeEventListener('verdia:finance-record-updated', refreshAfterVeraRecord);
    };
  }, [hydrateRemoteData, savePendingState, sessionToken, userId]);

  useEffect(() => {
    if (!sessionToken || userId == null || readyToken !== sessionToken) return undefined;
    const pending = readFinanceSyncPending(userId);
    if (!pending) return undefined;
    const timer = window.setTimeout(() => {
      savePendingState(sessionToken, userId, data)
        .catch((error) => console.error('No se pudo guardar el estado financiero remoto:', error));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [data, readyToken, savePendingState, sessionToken, userId]);

  return [data, update, serverCalculations, hydrateRemoteData];
}

async function apiFetchSave(token, data) {
  return apiFetch('/finance/state', { method: 'PUT', token, body: JSON.stringify({ data }) });
}

const uid = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const today = () => new Date().toISOString().slice(0, 10);
const FinanceDataContext = createContext(null);

export function FinanceDataProvider({ children, userId = null }) {
  const [data, setData, serverCalculations, hydrateRemoteData] = usePersistedState(userId);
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
  const getPeriodCalculations = useCallback(async (periods, options = {}) => {
    const sessionToken = getSession()?.token || null;
    if (!sessionToken || userId == null || readFinanceSyncPending(userId)) return null;
    const params = new URLSearchParams({
      periods: (Array.isArray(periods) ? periods : [periods]).join(','),
      currency: options.currency || data.settings?.baseCurrency || 'CRC',
      evolutionType: options.evolutionType || 'expense',
      evolutionCategory: options.evolutionCategory || 'all',
      ...(options.referenceDate ? { referenceDate: options.referenceDate } : {}),
    });
    try {
      return await httpApi.get(`/finance/calculations?${params}`, { token: sessionToken });
    } catch (error) {
      console.error('No se pudieron cargar los cálculos financieros del periodo:', error);
      return null;
    }
  }, [data.settings?.baseCurrency, userId]);
  const validateMovement = useCallback(async (movement, excludeMovementId = null) => {
    const sessionToken = getSession()?.token || null;
    if (!sessionToken || userId == null || readFinanceSyncPending(userId)) return { available: false };
    try {
      const result = await httpApi.post('/finance/movements/validate', { movement, excludeMovementId }, { token: sessionToken });
      if (readFinanceSyncPending(userId)) return { available: false };
      return { available: true, ...result };
    } catch (error) {
      console.error('No se pudo validar el movimiento en el servidor:', error);
      return { available: false };
    }
  }, [userId]);
  const applyFinanceCommand = useCallback(async (command) => {
    const sessionToken = getSession()?.token || null;
    if (!sessionToken || userId == null || readFinanceSyncPending(userId)) return { available: false };
    try {
      const result = await httpApi.post('/finance/commands', { ...command, changedAt: today() }, { token: sessionToken });
      if (readFinanceSyncPending(userId)) return { available: false };
      if (!result.applied) return { available: true, success: false, message: result.message };
      hydrateRemoteData(result.data, result.calculations || null);
      return { available: true, success: true };
    } catch (error) {
      console.error('No se pudo aplicar el cambio financiero en el servidor:', error);
      return { available: false };
    }
  }, [hydrateRemoteData, userId]);
  const api = useMemo(() => ({
    data: {
      ...data,
      accounts: (data.accounts || []).map((account) => ({ ...account, balance: serverCalculations?.accountBalances?.[account.id] ?? calculateAccountBalance(account, data.movements || [], null, data.goals || []) })),
      goals: (data.goals || []).map((goal) => {
        const saved = serverCalculations?.goalBalances?.[goal.id] ?? calculateGoalSaved(goal, data.movements || []);
        const progress = serverCalculations?.goalProgress?.[goal.id] ?? (goal.target > 0 ? Math.min(100, Math.round((saved / goal.target) * 100)) : 0);
        return { ...goal, saved, progress };
      }),
      debts: (data.debts || []).map((debt) => {
        const remaining = serverCalculations?.debtBalances?.[debt.id] ?? calculateDebtRemaining(debt, data.movements || []);
        const progress = serverCalculations?.debtProgress?.[debt.id] ?? (debt.total > 0 ? Math.min(100, Math.round((1 - remaining / debt.total) * 100)) : 0);
        return { ...debt, remaining, progress };
      }),
      cards: (data.cards || []).map((card) => {
        const balance = serverCalculations?.cardBalances?.[card.id] ?? calculateCardBalance(card, data.movements || []);
        const availableCredit = serverCalculations?.cardAvailableCredit?.[card.id] ?? Math.max(0, Number(card.limiteCredito || card.limit || 0) - balance);
        return { ...card, saldoPendiente: balance, balanceOwed: balance, availableCredit };
      }),
    },
    summary: serverCalculations?.periodKey === getCurrentPeriodKey() ? serverCalculations.summary : calculateSummary(data),
    periodCalculationsVersion: serverCalculations,
    getPeriodCalculations,
    validateMovement,
    applyFinanceCommand,
    getAccountBalance: (accountId, throughDate = null) => {
      const account = (data.accounts || []).find((item) => item.id === accountId);
      if (!throughDate && serverCalculations?.accountBalances && Object.hasOwn(serverCalculations.accountBalances, accountId)) return serverCalculations.accountBalances[accountId];
      return account ? calculateAccountBalance(account, data.movements || [], throughDate, data.goals || []) : 0;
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
      if (!account || Math.abs(calculateAccountBalance(account, current.movements || [], null, current.goals || [])) > 0.000001) return current;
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
    addGoal: (goal) => setData((current) => {
      const accountId = goal.accountId || null;
      const initialContribution = Number(goal.saved || 0);
      if (!accountId) return current;

      const account = (current.accounts || []).find((item) => item.id === accountId && !item.archived);
      if (!account) return current;

      const available = calculateAccountBalance(account, current.movements || [], null, current.goals || []);
      if (initialContribution > available + 0.000001) return current;

      const goalId = uid('g');
      const goalRecord = {
        ...goal,
        id: goalId,
        accountId,
        initialSaved: 0,
        saved: 0,
      };
      const movement = initialContribution > 0 ? {
        id: uid('m'),
        date: today(),
        name: `Aporte inicial a meta: ${goal.title}`,
        category: 'Otros',
        type: 'goal_contribution',
        amount: initialContribution,
        currency: goal.currency || account.currency || 'CRC',
        status: 'confirmed',
        originAccountId: accountId,
        goalId,
        history: [],
      } : null;

      return {
        ...current,
        goals: [...(current.goals || []), goalRecord],
        movements: movement ? [movement, ...(current.movements || [])] : current.movements || [],
      };
    }),
    updateGoal: (id, goal) => setData((current) => {
      const existing = current.goals.find((item) => item.id === id);
      if (!existing) return current;
      const hasMovements = (current.movements || []).some((movement) => movement.goalId === id);
      const nextAccountId = goal.accountId ?? existing.accountId ?? null;
      // Una vez que el Sobre tiene historial, su cuenta asociada no se cambia
      // editando la meta: el cambio de dinero entre cuentas debe quedar
      // representado por movimientos explícitos.
      if (hasMovements && nextAccountId !== existing.accountId) return current;
      const nextSaved = Number(goal.saved ?? existing.initialSaved ?? existing.saved ?? 0);
      return {
        ...current,
        goals: current.goals.map((item) => item.id === id ? {
          ...item,
          ...goal,
          accountId: nextAccountId,
          initialSaved: hasMovements ? item.initialSaved : nextSaved,
          saved: hasMovements ? item.saved : nextSaved,
        } : item),
      };
    }),
    removeGoal: (id) => setData((current) => {
      const goal = current.goals.find((item) => item.id === id);
      if (!goal) return current;
      const hasMovements = (current.movements || []).some((movement) => movement.goalId === id);
      if (hasMovements || calculateGoalSaved(goal, current.movements || []) > 0.000001) return current;
      return {
        ...current,
        goals: current.goals.filter((item) => item.id !== id),
      };
    }),
    addDebt: (debt) => setData((current) => ({ ...current, debts: [...current.debts, { ...debt, id: debt.id || uid('d'), initialRemaining: Number(debt.initialRemaining ?? debt.remaining ?? 0) }] })),
    updateDebt: (id, debt) => setData((current) => ({ ...current, debts: current.debts.map((item) => item.id === id ? { ...item, ...debt, initialRemaining: Number(debt.remaining ?? item.initialRemaining ?? item.remaining ?? 0) } : item) })),
    removeDebt: (id) => setData((current) => ({ ...current, debts: current.debts.filter((item) => item.id !== id) })),
    addService: (service) => setData((current) => ({ ...current, services: [...(current.services || []), { ...service, id: uid('s'), active: true, createdAt: today(), payments: [] }] })),
    updateService: (id, service) => setData((current) => ({ ...current, services: (current.services || []).map((item) => item.id === id ? { ...item, ...service } : item) })),
    removeService: (id) => setData((current) => ({ ...current, services: (current.services || []).filter((item) => item.id !== id) })),
    registerServicePayment: (serviceId, payment, movement) => setData((current) => {
      const service = (current.services || []).find((item) => item.id === serviceId);
      if (!service || service.payments?.some((entry) => entry.id === payment.id)) return current;
      return {
        ...current,
        services: current.services.map((item) => item.id === serviceId ? {
          ...item,
          payments: [...(item.payments || []), { ...payment, movementId: movement.id, submittedAt: today() }],
          lastSubmittedPeriod: payment.periodKey,
        } : item),
        movements: [{ ...movement, history: movement.history || [] }, ...(current.movements || [])],
      };
    }),
    reviewServicePayment: (serviceId, paymentId, { amount, date, confirm }) => setData((current) => {
      const service = (current.services || []).find((item) => item.id === serviceId);
      const payment = service?.payments?.find((item) => item.id === paymentId);
      const movement = (current.movements || []).find((item) => item.id === payment?.movementId && item.status === 'planned');
      if (payment?.status !== 'pending_confirmation' || !movement) return current;
      if (!confirm && amount === payment.amount && amount === movement.amount && date === payment.date && date === movement.date) return current;
      const changedAt = today();
      return {
        ...current,
        services: (current.services || []).map((item) => item.id === serviceId ? {
          ...item,
          payments: item.payments.map((entry) => entry.id === paymentId ? {
            ...entry, amount, date, ...(confirm ? { status: 'confirmed', confirmedAt: changedAt } : {}),
          } : entry),
        } : item),
        movements: (current.movements || []).map((item) => item.id === movement.id ? {
          ...item, amount, date, ...(confirm ? { status: 'confirmed' } : {}),
          history: [...(item.history || []), { changedAt, ...(confirm ? { action: 'confirmed' } : {}), snapshot: item }],
        } : item),
      };
    }),
    addCard: (card) => setData((current) => ({ ...current, cards: [...current.cards, { ...card, id: uid('c') }] })),
    updateCard: (id, card) => setData((current) => ({ ...current, cards: current.cards.map((item) => item.id === id ? { ...item, ...card } : item) })),
    removeCard: (id) => setData((current) => ({ ...current, cards: current.cards.filter((item) => item.id !== id) })),
  }), [applyFinanceCommand, data, getPeriodCalculations, serverCalculations, setData, validateMovement]);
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
