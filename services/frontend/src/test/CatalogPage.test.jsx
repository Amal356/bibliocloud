// BIB-55 — tests du catalogue
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CatalogPage from '../pages/CatalogPage.jsx';

const BOOKS = [
  { id: 1, title: 'Kubernetes en action', author: 'Marko Luksa', isbn: '9781617293726', category: null, total_copies: 3, available_copies: 2 },
  { id: 2, title: 'Le Petit Prince', author: 'Saint-Exupéry', isbn: '9782070612758', category: 'Roman', total_copies: 1, available_copies: 0 },
];
const reply = (body, status = 200) => ({ ok: status < 400, status, text: () => Promise.resolve(JSON.stringify(body)) });

describe('CatalogPage', () => {
  it('affiche les livres et désactive « Emprunter » sans exemplaire disponible', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(reply(BOOKS));
    render(<CatalogPage />);
    expect(await screen.findByRole('heading', { name: 'Kubernetes en action' })).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: 'Emprunter' });
    expect(buttons[0]).toBeEnabled();
    expect(buttons[1]).toBeDisabled();
    expect(screen.getByText('2 / 3 disponibles')).toBeInTheDocument();
  });

  it('emprunte un livre et affiche la date de retour', async () => {
    globalThis.fetch = vi.fn()
      .mockResolvedValueOnce(reply(BOOKS))
      .mockResolvedValueOnce(reply({ id: 9, book_id: 1, due_date: '2027-01-10T10:00:00' }, 201))
      .mockResolvedValue(reply(BOOKS));
    render(<CatalogPage />);
    await userEvent.click((await screen.findAllByRole('button', { name: 'Emprunter' }))[0]);
    expect(await screen.findByRole('status')).toHaveTextContent('à rendre le 10/01/2027');
    expect(fetch).toHaveBeenCalledWith('/api/catalog/loans', expect.objectContaining({ method: 'POST' }));
  });
});
