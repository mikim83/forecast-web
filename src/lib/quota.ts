/**
 * Cupo diario de llamadas externas por visitante: que uno solo no pueda gastar el presupuesto de todos.
 * Solo cuentan las llamadas que de verdad salen (lo que está en caché no gasta).
 */
import { AsyncLocalStorage } from 'node:async_hooks';

const LIMIT = 300;
const visitor = new AsyncLocalStorage<string>();
const used = new Map<string, number>();
let day = '';

/** IPv4 entera; en IPv6 el prefijo /64, que es lo que suele tener un solo abonado. */
export function visitorKey(ip: string | null) {
  if (!ip) return 'direct';
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail = ''] = ip.toLowerCase().split('::');
  const a = head ? head.split(':') : [], b = tail ? tail.split(':') : [];
  return [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b].slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':');
}

export const asVisitor = <T>(key: string, run: () => T) => visitor.run(key, run);

export function charge() {
  const key = visitor.getStore();
  if (!key) return;
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; used.clear(); }
  const n = used.get(key) ?? 0;
  if (n >= LIMIT) throw new Error('visitor quota');
  if (used.size > 20000) used.delete(used.keys().next().value!);
  used.set(key, n + 1);
}
