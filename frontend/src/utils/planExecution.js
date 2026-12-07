const normalizeCategory = (value) => String(value || '').trim().toLocaleLowerCase('es-CR');

// Cuenta las ocurrencias de un servicio recurrente dentro del mes consultado.
// El monto del servicio representa cada recibo.
export function serviceOccurrencesInPeriod(service, period) {
  if (!service?.dueDate || !period) return 0;
  const [year, month] = period.split('-').map(Number);
  const [dueYear, dueMonth, dueDay] = String(service.dueDate).split('-').map(Number);
  if (!year || !month || !dueYear || !dueMonth || !dueDay) return 0;

  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0);
  const anchor = new Date(dueYear, dueMonth - 1, dueDay);
  const frequency = service.frequency || 'monthly';

  if (frequency === 'yearly') {
    return year >= dueYear && anchor.getMonth() === month - 1 ? 1 : 0;
  }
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

/**
 * Resume exclusivamente la ejecución de la planificación del periodo:
 * límites presupuestarios + servicios programados y sus pagos confirmados.
 * No incluye gastos generales que no estén asociados a esas categorías o servicios.
 */
export function calculatePlanExecution(data, period, currency = 'CRC') {
  const budgets = (data.budgets || []).filter((item) =>
    item.period === period && (item.currency || 'CRC') === currency
  );
  const budgetCategories = new Set(
    budgets.map((item) => normalizeCategory(item.name || item.category)).filter(Boolean)
  );

  const confirmedBudgetExpenses = (data.movements || []).filter((movement) =>
    String(movement.date || '').slice(0, 7) === period &&
    movement.currency === currency &&
    movement.status === 'confirmed' &&
    movement.type === 'expense' &&
    !movement.serviceId &&
    !movement.servicePaymentId &&
    budgetCategories.has(normalizeCategory(movement.category))
  );
  const confirmedBudgetTotal = confirmedBudgetExpenses.reduce(
    (total, movement) => total + Number(movement.amount || 0), 0
  );

  const services = (data.services || []).filter((service) =>
    service.active !== false && (service.currency || 'CRC') === currency
  );
  const plannedServicesTotal = services.reduce((total, service) =>
    total + Number(service.amount || 0) * serviceOccurrencesInPeriod(service, period), 0
  );
  const confirmedServicesTotal = services.reduce((total, service) =>
    total + (service.payments || [])
      .filter((payment) => payment.status === 'confirmed' && (payment.currency || service.currency || 'CRC') === currency && payment.periodKey === period)
      .reduce((paymentTotal, payment) => paymentTotal + Number(payment.amount || 0), 0), 0
  );

  const plannedBudget = budgets.reduce((total, item) => total + Number(item.limit || 0), 0);
  const planned = plannedBudget + plannedServicesTotal;
  const confirmed = confirmedBudgetTotal + confirmedServicesTotal;

  return {
    planned,
    confirmed,
    remaining: planned - confirmed,
    executionRate: planned > 0 ? (confirmed / planned) * 100 : 0,
    progressPercent: planned > 0 ? Math.min(100, Math.round((confirmed / planned) * 100)) : 0,
    hasPlan: planned > 0,
    plannedBudget,
    plannedServices: plannedServicesTotal,
    confirmedBudget: confirmedBudgetTotal,
    confirmedServices: confirmedServicesTotal,
  };
}
