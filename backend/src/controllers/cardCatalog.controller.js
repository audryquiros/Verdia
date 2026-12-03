import { getActiveCardCatalog } from '../services/cardCatalog.service.js';

export async function getCardCatalog(req, res, next) {
  try {
    const data = await getActiveCardCatalog(req.app.locals.db, req.query);
    return res.json(data);
  } catch (error) {
    return next(error);
  }
}
