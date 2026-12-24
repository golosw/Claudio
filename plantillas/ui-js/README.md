# ui-js — front-end genérico de la interfaz

Plantillas del JavaScript de la interfaz web del asistente. Van junto a `ui-esqueleto.html`
(como `index.html`) y `ui-estilo.css` (como `estilo.css`) en la carpeta `static/` del backend.
El contrato que debe cumplir el backend está en `../ui-api.md`.

| Archivo | Para qué | Módulo |
|---|---|---|
| `app.js` | Aplicación completa: chat (WebSocket), conversaciones, archivos, skills, ajustes, sesiones, voz, actualizaciones | base |
| `continuar.js` | Continuación pendiente (límite de uso, sin red, contraseña de sudo caducada) y aviso de la ventana de contraseña en espera | base |
| `corte.js` | Aviso de la conversación abierta por un corte automático y «Seguir en la anterior» | base |
| `iconos.js` | Conjunto de iconos SVG (`icono('nombre')`); se carga antes que `app.js` | base |
| `logo.svg` | Logo genérico (círculo con gradiente); sustitúyelo por el del usuario | base |
| `acceso.js` | Ajustes → «Acceso por la red» | M11 (LAN) |
| `canal.js` | Ajustes → «Canal de mensajería (Telegram)» | M12 |
| `agentes.js` | Ajustes → «Agentes de la red» | M13 |
| `panel-agentes.js` | Panel «Agentes» de la columna derecha | M13 |
| `externos.js` | Modelos → «Modelos externos» (usa `api`, `aviso`, `conError`, `E` y `pintarModelos` de `app.js`) | M15 |

Orden de carga en el HTML: `vendor/*`, `iconos.js`, `app.js`, `continuar.js`, `corte.js`, y después los de módulo
(`agentes.js`, `acceso.js`, `canal.js`, `panel-agentes.js`, `externos.js`), que usan el `TOKEN` de `app.js`.
Si un módulo no está instalado, no cargues su `.js` ni dejes su apartado en el HTML.

## Configuración (sin tocar el código)

- Nombre del asistente: lo que devuelve `GET /api/ajustes` en `nombre` (`E.ajustes.nombre`);
  se usa en título de pestaña, mensajes, permisos y notificaciones. En el HTML, los elementos
  con clase `nombre-asistente` se rellenan con él.
- Carpeta de proyectos: `raiz` de `GET /api/ajustes` (editable en Ajustes con `PUT /api/ajustes`).
- Token de arranque: `<meta name="token" content="...">` del HTML, que el servidor sustituye al servir `/`.
- Claves de `localStorage`: `ui-paneles`, `ui-avanzado`.

## Librerías de `vendor/` (no incluidas: descárgalas y guárdalas en local)

La CSP prohíbe cargar scripts externos, así que se sirven desde `static/vendor/`.
Versiones con las que se probó `app.js`:

| Archivo | Librería | Versión | Origen |
|---|---|---|---|
| `marked.min.js` | marked (Markdown → HTML) | 12.0.2 | https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js |
| `purify.min.js` | DOMPurify (sanea el HTML) | 3.1.6 | https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js |
| `highlight.min.js` | highlight.js (código) | 11.9.0 | https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js |
| `github.min.css` | tema claro de highlight.js | 11.9.0 | https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css |
| `github-dark.min.css` | tema oscuro de highlight.js | 11.9.0 | https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css |
| `chart.umd.js` | Chart.js (bloques ```grafica) | 4.4.3 | https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.js |

Las versiones y cabeceras salen de los archivos reales de la implementación de referencia;
las URL de origen son las rutas habituales de esos paquetes y no se han descargado ni
verificado al crear esta plantilla: comprueba la suma de verificación al bajarlas.
