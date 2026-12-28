import { useEffect, useState } from 'react';
import { load, save, same, EVENT, MAX, type Fav } from '../lib/favorites';
import type { Lang } from '../lib/i18n';

const L = {
  ca: { add: 'Desa a preferides', remove: 'Treu de preferides', full: `Màxim ${MAX} preferides` },
  es: { add: 'Guardar en favoritas', remove: 'Quitar de favoritas', full: `Máximo ${MAX} favoritas` },
  en: { add: 'Save to favourites', remove: 'Remove from favourites', full: `Up to ${MAX} favourites` },
};

export default function Star({ place, lang }: { place: Fav; lang: Lang }) {
  const [on, setOn] = useState(false);
  const [note, setNote] = useState('');
  const t = L[lang];
  useEffect(() => {
    const read = () => {
      const list = load();
      const at = list.findIndex((f) => same(f, place));
      setOn(at >= 0);
      // Si se visita en otro idioma, el nombre guardado se actualiza
      if (at >= 0 && list[at].name !== place.name) save(list.map((f, i) => (i === at ? place : f)));
    };
    read();
    addEventListener(EVENT, read);
    addEventListener('storage', read);
    return () => { removeEventListener(EVENT, read); removeEventListener('storage', read); };
  }, []);
  const toggle = () => {
    const list = load();
    if (on) save(list.filter((f) => !same(f, place)));
    else if (list.length >= MAX) return setNote(t.full);
    else save([...list, place]);
    setNote('');
  };
  return (
    <>
      <button type="button" className="star" aria-pressed={on} aria-label={on ? t.remove : t.add} title={on ? t.remove : t.add} onClick={toggle}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
          <path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1-4.5-4.3 6.1-.8Z" />
        </svg>
      </button>
      {note && <span className="star-note" role="status">{note}</span>}
    </>
  );
}
