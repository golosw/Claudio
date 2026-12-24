# Contrato de API que el backend debe cumplir para `ui-js/`

Extraído de las llamadas `fetch`, `WebSocket` y `<audio|img|a|iframe src>` de los JS de `ui-js/` y de
los manejadores de la implementación de referencia. Todo el texto de la interfaz es en español.
Etiquetas: **OBLIGATORIO** (sin él la interfaz no arranca o una función central falla),
**RECOMENDADO** (la interfaz arranca; falta una función visible), **POR MÓDULO** (solo si el módulo está instalado;
sin él, no cargues su JS).

## 1. Seguridad (obligatoria)

- Escucha solo en loopback (`127.0.0.1`). Puerto de ejemplo: `8765`.
- Middleware HTTP: rechaza con 403 si la cabecera `Host` no está en la lista permitida (`127.0.0.1:PUERTO`,
  `localhost:PUERTO`) o si `Origin` existe y su parte tras `//` tampoco lo está.
- Métodos distintos de GET/HEAD/OPTIONS exigen cabecera `X-Token` igual al token del arranque
  (comparación en tiempo constante); si no, 403 con texto «Falta el token de la interfaz o no es el de este arranque: recarga la página».
  El JS envía `X-Token` en todas sus llamadas, pero los GET **no deben exigirlo**: `<audio>`, `<video>`, `<img>`,
  `<iframe>` y los enlaces de descarga no pueden llevar cabeceras.
- El token se genera por arranque y se inyecta en `GET /` sustituyendo `__CLAUDIO_TOKEN__` de
  `<meta name="token">` (ver `ui-esqueleto.html`). `/` se sirve con `Cache-Control: no-store`.
- WebSocket: validar `Host` y `Origin` antes de `accept()` (cierre `4403`); el primer mensaje del cliente debe ser
  `{"tipo":"token","token":"..."}`; si no coincide, cerrar con `4403`.
- Cabeceras recomendadas en todas las respuestas: `Content-Security-Policy: default-src 'self'; script-src 'self';
  style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:;
  connect-src 'self' ws: wss:; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-cache`.
- Archivos: acotar las rutas (carpeta de proyectos, home, carpeta de adjuntos) y vetar credenciales
  (`.env*`, `.netrc`, `id_*`, `*.pem`, `*.key`, carpetas `.ssh`, `.aws`, `.gnupg`…) con 403.
- Errores: el JS lee `detail` (JSON) o el texto de la respuesta; los de módulos (M11–M13) también `error`.
  Devuelve `{"detail": "mensaje en español"}` con el código HTTP adecuado.

## 2. Endpoints

La columna Resp. describe el JSON de éxito. «lista» = array.

### 2.1 Página y chat

| N | Método y ruta | Etiqueta | Petición | Resp. |
|---|---|---|---|---|
| 1 | `GET /` (y `/index.html`) | OBLIGATORIO | — | HTML con el token inyectado; el resto de `static/` se monta en `/` el último |
| 2 | `WS /ws/chat` | OBLIGATORIO | ver §3 | ver §3 |

### 2.2 Ajustes, modelos, sistema

