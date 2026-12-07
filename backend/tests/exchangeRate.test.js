import assert from 'node:assert/strict';
import test from 'node:test';
import { clearExchangeRateCache, getExchangeRate } from '../src/services/exchangeRate.service.js';

const payload = {
  compra: { fecha: '2026-12-06', valor: 438.12 },
  venta: { fecha: '2026-12-06', valor: 445.26 },
};

test('exchange rate returns the official buy and sell rates and caches the result', async () => {
  clearExchangeRateCache();
  let calls = 0;
  const fetchImpl = async (url, options) => {
    calls += 1;
    assert.equal(url, 'https://api.hacienda.go.cr/indicadores/tc/dolar');
    assert.equal(options.headers.Accept, 'application/json');
    return { ok: true, json: async () => payload };
  };

  const first = await getExchangeRate({ fetchImpl, now: () => Date.parse('2026-12-06T12:00:00.000Z') });
  const cached = await getExchangeRate({ fetchImpl, now: () => Date.parse('2026-12-06T12:30:00.000Z') });

  assert.deepEqual(first.buy, { value: 438.12, date: '2026-12-06' });
  assert.deepEqual(first.sell, { value: 445.26, date: '2026-12-06' });
  assert.equal(first.stale, false);
  assert.equal(cached.stale, false);
  assert.equal(calls, 1);
  clearExchangeRateCache();
});

test('exchange rate reports a service-unavailable error when Hacienda fails without cached data', async () => {
  clearExchangeRateCache();
  await assert.rejects(
    getExchangeRate({ fetchImpl: async () => ({ ok: false, status: 503 }), now: () => 1 }),
    { status: 503 },
  );
  clearExchangeRateCache();
});

test('exchange rate uses the last known value if the provider fails after a successful request', async () => {
  clearExchangeRateCache();
  let now = Date.parse('2026-12-06T12:00:00.000Z');
  await getExchangeRate({ fetchImpl: async () => ({ ok: true, json: async () => payload }), now: () => now });
  now += 60 * 60 * 1000 + 1;

  const stale = await getExchangeRate({ fetchImpl: async () => { throw new Error('network down'); }, now: () => now });
  assert.equal(stale.stale, true);
  assert.deepEqual(stale.buy, { value: 438.12, date: '2026-12-06' });
  clearExchangeRateCache();
});
