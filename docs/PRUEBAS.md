# Pruebas

Playwright, dentro de su imagen oficial de Docker: no instala nada en el servidor.

    e2e/run.sh                          # todo, contra el contenedor
    e2e/run.sh --project=iphone         # un dispositivo: iphone, android, escritorio, safari-mac
    e2e/run.sh --project=servidor       # códigos HTTP y SEO
    e2e/run.sh --project=rendimiento    # perfil de carga y presupuestos

## Modos

| Modo | Contra qué | Para qué |
| --- | --- | --- |
| por defecto | el contenedor desplegado | comprobar con datos reales; los tests de avisos se saltan |
| `FAKE=1` | un contenedor con las APIs simuladas | resultados estables, avisos incluidos. Es lo que hace CI |
| `PROD=1` | https://calima.dob-world.com | comprobar la web pública (`--workers=1`; necesita `waf.env`) |

`FAKE=1` solo dice a las pruebas qué esperar; el contenedor tiene que estar levantado con las APIs falsas. Para no tocar el desplegado, se levanta otro en el puerto 8431:

    sudo docker compose build
    sudo docker run -d --rm --name forecast-web-fake -p 172.17.0.1:8431:4321 \
      -e NODE_OPTIONS='--require /fake/preload.js' -e AEMET_API_KEY=fake \
      -v "$PWD/e2e/fake:/fake:ro" -v "$PWD/src/data/cities.json:/fake-cities.json:ro" \
      forecast-web-forecast-web
    FAKE=1 ORIGIN=http://172.17.0.1:8431 e2e/run.sh
    sudo docker stop forecast-web-fake

## Qué cubre cada fichero (`e2e/tests/`)

| Fichero | Cubre |
| --- | --- |
| `search.spec.js` | Buscador |
| `pages.spec.js` | Páginas de previsión |
| `app.spec.js` | Funciones de la aplicación |
| `a11y.spec.js` | Accesibilidad (axe-core) |
| `warnings.spec.js` | Avisos oficiales (solo con `FAKE=1`) |
| `regressions.spec.js` | Errores ya corregidos |
| `server.spec.js`, `seo.spec.js` | Códigos HTTP, redirecciones y metadatos |
| `perf.spec.js` | Presupuestos en móvil con CPU 4x más lenta y red 4G |

Presupuestos: menos de 200 KB (sin comprimir), 25 peticiones como mucho, LCP menor de 2,5 s, CLS menor de 0,1 y bloqueo del hilo menor de 200 ms. La página de ciudad ronda los 189 KB, así que queda poco margen de peso.

## En GitHub

`.github/workflows/e2e.yml` se ejecuta en cada PR (y a mano): levanta la web con `e2e/compose.fake.yml`, corre la batería y, si falla, guarda las trazas 7 días. Comprueba la web, no las APIs ajenas.
