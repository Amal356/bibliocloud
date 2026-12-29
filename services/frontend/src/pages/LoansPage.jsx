// BIB-55 — Mes emprunts : en cours (avec le temps restant) puis historique
import { useEffect, useState } from 'react';
import { listBooks, myLoans, returnLoan } from '../api.js';
import Cover from '../components/Cover.jsx';

const day = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

function remaining(due) {
  const days = Math.ceil((new Date(due) - Date.now()) / 86400000);
  if (days < 0) return { text: `En retard de ${-days} jour${days < -1 ? 's' : ''}`, late: true };
  if (days === 0) return { text: "À rendre aujourd'hui", late: true };
  return { text: `Encore ${days} jour${days > 1 ? 's' : ''}`, late: false };
}

export default function LoansPage() {
  const [loans, setLoans] = useState([]);
  const [books, setBooks] = useState({});
  const [error, setError] = useState('');

  async function load() {
    try {
      const [l, all] = await Promise.all([myLoans(), listBooks()]);
      setLoans(l);
      setBooks(Object.fromEntries(all.map((b) => [b.id, b])));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function giveBack(loan) {
    try {
      await returnLoan(loan.id);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const current = loans.filter((l) => !l.returned_at);
  const past = loans.filter((l) => l.returned_at);

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Mes emprunts</h1>
          <p className="lead">{current.length} livre{current.length > 1 ? 's' : ''} chez vous</p>
        </div>
      </div>
      {error && <p className="msg msg-error" role="alert">{error}</p>}

      {loans.length === 0 ? (
        <div className="empty">
          <h2>Vous n'avez aucun emprunt.</h2>
          <p>Choisissez un livre dans le catalogue pour commencer.</p>
        </div>
      ) : (
        <>
          <ul className="loans">
            {current.map((l) => {
              const b = books[l.book_id];
              const r = remaining(l.due_date);
              return (
                <li key={l.id} className="loan">
                  <Cover title={b?.title} author={b?.author} seed={b?.id} size="sm" />
                  <div className="loan-main">
                    <h3>{b?.title ?? `Livre ${l.book_id}`}</h3>
                    <p className="book-author">{b?.author}</p>
                    <p className="loan-dates">Emprunté le {day(l.borrowed_at)} · à rendre le {day(l.due_date)}</p>
                  </div>
                  <span className={r.late ? 'due due-late' : 'due'}>{r.text}</span>
                  <button className="secondary" onClick={() => giveBack(l)}>Rendre</button>
                </li>
              );
            })}
          </ul>
          {past.length > 0 && (
            <>
              <h2 className="subhead">Déjà rendus</h2>
              <table className="history">
                <thead>
                  <tr><th>Livre</th><th>Emprunté le</th><th>Rendu le</th></tr>
                </thead>
                <tbody>
                  {past.map((l) => (
                    <tr key={l.id}>
                      <td>{books[l.book_id]?.title ?? `Livre ${l.book_id}`}</td>
                      <td>{day(l.borrowed_at)}</td>
                      <td>{day(l.returned_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      )}
    </section>
  );
}
