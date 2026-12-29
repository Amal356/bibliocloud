// BiblioCloud — application : une page par onglet, selon la connexion et le rôle
import { useState } from 'react';
import { clearSession, getSession } from './api.js';
import Brand from './components/Brand.jsx';
import AuthPage from './pages/AuthPage.jsx';
import CatalogPage from './pages/CatalogPage.jsx';
import LoansPage from './pages/LoansPage.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import AdminPage from './pages/AdminPage.jsx';

const TABS = [
  { id: 'catalog', label: 'Catalogue' },
  { id: 'loans', label: 'Mes emprunts' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'admin', label: 'Ajouter un livre', adminOnly: true },
];

const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

export default function App() {
  const [user, setUser] = useState(() => getSession()?.user ?? null);
  const [tab, setTab] = useState('catalog');

  if (!user) return <AuthPage onLogin={setUser} />;

  const logout = () => {
    clearSession();
    setUser(null);
    setTab('catalog');
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <Brand />
          <nav className="tabs" aria-label="Navigation principale">
            {TABS.filter((t) => !t.adminOnly || user.role === 'admin').map((t) => (
              <button
                key={t.id}
                className="tab"
                aria-current={tab === t.id ? 'page' : undefined}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>
          <div className="account">
            <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
            <span className="account-text">
              <strong>{user.name}</strong>
              <span>{user.role === 'admin' ? 'Bibliothécaire' : 'Lecteur'}</span>
            </span>
            <button className="ghost" onClick={logout}>Se déconnecter</button>
          </div>
        </div>
      </header>
      <main className="page">
        {tab === 'catalog' && <CatalogPage />}
        {tab === 'loans' && <LoansPage />}
        {tab === 'notifications' && <NotificationsPage user={user} />}
        {tab === 'admin' && user.role === 'admin' && <AdminPage />}
      </main>
    </div>
  );
}
