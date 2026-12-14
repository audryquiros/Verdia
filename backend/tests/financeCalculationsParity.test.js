import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateFinanceCalculations, calculateFinanceSummary, calculatePeriodAnalysis, calculatePlanExecution, calculateServiceSummary, serviceOccurrencesInPeriod, validateGoalMovement } from '../src/utils/financeCalculations.js';
import { calculateAccountBalance as calculateFrontendAccountBalance, calculateCardBalance as calculateFrontendCardBalance, calculateDebtRemaining as calculateFrontendDebtRemaining, calculateGoalSaved as calculateFrontendGoalSaved, calculateSummary } from '../../frontend/src/utils/financeCalculations.js';
import { calculatePlanExecution as calculateFrontendPlanExecution, serviceOccurrencesInPeriod as frontendServiceOccurrencesInPeriod } from '../../frontend/src/utils/planExecution.js';
import { applyFinanceCommand } from '../src/services/financeState.service.js';

const data = {
  settings: { baseCurrency: 'CRC' },
  accounts: [
    { id: 'cash', initialBalance: 120_000, currency: 'CRC', archived: false },
    { id: 'usd', initialBalance: 300, currency: 'USD', archived: false },
    { id: 'old', initialBalance: 500_000, currency: 'CRC', archived: true },
  ],
  goals: [{ id: 'goal-1', accountId: 'cash', initialSaved: 10_000, target: 40_000 }],
  debts: [{ id: 'debt-1', direction: 'owed', initialRemaining: 25_000, total: 30_000 }],
  cards: [{ id: 'card-1', limiteCredito: 20_000 }],
  services: [{
    id: 'internet', name: 'Internet', provider: 'Proveedor', amount: 12_000, currency: 'CRC',
    frequency: 'monthly', dueDate: '2026-12-16', active: true,
    payments: [{ id: 'payment-1', status: 'confirmed', amount: 12_000, currency: 'CRC', periodKey: '2026-12' }],
  }],
  budgets: [
    { name: 'Alimentación', limit: 30_000, currency: 'CRC', period: '2026-12' },
    { name: 'Viajes', limit: 200, currency: 'USD', period: '2026-12' },
  ],
  movements: [
    { id: 'income', type: 'income', status: 'confirmed', date: '2026-12-02', amount: 50_000, currency: 'CRC', destinationAccountId: 'cash' },
    { id: 'food', type: 'expense', status: 'confirmed', date: '2026-12-03', amount: 8_000, currency: 'CRC', category: 'Alimentación', originAccountId: 'cash' },
    { id: 'credit', type: 'card_expense', status: 'confirmed', date: '2026-12-04', amount: 5_000, currency: 'CRC', category: 'Hogar', cardId: 'card-1' },
    { id: 'planned', type: 'expense', status: 'planned', date: '2026-12-10', amount: 20_000, currency: 'CRC', category: 'Alimentación', originAccountId: 'cash' },
    { id: 'transfer', type: 'transfer', status: 'confirmed', date: '2026-12-11', amount: 2_000, currency: 'CRC', originAccountId: 'cash', destinationAccountId: 'usd' },
    { id: 'prior', type: 'expense', status: 'confirmed', date: '2026-11-30', amount: 1_000, currency: 'CRC', category: 'Hogar', originAccountId: 'cash' },
    { id: 'goal-add', type: 'goal_contribution', status: 'confirmed', date: '2026-12-12', amount: 2_000, currency: 'CRC', originAccountId: 'cash', goalId: 'goal-1' },
    { id: 'card-pay', type: 'card_payment', status: 'confirmed', date: '2026-12-13', amount: 1_000, currency: 'CRC', originAccountId: 'cash', cardId: 'card-1' },
    { id: 'debt-pay', type: 'debt_payment', status: 'confirmed', date: '2026-12-14', amount: 3_000, currency: 'CRC', originAccountId: 'cash', debtId: 'debt-1' },
  ],
};

test('backend finance summary matches frontend rules for balances, periods and budgets', () => {
  assert.deepEqual(
    calculateFinanceSummary(data, '2026-12'),
    calculateSummary(data, '2026-12'),
  );
  assert.deepEqual(
    calculateFinanceSummary(data, '2026-12', 'USD'),
    calculateSummary(data, '2026-12', 'USD'),
  );
  assert.deepEqual(
    calculatePlanExecution(data, '2026-12', 'CRC'),
    calculateFrontendPlanExecution(data, '2026-12', 'CRC'),
  );
  assert.equal(
    serviceOccurrencesInPeriod(data.services[0], '2026-12'),
    frontendServiceOccurrencesInPeriod(data.services[0], '2026-12'),
  );
});

