import assert from 'node:assert/strict';
import test from 'node:test';
import { acknowledgeFinanceSync, markFinanceSyncPending, readFinanceSyncPending } from '../src/services/financeSyncQueue.js';

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

test('pending finance sync revisions are isolated by user', () => {
  const storage = createStorage();
  markFinanceSyncPending('user-1', storage);

  assert.ok(readFinanceSyncPending('user-1', storage));
  assert.equal(readFinanceSyncPending('user-2', storage), null);
});

test('an old request cannot acknowledge and clear a newer local edit', () => {
  const storage = createStorage();
  const first = markFinanceSyncPending('user-1', storage);
  const second = markFinanceSyncPending('user-1', storage);

  assert.equal(acknowledgeFinanceSync('user-1', first.revision, storage), false);
  assert.equal(readFinanceSyncPending('user-1', storage).revision, second.revision);
  assert.equal(acknowledgeFinanceSync('user-1', second.revision, storage), true);
  assert.equal(readFinanceSyncPending('user-1', storage), null);
});
