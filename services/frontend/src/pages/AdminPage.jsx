// BIB-56 — Espace bibliothécaire : ajouter un livre (réservé au rôle admin),
// avec l'aperçu de sa couverture dans le catalogue
import { useState } from 'react';
import { createBook } from '../api.js';
import Cover from '../components/Cover.jsx';

const EMPTY = { title: '', author: '', isbn: '', category: '', total_copies: 1 };

export default function AdminPage() {
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState(null);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setMessage(null);
    const isbn = form.isbn.replace(/[\s-]/g, '');
    if (isbn.length < 10 || isbn.length > 20) {
      setMessage({ type: 'error', text: "L'ISBN doit contenir entre 10 et 20 caractères" });
      return;
    }
    try {
      const book = await createBook({
        title: form.title.trim(),
        author: form.author.trim(),
        isbn,
        category: form.category.trim() || null,
        total_copies: Number(form.total_copies),
      });
      setMessage({ type: 'ok', text: `« ${book.title} » ajouté au catalogue.` });
      setForm(EMPTY);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Ajouter un livre</h1>
          <p className="lead">Le livre apparaît tout de suite dans le catalogue des lecteurs.</p>
        </div>
      </div>
      <div className="admin">
        <form className="panel form" onSubmit={submit}>
          <label>Titre<input value={form.title} onChange={update('title')} required /></label>
          <label>Auteur<input value={form.author} onChange={update('author')} required /></label>
          <div className="row">
            <label>ISBN<input value={form.isbn} onChange={update('isbn')} inputMode="numeric" required /></label>
            <label>Exemplaires<input type="number" min="1" value={form.total_copies} onChange={update('total_copies')} required /></label>
          </div>
          <label>Catégorie<input value={form.category} onChange={update('category')} placeholder="Roman, Informatique…" /></label>
          {message && (
            <p className={`msg msg-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>{message.text}</p>
          )}
          <button className="primary">Ajouter</button>
        </form>
        <figure className="preview">
          <Cover title={form.title} author={form.author} size="lg" />
          <figcaption>Aperçu dans le catalogue</figcaption>
        </figure>
      </div>
    </section>
  );
}
