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
    return movement.paymentMethod === 'credit_card' || movement.cardId
      ? 0
      : (movement.originAccountId === accountId ? -amount : 0);
  }

  // Una compra a crédito es un gasto confirmado, pero no sale dinero de una cuenta.
  if (movement.type === 'card_expense') return 0;

  if (movement.type === 'transfer') {
    if (movement.originAccountId === accountId) return -amount;
    if (movement.destinationAccountId === accountId) return amount;
    return 0;
  }

  // Un Sobre es una separación real del dinero disponible de la cuenta asociada.
  // Aportar al Sobre saca dinero del saldo disponible; retirar lo devuelve.
  if (movement.type === 'goal_contribution') {
    return movement.originAccountId === accountId ? -amount : 0;
  }

  if (movement.type === 'goal_withdrawal') {
    return movement.destinationAccountId === accountId ? amount : 0;
  }

  if (movement.type === 'debt_received' || movement.type === 'debt_origin_received') {
    return movement.destinationAccountId === accountId ? amount : 0;
  }

  if (movement.type === 'debt_given' || movement.type === 'debt_origin_given') {
    return movement.originAccountId === accountId ? -amount : 0;
  }

  if (movement.type === 'debt_collection') return movement.destinationAccountId === accountId ? amount : 0;

  if (movement.type === 'debt_payment' || movement.type === 'card_payment') {
    return movement.originAccountId === accountId ? -amount : 0;
  }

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
  return Math.max(0, movements
    .filter((movement) => movement.status === 'confirmed' && movement.cardId === card.id)
    .reduce((total, movement) => {
      if ((movement.type === 'expense' && movement.paymentMethod === 'credit_card') || movement.type === 'card_expense') return total + money(movement.amount);
      if (movement.type === 'card_payment') return total - money(movement.amount);
      return total;
    }, 0));
}


export function calculateCardStatementProgress(statement, movements = []) {
  const paidAmount = movements
    .filter((movement) =>
      movement.status === 'confirmed' &&
      movement.type === 'card_payment' &&
      movement.cardId === statement.cardId &&
      movement.statementId === statement.id
    )
    .reduce((total, movement) => total + money(movement.amount), 0);
  const totalAmount = money(statement.totalAmount);
  const remainingAmount = Math.max(0, totalAmount - paidAmount);
  const status = remainingAmount <= 0.000001
    ? 'paid'
    : paidAmount > 0
      ? 'partial'
      : 'pending';

  return {
    ...statement,
    paidAmount,
    remainingAmount,
    status,
    progress: totalAmount > 0 ? Math.min(100, (paidAmount / totalAmount) * 100) : 0,
  };
}

export function calculateAccountBalance(account, movements, throughDate = null, goals = []) {
  const relevant = throughDate
    ? movements.filter((movement) => movement.date && movement.date <= throughDate)
    : movements;

  const initialEnvelopeAmount = (goals || [])
    .filter((goal) => goal.accountId === account.id)
    .reduce((total, goal) => total + money(goal.initialSaved ?? 0), 0);

  return money(account.initialBalance)
    - initialEnvelopeAmount
    + relevant.reduce((total, movement) => total + movementAffectsAccount(movement, account.id), 0);
}

export function accountHasMovements(accountId, movements = []) {
  return movements.some((movement) => movement.originAccountId === accountId || movement.destinationAccountId === accountId);
}

