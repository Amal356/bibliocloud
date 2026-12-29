// BIB-55 — Mes notifications (notification-service → MongoDB)
import { useEffect, useState } from 'react';
import { myNotifications } from '../api.js';

const KINDS = {
  LOAN_CONFIRMED: { label: 'Emprunt', tone: 'loan' },
  RETURN_CONFIRMED: { label: 'Retour', tone: 'return' },
  LOAN_OVERDUE: { label: 'Retard', tone: 'late' },
};

export default function NotificationsPage({ user }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    myNotifications(user.id)
      .then((list) => setItems([...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))))
      .catch((err) => setError(err.message));
  }, [user.id]);

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Notifications</h1>
          <p className="lead">Confirmations d'emprunt, de retour et rappels.</p>
        </div>
      </div>
      {error && <p className="msg msg-error" role="alert">{error}</p>}
      {items.length === 0 ? (
        <div className="empty">
          <h2>Aucune notification pour l'instant.</h2>
          <p>Elles arrivent ici quand vous empruntez ou rendez un livre.</p>
        </div>
      ) : (
        <ol className="feed">
          {items.map((n) => {
            const k = KINDS[n.type] ?? { label: n.type, tone: 'loan' };
            return (
              <li key={n.id} className={`note note-${k.tone}`}>
                <span className="note-kind">{k.label}</span>
                <p className="note-text">{n.message}</p>
                <time className="note-time" dateTime={n.createdAt}>
                  {new Date(n.createdAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