| N | Método y ruta | Etiqueta | Petición | Resp. |
|---|---|---|---|---|
| 3 | `GET /api/ajustes` | OBLIGATORIO | — | `{raiz, modelo, permisos, tema, nombre, actualizaciones_servidor, actualizaciones_carpeta, voz, voz_velocidad, voz_tono, voz_volumen, herramientas, sugerencias, aprobar_plan, corte_auto, corte_turnos, corte_contexto, opciones_permisos}`. `corte_auto` (bool, defecto `true`), `corte_turnos` (1..10000, defecto 100) y `corte_contexto` (1..100, defecto 60): corte automático (ver M4). `aprobar_plan` = bool (defecto `false`): con el modelo «Planificar y ejecutar», `true` espera la aprobación del plan y `false` lo muestra y lo ejecuta sin parar. `sugerencias` = bool (defecto `true`). `nombre` = nombre del asistente (defecto `"Asistente"`); `raiz` = carpeta de proyectos; `tema` = `sistema`\|`claro`\|`oscuro`; `opciones_permisos` = lista de modos válidos |
| 4 | `PUT /api/ajustes` | OBLIGATORIO | JSON con cualquier subconjunto de las claves anteriores. Validar: `raiz` existe (400), `modelo` ∈ modelos, `permisos` ∈ opciones, `nombre` 1–40 car., `actualizaciones_servidor` `http(s)://host[:puerto]` sin ruta, `voz` `xx-XX-NombreNeural`, rangos de voz (velocidad -50..100, tono -50..50, volumen -50..50), `herramientas` lista tipo `Read,Grep,Bash` / vacío = todas / `ninguna`, `sugerencias` `true`/`false`/`"si"`/`"no"` (400 si otro) | ajustes completos (igual que el GET, sin `opciones_permisos`; el JS los vuelve a pedir) |
| 5 | `GET /api/modelos` | OBLIGATORIO | — | lista `{id, nombre, desc}`, con «Planificar y ejecutar» si el adaptador permite planificar con un modelo y ejecutar con otro (ver M4); con M15, además los modelos externos probados (`id` = `ext:<servidor>:<modelo>`, `externo: true`). El JS escapa `id` y `nombre` |
| 6 | `GET /api/sistema` | OBLIGATORIO | — | `{ram:{usada,total} (GB), cpu: % o null, gpu: null o {usada,total (GB), uso %}, claude: "versión", listo: bool, usuario, chats_activos: n, instalacion: null o {version, fecha}}` |
| 7 | `GET /api/limites` | RECOMENDADO | — | `{limites:[{tipo:"session"\|"weekly_all", grupo, pct, reinicio (ISO), activo}], obsoleto: bool, desde?: epoch s, motivo?: str, sin_datos?: bool}`. Sin límites de suscripción: `limites: []` y `sin_datos: true` |

### 2.3 Conversaciones

| N | Método y ruta | Etiqueta | Petición | Resp. |
|---|---|---|---|---|
| 8 | `GET /api/conversaciones` | OBLIGATORIO | — | lista `{id, titulo, actualizada (epoch s), personalidad, modelo, modo}` ordenada por `actualizada` desc |
| 9 | `GET /api/conversaciones/{id}` | OBLIGATORIO | — | `{id, titulo, creada, actualizada, session_id, personalidad, modelo, modo, mensajes:[mensaje]}`; mensaje = `{rol:"usuario"\|"asistente", texto, hora (epoch s), autor?, adjuntos?:[ruta], segmentos?:[…], estado?:"en_curso"\|"error"…, error?, coste?, modelos? ({modelo: USD}), duracion? (ms), archivos?:[ruta]}`. 404 si no existe |
| 10 | `PATCH /api/conversaciones/{id}` | OBLIGATORIO | JSON con `titulo`, `personalidad` y/o `modelo` | conversación actualizada |
| 11 | `DELETE /api/conversaciones/{id}` | OBLIGATORIO | — | `{ok:true}` |
| 12 | `GET /api/conversaciones/{id}/exportar` | RECOMENDADO | — | Markdown (`text/markdown`, `Content-Disposition: attachment; filename="{id}.md"`); se abre con `location.href` |
| 13 | `POST /api/conversaciones/{id}/remoto` | RECOMENDADO | — | `{ok:true, nombre}`; abre un terminal con la conversación en el CLI interactivo. 409 si aún no tiene `session_id` o (M15) si su modelo es externo |

Continuación pendiente (RECOMENDADO): `POST /api/conversaciones/{id}/continuacion` con `{accion:"cancelar"|"ahora"}`
→ la continuación resultante o `{}`; 404 si no hay ninguna, 409 si la conversación está trabajando, 400 con otra acción.
La conversación (fila 9) lleva `continuacion?: {id, tipo:"limite"|"red"|"sudo", hora (epoch s o null = solo a mano),
intento, max, motivo?, codigo?, planificar, permisos, modelo, personalidad, modo, reenviar?}` (ver M4). Un `continuar`
recibido por el WebSocket se descarta: solo la programa el servidor.

