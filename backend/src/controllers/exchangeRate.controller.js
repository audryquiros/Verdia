import { getExchangeRate } from '../services/exchangeRate.service.js';

export async function exchangeRateController(_req, res, next) {
  try {
    const rate = await getExchangeRate();
    res.set('Cache-Control', 'public, max-age=900');
    res.json(rate);
  } catch (error) {
    next(error);
  }
}
