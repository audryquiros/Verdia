const money = (value) => Number(value || 0);

export function getSystemToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function isFutureSystemDate(value) {
  const date = typeof value === 'string' ? value.slice(0, 10) : '';
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date > getSystemToday();
}

export function validateConfirmedMovementDate(movement) {
  if (movement?.status !== 'confirmed') return { valid: true };
  const date = typeof movement.date === 'string' ? movement.date.slice(0, 10) : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { valid: false, message: 'La fecha del movimiento no es válida.' };
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return { valid: false, message: 'La fecha del movimiento no es válida.' };
  }
  if (isFutureSystemDate(date)) return { valid: false, message: 'La fecha del movimiento no puede ser posterior a hoy.' };
  return { valid: true };
}

export function getFinancePeriodKey(date = new Date()) {
  const value = date instanceof Date ? date : new Date(`${date}T12:00:00`);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}`;
}

export function movementAffectsAccount(movement, accountId) {
  if (movement.status !== 'confirmed') return 0;
  const amount = money(movement.amount);

  if (movement.type === 'income') return movement.destinationAccountId === accountId ? amount : 0;
  if (movement.type === 'expense') {
    return movement.paymentMethod === 'credit_card' || movement.cardId
      ? 0
      : (movement.originAccountId === accountId ? -amount : 0);
  }
  if (movement.type === 'card_expense') return 0;
  if (movement.type === 'transfer') {
    if (movement.originAccountId === accountId) return -amount;
    if (movement.destinationAccountId === accountId) return amount;
    return 0;
  }
  if (movement.type === 'goal_contribution' || movement.type === 'debt_given' || movement.type === 'debt_origin_given') {
    return movement.originAccountId === accountId ? -amount : 0;
  }
  if (movement.type === 'goal_withdrawal' || movement.type === 'debt_received' || movement.type === 'debt_origin_received' || movement.type === 'debt_collection') {
    return movement.destinationAccountId === accountId ? amount : 0;
  }
  if (movement.type === 'debt_payment' || movement.type === 'card_payment') {
    return movement.originAccountId === accountId ? -amount : 0;
  }
  if (movement.type === 'adjustment') {
    if (movement.destinationAccountId === accountId) return amount;
    if (movement.originAccountId === accountId) return -amount;
  }
  return 0;
}

export function calculateAccountBalance(account, movements = [], throughDate = null, goals = []) {
  const relevant = throughDate
    ? movements.filter((movement) => movement.date && movement.date <= throughDate)
    : movements;
  const initialEnvelopeAmount = goals
    .filter((goal) => goal.accountId === account.id)
    .reduce((total, goal) => total + money(goal.initialSaved ?? 0), 0);

  return money(account.initialBalance) - initialEnvelopeAmount
    + relevant.reduce((total, movement) => total + movementAffectsAccount(movement, account.id), 0);
}

export function calculateCardBalance(card, movements = []) {
  return Math.max(0, movements
    .filter((movement) => movement.status === 'confirmed' && movement.cardId === card.id)
    .reduce((total, movement) => {
      if ((movement.type === 'expense' && movement.paymentMethod === 'credit_card') || movement.type === 'card_expense') return total + money(movement.amount);
      if (movement.type === 'card_payment') return total - money(movement.amount);
      return total;
    }, 0));
}

export function calculateDebtRemaining(debt, movements = []) {
  const baseline = money(debt.initialRemaining ?? debt.remaining);
  const delta = movements
    .filter((movement) => movement.status === 'confirmed' && movement.debtId === debt.id)
    .reduce((total, movement) => {
      if (debt.direction === 'owed') {
        if (movement.type === 'debt_received' || movement.type === 'debt_origin_received') return total + money(movement.amount);
        if (movement.type === 'debt_payment') return total - money(movement.amount);
      } else {
        if (movement.type === 'debt_given' || movement.type === 'debt_origin_given') return total + money(movement.amount);
        if (movement.type === 'debt_collection') return total - money(movement.amount);
      }
      return total;
    }, 0);
  return Math.max(0, baseline + delta);
}

export function validateGoalMovement(data, movement, excludeMovementId = null) {
  const dateValidation = validateConfirmedMovementDate(movement);
  if (!dateValidation.valid) return dateValidation;
  const isInitialContribution = movement?.type === 'goal_initial_contribution';
  if (!['goal_contribution', 'goal_withdrawal'].includes(movement?.type) && !isInitialContribution) {
    return { valid: true };
  }
  if (movement.status !== 'confirmed') return { valid: true };
  const amount = Number(movement.amount);
  if (!Number.isFinite(amount) || amount <= 0) return { valid: false, message: 'El monto del movimiento debe ser mayor que cero.' };
  if (isInitialContribution) {
    const account = (data.accounts || []).find((item) => item.id === movement.accountId && !item.archived);
    if (!account) return { valid: false, message: 'La cuenta seleccionada no está disponible.' };
    const available = calculateAccountBalance(account, data.movements || [], null, data.goals || []);
    if (amount > available + 0.000001) return { valid: false, message: 'El aporte inicial supera el saldo disponible de la cuenta.' };
    return { valid: true };
  }
  const goal = (data.goals || []).find((item) => item.id === movement.goalId);
  if (!goal) return { valid: false, message: 'La meta seleccionada ya no está disponible.' };
  const movements = (data.movements || []).filter((item) => item.id !== excludeMovementId);

  if (movement.type === 'goal_contribution') {
    if (!goal.accountId) return { valid: false, message: 'La meta debe estar asociada a una cuenta.' };
    if (movement.originAccountId !== goal.accountId) return { valid: false, message: 'El aporte debe salir de la cuenta asociada a la meta.' };
    const account = (data.accounts || []).find((item) => item.id === goal.accountId && !item.archived);
    if (!account) return { valid: false, message: 'La cuenta asociada a la meta no está disponible.' };
    const available = calculateAccountBalance(account, movements, null, data.goals || []);
    if (amount > available + 0.000001) {
      return { valid: false, message: 'El aporte supera el saldo disponible de la cuenta asociada.' };
    }
    return { valid: true };
  }

  if (!goal.accountId) return { valid: false, message: 'La meta debe estar asociada a una cuenta.' };
  const saved = calculateGoalSaved(goal, movements);
  if (movement.destinationAccountId !== goal.accountId) return { valid: false, message: 'El retiro debe regresar a la cuenta asociada a la meta.' };
  if (amount > saved + 0.000001) {
    return { valid: false, message: 'El retiro supera el saldo guardado de la meta.' };
  }
  return { valid: true };
}

export function calculateFinanceSummary(data, periodKey = getFinancePeriodKey(), currencyOverride = null) {
  const baseCurrency = currencyOverride || data.settings?.baseCurrency || 'CRC';
  const activeAccounts = (data.accounts || []).filter((account) => !account.archived);
  const movements = data.movements || [];
  const confirmed = movements.filter((movement) => movement.status === 'confirmed');
  const periodConfirmed = confirmed.filter((movement) => getFinancePeriodKey(movement.date) === periodKey);
  const periodPlanned = movements.filter((movement) =>
    ['planned', 'overdue'].includes(movement.status) && getFinancePeriodKey(movement.date) === periodKey
  );

  const balancesByCurrency = activeAccounts.reduce((result, account) => {
    result[account.currency] = (result[account.currency] || 0)
      + calculateAccountBalance(account, movements, null, data.goals || []);
    return result;
  }, {});
  const accounts = activeAccounts.map((account) => ({
    ...account,
    balance: calculateAccountBalance(account, movements, null, data.goals || []),
  }));

  const income = periodConfirmed
    .filter((movement) => movement.type === 'income' && movement.currency === baseCurrency)
    .reduce((total, movement) => total + money(movement.amount), 0);
  const expenses = periodConfirmed
    .filter((movement) => ['expense', 'card_expense'].includes(movement.type) && movement.currency === baseCurrency)
    .reduce((total, movement) => total + money(movement.amount), 0);
  const plannedExpenses = periodPlanned
    .filter((movement) => ['expense', 'card_expense'].includes(movement.type) && movement.currency === baseCurrency)
    .reduce((total, movement) => total + money(movement.amount), 0);

  const reservedByCurrency = (currency) => {
    const confirmedByCategory = {};
    periodConfirmed
      .filter((movement) => ['expense', 'card_expense'].includes(movement.type)
        && movement.currency === currency && movement.category
        && !(movement.type === 'expense' && movement.paymentMethod === 'credit_card'))
      .forEach((movement) => {
        confirmedByCategory[movement.category] = (confirmedByCategory[movement.category] || 0) + money(movement.amount);
      });

    const plannedByCategory = {};
    periodPlanned
      .filter((movement) => ['expense', 'card_expense'].includes(movement.type)
        && movement.currency === currency && movement.category)
      .forEach((movement) => {
        plannedByCategory[movement.category] = (plannedByCategory[movement.category] || 0) + money(movement.amount);
      });

    const budgetByCategory = {};
    (data.budgets || [])
      .filter((budget) => budget.currency === currency && budget.period === periodKey)
      .forEach((budget) => {
        const category = budget.name || budget.category;
        if (category) budgetByCategory[category] = (budgetByCategory[category] || 0) + money(budget.limit);
      });

    const categories = new Set([...Object.keys(budgetByCategory), ...Object.keys(plannedByCategory)]);
    return [...categories].reduce((total, category) => {
      const budgetPending = Math.max(0, (budgetByCategory[category] || 0) - (confirmedByCategory[category] || 0));
      return total + Math.max(budgetPending, plannedByCategory[category] || 0);
    }, 0);
  };

  const spentByCategory = {};
  periodConfirmed
    .filter((movement) => ['expense', 'card_expense'].includes(movement.type) && movement.currency === baseCurrency)
    .forEach((movement) => {
      spentByCategory[movement.category] = (spentByCategory[movement.category] || 0) + money(movement.amount);
    });

  const budget = (data.budgets || [])
    .filter((item) => item.currency === baseCurrency && item.period === periodKey)
    .reduce((total, item) => total + money(item.limit), 0);
  const apartado = reservedByCurrency(baseCurrency);

  return {
    baseCurrency,
    periodKey,
    accounts,
    balancesByCurrency,
    tengo: balancesByCurrency[baseCurrency] || 0,
    apartado,
    libre: (balancesByCurrency[baseCurrency] || 0) - apartado,
    apartadoByCurrency: Object.fromEntries(['CRC', 'USD'].map((currency) => [currency, reservedByCurrency(currency)])),
    libreByCurrency: Object.fromEntries(['CRC', 'USD'].map((currency) => [currency, (balancesByCurrency[currency] || 0) - reservedByCurrency(currency)])),
    income,
    expenses,
    plannedExpenses,
    budget,
    spentByCategory,
    periodConfirmed,
    periodPlanned,
    currencyMismatch: activeAccounts.some((account) => account.currency !== baseCurrency),
  };
}

export function calculateGoalSaved(goal, movements = []) {
  const baseline = money(goal.initialSaved ?? goal.saved);
  const delta = movements
    .filter((movement) => movement.status === 'confirmed' && movement.goalId === goal.id)
    .reduce((total, movement) => {
      if (movement.type === 'goal_contribution') return total + money(movement.amount);
      if (movement.type === 'goal_withdrawal') return total - money(movement.amount);
      return total;
    }, 0);
  return Math.max(0, baseline + delta);
}

export function calculateFinanceCalculations(data, periodKey = getFinancePeriodKey()) {
  const movements = data.movements || [];
  const goals = data.goals || [];
  return {
    periodKey,
    summary: calculateFinanceSummary(data, periodKey),
    accountBalances: Object.fromEntries((data.accounts || []).map((account) => [
      account.id, calculateAccountBalance(account, movements, null, goals),
    ])),
    goalBalances: Object.fromEntries(goals.map((goal) => [goal.id, calculateGoalSaved(goal, movements)])),
    goalProgress: Object.fromEntries(goals.map((goal) => {
      const saved = calculateGoalSaved(goal, movements);
      const target = money(goal.target);
      return [goal.id, target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0];
    })),
    debtBalances: Object.fromEntries((data.debts || []).map((debt) => [debt.id, calculateDebtRemaining(debt, movements)])),
    debtProgress: Object.fromEntries((data.debts || []).map((debt) => {
      const total = money(debt.total);
      const remaining = calculateDebtRemaining(debt, movements);
      return [debt.id, total > 0 ? Math.min(100, Math.round((1 - remaining / total) * 100)) : 0];
    })),
    cardBalances: Object.fromEntries((data.cards || []).map((card) => [card.id, calculateCardBalance(card, movements)])),
    cardAvailableCredit: Object.fromEntries((data.cards || []).map((card) => [
      card.id, Math.max(0, money(card.limiteCredito || card.limit) - calculateCardBalance(card, movements)),
    ])),
  };
}

const normalizeCategory = (value) => String(value || '').trim().toLocaleLowerCase('es-CR');

export function serviceOccurrencesInPeriod(service, period) {
  if (!service?.dueDate || !period) return 0;
  const [year, month] = period.split('-').map(Number);
  const [dueYear, dueMonth, dueDay] = String(service.dueDate).split('-').map(Number);
  if (!year || !month || !dueYear || !dueMonth || !dueDay) return 0;

  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0);
  const anchor = new Date(dueYear, dueMonth - 1, dueDay);
  const frequency = service.frequency || 'monthly';
  if (frequency === 'yearly') return year >= dueYear && anchor.getMonth() === month - 1 ? 1 : 0;
  if (frequency === 'bimonthly') {
    const monthDistance = (year - dueYear) * 12 + (month - dueMonth);
    return monthDistance >= 0 && monthDistance % 2 === 0 ? 1 : 0;
  }
  if (frequency === 'weekly') {
    let count = 0;
    const cursor = new Date(anchor);
    while (cursor < start) cursor.setDate(cursor.getDate() + 7);
    while (cursor <= end) {
      count += 1;
      cursor.setDate(cursor.getDate() + 7);
    }
    return count;
  }
  const monthDistance = (year - dueYear) * 12 + (month - dueMonth);
  return monthDistance >= 0 ? 1 : 0;
}

export function calculatePlanExecution(data, period, currency = 'CRC') {
  const budgets = (data.budgets || []).filter((item) => item.period === period && (item.currency || 'CRC') === currency);
  const budgetCategories = new Set(budgets.map((item) => normalizeCategory(item.name || item.category)).filter(Boolean));
  const confirmedBudgetTotal = (data.movements || [])
    .filter((movement) => String(movement.date || '').slice(0, 7) === period
      && movement.currency === currency && movement.status === 'confirmed' && movement.type === 'expense'
      && !movement.serviceId && !movement.servicePaymentId && budgetCategories.has(normalizeCategory(movement.category)))
    .reduce((total, movement) => total + money(movement.amount), 0);
  const services = (data.services || []).filter((service) => service.active !== false && (service.currency || 'CRC') === currency);
  const plannedServices = services.reduce((total, service) => total + money(service.amount) * serviceOccurrencesInPeriod(service, period), 0);
  const confirmedServices = services.reduce((total, service) => total + (service.payments || [])
    .filter((payment) => payment.status === 'confirmed' && (payment.currency || service.currency || 'CRC') === currency && payment.periodKey === period)
    .reduce((sum, payment) => sum + money(payment.amount), 0), 0);
  const plannedBudget = budgets.reduce((total, item) => total + money(item.limit), 0);
  const planned = plannedBudget + plannedServices;
  const confirmed = confirmedBudgetTotal + confirmedServices;
  return {
    planned,
    confirmed,
    remaining: planned - confirmed,
    executionRate: planned > 0 ? (confirmed / planned) * 100 : 0,
    progressPercent: planned > 0 ? Math.min(100, Math.round((confirmed / planned) * 100)) : 0,
    hasPlan: planned > 0,
    plannedBudget,
    plannedServices,
    confirmedBudget: confirmedBudgetTotal,
    confirmedServices,
  };
}

export function calculatePlanBreakdown(data, period, currency = 'CRC') {
  const budgets = (data.budgets || []).filter((item) => item.period === period && (item.currency || 'CRC') === currency);
  const services = (data.services || []).filter((item) => item.active !== false
    && (item.currency || 'CRC') === currency && serviceOccurrencesInPeriod(item, period) > 0);
  const categories = budgets.map((budget) => {
    const name = budget.name || budget.category || 'Otros';
    const confirmed = (data.movements || []).filter((movement) => String(movement.date || '').slice(0, 7) === period
      && movement.currency === currency && movement.status === 'confirmed' && movement.type === 'expense'
      && !movement.serviceId && !movement.servicePaymentId
      && normalizeCategory(movement.category) === normalizeCategory(name))
      .reduce((total, movement) => total + money(movement.amount), 0);
    return { name, planned: money(budget.limit), confirmed, remaining: money(budget.limit) - confirmed };
  });
  const serviceRows = services.map((service) => {
    const occurrences = serviceOccurrencesInPeriod(service, period);
    const planned = money(service.amount) * occurrences;
    const confirmed = (service.payments || []).filter((payment) => payment.status === 'confirmed'
      && (payment.currency || service.currency || 'CRC') === currency && payment.periodKey === period)
      .reduce((total, payment) => total + money(payment.amount), 0);
    return { name: service.name || service.provider || 'Servicio', provider: service.provider, planned, confirmed, remaining: planned - confirmed };
  });
  return { categories, services: serviceRows };
}

export function calculatePeriodAnalysis(data, periods, currency = 'CRC', { evolutionType = 'expense', evolutionCategory = 'all', referenceDate = new Date().toISOString().slice(0, 10) } = {}) {
  const periodSummaries = Object.fromEntries(periods.map((period) => {
    const summary = calculateFinanceSummary(data, period, currency);
    const plannedByCategory = {};
    summary.periodPlanned
      .filter((movement) => movement.type === 'expense' && movement.category)
      .forEach((movement) => {
        plannedByCategory[movement.category] = (plannedByCategory[movement.category] || 0) + money(movement.amount);
      });
    const budgetRows = (data.budgets || [])
      .filter((budget) => budget.period === period && (budget.currency || 'CRC') === currency)
      .map((budget) => {
        const name = budget.name || budget.category || 'Otros';
        const limit = money(budget.limit);
        const spent = money(summary.spentByCategory[name]);
        const planned = money(plannedByCategory[name]);
        return {
          id: budget.id,
          name,
          limit,
          spent,
          planned,
          surplus: limit - spent,
          progress: limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0,
          availableAfterPlanned: limit - spent - planned,
        };
      });
    return [period, {
      spentByCategory: summary.spentByCategory,
      plannedByCategory,
      budgetRows,
      planExecution: calculatePlanExecution(data, period, currency),
    }];
  }));

  const period = periods[0];
  const previousDate = new Date(Number(period.slice(0, 4)), Number(period.slice(5, 7)) - 2, 1);
  const previousPeriod = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, '0')}`;
  const selectedMovements = (data.movements || []).filter((movement) => String(movement.date || '').slice(0, 7) === period
    && movement.currency === currency && movement.status === 'confirmed');
  const reportExpenses = selectedMovements.filter((movement) => movement.type === 'expense');
  const reportIncome = selectedMovements.filter((movement) => movement.type === 'income');
  const income = reportIncome.reduce((total, movement) => total + money(movement.amount), 0);
  const expenses = reportExpenses.reduce((total, movement) => total + money(movement.amount), 0);
  const categoryTotals = {};
  reportExpenses.forEach((movement) => {
    const name = movement.category || 'Otros';
    categoryTotals[name] = (categoryTotals[name] || 0) + money(movement.amount);
  });
  const categoryTotal = Object.values(categoryTotals).reduce((total, value) => total + value, 0);
  const categories = Object.entries(categoryTotals).map(([name, value]) => ({
    name, value, percent: categoryTotal ? (value / categoryTotal) * 100 : 0,
  })).sort((a, b) => b.value - a.value);
  const previousExpenses = (data.movements || [])
    .filter((movement) => String(movement.date || '').slice(0, 7) === previousPeriod
      && movement.currency === currency && movement.status === 'confirmed' && movement.type === 'expense')
    .reduce((total, movement) => total + money(movement.amount), 0);
  const [year, month] = period.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const weeklyValues = [0, 0, 0, 0, 0];
  selectedMovements.forEach((movement) => {
    if (evolutionType === 'expense' ? movement.type !== 'expense' : movement.type !== 'income') return;
    if (evolutionCategory !== 'all' && (movement.category || 'Otros') !== evolutionCategory) return;
    const day = Number(String(movement.date).slice(8, 10));
    const index = Math.min(4, Math.floor((day - 1) / 7));
    weeklyValues[index] += money(movement.amount);
  });

  return {
    period,
    currency,
    evolutionType,
    evolutionCategory,
    serviceSummary: calculateServiceSummary(data, referenceDate),
    previousPeriod,
    income,
    expenses,
    difference: income - expenses,
    unspentRate: income > 0 ? Math.max(0, ((income - expenses) / income) * 100) : 0,
    categories,
    previousExpenses,
    expenseChange: previousExpenses > 0 ? ((expenses - previousExpenses) / previousExpenses) * 100 : null,
    weekly: { labels: ['1–7', '8–14', '15–21', '22–28', `29–${daysInMonth}`], values: weeklyValues },
    periodSummaries,
  };
}

