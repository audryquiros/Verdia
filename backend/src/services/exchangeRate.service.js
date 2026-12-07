const EXCHANGE_RATE_URL = 'https://api.hacienda.go.cr/indicadores/tc/dolar';
const CACHE_TTL_MS = 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 7000;

let cache = null;

function parseRate(rate, label) {
  const value = Number(rate?.valor);
  const date = String(rate?.fecha || '');
  if (!Number.isFinite(value) || value <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`La respuesta de Hacienda no contiene un tipo de cambio válido (${label}).`);
  }
  return { value, date };
}

export async function getExchangeRate({ fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  if (cache && now() - cache.cachedAt < CACHE_TTL_MS) return { ...cache.data, stale: false };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    if (typeof fetchImpl !== 'function') throw new Error('Fetch no está disponible en este runtime.');
    const response = await fetchImpl(EXCHANGE_RATE_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Hacienda respondió HTTP ${response.status}.`);

    const payload = await response.json();
    const data = {
      provider: 'Ministerio de Hacienda de Costa Rica',
      base: 'USD',
      quote: 'CRC',
      buy: parseRate(payload?.compra, 'compra'),
      sell: parseRate(payload?.venta, 'venta'),
      fetchedAt: new Date(now()).toISOString(),
      stale: false,
    };
    cache = { data, cachedAt: now() };
    return data;
  } catch (cause) {
    if (cache) return { ...cache.data, stale: true };
    const error = new Error('No se pudo consultar el tipo de cambio. Inténtalo de nuevo más tarde.');
    error.status = 503;
    error.cause = cause;
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export function clearExchangeRateCache() {
  cache = null;
}
