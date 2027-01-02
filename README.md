# forecast-web (Calima)

[![e2e](https://github.com/mikim83/forecast-web/actions/workflows/e2e.yml/badge.svg)](https://github.com/mikim83/forecast-web/actions/workflows/e2e.yml)

Previsión del tiempo para cualquier población del mundo — https://calima.dob-world.com

`forecast.dob-world.com`, el dominio anterior, redirige aquí (301) desde nginx.

Astro (SSR) + Preact en modo compatible. Datos de [Open-Meteo](https://open-meteo.com/) (CC BY 4.0, plan gratuito no comercial).

## Qué ofrece

- Ahora, las próximas 48 horas y 7 días, en catalán, castellano e inglés.
- Búsqueda por nombre, ubicación, coordenadas o código postal.
- Avisos oficiales en España, EE. UU. y Canadá.
- Favoritas, última ciudad e instalación como aplicación.
- HTML legible sin JavaScript, Markdown y JSON.

## Documentación

- [Arquitectura](docs/ARQUITECTURA.md): cómo funciona, caché, modelos, avisos y mapa del código
- [Operación](docs/OPERACION.md): despliegue, configuración, nginx, problemas habituales y versiones
- [Pruebas](docs/PRUEBAS.md): Playwright, APIs simuladas y GitHub Actions
- [Widget de Android](android/README.md): instalación y publicación del APK
- [Cambios](CHANGELOG.md)

## Despliegue

    sudo docker compose up -d --build

El contenedor escucha en `172.17.0.1:8430`. Delante va nginx con un `server` para el dominio que hace `proxy_pass`, limita peticiones por `$http_cf_connecting_ip` y conserva el `Host`. La ubicación del visitante sale de las cabeceras "Add visitor location headers" de Cloudflare.

## URLs

- `/` — previsión según la ubicación del visitante (`?lang=ca|es|en`; sin él, el idioma principal del navegador, e inglés si no es ninguno de los tres)
- `/ca/temps/{ciutat}-{idGeoNames}`, `/es/tiempo/{ciudad}-{id}` y `/en/weather/{city}-{id}` (añadir `.md` para Markdown)
- `/?lat=38.72&lon=-9.14` o `/?coords=38.72,-9.14`
- `/?zip=28013` o `/?zip=10001&country=US` (con `&format=json|md` devuelve solo datos)
- `/api/forecast/{id}.json`
- `/og/{lang}/{id}.png` — miniatura para compartir

## Aplicación instalable

`public/manifest.webmanifest` + `public/sw.js` (solo aviso sin conexión, no guarda previsiones). Los iconos salen de `favicon.svg` con `scripts/icons.mjs`, que se ejecuta con las dependencias del contenedor.

## Pruebas

    e2e/run.sh                          # todo, contra el contenedor
    e2e/run.sh --project=iphone         # un solo dispositivo (iphone, android, escritorio, safari-mac)
    e2e/run.sh --project=servidor       # códigos HTTP y SEO
    e2e/run.sh --project=rendimiento    # perfil de carga y presupuestos (KB, LCP, CLS, bloqueo)
    PROD=1 e2e/run.sh --workers=1       # contra la web pública

GitHub Actions ejecuta la misma batería en cada PR (`.github/workflows/e2e.yml`), con Open-Meteo simulado (`e2e/fake/`, `FAKE=1`): comprueba la web, no las APIs ajenas. Si falla, guarda las trazas como artefacto.

Usa la imagen oficial de Playwright (Docker), así que no instala nada en el servidor. Con `PROD=1` hace falta `~/.config/forecast/waf.env` (`WAF_TRUSTED=…`, fuera del repo) con la cabecera de la regla WAF de Cloudflare. Los presupuestos están en `e2e/tests/perf.spec.js`.

## Mantenimiento

`python3 scripts/verify_models.py` compara los modelos con las mediciones de aeropuertos (METAR) de los últimos 90 días y reescribe `src/data/models.json`: el modelo propio de cada país, usado para temperatura y viento en las primeras 48 h. Es manual; después hay que reconstruir el contenedor.

`python3 scripts/cities.py` regenera las ciudades del sitemap.

## Predicción de AEMET

En las ciudades de España, las máximas, mínimas, cielo y probabilidad de lluvia, y la temperatura y humedad hora a hora de los primeros días, son de [AEMET](https://www.aemet.es/) (ficheros XML por municipio, sin clave; `src/lib/aemet.ts`). El código de municipio sale de `src/data/ine.json` (`scripts/ine_codes.py`). Lo demás, y todo lo de fuera de España, es de Open-Meteo.

## Avisos

AEMET (España: RSS público; si falla, OpenData con `AEMET_API_KEY` de `~/.config/forecast/app.env`), NOAA (EE. UU.) y Environment Canada. En el resto de países no se muestra nada: nunca se afirma que no haya avisos.

Límites: caché en memoria (15 min para la previsión) y tope de 8.000 llamadas diarias a Open-Meteo y zippopotam.us.