function dateDifferenceInDays(start, end) {
  const [startYear, startMonth, startDay] = start.split('-').map(Number);
  const [endYear, endMonth, endDay] = end.split('-').map(Number);
  return Math.round((Date.UTC(endYear, endMonth - 1, endDay) - Date.UTC(startYear, startMonth - 1, startDay)) / 86_400_000);
}

function advanceServiceDueDate(date, service, referenceDate) {
  if (!date) return null;
  if (date >= referenceDate) return date;
  if (service.frequency === 'weekly') {
    let next = date;
    while (next < referenceDate) {
      const [year, month, day] = next.split('-').map(Number);
      const value = new Date(Date.UTC(year, month - 1, day + 7));
      next = value.toISOString().slice(0, 10);
    }
    return next;
  }
  const step = service.frequency === 'bimonthly' ? 2 : service.frequency === 'yearly' ? 12 : 1;
  let next = date;
  while (next < referenceDate) {
    const [year, month, day] = next.split('-').map(Number);
    const firstOfTargetMonth = new Date(Date.UTC(year, month - 1 + step, 1));
    const targetYear = firstOfTargetMonth.getUTCFullYear();
    const targetMonth = firstOfTargetMonth.getUTCMonth();
    const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    next = `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
  }
  return next;
}

export function calculateServiceSummary(data, referenceDate = new Date().toISOString().slice(0, 10)) {
  const currentPeriod = referenceDate.slice(0, 7);
  const services = (data.services || []).filter((service) => service.active !== false);
  const serviceStates = Object.fromEntries(services.map((service) => {
    const dueDate = advanceServiceDueDate(service.dueDate, service, referenceDate);
    const days = dueDate ? dateDifferenceInDays(referenceDate, dueDate) : null;
    const servicePeriod = dueDate ? dueDate.slice(0, 7) : currentPeriod;
    const submitted = (service.payments || []).some((payment) => payment.periodKey === servicePeriod && payment.status !== 'rejected');
    return [service.id, { dueDate, days, currentPeriod: servicePeriod, submitted }];
  }));
  const unpaid = services.filter((service) => !serviceStates[service.id].submitted && serviceStates[service.id].dueDate);
  const totalDue = unpaid.reduce((totals, service) => {
    const currency = service.currency || 'CRC';
    totals[currency] = (totals[currency] || 0) + money(service.amount);
    return totals;
  }, { CRC: 0, USD: 0 });
  const dueSoonCount = unpaid.filter((service) => serviceStates[service.id].days >= 0 && serviceStates[service.id].days <= 7).length;
  const payments = (data.services || []).flatMap((service) => service.payments || [])
    .filter((payment) => payment.status === 'confirmed' && String(payment.date || '').slice(0, 7) === currentPeriod);
  const paidThisMonth = payments.reduce((totals, payment) => {
    const currency = payment.currency || 'CRC';
    totals[currency] = (totals[currency] || 0) + money(payment.amount);
    return totals;
  }, { CRC: 0, USD: 0 });
  return { referenceDate, period: currentPeriod, serviceStates, unpaidCount: unpaid.length, dueSoonCount, totalDue, paidThisMonth };
}
