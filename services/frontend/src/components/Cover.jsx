// Couverture générée pour chaque livre : couleur choisie à partir du titre,
// bande de briques inspirée des façades de Tozeur.
const COLORS = ['#1F3A2E', '#6B3F24', '#2C3D63', '#8A6A1F', '#4E5A28', '#5A3350', '#2F5A57'];

// Un livre du catalogue a un numéro (id) : les couleurs se suivent et ne se répètent pas
// côte à côte. Sans numéro (aperçu d'un nouveau livre), la couleur vient du titre (FNV-1a).
export function coverColor(title = '', author = '', seed) {
  if (Number.isInteger(seed)) return COLORS[seed % COLORS.length];
  let h = 2166136261;
  for (const c of `${title}|${author}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return COLORS[h % COLORS.length];
}

export default function Cover({ title, author, seed, size = 'md' }) {
  return (
    <div className={`cover cover-${size}`} style={{ '--cover': coverColor(title, author, seed) }} aria-hidden="true">
      <div className="cover-bricks" />
      <div className="cover-text">
        <span className="cover-title">{title || 'Titre du livre'}</span>
        <span className="cover-author">{author || 'Auteur'}</span>
      </div>
    </div>
  );
}