Corte automático (RECOMENDADO): la conversación nueva lleva `corte?: {anterior, titulo_anterior, motivo, traspaso,
devuelto}`. `POST /api/conversaciones/{id}/corte/volver` → `{anterior, enviado, motivo, texto, adjuntos}` (detiene el
turno nuevo; `enviado:false` = el cliente deja `texto` y `adjuntos` en el cuadro); 409 si ya se movió, la anterior
está trabajando o la nueva ha seguido (sin detener nada). Los mensajes de un envío evaluado llevan `envio` (id del
servidor); `GET /api/conversaciones/{id}` incluye el mensaje que aún se está decidiendo; una respuesta con
`sin_ejecutar: true` es un encargo que no llegó a ejecutarse (el cliente ofrece reintento). Por el WebSocket:
`suscribir` admite `ref` (el del envío) y, si ese envío se cortó, engancha a la nueva o responde
`no_activa {conv, movida_a}`; en un envío evaluable el primer `conv` sale antes de clasificar, con la conversación de origen.

### 2.4 Sesiones del CLI

| N | Método y ruta | Etiqueta | Petición | Resp. |
|---|---|---|---|---|
| 14 | `GET /api/sesiones?dias=N` (1–365) | RECOMENDADO | query `dias` | `{desde, dias, raiz, sesiones:[{id, carpeta, proyecto, titulo, inicio, fin (ISO), turnos, usd, ctx_medio, modelos:{modelo:n}, sub_turnos, sub_usd, sub_modelos, agentes, version, estado_md: bool, nivel: 0\|1\|2}], modelos:[{modelo, turnos, usd, pct, usd_cache_read, ctx_medio, turnos_sub}], total_usd, largas, largas_usd, agentes:{nombre:n}, sin_precio:[…], umbrales:[aviso, cierre]}` |
| 15 | `POST /api/sesiones/{sid}/reabrir` | RECOMENDADO | `sid` = UUID | `{ok:true, nombre, carpeta}`; 404/409/422 con `detail` |

### 2.5 Skills, comandos, agentes, personalidades

| N | Método y ruta | Etiqueta | Petición | Resp. |
|---|---|---|---|---|
| 16 | `GET /api/skills` | OBLIGATORIO | — | lista `{nombre, etiqueta, descripcion, usos, propia: bool, fijada: bool, origen: "global"\|"proyecto", herramientas, modelo}`; ordenada: fijadas, propias, por uso. El panel de skills usa `origen`, `herramientas` y `modelo`; los botones, `etiqueta`, `fijada`, `propia` |
| 17 | `PUT /api/skills/fijadas` | RECOMENDADO | `{nombres:[str]}` (máx. 12) | `{ok:true}` |
| 18 | `POST /api/skills/uso` | RECOMENDADO | `{nombre}` | `{ok:true}` |
| 19 | `GET /api/comandos` | RECOMENDADO | — | lista `{nombre, tipo:"interfaz"\|"skill"\|"propio"\|"cli", desc, corto, uso, ejemplos:[…], args?}` para el desplegable de «/» |
| 20 | `GET /api/agentes` | RECOMENDADO | — | lista `{nombre, descripcion, herramientas, modelo, origen, ruta}` |
| 21 | `GET /api/personalidades` | OBLIGATORIO (puede devolver `[]`) | — | lista `{id, nombre, rol, descripcion, avatar: nombre de archivo o null}` |
| 22 | `GET /api/personalidades/{id}/avatar` | RECOMENDADO | — | imagen; 404 si no tiene |

### 2.6 Archivos y proyectos