test('backend returns the same account, goal, debt and card balances as the frontend', () => {
  const calculated = calculateFinanceCalculations(data, '2026-12');
  assert.equal(calculated.accountBalances.cash, calculateFrontendAccountBalance(data.accounts[0], data.movements, null, data.goals));
  assert.equal(calculated.goalBalances['goal-1'], calculateFrontendGoalSaved(data.goals[0], data.movements));
  assert.equal(calculated.debtBalances['debt-1'], calculateFrontendDebtRemaining(data.debts[0], data.movements));
  assert.equal(calculated.cardBalances['card-1'], calculateFrontendCardBalance(data.cards[0], data.movements));
  assert.equal(calculated.goalProgress['goal-1'], 30);
  assert.equal(calculated.debtProgress['debt-1'], 27);
  assert.equal(calculated.cardAvailableCredit['card-1'], 16_000);
});

test('period analysis groups report totals, weekly series and budget execution consistently', () => {
  const analysis = calculatePeriodAnalysis(data, ['2026-12', '2026-11'], 'CRC', { evolutionType: 'expense', evolutionCategory: 'Alimentación' });
  assert.equal(analysis.period, '2026-12');
  assert.equal(analysis.currency, 'CRC');
  assert.equal(analysis.expenses, 8_000);
  assert.equal(analysis.income, 50_000);
  assert.equal(analysis.categories.find((item) => item.name === 'Alimentación')?.value, 8_000);
  assert.equal(analysis.weekly.values[0], 8_000);
  assert.deepEqual(analysis.periodSummaries['2026-12'].planExecution, calculatePlanExecution(data, '2026-12', 'CRC'));
  assert.deepEqual(analysis.periodSummaries['2026-12'].budgetRows[0], {
    id: undefined, name: 'Alimentación', limit: 30_000, spent: 8_000, planned: 20_000,
    surplus: 22_000, progress: 27, availableAfterPlanned: 2_000,
  });
});

test('service summary advances due dates and totals by currency using the requested local date', () => {
  const summary = calculateServiceSummary({ services: [
    { id: 'electricity', active: true, dueDate: '2026-12-05', frequency: 'monthly', amount: 12_000, currency: 'CRC', payments: [] },
    { id: 'internet', active: true, dueDate: '2026-12-01', frequency: 'weekly', amount: 20, currency: 'USD', payments: [] },
    { id: 'water', active: true, dueDate: '2026-12-15', frequency: 'monthly', amount: 8_000, currency: 'CRC', payments: [{ periodKey: '2026-12', status: 'pending_confirmation' }] },
    { id: 'paid', active: false, dueDate: '2026-12-01', frequency: 'monthly', amount: 5, currency: 'USD', payments: [{ date: '2026-12-04', status: 'confirmed', amount: 5, currency: 'USD' }] },
  ] }, '2026-12-05');

  assert.deepEqual(summary.totalDue, { CRC: 12_000, USD: 20 });
  assert.equal(summary.unpaidCount, 2);
  assert.equal(summary.dueSoonCount, 2);
  assert.equal(summary.serviceStates.internet.dueDate, '2026-12-08');
  assert.equal(summary.serviceStates.water.submitted, true);
  assert.deepEqual(summary.paidThisMonth, { CRC: 0, USD: 5 });
});

test('backend validates confirmed goal contributions and withdrawals against the updated state', () => {
  const contribution = { type: 'goal_contribution', status: 'confirmed', date: '2026-12-05', amount: 2_000, goalId: 'goal-1', originAccountId: 'cash' };
  const initialContribution = { type: 'goal_initial_contribution', status: 'confirmed', date: '2026-12-05', amount: 2_000, accountId: 'cash' };
  const withdrawal = { type: 'goal_withdrawal', status: 'confirmed', date: '2026-12-05', amount: 12_000, goalId: 'goal-1', destinationAccountId: 'cash' };
  assert.deepEqual(validateGoalMovement(data, initialContribution), { valid: true });
  assert.equal(validateGoalMovement(data, { ...initialContribution, amount: 999_999 }).valid, false);
  assert.deepEqual(validateGoalMovement(data, contribution), { valid: true });
  assert.equal(validateGoalMovement(data, { ...contribution, amount: 999_999 }).valid, false);
  assert.deepEqual(validateGoalMovement(data, withdrawal), { valid: true });
  assert.equal(validateGoalMovement(data, { ...withdrawal, amount: 11_000 }, 'goal-add').valid, false);
});

