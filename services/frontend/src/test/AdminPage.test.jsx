// BIB-56 — tests de l'espace bibliothécaire
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminPage from '../pages/AdminPage.jsx';

describe('AdminPage', () => {
  it('refuse un ISBN trop court sans appeler l’API', async () => {
    globalThis.fetch = vi.fn();
    render(<AdminPage />);
    await userEvent.type(screen.getByLabelText('Titre'), 'Test');
    await userEvent.type(screen.getByLabelText('Auteur'), 'Moi');
    await userEvent.type(screen.getByLabelText('ISBN'), '123');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(screen.getByRole('alert')).toHaveTextContent('ISBN');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('envoie le livre au catalogue (ISBN sans tirets)', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true, status: 201, text: () => Promise.resolve(JSON.stringify({ id: 5, title: 'Docker' })),
    });
    render(<AdminPage />);
    await userEvent.type(screen.getByLabelText('Titre'), 'Docker');
    await userEvent.type(screen.getByLabelText('Auteur'), 'Auteur');
    await userEvent.type(screen.getByLabelText('ISBN'), '978-1-61729-372-6');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByRole('status')).toHaveTextContent('« Docker » ajouté');
    const sent = JSON.parse(fetch.mock.calls[0][1].body);
    expect(sent.isbn).toBe('9781617293726');
    expect(sent.total_copies).toBe(1);
  });
});
