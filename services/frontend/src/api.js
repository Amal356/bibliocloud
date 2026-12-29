// BiblioCloud — appels aux 3 microservices à travers l'Ingress (même adresse : pas de CORS)
//   /api/auth/...          → auth-service
//   /api/catalog/...       → catalog-service
//   /api/notifications/... → notification-service
// Le jeton JWT est gardé dans sessionStorage (effacé à la fermeture de l'onglet).

const SESSION_KEY = 'bibliocloud.session';

export function getSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

export function saveSession(session) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

// Appel générique : ajoute le jeton et transforme une erreur HTTP en message lisible
export async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const session = getSession();
  if (session?.token) headers.Authorization = `Bearer ${session.token}`;

  const res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const message = data?.error || data?.detail || `Erreur ${res.status}`;
    throw new Error(Array.isArray(message) ? 'Données invalides' : message);
  }
  return data;
}

// ---------- auth-service ----------
export const register = (name, email, password) =>
  request('/api/auth/register', { method: 'POST', body: { name, email, password } });

export async function login(email, password) {
  const data = await request('/api/auth/login', { method: 'POST', body: { email, password } });
  saveSession({ token: data.token, user: data.user });
  return data.user;
}

// ---------- catalog-service ----------
export const listBooks = (search = '') =>
  request(`/api/catalog/books${search ? `?search=${encodeURIComponent(search)}` : ''}`);

export const createBook = (book) => request('/api/catalog/books', { method: 'POST', body: book });

export const borrowBook = (bookId) => request('/api/catalog/loans', { method: 'POST', body: { book_id: bookId } });

export const myLoans = () => request('/api/catalog/loans/me');

export const returnLoan = (loanId) => request(`/api/catalog/loans/${loanId}/return`, { method: 'POST' });

// ---------- notification-service ----------
export const myNotifications = (userId) => request(`/api/notifications/notifications/${userId}`);
