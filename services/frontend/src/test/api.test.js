// BIB-54 — tests du client API (fetch simulé)
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSession, listBooks, login, request } from '../api.js';

function mockFetch(status, body) {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: status < 400,
    status,
    text: () => Promise.resolve(body === undefined ? '' : JSON.stringify(body)),
  });
}

describe('client API', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('login enregistre le jeton et renvoie l’utilisateur', async () => {
    mockFetch(200, { token: 'abc', user: { id: 1, name: 'Amal', role: 'admin' } });
    const user = await login('a@b.tn', 'secret123');
    expect(user.name).toBe('Amal');
    expect(getSession().token).toBe('abc');
    expect(fetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({ method: 'POST' }));
  });

  it('ajoute le jeton JWT dans l’en-tête Authorization', async () => {
    mockFetch(200, { token: 'xyz', user: { id: 2 } });
    await login('a@b.tn', 'secret123');
    mockFetch(200, []);
    await listBooks();
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer xyz');
  });

  it('encode la recherche dans l’URL du catalogue', async () => {
    mockFetch(200, []);
    await listBooks('Jules Verne');
    expect(fetch.mock.calls[0][0]).toBe('/api/catalog/books?search=Jules%20Verne');
  });

  it('transforme une erreur HTTP en message lisible', async () => {
    mockFetch(401, { error: 'Identifiants incorrects' });
    await expect(request('/api/auth/login', { method: 'POST' })).rejects.toThrow('Identifiants incorrects');
  });

  it('lit aussi le champ detail des erreurs FastAPI', async () => {
    mockFetch(409, { detail: 'Aucun exemplaire disponible' });
    await expect(request('/api/catalog/loans', { method: 'POST' })).rejects.toThrow('Aucun exemplaire disponible');
  });
});
