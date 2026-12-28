import { useState } from 'react';
import type { Lang } from '../lib/i18n';

const L = {
  ca: { share: 'Comparteix la previsió', copied: 'Enllaç copiat', fail: 'Copia aquest enllaç:' },
  es: { share: 'Compartir pronóstico', copied: 'Enlace copiado', fail: 'Copia este enlace:' },
  en: { share: 'Share forecast', copied: 'Link copied', fail: 'Copy this link:' },
};

export default function Share({ lang, url, title, text }: { lang: Lang; url?: string; title: string; text: string }) {
  const [status, setStatus] = useState('');
  const t = L[lang];
  const share = async () => {
    const link = url ?? location.href;
    try {
      if (navigator.share) await navigator.share({ title, text, url: link });
      else { await navigator.clipboard.writeText(link); setStatus(t.copied); }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setStatus(`${t.fail} ${link}`);
    }
  };
  return (
    <p className="share">
      <button type="button" onClick={share}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 15V3M7 7l5-5 5 5M5 12v9h14v-9" /></svg>
        {t.share}
      </button>
      <span role="status">{status}</span>
    </p>
  );
}
