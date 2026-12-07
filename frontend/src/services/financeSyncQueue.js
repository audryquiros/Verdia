const QUEUE_PREFIX = 'verdia.frontend.finance.pending.v1';

function queueKey(userId) {
  return `${QUEUE_PREFIX}.${String(userId)}`;
}

export function readFinanceSyncPending(userId, storage = globalThis.localStorage) {
  if (userId == null || !storage) return null;
  try {
    const value = JSON.parse(storage.getItem(queueKey(userId)) || 'null');
    return Number.isSafeInteger(value?.revision) && value.revision > 0 ? value : null;
  } catch {
    return null;
  }
}

export function markFinanceSyncPending(userId, storage = globalThis.localStorage) {
  if (userId == null || !storage) return null;
  const previous = readFinanceSyncPending(userId, storage)?.revision || 0;
  const revision = Math.max(Date.now(), previous + 1);
  const pending = { revision, updatedAt: new Date().toISOString() };
  storage.setItem(queueKey(userId), JSON.stringify(pending));
  return pending;
}

export function acknowledgeFinanceSync(userId, revision, storage = globalThis.localStorage) {
  const current = readFinanceSyncPending(userId, storage);
  if (!current || current.revision !== revision) return false;
  storage.removeItem(queueKey(userId));
  return true;
}
