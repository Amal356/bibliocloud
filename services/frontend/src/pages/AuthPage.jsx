// BIB-54 — Connexion et inscription
import { useState } from 'react';
import { login, register } from '../api.js';
import Brand from '../components/Brand.jsx';

export default function AuthPage({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const isRegister = mode === 'register';

  async function submit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    if (isRegister && form.password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères');
      return;
    }
    setBusy(true);
    try {
      if (isRegister) {
        await register(form.name, form.email, form.password);
        setInfo('Compte créé. Connectez-vous avec votre email et votre mot de passe.');
        setMode('login');
      } else {
        onLogin(await login(form.email, form.password));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function switchMode() {
    setMode(isRegister ? 'login' : 'register');
    setError('');
    setInfo('');
  }

  return (
    <div className="auth">
      <aside className="auth-wall">
        <Brand light />
        <div className="auth-pitch">
          <h1>La bibliothèque, ouverte à toute heure.</h1>
          <p>Cherchez un livre, empruntez-le en un clic et suivez vos dates de retour.</p>
        </div>
        <p className="auth-foot">ISET Tozeur · Master DevOps &amp; Cloud</p>
      </aside>

      <section className="auth-panel">
        <form className="auth-form" onSubmit={submit} noValidate={false}>
          <h2>{isRegister ? 'Créer un compte' : 'Connexion'}</h2>
          <p className="auth-sub">
            {isRegister ? 'Quelques secondes suffisent.' : 'Heureux de vous revoir.'}
          </p>
          {isRegister && (
            <label>
              Nom
              <input value={form.name} onChange={update('name')} autoComplete="name" required />
            </label>
          )}
          <label>
            Email
            <input type="email" value={form.email} onChange={update('email')} autoComplete="email" required />
          </label>
          <label>
            Mot de passe
            <input
              type="password"
              value={form.password}
              onChange={update('password')}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              required
            />
          </label>
          {isRegister && <p className="hint">8 caractères minimum.</p>}
          {error && <p className="msg msg-error" role="alert">{error}</p>}
          {info && <p className="msg msg-ok">{info}</p>}
          <button className="primary block" disabled={busy}>
            {isRegister ? "S'inscrire" : 'Se connecter'}
          </button>
          <p className="switch">
            {isRegister ? 'Déjà inscrit ?' : 'Pas encore de compte ?'}{' '}
            <button type="button" className="text-btn" onClick={switchMode}>
              {isRegister ? "J'ai déjà un compte" : 'Créer un compte'}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}
