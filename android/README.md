# Widget de Android

Widget con el tiempo actual y una gráfica de las próximas 24 horas de [calima.dob-world.com](https://calima.dob-world.com).

## Instalar

Descarga `calima.apk` desde *Releases* en el móvil, ábrelo y permite instalar apps de ese origen.
Abre Calima, busca tu ciudad y tócala: se ofrecerá añadir el widget a la pantalla de inicio.

## Cómo funciona

- Datos: `/api/forecast/<id>.json` de la web; búsqueda de ciudades: geocodificación de Open-Meteo (mismos ids).
- Se actualiza cada 30 minutos; tocando la hora de actualización, al momento. Tocando el resto se abre la web.
- «Seguir mi ubicación»: ubicación aproximada, también en segundo plano. El sistema la traduce a una población y con ella se\n  busca la ciudad; Calima solo recibe su id. Se revisa en cada actualización (30 min o al tocar la hora).\n- Sin dependencias: solo el SDK de Android.

## Compilar y publicar

Lo hace GitHub Actions (`apk.yml`): al subir una rama con cambios en `android/` publica la release de prueba `test-<rama>`;
al subir una etiqueta `widget-vX.Y.Z`, la definitiva. Hay que subir `versionCode` en `app/build.gradle` en cada versión.

La firma está en los secretos `KEYSTORE_BASE64` y `KEYSTORE_PASSWORD`. Sin esa clave no se pueden publicar actualizaciones
de una app ya instalada: guarda copia.