test('finance commands create, confirm, edit and cancel movements without mutating the input state', () => {
  const created = applyFinanceCommand(data, { action: 'create', changedAt: '2026-12-05', movement: { name: 'Nuevo', type: 'expense', amount: 100, status: 'planned' } });
  assert.equal(created.data.movements[0].name, 'Nuevo');
  assert.equal(data.movements.some((movement) => movement.name === 'Nuevo'), false);

  const confirmed = applyFinanceCommand(data, { action: 'confirm', id: 'planned', date: '2026-12-05', changedAt: '2026-12-05' });
  assert.equal(confirmed.movement.status, 'confirmed');
  assert.equal(confirmed.movement.history.at(-1).action, 'confirmed');

  const edited = applyFinanceCommand(data, { action: 'update', id: 'planned', changedAt: '2026-12-05', movement: { ...data.movements.find((movement) => movement.id === 'planned'), amount: 22_000 } });
  assert.equal(edited.movement.amount, 22_000);
  assert.equal(edited.excludeMovementId, 'planned');
  assert.equal(edited.movement.history.at(-1).snapshot.id, 'planned');

  const canceled = applyFinanceCommand(data, { action: 'cancel', id: 'planned', changedAt: '2026-12-05' });
  assert.equal(canceled.movement.status, 'canceled');
  assert.equal(applyFinanceCommand(data, { action: 'confirm', id: 'missing' }).error, 'El movimiento ya no está disponible.');
});

test('creating a goal with an initial contribution creates one linked confirmed movement', () => {
  const result = applyFinanceCommand(data, {
    action: 'create_goal', changedAt: '2026-12-05',
    goal: { title: 'Fondo', target: 50_000, saved: 2_000, accountId: 'cash', category: 'Emergencias' },
  });
  assert.equal(result.data.goals.at(-1).saved, 0);
  assert.equal(result.movement.status, 'confirmed');
  assert.equal(result.movement.goalId, result.data.goals.at(-1).id);
  assert.equal(result.movement.amount, 2_000);
});

test('debt creation with an initial movement is kept together in one finance command', () => {
  const result = applyFinanceCommand(data, {
    action: 'create_debt', changedAt: '2026-12-05', initialAction: 'given', initialAmount: 50_000,
    debt: { title: 'Préstamo', total: 50_000, accountId: 'cash', direction: 'receivable', currency: 'CRC' },
  });
  assert.equal(result.data.debts.at(-1).remaining, 50_000);
  assert.equal(result.data.debts.at(-1).initialRemaining, 0);
  assert.equal(result.movement.debtId, result.data.debts.at(-1).id);
  assert.equal(result.movement.type, 'debt_origin_given');
});

test('service payment submission and confirmation update payment and movement together', () => {
  const serviceData = { ...data, services: [{ id: 'electricity', name: 'Luz', payments: [] }] };
  const submitted = applyFinanceCommand(serviceData, {
    action: 'create_service_payment', serviceId: 'electricity', changedAt: '2026-12-05',
    payment: { id: 'payment-2', amount: 5_000, date: '2026-12-05', periodKey: '2026-12', status: 'pending_confirmation' },
    movement: { id: 'movement-2', type: 'expense', status: 'planned', amount: 5_000, originAccountId: 'cash' },
  });
  assert.equal(submitted.data.services[0].payments[0].movementId, 'movement-2');
  assert.equal(submitted.movement.status, 'planned');
  assert.equal(submitted.movement.date, '2026-12-05');

  const review = { serviceId: 'electricity', paymentId: 'payment-2', changedAt: '2026-12-06' };
  assert.ok(applyFinanceCommand(submitted.data, { ...review, action: 'update_service_payment', amount: 0 }).error);
  assert.ok(applyFinanceCommand(submitted.data, { ...review, action: 'update_service_payment', amount: 5_250.75, date: '2999-01-01' }).error);
  const edited = applyFinanceCommand(submitted.data, { ...review, action: 'update_service_payment', amount: 5_250.75, date: '2026-11-30' });
  assert.equal(edited.data.services[0].payments[0].status, 'pending_confirmation');
  assert.equal(edited.data.services[0].payments[0].amount, 5_250.75);
  assert.equal(edited.movement.status, 'planned');
  assert.equal(edited.movement.amount, 5_250.75);
  assert.equal(edited.movement.date, '2026-11-30');
  assert.equal(edited.data.services[0].payments[0].date, '2026-11-30');
  assert.equal(edited.data.services[0].payments[0].periodKey, '2026-12');
  assert.equal(submitted.movement.amount, 5_000);

  const confirmation = { ...review, action: 'confirm_service_payment', amount: 5_260.50 };
  const confirmed = applyFinanceCommand(edited.data, confirmation);
  assert.equal(confirmed.data.services[0].payments[0].status, 'confirmed');
  assert.equal(confirmed.data.services[0].payments[0].amount, 5_260.50);
  assert.equal(confirmed.movement.status, 'confirmed');
  assert.equal(confirmed.movement.amount, 5_260.50);
  assert.equal(confirmed.movement.date, '2026-11-30');
  assert.equal(confirmed.data.services[0].payments[0].date, '2026-11-30');
  assert.equal(confirmed.movement.history.at(-1).action, 'confirmed');
  assert.equal(applyFinanceCommand(confirmed.data, confirmation).noChange, true);
  assert.ok(applyFinanceCommand(confirmed.data, { ...review, action: 'update_service_payment', amount: 1 }).error);
});
