import { useEffect, useId, useState } from 'react';
import { T, KIND, type Lang } from '../lib/i18n';

type R = { id: number; name: string; admin1?: string; country?: string };
const slug = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'x';

export default function Search({ lang }: { lang: Lang }) {
  const t = T[lang];
  const list = useId();
  const [q, setQ] = useState('');
  const [items, setItems] = useState<R[] | null>(null);
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState('');
  const href = (r: R) => `/${lang}/${KIND[lang]}/${slug(r.name)}-${r.id}`;

  useEffect(() => {
    if (q.trim().length < 2) { setItems(null); return; }
    const ctl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const p = new URLSearchParams({ name: q.trim(), count: '8', language: lang });
        const r = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?${p}`, { signal: ctl.signal })).json();
        setItems(r.results ?? []); setActive(0); setStatus('');
      } catch (e) { if ((e as Error).name !== 'AbortError') setStatus(t.searchFail); }
    }, 250);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [q, lang]);

  const locate = () => {
    if (!navigator.geolocation) return setStatus(t.locateFail);
    setStatus(t.locating);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      // Dos decimales (~1 km): suficiente para la previsión y no expone la posición exacta
      const lat = coords.latitude.toFixed(2), lon = coords.longitude.toFixed(2);
      let name = '';
      try {
        const r = await (await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=${lang}`)).json();
        name = r.city || r.locality || '';
      } catch { /* sin nombre */ }
      location.href = `/${lang}/here?${new URLSearchParams({ lat, lon, n: name })}`;
    }, () => setStatus(t.locateFail), { timeout: 10000, maximumAge: 600000 });
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (!items?.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((active + 1) % items.length); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((active - 1 + items.length) % items.length); }
    if (e.key === 'Enter') { e.preventDefault(); location.href = href(items[active]); }
    if (e.key === 'Escape') setItems(null);
  };

  return (
    <div className="search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setItems(null); }}>
      <div className="field">
        <input type="search" value={q} placeholder={t.search} aria-label={t.search} role="combobox" autoComplete="off" aria-autocomplete="list"
          aria-expanded={!!items} aria-controls={list} aria-activedescendant={items?.[active] ? `${list}-${active}` : undefined}
          onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} />
        <button type="button" onClick={locate}>{t.locate}</button>
      </div>
      {items && (
        <ul id={list} role="listbox">
          {items.length === 0 && <li className="empty">{t.noResults}</li>}
          {items.map((r, i) => (
            <li key={r.id} id={`${list}-${i}`} role="option" aria-selected={i === active}>
              <a href={href(r)}>{r.name}<small>{[r.admin1, r.country].filter(Boolean).join(', ')}</small></a>
            </li>
          ))}
        </ul>
      )}
      <p className="status" role="status">{status}</p>
    </div>
  );
}
