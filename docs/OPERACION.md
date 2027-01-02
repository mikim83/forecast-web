# Operación

## Desplegar

    sudo docker compose up -d --build

Comprobar que responde:

    curl -sI http://172.17.0.1:8430/robots.txt
    sudo docker compose logs --tail 100

## Configuración fuera del repo

| Fichero | Para qué | Si falta |
| --- | --- | --- |
| `~/.config/forecast/app.env` | `AEMET_API_KEY=…` (respaldo de los avisos de España) | Sin respaldo si falla el RSS de AEMET |
| `~/.config/forecast/waf.env` | `WAF_TRUSTED=…` (pruebas contra la web pública) | `PROD=1` no arranca |

Ambos con permisos 600. Nunca se suben al repositorio.

## Publicación

- **Cloudflare Tunnel** (`cloudflared`, en el host) lleva `calima.dob-world.com` hasta nginx.
- **nginx** (repo aparte del servidor, `~/repos/nginx-certbot`) hace de proxy, limita por IP real y redirige `forecast.dob-world.com`. Hay una copia de los bloques en [`deploy/nginx.conf`](../deploy/nginx.conf); la que manda es la del servidor.
- **Cloudflare** necesita "Add visitor location headers" activado para que la portada sepa desde dónde se visita.

Cambiar nginx:

    cd ~/repos/nginx-certbot
    sudo docker compose exec -T nginx nginx -t
    sudo docker compose exec -T nginx nginx -s reload

## Seguridad

- El contenedor va con el disco de solo lectura (`/tmp` en memoria), sin capacidades, con 512 MB y 200 procesos como máximo.
- Las cabeceras de seguridad las añade nginx con `calima-headers.inc` (copia en [`deploy/`](../deploy/calima-headers.inc)). Un `location` con `add_header` propio tiene que repetir el `include`.
- HSTS lo decide Cloudflare (SSL/TLS → Edge Certificates), que sustituye el que envía nginx. Se aplica a toda la zona.

## Ajustes fuera del repo

Estado a 29-12-2026. Se cambian en los paneles de cada servicio.

| Dónde | Ajuste |
| --- | --- |
| Cloudflare → Security → Settings → Precursor | **Show Interstitial desactivado**. Activado, pide un desafío a las visitas: rompe la API, las miniaturas y la instalación, y hunde PageSpeed |
| Cloudflare → SSL/TLS → Edge Certificates | HSTS con 1 mes, con subdominios y preload marcados. Afecta a toda la zona; para entrar en la lista de precarga haría falta un año y darla de alta a mano |
| Cloudflare → reglas WAF | Regla que deja pasar las peticiones con la cabecera `waf-trusted` |
| Router | Sin puertos abiertos: se entra solo por el túnel |
| GitHub → Security | Alertas de Dependabot activadas, sin PR automáticas |
| Google Search Console | `sitemap.xml` enviado e indexación de la portada solicitada |

## Dependencias

- Node: imagen `node:26-slim` (LTS). Subir solo a versiones LTS.
- Avisos abiertos a 29-12-2026: `domutils` (2 high, 4 medium) y `css-what` (3 medium). Llegan por `svgo`, que usa Astro y que el servidor no importa al atender visitas. Corregirlos exige forzar versiones mayores que `svgo` no declara soportar, así que se espera a que se actualice.

## Caché

| Qué | `Cache-Control` | Quién lo pone |
| --- | --- | --- |
| `/_astro/*` (con huella en el nombre) | 1 año, immutable | la web |
| Iconos y favicon | 7 días | nginx |
| `manifest`, `robots.txt`, `llms.txt` | 1 día | nginx |
| `sw.js` | `no-cache` | nginx |
| Páginas de ciudad y API | 10 min | la web |
| Miniaturas `/og/` | 30 min | la web |
| Sitemap | 1 día | la web |
| Portada y consultas | `no-store` | la web |

El "Browser Cache TTL" de Cloudflare puede subir un valor corto: `sw.js` llega al navegador con `max-age=43200`. No afecta a las actualizaciones, porque el navegador comprueba el service worker por su cuenta.

## Mantenimiento

Recalcular el modelo de cada país (manual, mira los últimos 90 días) y reconstruir:

    python3 scripts/verify_models.py
    sudo docker compose up -d --build

Regenerar las ciudades del sitemap: `python3 scripts/cities.py`, y reconstruir.

## Problemas habituales

| Síntoma | Causa probable |
| --- | --- |
| Error 1015 de Cloudflare | Demasiadas peticiones desde una IP (por ejemplo, pruebas contra la web pública sin la cabecera WAF) |
| 429 | Límite de nginx: 5 peticiones/s por IP, con ráfaga de 30 |
| 503 "no disponible" | Open-Meteo no responde, o se ha agotado el presupuesto diario o el cupo del visitante |
| No salen avisos en España | AEMET lleva más de 3 h sin responder, tanto el RSS como OpenData (`avisos aemet` en el registro) |
| La portada no acierta la ciudad | Faltan las cabeceras de ubicación de Cloudflare |

## Publicar una versión

1. Rama con el número de versión (`0.x.0` funcionalidad, `0.x.y` corrección). Nunca directo a `master`.
2. Subir la versión en `package.json` y `package-lock.json`, y anotarla en `CHANGELOG.md`.
3. PR; GitHub Actions ejecuta las pruebas.
4. Mergear, etiquetar `vX.Y.Z` y desplegar.
