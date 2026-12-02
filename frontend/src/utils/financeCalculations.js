const money = (value) => Number(value || 0);

export function getPeriodKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(`${date}T12:00:00`);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getCurrentPeriodKey() {
  return getPeriodKey(new Date());
}

export function movementAffectsAccount(movement, accountId) {
  if (movement.status !== 'confirmed') return 0;
  const amount = money(movement.amount);
  if (movement.type === 'income') return movement.destinationAccountId === accountId ? amount : 0;
  if (movement.type === 'expense') {
    return movement.paymentMethod === 'credit_card' || movement.cardId ? 0 : (movement.originAccountId === accountId ? -amount : 0);
  }
  if (movement.type === 'card_expense') return 0;
  if (movement.type === 'transfer') {
    if (movement.originAccountId === accountId) return -amount;
    if (movement.destinationAccountId === accountId) return amount;
    return 0;
  }
  if (movement.type === 'debt_received' || movement.type === 'debt_origin_received') return movement.destinationAccountId === accountId ? amount : 0;
  if (movement.type === 'debt_given' || movement.type === 'debt_origin_given') return movement.originAccountId === accountId ? -amount : 0;
  if (movement.type === 'debt_collection') return movement.destinationAccountId === accountId ? amount : 0;
  if (movement.type === 'debt_payment' || movement.type === 'card_payment') return movement.originAccountId === accountId ? -amount : 0;
  if (movement.type === 'adjustment') {
    if (movement.destinationAccountId === accountId) return amount;
    if (movement.originAccountId === accountId) return -amount;
  }
  return 0;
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

export function calculateCardBalance(card, movements = []) {
  const baseline = money(card.balanceOwed ?? card.saldoPendiente);
  const delta = movements
    .filter((movement) => movement.status === 'confirmed' && movement.cardId === card.id)
    .reduce((total, movement) => {
      if ((movement.type === 'expense' && movement.paymentMethod === 'credit_card') || movement.type === 'card_expense') return total + money(movement.amount);
      if (movement.type === 'card_payment') return total - money(movement.amount);
      return total;
    }, 0);
  return Math.max(0, baseline + delta);
}

export function calculateAccountBalance(account, movements, throughDate = null) {
  const relevant = throughDate
    ? movements.filter((movement) => movement.date && movement.date <= throughDate)
    : movements;
  return money(account.initialBalance) + relevant.reduce((total, movement) => total + movementAffectsAccount(movement, account.id), 0);
}

export function accountHasMovements(accountId, movements = []) {
  return movements.some((movement) => movement.originAccountId === accountId || movement.destinationAccountId === accountId);
}

export function calculateSummary(data, periodKey = getCurrentPeriodKey()) {
  const baseCurrency = data.settings?.baseCurrency || 'CRC';
  const activeAccounts = (data.accounts || []).filter((account) => !account.archived);
  const movements = data.movements || [];
  const confirmed = movements.filter((movement) => movement.status === 'confirmed');
  const periodConfirmed = confirmed.filter((movement) => getPeriodKey(movement.date) === periodKey);
  const periodPlanned = movements.filter((movement) => movement.status === 'planned' && getPeriodKey(movement.date) === periodKey);
  const currencyMismatch = activeAccounts.some((account) => account.currency !== baseCurrency);
  const accounts = activeAccounts.map((account) => ({ ...account, balance: calculateAccountBalance(account, movements) }));
  const balancesByCurrency = accounts.reduce((result, account) => {
    result[account.currency] = (result[account.currency] || 0) + account.balance;
    return result;
  }, {});
  const tengo = balancesByCurrency[baseCurrency] || 0;
  const income = periodConfirmed.filter((movement) => movement.type === 'income' && movement.currency === baseCurrency).reduce((total, movement) => total + money(movement.amount), 0);
  const expenses = periodConfirmed.filter((movement) => ['expense', 'card_expense'].includes(movement.type) && movement.currency === baseCurrency).reduce((total, movement) => total + money(movement.amount), 0);
  const plannedExpenses = periodPlanned.filter((movement) => ['expense', 'card_expense'].includes(movement.type) && movement.currency === baseCurrency).reduce((total, movement) => total + money(movement.amount), 0);
  const reservedByCurrency = (currency) => {
    // Libre no descuenta deudas personales: una deuda existente es una obligación
    // que se muestra en Deudas y solo afecta el dinero cuando ocurre un movimiento real.
    // El apartado sí contempla únicamente dinero que ya está comprometido o reservado
    // según las reglas de Verdia: planificación, saldo pendiente de tarjeta y
    // movimientos confirmados de metas.
    const planned = periodPlanned
      .filter((movement) => ['expense', 'card_expense'].includes(movement.type) && movement.currency === currency)
      .reduce((total, movement) => total + money(movement.amount), 0);

    // Una compra con crédito todavía no salió de una cuenta, por eso su deuda de
    // tarjeta sí se reserva del Libre. El pago posterior ya reduce la cuenta y
    // también la deuda, por lo que no se vuelve a contar como gasto.
    const cards = (data.cards || [])
      .filter((card) => card.currency === currency && String(card.tipo || '').toLowerCase() === 'crédito')
      .reduce((total, card) => total + calculateCardBalance(card, movements), 0);

    // Las metas son virtuales. Solo los aportes/retiros confirmados de movimientos
    // cambian el dinero libre; el saldo inicial de una meta no lo reduce.
    const goals = movements
      .filter((movement) => movement.status === 'confirmed' && movement.currency === currency && ['goal_contribution', 'goal_withdrawal'].includes(movement.type))
      .reduce((total, movement) => total + (movement.type === 'goal_contribution' ? money(movement.amount) : -money(movement.amount)), 0);

    // Las deudas personales NO se descuentan del Libre. Solo un pago/cobro
    // confirmado impacta la cuenta mediante movementAffectsAccount().
    return planned + cards + goals;
  };
  const apartado = reservedByCurrency(baseCurrency);
  const libre = tengo - apartado;
  const apartadoByCurrency = Object.fromEntries(['CRC', 'USD'].map((currency) => [currency, reservedByCurrency(currency)]));
  const libreByCurrency = Object.fromEntries(['CRC', 'USD'].map((currency) => [currency, (balancesByCurrency[currency] || 0) - apartadoByCurrency[currency]]));
  const budget = (data.budgets || [])
    .filter((item) => item.currency === baseCurrency && item.period === periodKey)
    .reduce((total, item) => total + money(item.limit), 0);
  const spentByCategory = {};
  periodConfirmed.filter((movement) => ['expense', 'card_expense'].includes(movement.type) && movement.currency === baseCurrency).forEach((movement) => {
    spentByCategory[movement.category] = (spentByCategory[movement.category] || 0) + money(movement.amount);
  });
  return { baseCurrency, periodKey, accounts, balancesByCurrency, tengo, apartado, libre, apartadoByCurrency, libreByCurrency, income, expenses, plannedExpenses, budget, spentByCategory, periodConfirmed, periodPlanned, currencyMismatch };
}
