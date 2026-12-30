const OFFLINE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Calima</title><body style="font-family:system-ui;background:#f8f2e3;color:#1e2d24;padding:2rem"><h1>Calima</h1><p>Sense connexió · Sin conexión · You are offline</p><p><a href="">↻</a></p><script>const r=()=>{if(document.visibilityState==="visible"&&navigator.onLine)location.reload()};addEventListener("online",r);document.addEventListener("visibilitychange",r);setInterval(r,30000)</script>';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
