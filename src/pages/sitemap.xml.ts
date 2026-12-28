import type { APIRoute } from 'astro';
import cities from '../data/cities.json';
import { LANGS } from '../lib/i18n';
import { placePath } from '../lib/weather';

export const GET: APIRoute = ({ site }) => {
  const abs = (p: string) => new URL(p, site).href;
  const urls = [`<url><loc>${abs('/')}</loc></url>`];
  for (const c of cities) {
    const links = LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${abs(placePath({ id: c.id, name: c[l] }, l))}"/>`).join('') + `<xhtml:link rel="alternate" hreflang="x-default" href="${abs(placePath({ id: c.id, name: c.en }, 'en'))}"/>`;
    for (const l of LANGS) urls.push(`<url><loc>${abs(placePath({ id: c.id, name: c[l] }, l))}</loc>${links}<changefreq>hourly</changefreq></url>`);
  }
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
};
