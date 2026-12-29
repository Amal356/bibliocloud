// Marque BiblioCloud : un petit mur de briques (motif de Tozeur) + le nom
export default function Brand({ light = false }) {
  return (
    <span className={light ? 'brand brand-light' : 'brand'}>
      <svg className="brand-mark" viewBox="0 0 28 28" aria-hidden="true">
        <rect x="1" y="3" width="12" height="6" rx="1" />
        <rect x="15" y="3" width="12" height="6" rx="1" />
        <rect x="1" y="11" width="5" height="6" rx="1" />
        <rect x="8" y="11" width="12" height="6" rx="1" />
        <rect x="22" y="11" width="5" height="6" rx="1" />
        <rect x="1" y="19" width="12" height="6" rx="1" />
        <rect x="15" y="19" width="12" height="6" rx="1" />
      </svg>
      BiblioCloud
    </span>
  );
}