| N | Método y ruta | Etiqueta | Petición | Resp. |
|---|---|---|---|---|
| 23 | `GET /api/arbol?ruta=REL` | OBLIGATORIO | `ruta` relativa a `raiz` ("" = raíz) | `{raiz: nombre de la carpeta, items:[{nombre, ruta (relativa), dir: bool, desc?: primeros 600 car. de DESCRIPCION.md}]}`; carpetas primero; omite ocultos. 404 si no es carpeta o sale de `raiz` |
| 24 | `GET /api/archivo?ruta=R[&descargar=1]` | OBLIGATORIO | `ruta` absoluta o relativa a `raiz` | imagen/vídeo/audio/PDF: bytes con su content-type; texto: `text/plain` (máx. 2 MB → 413; binario → 415); con `descargar=1`, adjunto. 403 si fuera de las carpetas permitidas o vetado |
| 25 | `GET /api/archivo/info?ruta=R` | OBLIGATORIO | igual | `{nombre, ruta, tam (bytes), tipo (MIME), ext (sin punto, minúsculas)}` |
| 26 | `POST /api/adjuntar` | OBLIGATORIO | `multipart/form-data`, campo `fichero` | `{ruta, nombre, tam}`; guarda en la carpeta de adjuntos |
| 27 | `GET /api/compartidos/arbol?ruta=REL` | RECOMENDADO | como el 23; solo si `actualizaciones_servidor` ≠ "" (si no, 404) | `{raiz:"Proyectos compartidos", items:[…]}` del servidor de archivos de la LAN (`GET {servidor}/api/ls?dir=/REL` → `[{name, dir, size, desc?}]`) |
| 28 | `GET /api/compartidos/archivo?ruta=R[&descargar=1]` | RECOMENDADO | idem | como el 24, leyendo `{servidor}/sd/{ruta}` |
| 29 | `GET /api/compartidos/archivo/info?ruta=R` | RECOMENDADO | idem | como el 25 |

### 2.7 Voz (lectura en voz alta)

| N | Método y ruta | Etiqueta | Petición | Resp. |
|---|---|---|---|---|
| 30 | `GET /api/voz/voces` | RECOMENDADO | — | lista `{id, locale, genero, nombre, multilingue: bool}` |
| 31 | `POST /api/voz` | RECOMENDADO | `{texto, voz?, voz_velocidad?, voz_tono?, voz_volumen?}` | `{id, caracteres}`; el texto sale de la máquina si el motor es en línea (avisarlo) |
| 32 | `GET /api/voz/{id}` | RECOMENDADO | — | `audio/mpeg` en streaming; 404 si caducó (≈10 min) |

### 2.8 Actualizaciones y kit

| N | Método y ruta | Etiqueta | Petición | Resp. |
|---|---|---|---|---|
| 33 | `GET /api/actualizacion` | RECOMENDADO | — | `{configurado:false}` o `{configurado:true, estado:"al_dia"\|"cambios_locales"\|"disponible", instalada, remota:{version, publicado, tamano, archivos}}` |
| 34 | `GET /api/actualizacion/estado` | RECOMENDADO | — | `{estado:"ninguna"\|"iniciando"\|"descargando"\|"comprobando"\|"instalando"\|"reiniciando"\|"revirtiendo"\|"ok"\|"error", mensaje?, hora?}` |
| 35 | `POST /api/actualizacion/instalar` | RECOMENDADO | — | `{ok:true, tarea}`; 409 si no hay servidor, no corre como servicio o hay respuestas en curso; 500 con el motivo (y estado `error`) si no se puede lanzar, p. ej. sin `systemd-run` |
| 36 | `GET /api/kit` | RECOMENDADO | — | `{configurado:false}` \| `{configurado:true, publicado:false}` \| `{configurado, publicado:true, disponible, instalada, remoto:{version, fecha, tamano}}` |
| 37 | `POST /api/kit/preparar` | RECOMENDADO | — | `{carpeta, version, instalada}`; descarga, verifica sha256 y extrae el kit; una entrada no permitida del zip (incluida `./`) da 502 y no deja restos; todo fallo devuelve `detail`: 502 si no valen `kit.json`, la descarga o el zip, 500 si falla el disco |

### 2.9 Módulos

