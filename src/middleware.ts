import { defineMiddleware } from 'astro:middleware';
import { asVisitor, visitorKey } from './lib/quota';

// Cloudflare pone la IP real en CF-Connecting-IP; sin ella (acceso directo) todos comparten un cupo
export const onRequest = defineMiddleware(({ request }, next) => asVisitor(visitorKey(request.headers.get('cf-connecting-ip')), () => next()));
