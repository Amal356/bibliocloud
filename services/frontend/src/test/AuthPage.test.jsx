// BIB-54 — tests de la page de connexion / inscription
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AuthPage from '../pages/AuthPage.jsx';

describe('AuthPage', () => {
  it('connecte l’utilisateur et le transmet à l’application', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true, status: 200,
      text: () => Promise.resolve(JSON.stringify({ token: 't', user: { id: 1, name: 'Soulayma', role: 'member' } })),
    });
    const onLogin = vi.fn();
    render(<AuthPage onLogin={onLogin} />);
    await userEvent.type(screen.getByLabelText('Email'), 's@biblio.tn');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'motdepasse1');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(onLogin).toHaveBeenCalledWith({ id: 1, name: 'Soulayma', role: 'member' });
  });

  it('refuse un mot de passe trop court à l’inscription, sans appeler l’API', async () => {
    globalThis.fetch = vi.fn();
    render(<AuthPage onLogin={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Créer un compte' }));
    await userEvent.type(screen.getByLabelText('Nom'), 'Test');
    await userEvent.type(screen.getByLabelText('Email'), 't@biblio.tn');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'court');
    await userEvent.click(screen.getByRole('button', { name: "S'inscrire" }));
    expect(screen.getByRole('alert')).toHaveTextContent('au moins 8 caractères');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('affiche l’erreur renvoyée par auth-service', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false, status: 401, text: () => Promise.resolve(JSON.stringify({ error: 'Identifiants incorrects' })),
    });
    render(<AuthPage onLogin={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('Email'), 'x@biblio.tn');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'mauvais123');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Identifiants incorrects');
  });
});