| N | Método y ruta | Etiqueta | Petición | Resp. |
|---|---|---|---|---|
| 38 | `GET /grafo/` | POR MÓDULO (M10 grafo) | — | HTML autónomo del grafo (se embebe en `<iframe>`; `?mini=1` = miniatura); CSP propia sin red salvo origen. Habla con la página por `postMessage({grafo:"abrir"\|"cerrar"})` (mismo origen) |
| 39 | `GET /grafo/datos.json` | POR MÓDULO (M10) | — | JSON del grafo; si no está instalado, 404 y la interfaz oculta el panel |
| 40 | `GET /acceso` | POR MÓDULO (M11 LAN) | — | página de inicio de sesión (HTML) |
| 41 | `POST /acceso/entrar` | POR MÓDULO (M11) | formulario `usuario`, `contrasena` | 303 a `/` con cookie `HttpOnly; SameSite=Lax` |
| 42 | `GET /api/lan/ajustes` | POR MÓDULO (M11) | — | `{activado, usuario, ips_permitidas:[], ips_bloqueadas:[], hosts_extra:[], contrasena_configurada: bool, hosts:[…], escucha_red: bool, sesion_propia: bool}` |
| 43 | `PUT /api/lan/ajustes` | POR MÓDULO (M11) | `{activado?, usuario?, ips_permitidas?, ips_bloqueadas?, hosts_extra?, contrasena?}` (contraseña ≥ 8 y solo desde el propio equipo) | `{ok:true, reiniciar: bool}`; error `{error}` |
| 44 | `GET /api/lan/registro` | POR MÓDULO (M11) | — | lista de intentos `{fecha (epoch s), ip, usuario, resultado…}` |
| 45 | `POST /api/lan/ip` | POR MÓDULO (M11) | `{ip, accion:"bloquear"\|"desbloquear"\|"permitir_solo"\|"quitar_permiso"}` | `{ok:true, <lista>}` |
| 46 | `POST /api/lan/salir` | POR MÓDULO (M11) | `{todas?: bool}` | `{ok:true}`; borra la cookie |
| 47 | `GET /api/canal` | POR MÓDULO (M12 Telegram) | — | `{activo, chats:[int], modelo, sondeo_s, configurado: bool, hilos_sondeo, convs, racha_429}` |
| 48 | `PUT /api/canal` | POR MÓDULO (M12) | `{activo?, chats?, modelo?, sondeo_s? (1–50), token?}` (token vacío = conservar; nunca se devuelve) | `{ok:true, recargado: bool}` |
| 49 | `GET /api/canal/intentos` | POR MÓDULO (M12) | — | lista de intentos de chats no autorizados `{chat, fecha (epoch s), estado, …}` |
| 50 | `POST /api/canal/intentos` | POR MÓDULO (M12) | `{chat:int, accion:"autorizar"\|"rechazar"\|"desautorizar"}` | `{ok:true, chats:[int]}` |
| 51 | `POST /api/canal/prueba` | POR MÓDULO (M12) | — | `{ok:true, bloqueado_s:60}`; 429 `{error, quedan_s}` + `Retry-After` si se repite antes de 60 s |
| 52 | `GET /api/red` | POR MÓDULO (M13 agentes) | — | `{identidad:{id, nombre, slug, …}, agentes:[{id, nombre, url, estado:"activo"\|"inactivo"\|"conflicto", protocolo:0\|1, rol, url_conflicto?}], ajustes:{semillas:[url]}, parados, stats, pendientes, escucha_udp: bool, puerto_udp, busqueda}` |
| 53 | `GET /api/red/actividad[?esperar=1]` | POR MÓDULO (M13) | `esperar=1` en la primera carga (espera hasta 6 s) | `{yo:{id, nombre, ocupado: bool, tope, conversaciones:[{titulo, estado, modelo, modelo_real: bool, subagentes:[{tipo, tarea, modelo}]}], pedidos_p1}, subagentes:[{nombre, descripcion, modelo, en_uso}], red:[{id, nombre, url, estado, protocolo, rol, ocupado: bool\|null, encargos}], busqueda}` |
| 54 | `POST /api/red/descubrir` | POR MÓDULO (M13) | — | `{difusion, consultadas, nuevos:[id], vueltos:[id], agentes:[…], busqueda}`; 429 si se repite antes de unos segundos |
| 55 | `PUT /api/red/semillas` | POR MÓDULO (M13) | `{semillas:[url]}` (máx. 20; `http://IP-privada:puerto`) | `{ok:true}`; 400 con `detail` |
| 56 | `POST /api/memoria/exportar` | POR MÓDULO (M10 paquetes) | `{tipos:["error"\|"agente"\|"proyecto"], omitir_bloqueadas?: bool}` (400 sin tipos) | JSON de `memoria-grafo exportar` + `descarga` (ruta de la fila 57). Notas con credenciales: **409** con el mensaje de la CLI (contiene «credenciales» y `nota (motivo)` separadas por `; `); el JS ofrece reintentar con `omitir_bloqueadas` |
| 57 | `GET /api/memoria/paquete/{nombre}` | POR MÓDULO (M10) | `nombre` = `[\w.-]+\.zip` (400 si no) | el zip exportado (`application/zip`, descarga); solo de la carpeta de enviados en datos, 404 si no existe |
| 58 | `POST /api/memoria/importar` | POR MÓDULO (M10) | multipart, campo `fichero` (.zip) | plan de `memoria-grafo importar` (sin escribir en el vault: `origen, creado_en, resumen:{nueva, identica, distinta, parecida}, plan:[{ruta, estado, local?, similitud?}]`) + `paquete` (nombre con que se guardó en recibidos). Paquete inválido: 409 y no se guarda |
| 59 | `POST /api/memoria/importar/aplicar` | POR MÓDULO (M10) | `{paquete}` (nombre devuelto por la fila 58) | JSON de `--aplicar`: `{lote, copia, origen, escritas:[], curadas_restauradas, pendientes:[{importada, local, motivo, similitud?}]}`. Si hay pendientes, el JS abre una conversación en modo `fusionar_memoria` |
| 60 | `GET /api/buscar?q=` | RECOMENDADO | `q` ≥ 2 caracteres (400 si no); `limite` opcional (50, máx. 200) | `[{id, titulo, actualizada, n, fragmento}]` ordenado por `actualizada` desc: conversaciones cuyo título o texto de mensajes (de `texto`, o de los segmentos de texto si está vacío) contiene `q` sin distinguir mayúsculas. `n` = mensajes con acierto; `fragmento` = ~120 caracteres alrededor del primero (`…` delante si no empieza al principio), `null` si solo coincide el título. Lectura en hilo de trabajo, no en el bucle de eventos; una conversación ilegible se omite y se registra |
| 61 | `GET /api/externos` | POR MÓDULO (M15 modelos externos) | — | `{fichero_claves, servidores:[{id, nombre, url, clave_var, clave:"encontrada"\|"sin clave"\|<motivo>, modelos:[], cabecera, probado:{ok, texto, fecha}\|null}]}`. **Nunca** el valor de la clave |
| 62 | `PUT /api/externos` | POR MÓDULO (M15) | `{id, nombre?, url, clave_var?}` o `{id, borrar:true}`. Con `clave`/`token`/`api_key`, o `clave_var` `ANTHROPIC_*`: 400 | lo mismo que la fila 61; 400 con `detail` |
| 63 | `POST /api/externos/{id}/probar` | POR MÓDULO (M15) | — | `{ok, texto, modelos:[]}` (GET /v1/models + POST /v1/messages mínimo; `ok:false` con el motivo: 401, no habla Anthropic, sin conexión); 400 si el servidor no existe |
| — | `GET /api/identidad` | POR MÓDULO (M13); **no lo llama el JS** | — | `{id, nombre, slug, …, revision}`; lo usan otros agentes |
| — | `POST /api/red/parar`, `GET /api/red/rastro/{flujo}`, `GET /api/red/flujos` | POR MÓDULO (M13); **no los llama el JS** | — | extras de la implementación de referencia; opcionales |

