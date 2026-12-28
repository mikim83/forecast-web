# forecast-web (Isobara)

Previsión del tiempo para cualquier población del mundo — https://forecast.dob-world.com

Astro (SSR) + Preact en modo compatible. Datos de [Open-Meteo](https://open-meteo.com/) (CC BY 4.0, plan gratuito no comercial).

## Despliegue

    sudo docker compose up -d --build

El contenedor escucha en `172.17.0.1:8430`. Delante va nginx con un `server` para el dominio que hace `proxy_pass`, limita peticiones por `$http_cf_connecting_ip` y conserva el `Host`. La ubicación del visitante sale de las cabeceras "Add visitor location headers" de Cloudflare.

## URLs

- `/` — previsión según la ubicación del visitante (`?lang=es|en`)
- `/es/tiempo/{ciudad}-{idGeoNames}` y `/en/weather/{city}-{id}` (añadir `.md` para Markdown)
- `/?lat=38.72&lon=-9.14` o `/?coords=38.72,-9.14`
- `/?zip=28013` o `/?zip=10001&country=US` (con `&format=json|md` devuelve solo datos)
- `/api/forecast/{id}.json`
- `/og/{lang}/{id}.png` — miniatura para compartir

## Mantenimiento

`python3 scripts/cities.py` regenera las ciudades del sitemap.

Límites: caché en memoria (15 min para la previsión) y tope de 8.000 llamadas diarias a las APIs externas.
