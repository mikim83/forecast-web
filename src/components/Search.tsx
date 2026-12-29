import { useEffect, useId, useRef, useState } from 'react';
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
  // Los resultados se conservan al cerrar la lista: reaparecen al volver al campo
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const shown = open && !!items;
  const href = (r: R) => `/${lang}/${KIND[lang]}/${slug(r.name)}-${r.id}`;

  useEffect(() => {
    if (q.trim().length < 2) { setItems(null); setStatus(''); return; }
    const ctl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const p = new URLSearchParams({ name: q.trim(), count: '8', language: lang });
        const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${p}`, { signal: ctl.signal });
        if (!res.ok) throw new Error(`geocoding ${res.status}`);
        const r = await res.json();
        setItems(r.results ?? []); setActive(0); setStatus('');
      } catch (e) { if ((e as Error).name !== 'AbortError') setStatus(t.searchFail); }
    }, 250);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [q, lang]);

  // En iPhone tocar una zona sin foco no siempre quita el foco del campo
  useEffect(() => {
    const outside = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);

  const locate = () => {
    if (!navigator.geolocation) return setStatus(t.locateFail);
    setStatus(t.locating);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      // Dos decimales (~1 km): suficiente para la previsión y no expone la posición exacta
      const lat = coords.latitude.toFixed(2), lon = coords.longitude.toFixed(2);
      let name = '', cc = '';
      try {
        const r = await (await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=${lang}`, { signal: AbortSignal.timeout(5000) })).json();
        name = r.city || r.locality || '';
        cc = r.countryCode || '';
      } catch { /* sin nombre */ }
      location.href = `/${lang}/here?${new URLSearchParams({ lat, lon, n: name, cc })}`;
    }, () => setStatus(t.locateFail), { timeout: 10000, maximumAge: 600000 });
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') return setOpen(false);
    if (!items?.length) return;
    if (!open) return setOpen(true);
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((active + 1) % items.length); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((active - 1 + items.length) % items.length); }
    if (e.key === 'Enter') { e.preventDefault(); location.href = href(items[active]); }
  };

  return (
    <div className="search" ref={box} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <div className="field">
        <input type="search" value={q} placeholder={t.search} aria-label={t.search} role="combobox" autoComplete="off" aria-autocomplete="list"
          aria-expanded={shown} aria-controls={list} aria-activedescendant={shown && items[active] ? `${list}-${active}` : undefined}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKey} />
        <button type="button" onClick={locate}>{t.locate}</button>
      </div>
      {shown && (
        <ul id={list} role="listbox" onMouseDown={(e) => e.preventDefault()}>
          {items.length === 0 && <li className="empty" role="presentation">{t.noResults}</li>}
          {items.map((r, i) => (
            <li key={r.id} role="presentation">
              <a id={`${list}-${i}`} role="option" aria-selected={i === active} href={href(r)}>{r.name}<small>{[r.admin1, r.country].filter(Boolean).join(', ')}</small></a>
            </li>
          ))}
        </ul>
      )}
      <p className="status" role="status">{status}</p>
      {/* El número de resultados solo se anuncia; a la vista ya está la lista */}
      <p className="sr-only" role="status">{shown ? (items.length ? t.found(items.length) : t.noResults) : ''}</p>
    </div>
  );
}