export function calculateSummary(data, periodKey = getCurrentPeriodKey(), currencyOverride = null) {
  const baseCurrency = currencyOverride || data.settings?.baseCurrency || 'CRC';
  const activeAccounts = (data.accounts || []).filter((account) => !account.archived);
  const normalAccounts = activeAccounts;
  const movements = data.movements || [];
  const confirmed = movements.filter((movement) => movement.status === 'confirmed');
  const periodConfirmed = confirmed.filter((movement) => getPeriodKey(movement.date) === periodKey);
  const periodPlanned = movements.filter((movement) =>
    ['planned', 'overdue'].includes(movement.status) && getPeriodKey(movement.date) === periodKey
  );

  const currencyMismatch = normalAccounts.some((account) => account.currency !== baseCurrency);
  const accounts = activeAccounts.map((account) => ({
    ...account,
    balance: calculateAccountBalance(account, movements, null, data.goals || []),
  }));

  const balancesByCurrency = normalAccounts.reduce((result, account) => {
    result[account.currency] = (result[account.currency] || 0) + calculateAccountBalance(account, movements, null, data.goals || []);
    return result;
  }, {});

  const tengo = balancesByCurrency[baseCurrency] || 0;

  const income = periodConfirmed
    .filter((movement) => movement.type === 'income' && movement.currency === baseCurrency)
    .reduce((total, movement) => total + money(movement.amount), 0);

  const expenses = periodConfirmed
    .filter((movement) => ['expense', 'card_expense'].includes(movement.type) && movement.currency === baseCurrency)
    .reduce((total, movement) => total + money(movement.amount), 0);

  const plannedExpenses = periodPlanned
    .filter((movement) => ['expense', 'card_expense'].includes(movement.type) && movement.currency === baseCurrency)
    .reduce((total, movement) => total + money(movement.amount), 0);

  /*
   * Apartado se calcula por categoría para evitar doble conteo:
   * - presupuesto pendiente = max(límite - gasto confirmado, 0)
   * - planificados = suma de gastos esperados de la categoría
   * - si existen ambos, se aparta el mayor, no ambos.
   *
   * Las metas no se apartan aquí: el dinero de un Sobre ya fue descontado
   * del saldo disponible de su cuenta asociada.
   *
   * Una compra con crédito tampoco reduce Apartado en el momento de compra:
   * el dinero no salió de una cuenta normal. El pago posterior sí reduce
   * Tengo y, por tanto, Libre.
   *
   * Las deudas personales y el saldo pendiente de tarjetas tampoco se
   * descuentan automáticamente.
   */
  const reservedByCurrency = (currency) => {
    const confirmedByCategory = {};
    periodConfirmed
      .filter((movement) =>
        ['expense', 'card_expense'].includes(movement.type) &&
        movement.currency === currency &&
        movement.category &&
        !(movement.type === 'expense' && movement.paymentMethod === 'credit_card')
      )
      .forEach((movement) => {
        confirmedByCategory[movement.category] =
          (confirmedByCategory[movement.category] || 0) + money(movement.amount);
      });

    const plannedByCategory = {};
    periodPlanned
      .filter((movement) =>
        ['expense', 'card_expense'].includes(movement.type) &&
        movement.currency === currency &&
        movement.category
      )
      .forEach((movement) => {
        plannedByCategory[movement.category] =
          (plannedByCategory[movement.category] || 0) + money(movement.amount);
      });

    const budgetByCategory = {};
    (data.budgets || [])
      .filter((budgetItem) => budgetItem.currency === currency && budgetItem.period === periodKey)
      .forEach((budgetItem) => {
        const category = budgetItem.name || budgetItem.category;
        if (!category) return;
        budgetByCategory[category] = (budgetByCategory[category] || 0) + money(budgetItem.limit);
      });

    const categories = new Set([
      ...Object.keys(budgetByCategory),
      ...Object.keys(plannedByCategory),
    ]);

    return [...categories].reduce((total, category) => {
      const budgetPending = Math.max(
        0,
        (budgetByCategory[category] || 0) - (confirmedByCategory[category] || 0)
      );
      const planned = plannedByCategory[category] || 0;
      return total + Math.max(budgetPending, planned);
    }, 0);
  };

  const apartado = reservedByCurrency(baseCurrency);
  const libre = tengo - apartado;

  const apartadoByCurrency = Object.fromEntries(
    ['CRC', 'USD'].map((currency) => [currency, reservedByCurrency(currency)])
  );

  const libreByCurrency = Object.fromEntries(
    ['CRC', 'USD'].map((currency) => [
      currency,
      (balancesByCurrency[currency] || 0) - apartadoByCurrency[currency],
    ])
  );

  const budget = (data.budgets || [])
    .filter((item) => item.currency === baseCurrency && item.period === periodKey)
    .reduce((total, item) => total + money(item.limit), 0);

  const spentByCategory = {};
  periodConfirmed
    .filter((movement) =>
      ['expense', 'card_expense'].includes(movement.type) &&
      movement.currency === baseCurrency
    )
    .forEach((movement) => {
      spentByCategory[movement.category] =
        (spentByCategory[movement.category] || 0) + money(movement.amount);
    });

  return {
    baseCurrency,
    periodKey,
    accounts,
    balancesByCurrency,
    tengo,
    apartado,
    libre,
    apartadoByCurrency,
    libreByCurrency,
    income,
    expenses,
    plannedExpenses,
    budget,
    spentByCategory,
    periodConfirmed,
    periodPlanned,
    currencyMismatch,
  };
}
