import { apiFetch } from './api.js';
import { getSession } from './auth.js';

export async function fetchCardCatalog(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });

  const query = params.toString();
  const session = getSession();

  return apiFetch(`/card-catalog${query ? `?${query}` : ''}`, {
    token: session?.token,
  });
}