**M14 (fondo)**: los JS de `ui-js/` no hacen ninguna llamada de M14; si el módulo añade endpoints, documéntalos en su propio módulo.

Total: **63 endpoints que usa el JS** (filas 1–37 base, incluido el WebSocket; 38–59 y 61–63 de módulo; 60 recomendado), más 4 rutas de M13 que el JS no llama (filas sin número).

## 3. WebSocket `/ws/chat`

Mensajes JSON de texto, uno por frame. Tras `accept()`, el cliente envía `{"tipo":"token","token":"…"}`; el servidor
responde enseguida con un `actividad`.

### Cliente → servidor

| `tipo` | Campos | Efecto |
|---|---|---|
| `enviar` | `ref` (id aleatorio del cliente), `conv` (id o `null`), `texto`, `modelo`, `personalidad` (id o null), `adjuntos` ([ruta]), `modo` (null, `crear_personalidad`, `crear_skill`, `actualizar_kit`, `ordenar_carpeta`, `fusionar_memoria` (este solo con M10)), `plan?` (`{id, permitir}`: respuesta a un plan que quedó pendiente; `texto` es el motivo si no se permite), `manual?` (`true` solo si la persona lo escribió y envió: ni cola, ni Autocontinuar, ni botones; sin él no hay corte automático) | Lanza un turno. Sin `conv` (o inexistente) crea la conversación. `modo` y `personalidad` se validan antes de guardarlos: uno desconocido da error y no altera la conversación |
| `suscribir` | `conv` | Reenvía desde cero los eventos del turno vivo; si no hay, responde `no_activa` |
| `desuscribir` | — | Deja de recibir eventos de los turnos |
| `parar` | `conv` | Detiene el turno: el CLI, sus subagentes y todo proceso que aún cuelgue de él, sin tocar los ya desacoplados (ver M4). Solo lo manda el botón ⏹ o su atajo, nunca Intro ni el envío de texto |
| `permiso` | `conv`, `id`, `permitir` (bool), `siempre` (bool, opcional), `motivo` (opcional), `respuestas` ({pregunta: respuesta}, solo para `AskUserQuestion`) | Resuelve una petición de permiso o pregunta |

