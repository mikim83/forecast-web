/** Ciudades favoritas: solo en este navegador (localStorage), sin cuentas ni cookies. */
export interface Fav { id?: number; lat: number; lon: number; name: string; }

const KEY = 'calima-favorites';
export const MAX = 12;
export const EVENT = 'favorites';
export const same = (a: Fav, b: Fav) => (a.id || b.id ? a.id === b.id : a.lat === b.lat && a.lon === b.lon);

export function load(): Fav[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((f) => typeof f?.name === 'string' && Number.isFinite(f.lat) && Number.isFinite(f.lon)).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function save(list: Fav[]) {
  // Sin aviso si no se ha podido guardar: quien escucha volvería a intentarlo sin fin
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { return; }
  dispatchEvent(new Event(EVENT));
}
