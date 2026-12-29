// BIB-55 — Catalogue : recherche et emprunt, présenté comme une étagère
import { useEffect, useState } from 'react';
import { borrowBook, listBooks } from '../api.js';
import Cover from '../components/Cover.jsx';

export default function CatalogPage() {
  const [books, setBooks] = useState([]);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);

  async function load(term = search) {
    try {
      setBooks(await listBooks(term));
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load('');
  }, []);

  async function borrow(book) {
    setMessage(null);
    try {
      const loan = await borrowBook(book.id);
      setMessage({
        type: 'ok',
        text: `« ${book.title} » emprunté, à rendre le ${new Date(loan.due_date).toLocaleDateString('fr-FR')}.`,
      });
      load();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  const available = books.reduce((n, b) => n + b.available_copies, 0);

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Catalogue</h1>
          <p className="lead">
            {books.length} titre{books.length > 1 ? 's' : ''} · {available} exemplaire{available > 1 ? 's' : ''} disponible{available > 1 ? 's' : ''}
          </p>
        </div>
        <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); load(); }}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="M13 13l4.5 4.5" /></svg>
          <input
            placeholder="Titre ou auteur"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Rechercher un livre"
          />
          <button className="primary">Rechercher</button>
        </form>
      </div>

      {message && (
        <p className={`msg msg-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>{message.text}</p>
      )}

      {!loading && books.length === 0 ? (
        <div className="empty">
          <h2>Aucun livre ne correspond.</h2>
          <p>Essayez un autre titre ou le nom d'un auteur.</p>
        </div>
      ) : (
        <ul className="shelf">
          {books.map((b) => {
            const out = b.available_copies < 1;
            return (
              <li key={b.id} className="book">
                <Cover title={b.title} author={b.author} seed={b.id} />
                <div className="book-body">
                  <h3>{b.title}</h3>
                  <p className="book-author">{b.author}</p>
                  {b.category && <p className="book-cat">{b.category}</p>}
                  <p className={out ? 'stock stock-out' : 'stock stock-in'}>
                    {b.available_copies} / {b.total_copies} disponible{b.available_copies > 1 ? 's' : ''}
                  </p>
                  <button className="primary" disabled={out} onClick={() => borrow(b)}>
                    Emprunter
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