### Servidor → cliente

Todos los eventos de un turno llevan `conv` (id). El cliente solo pinta los de la conversación abierta.

| `tipo` | Campos | Notas |
|---|---|---|
| `actividad` | `activas:{convId:{estado, titulo, clave}}`, `tope` | Al conectar, cada vez que cambia el conjunto de turnos vivos y cuando cambia `clave` (`null`, `"esperando"`: ventana de contraseña de `sudo -A` abierta; `"caducada"`) |
| `cortada` | `de`, `a` | A todos los clientes: el envío hecho en `de` se ejecuta en la conversación nueva `a` |
| `conv` | `ref`, `conv:{id, titulo, personalidad, modelo, modo, corte?}`, `cortada_de?` | Primero de cada turno; casa con el `ref` del `enviar` |
| `ocupada` | `conv`, `texto` | La conversación ya tiene un turno vivo (se muestra como error) |
| `no_activa` | `conv` | Respuesta a `suscribir` sin turno vivo |
| `aviso` | `conv`, `texto` | Aviso breve (solo a quien envió) |
| `cola` | `conv`, `texto` | Turno en cola por el tope de paralelismo |
| `texto` | `conv`, `t` | Trozo de la respuesta (se concatena) |
| `pensamiento` | `conv`, `fase:"ini"\|"fin"` (opc.), `tokens?`, `dur?` (s, en `fin`) | Bloque de razonamiento |
| `herramienta` | `conv`, `id`, `nombre`, `resumen`, `entrada`, `t`, `sub:[]` | Uso de herramienta |
| `resultado` | `conv`, `id` (de la herramienta), `resultado`, `error?`, `dur` | Resultado de esa herramienta |
| `sub` | `conv`, `id` (herramienta padre), `item:{nombre, resumen,…}` | Paso de un subagente |
| `modelo_sub` | `conv`, `id` (herramienta `Agent`/`Task`), `modelo` | Modelo que declara el CLI para ese subagente (no el de sus anidados) |
| `subskill` | `conv`, `fase:"ini"`, `nombre`, `descripcion` | Rutina conocida en uso |
| `permiso` | `conv`, `id`, `herramienta`, `descripcion`, `entrada` (para `AskUserQuestion`: `{questions:[{question, multiSelect, options:[{label, description}]}]}`), `siempre` (bool: ofrecer «Permitir siempre»), `plan?` (texto Markdown: `ExitPlanMode` de «Planificar y ejecutar»; se pinta como tarjeta de plan; si el modelo no manda texto, es un aviso visible), `automatico?` (`true`: el servidor lo aprueba solo; se pinta, pero no hay que pedir respuesta ni avisar a nadie; no se guarda en el segmento). En el mensaje guardado, un segmento de plan con `pendiente: true` es un plan cuyo canal se cortó: se pinta con sus botones y se contesta con `enviar` + `plan` | Espera un `permiso` del cliente, salvo con `automatico` |
| `permiso_resuelto` | `conv`, `id`, `respuesta` | Otro cliente ya respondió |
| `sugerencia` | `conv`, `texto` | Siguiente acción propuesta (el CLI con `--prompt-suggestions true` emite `prompt_suggestion` DESPUÉS de `result`: seguir leyendo stdout hasta EOF). El mensaje final guarda `sugerencia`. El cliente la pinta sombreada en `#texto` |
| `fin` | `conv`, `mensaje` (mensaje del asistente completo: `{rol:"asistente", texto, hora, autor, segmentos:[…], estado, coste?, modelos?, duracion?, sugerencia?, archivos?, error?}`; `modelos` sale del `modelUsage` del último `result`, el mismo que da `coste`, sin sumar los anteriores porque ya vienen acumulados) | Cierra el turno; el cliente lo guarda como mensaje final. Lleva además `continuacion` (o `null`), la misma que queda en la conversación (§4) |

