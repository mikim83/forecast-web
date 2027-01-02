# Arquitectura

## Recorrido de una petición

    navegador → Cloudflare → cloudflared (túnel) → nginx → contenedor forecast-web (Astro SSR)
                                                                 ├─ Open-Meteo (previsión y geocodificación)
                                                                 ├─ zippopotam.us (códigos postales que Open-Meteo no cubre)
                                                                 └─ AEMET / NOAA / Environment Canada (avisos)

El navegador no pide la previsión a nadie más: llega ya escrita en el HTML. Así se lee sin JavaScript, la ven buscadores y asistentes, y las respuestas se comparten en caché entre visitantes. Solo al pulsar "usar mi ubicación" el navegador consulta a BigDataCloud el nombre del sitio.

## Qué hace el servidor

- Dibuja cada página al vuelo (portada, ciudad, consulta por coordenadas o código postal), en HTML, Markdown o JSON.
- Elige la portada según la ubicación del visitante (cabeceras de Cloudflare) y el idioma del navegador.
- Guarda en memoria las respuestas externas y limita las llamadas diarias.
- Genera las miniaturas para compartir (`/og/...png`) y el sitemap.

No hay base de datos ni cuentas. La última ciudad (`calima-last`) y las favoritas (`calima-favorites`, máximo 12) se guardan en el `localStorage` de cada navegador.

## Mapa del código

| Ruta | Contenido |
| --- | --- |
| `src/pages/` | Rutas: portada, ciudad (`[lang]/[kind]/[place]`), coordenadas (`[lang]/here`), API, miniaturas, sitemap |
| `src/views/Forecast.astro` | La previsión: resumen, avisos, gráfico de 48 h, tabla y semana |
| `src/layouts/Base.astro` | Cabecera, metadatos, última ciudad y autorefresco |
| `src/components/` | Buscador, favoritas, compartir, instalar, gráfico, iconos, avisos |
| `src/lib/weather.ts` | Llamadas externas, caché y presupuesto diario |
| `src/lib/query.ts` | Consultas por `?coords`, `?lat&lon` y `?zip` |
| `src/lib/warnings.ts` | Avisos oficiales |
| `src/lib/models.ts` | Modelo propio de cada país |
| `src/lib/i18n.ts`, `text.ts`, `speech.ts` | Textos en ca/es/en, resúmenes, Markdown y frases para lectores de pantalla |
| `src/data/` | `models.json` y `cities.json`, generados por `scripts/` |

## Caché y límites

En el servidor (memoria; se vacía al reiniciar):

| Dato | Duración |
| --- | --- |
| Previsión | 15 min |
| Búsqueda por nombre | 1 día |
| Lugar por id y zippopotam.us | 7 días |
| Respuestas 400/404 | 1 h |
| Avisos | 10 min (AEMET se refresca por detrás y se descarta a las 3 h) |
| Miniaturas | 30 min |

Si una fuente falla y hay un dato de menos de 6 h, se sirve ese. Las coordenadas se redondean a dos decimales (alrededor de 1 km) para aprovechar mejor la caché.

El tope es de 8.000 llamadas al día entre Open-Meteo y zippopotam.us (el plan gratuito de Open-Meteo admite 10.000). Los avisos no cuentan. Un país con modelo propio gasta dos llamadas por previsión. Agotado el tope y sin dato guardado, la página responde 503.

Además, cada visitante (IP, o prefijo /64 en IPv6) puede provocar como mucho 300 llamadas externas al día (`src/lib/quota.ts`): lo que ya está en caché no cuenta. Quien llega sin `CF-Connecting-IP` comparte un único cupo.

La caché de navegador y CDN está en [OPERACION.md](OPERACION.md#caché).

## Modelo por país

Open-Meteo elige modelo automáticamente. `scripts/verify_models.py` compara los modelos con las mediciones de aeropuertos (METAR) y, donde uno mejora claramente, lo anota en `src/data/models.json`. Solo se aplica a lo verificado: temperatura y viento en las primeras 48 h (2 días en la semana). El resto, y los países sin ganador claro, usan la selección automática. El pie de cada página dice qué se ha usado.

## Avisos oficiales

| País | Fuente | Notas |
| --- | --- | --- |
| España | AEMET | RSS público con un CAP (con sus polígonos) por zona; respaldo: paquete de OpenData, con `AEMET_API_KEY` |
| EE. UU. y Puerto Rico | NOAA (National Weather Service) | Consulta por punto |
| Canadá | Environment and Climate Change Canada | Consulta por zona y comprobación del polígono |

Si el país no está cubierto o la fuente falla, no se muestra nada: la web nunca afirma que no haya avisos.

## Accesibilidad

El gráfico tiene una tabla por horas equivalente para lectores de pantalla, y cada día de la semana una frase completa. La página no se recarga mientras está a la vista, porque el lector volvería al principio. `e2e/tests/a11y.spec.js` comprueba las reglas con axe-core. Falta probarlo con VoiceOver en un dispositivo real.
