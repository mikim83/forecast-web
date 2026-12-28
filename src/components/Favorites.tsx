import { useEffect, useState } from 'react';
import { load, EVENT, type Fav } from '../lib/favorites';
import { KIND, type Lang } from '../lib/i18n';

const LABEL = { ca: 'Preferides', es: 'Favoritas', en: 'Favourites' };
const slug = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'x';
// Sin id (ubicación por coordenadas) se enlaza por latitud y longitud
const href = (f: Fav, lang: Lang) => (f.id ? `/${lang}/${KIND[lang]}/${slug(f.name)}-${f.id}` : `/?${new URLSearchParams({ lat: String(f.lat), lon: String(f.lon), n: f.name, lang })}`);

export default function Favorites({ lang }: { lang: Lang }) {
  const [list, setList] = useState<Fav[]>([]);
  useEffect(() => {
    const read = () => setList(load());
    read();
    addEventListener(EVENT, read);
    addEventListener('storage', read);
    return () => { removeEventListener(EVENT, read); removeEventListener('storage', read); };
  }, []);
  if (!list.length) return null;
  return (
    <nav className="favs" aria-label={LABEL[lang]}>
      {list.map((f) => <a key={f.id ?? `${f.lat},${f.lon}`} href={href(f, lang)}>{f.name}</a>)}
    </nav>
  );
}