Los `segmentos` de `mensaje` son los mismos objetos que viajaron por streaming: `{tipo:"texto", texto}`,
`{tipo:"pensamiento", id, t, tokens, dur}`, `{tipo:"herramienta", id, nombre, resumen, entrada, t, sub, resultado, error, dur, modelo?}` (`modelo`: solo en subagentes, cuando ya se conoce),
`{tipo:"permiso", id, herramienta, descripcion, entrada, respuesta}`.

Con un turno vivo, Intro con texto no manda nada: el cliente lo deja en una cola por conversación (visible y
cancelable) y hace el `enviar` cuando `actividad` deja de listarla, si el `fin` trajo `estado:"ok"`; si el turno se
detiene o falla, el texto vuelve al cuadro. La cola tiene prioridad sobre la sugerencia y nunca pasa a otra
conversación. La cola es una lista en orden: los comandos de interfaz (`/model`, `/clear`, `/rename`) son entradas
aparte, sin adjuntos; si uno falla, lo que queda vuelve al cuadro. Un `ocupada` a un envío salido de la cola lo
devuelve a la cabeza. Con la cola llena, recargar la página pide confirmación (`beforeunload`). Mientras el CLI espera a sus agentes en segundo plano tras el `result`, el turno sigue vivo (sin `fin`);
el servidor lanza el CLI con `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=3600000` salvo que su entorno ya lo defina.

Si el cierre de la conexión llega con un turno vivo, el cliente reconecta a los 1000 ms y envía `suscribir`;
el servidor debe repetir los eventos desde el principio del turno. Los turnos sobreviven a la conexión.
Un cierre `4403` no se reintenta.

## 4. Verificación de cobertura

Orden usada (ver el informe de la tarea): extrae de `ui-js/*.js` todas las rutas `/api/…`, `/grafo/…`, `/acceso…`
y `/ws/…`, normaliza `${…}` a `{…}` y comprueba que cada una aparece en este documento.
