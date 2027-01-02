# Cambios

## 0.9.1 — 2027-01-02
- Avisos de España: se leen del RSS público de AEMET, con OpenData de respaldo (la API llevaba dos días sin responder y no se mostraba ningún aviso).

## 0.9.0 — 2027-01-01
- Ciudades de España: máximas, mínimas, cielo y probabilidad de lluvia de AEMET, y temperatura y humedad hora a hora mientras las da. La curva de cada día completo se ajusta a su mínima y máxima. Si AEMET falla, sigue Open-Meteo.

## Widget de Android 0.1.0 — 2026-12-31
- Widget con el tiempo actual y las próximas 24 horas, con ciudad fija o siguiendo la ubicación. Ver [android/README.md](android/README.md).

## 0.8.2 — 2026-12-30
- El icono, junto al nombre en la cabecera.
- Al compartir se envía solo el nombre de la ciudad y el enlace, sin el resumen del pronóstico.

## 0.8.1 — 2026-12-30
- Icono: la línea de arriba en el naranja de meteo.dob-world.com.

## 0.8.0 — 2026-12-30
- Pronóstico de humedad hora a hora: fila en el perfil de 48 h, en el texto de la hora elegida, en la tabla accesible y en la versión Markdown.

## 0.7.6 — 2026-12-30
- La primera columna del perfil es "Ahora", con los mismos datos que la cabecera (antes, los de la hora en punto).

## 0.7.5 — 2026-12-30
- Modo claro: fondo arena, la misma paleta que meteo.dob-world.com.

## 0.7.4 — 2026-12-29
- Documentación de los ajustes de Cloudflare, GitHub y Search Console, y de las dependencias.

## 0.7.3 — 2026-12-29
- Seguridad: cupo diario de llamadas externas por visitante, contenedor endurecido, cabeceras de seguridad en nginx y 404 para idiomas inválidos en `/here`.

## 0.7.2 — 2026-12-29
- Node 26 LTS (antes 22).

## 0.7.1 — 2026-12-29
- Documentación: arquitectura, operación, pruebas, historial y copia de la configuración de nginx.

## 0.7.0 — 2026-12-29
- Accesibilidad para lectores de pantalla.
- Un decimal entre -1 y 0 grados, para no mostrar "-0".

## 0.6.1 — 2026-12-29
- Dominio principal `calima.dob-world.com`; el anterior redirige.

## 0.6.0 — 2026-12-29
- Avisos oficiales de AEMET, NOAA y Environment Canada.

## 0.5.0 — 2026-12-29
- Recuerda la última ciudad y se actualiza al volver a la aplicación.

## 0.4.2 — 2026-12-29
- Estado de las pruebas en el README.

## 0.4.1 — 2026-12-29
- Pruebas e2e en GitHub Actions.

## 0.4.0 — 2026-12-29
- Gráfico de las 48 horas completas, con cielo y probabilidad de lluvia.

## 0.3.0 — 2026-12-28
- Favoritas, modelo por país, batería de pruebas y correcciones.

## 0.2.0 — 2026-12-28
- Nombre Calima, catalán y aplicación instalable.

## 0.1.0 — 2026-12-28
- Primera versión: previsión mundial, perfil de 48 h, consulta por URL y miniaturas.
