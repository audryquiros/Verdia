import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateAccountBalance,
  calculateCardBalance,
  calculateGoalSaved,
  movementAffectsAccount,
} from '../src/utils/financeCalculations.js';

test('planned movements do not affect account balances', () => {
  const movement = { type: 'expense', status: 'planned', amount: 250, originAccountId: 'a1' };
  assert.equal(movementAffectsAccount(movement, 'a1'), 0);
  assert.equal(calculateAccountBalance({ id: 'a1', initialBalance: 1000 }, [movement]), 1000);
});

test('confirmed credit card purchases increase card debt without reducing cash', () => {
  const purchase = { id: 'm1', type: 'card_expense', status: 'confirmed', amount: 500, cardId: 'c1' };
  assert.equal(calculateAccountBalance({ id: 'a1', initialBalance: 1000 }, [purchase]), 1000);
  assert.equal(calculateCardBalance({ id: 'c1' }, [purchase]), 500);
});

test('confirmed card payments reduce account cash and card balance once', () => {
  const movements = [
    { type: 'card_expense', status: 'confirmed', amount: 500, cardId: 'c1' },
    { type: 'card_payment', status: 'confirmed', amount: 200, originAccountId: 'a1', cardId: 'c1' },
  ];
  assert.equal(calculateAccountBalance({ id: 'a1', initialBalance: 1000 }, movements), 800);
  assert.equal(calculateCardBalance({ id: 'c1' }, movements), 300);
});

test('goal savings only include confirmed contributions and withdrawals', () => {
  const goal = { id: 'g1', saved: 100, initialSaved: 100 };
  const movements = [
    { goalId: 'g1', type: 'goal_contribution', status: 'confirmed', amount: 40 },
    { goalId: 'g1', type: 'goal_withdrawal', status: 'planned', amount: 25 },
  ];
  assert.equal(calculateGoalSaved(goal, movements), 140);
});

test('confirmed transfers balance the source and destination accounts', () => {
  const transfer = { type: 'transfer', status: 'confirmed', amount: 300, originAccountId: 'a1', destinationAccountId: 'a2' };
  assert.equal(movementAffectsAccount(transfer, 'a1'), -300);
  assert.equal(movementAffectsAccount(transfer, 'a2'), 300);
});
