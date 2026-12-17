# M4 — Interfaz gráfica de escritorio

Para: perfiles `linux`, `macos` y `windows` (necesita una ventana de navegador). En `terminal` no se ofrece.

## Por qué

Una ventana propia pensada para quien no vive en la terminal. Debe seguir siendo el mismo asistente,
con sus instrucciones, agentes, skills, hooks y memoria, por eso **envuelve el CLI** (`<CLI>`) en vez de
llamar a la API del modelo. Además dibuja lo que la terminal no puede: gráficas, diálogos de permiso y un panel del
sistema.

Necesita: modo no interactivo trazable **con entrada continua** y **canal de permisos programable**
(ver el adaptador). Si el programa no tiene ambos, M4 no se ofrece: sin canal de permisos, todo lo que
requiere confirmación se denegaría en silencio. Las opciones concretas de la orden (formato de eventos,
reanudar sesión, añadir al prompt del sistema, acotar herramientas) salen del adaptador; abajo se citan
las de Claude Code como ejemplo.

## Si ya existe una instalación

**No la pises**: puede tener adaptaciones del usuario.
- Detéctala por su servicio de usuario, sus lanzadores y su carpeta.
- Compara lo instalado con esta especificación y propón solo lo que falte, como cambios concretos que se
  aplican tras confirmación.
- No toques sus conversaciones, su carpeta de datos, su servicio ni sus lanzadores salvo con un diff
  aprobado.
- Conserva su nombre, carpeta, servicio y puerto. Antes de cambiar nada, comprueba que la copia de la
  Fase 2 incluye esa carpeta.

## Arquitectura

- **Backend**: un servidor local con el runtime que haya en la máquina. Lanza `<CLI>` en su modo no
  interactivo con eventos estructurados (en Claude Code: `claude -p --input-format stream-json
  --output-format stream-json --verbose`) y retransmite los eventos a la
  página por WebSocket.
- **Permisos y preguntas**: por el canal de permisos del adaptador (en Claude Code,
  `--permission-prompt-tool stdio`), cada petición de permiso y cada pregunta del CLI se muestra como **diálogo** en la página y la respuesta vuelve al CLI. Sin
  esto, lo que requiere confirmación se deniega en silencio.
- **Conversaciones**: cada una se guarda como JSON en la carpeta de datos de la interfaz y se reanuda con
  la opción de reanudar sesión del CLI (en Claude Code, `--resume <id de sesión>`).
- **Escritura de los JSON** (conversaciones, ajustes): atómica, con un temporal de nombre **único** en la
  misma carpeta (`mkstemp`), `fsync` y `os.replace` (o su equivalente). Un temporal de nombre fijo falla
  con varios escritores: otro hilo llega a leer el archivo vacío.
- **Listado resistente a JSON ilegibles**: `GET /api/conversaciones` recorre los archivos y **omite** el que no
  se puede leer (JSON truncado, codificación rota) en vez de devolver 500 y dejar la interfaz sin lista.
  No es un `except` mudo: el fallo se escribe en el log del servicio con el **nombre del archivo** y el
  error (`conversación ilegible, omitida del listado: <archivo> (<error>)`), y solo se capturan los errores
  de lectura/decodificación esperables, no `Exception`. Abrir esa conversación concreta sí devuelve error
  visible. Con la escritura atómica de arriba no debería aparecer; esto cubre archivos dañados por un
  corte o editados a mano.
- **Sugerencia de la siguiente acción** (como en el CLI): tras cada turno completado, el cuadro de
  entrada muestra en **texto sombreado** (placeholder atenuado, no texto real) la acción que el modelo
  propone a continuación; `Tab` (o `→` con el cursor al final) la acepta y la escribe en el cuadro,
  escribir cualquier cosa la oculta, y nunca se envía sola. Se obtiene lanzando el CLI con
  `--prompt-suggestions true` en modo no interactivo (Claude Code ≥ 2.1.3xx: comprobado con 2.1.325, emite
  `{"type":"prompt_suggestion","suggestion":"…","uuid":…,"session_id":…}` **después** del `result`, así que
  el turno no se da por cerrado hasta leer ese mensaje o hasta fin de proceso). El backend lo reenvía por
  el WebSocket como `{"tipo":"sugerencia","conversacion":id,"texto":"…"}` (ver `plantillas/ui-api.md`) y
  lo guarda en la conversación para que reaparezca al reabrirla si el último turno es el suyo. Si el CLI
  no admite la opción, no se pasa y la función no aparece (sin error). Se desactiva en Ajustes.
- **Conversaciones en paralelo**: cambiar de conversación o abrir una nueva **no para** el trabajo de
  la anterior. Por eso el proceso del CLI no pertenece a la conexión WebSocket, sino a la conversación:
  - el backend lleva un registro de turnos en curso por conversación (proceso, estado y búfer de
    eventos); cerrar o recargar la página no mata nada;
  - cada evento se añade al JSON de la conversación según llega, no solo al terminar el turno;
  - la página se suscribe a la conversación que muestra; al volver a una que sigue en curso, o al
    recargar, recibe lo ya emitido y sigue en directo;
  - un solo turno a la vez por conversación; el botón «Detener» para solo el de esa conversación;
  - la lista de conversaciones marca las que están trabajando y las que esperan un permiso o una
    respuesta. Las peticiones de permiso de una conversación en segundo plano quedan en cola con aviso
    (el turno queda bloqueado hasta que se responden); nunca se aprueban ni se deniegan solas;
  - tope de conversaciones activas a la vez según la RAM detectada (cada proceso del CLI ocupa del
    orden de 250 MB; mídelo en la máquina), dentro del techo de memoria del servicio. Al llegar al
    tope, el turno nuevo espera en cola visible, no falla;
  - si dos conversaciones activas trabajan en la misma carpeta de proyecto, avisa de que pueden
    editar los mismos archivos.
- **Ventana**: Chrome/Chromium en modo `--app` si está instalado; si no, Firefox con un perfil dedicado.
  No instales un navegador solo para la ventana.
- **Arranque**:
  - el backend como servicio de usuario con techo de memoria proporcional a la RAM detectada;
  - la ventana como lanzador de escritorio;
  - pregunta si debe arrancar al iniciar sesión (autoarranque del escritorio).
- **Ruta de proyectos en un solo archivo de entorno**, que leen el servicio y los lanzadores; no repetida
  en cada uno.

## Seguridad (obligatorio)

- Escucha solo en `127.0.0.1`. Comprueba antes que el puerto esté libre (skill `puertos`). La única
  excepción es M11 (acceso desde la red local con inicio de sesión), que se instala aparte y a propósito.
- Valida `Host` y `Origin` en HTTP **y** en WebSocket.
- Token aleatorio por arranque, exigido en cada petición (cabecera, p. ej. `X-Token`). La página lo
  recibe al cargarse. Si se guarda en la carpeta de datos (p. ej. `datos/.token`) para los scripts
  locales, toda comprobación de salud o de despliegue lo envía (sin él recibe 403 y parece una caída), y
  nunca se copia de una instancia a otra. Si una red de seguridad (M1) veta leer ese archivo, las pruebas sacan el token del `<meta name="token">` de la portada, pedida desde loopback.
- Cabecera CSP restrictiva.
- Las rutas que puede leer o servir (árbol de archivos, adjuntos) están acotadas a la carpeta de
  proyectos. Los archivos de credenciales (`.env*`, claves, `~/.ssh`, `~/.aws`…) quedan vetados aunque
  estén dentro.
- El veto vale también para **las herramientas del CLI**, no solo para la API de la interfaz: el CLI
  autoaprueba lecturas dentro de la carpeta de trabajo sin pasar por el canal de permisos, así que un
  `Read` o un `cat` de un `.env` no llegaría nunca al diálogo. Aplícalo con el mecanismo del adaptador
  (en Claude Code, reglas `deny` o un hook `PreToolUse` que lea la misma lista de vetos que el backend).

## Funciones

| Función | Qué hace |
|---|---|
| Chat en streaming | Texto con Markdown completo (tablas, código resaltado). Herramientas usadas mostradas con su entrada, resultado y tiempo, plegadas; no se inventa lo que el CLI no expone |
| Gráficas | Un bloque de código con lenguaje `grafica` y JSON (`tipo` linea/barras/tarta, `titulo`, `etiquetas`, `series`, `destacados`) se dibuja en la página. El backend añade al prompt del sistema (en Claude Code, `--append-system-prompt`) cómo pedirlas |
| Archivos | Los archivos que el CLI crea o edita en Escritorio, Documentos o Descargas (resueltas con `xdg-user-dir`) aparecen como tarjeta descargable (el endpoint de archivos sirve esas tres carpetas, además de la de proyectos y los adjuntos, con los mismos vetos de rutas y credenciales; si solo sirve las dos últimas, las tarjetas no se pueden descargar); los de la carpeta de proyectos no (son trabajo interno: estado, logs, código), salvo los adjuntos de la propia interfaz. El prompt del sistema le dice al modelo que guarde ahí lo que el usuario pida para descargar. Adjuntar archivos al mensaje |
| Árbol de proyectos | La raíz es la carpeta de proyectos de la instalación (`{{PROYECTOS}}`), leída del archivo de entorno del servicio, nunca una ruta fija en el código; al pasar el cursor, el contenido de su `DESCRIPCION.md` como tooltip |
| Personalidades | Elegir una de `personalidades/` (se añade al prompt del sistema); crear una nueva por entrevista |
| Paneles plegables | Personalidades, Proyectos y Memoria se pliegan con su cabecera; el estado se recuerda en el navegador |
| Grafo de memoria | Solo si M10 está instalado (si no, el backend da 404 y el panel no aparece): miniatura viva en la columna derecha y, al pulsarla, pantalla completa (Escape o «Cerrar» vuelve). El backend importa el módulo instalado y sirve `/grafo/` y `/grafo/datos.json` con su propia CSP (`frame-ancestors 'self'`, sin red externa); la miniatura se descarga al plegarla o al abrir la grande |
| Skills | Sin botones fijos en la bienvenida. «Añadir skill»: el asistente entrevista (con preguntas de opciones si el CLI las tiene) y crea la skill en `<SKILLS>` (o el procedimiento, según el plan B). «Elegir skills»: el usuario marca cuáles salen como botón (hasta 12), con frases cortas por skill guardadas en la carpeta de datos (una reinstalación no las pisa) |
| Comandos `/` | Autocompletado de skills y comandos del CLI |
| Sesiones | Lista de las sesiones del CLI (`<SESIONES>`, si son legibles) para reanudar también las abiertas desde la terminal |
| Búsqueda y exportación | Buscar en conversaciones; exportar una a Markdown |
| Panel del sistema | CPU, RAM, disco, GPU si la hay, y estado del servicio |
| Límites | Uso de sesión y semana si el CLI los expone; coste por conversación |
| Herramientas del CLI | Si el CLI permite acotar herramientas por orden (en Claude Code, `--tools`): vacío = todas; `ninguna` = solo charla (ahorra ~20K tokens de esquemas por turno) |
| Voz (opcional) | Lectura en voz alta con un TTS local o libre si el usuario lo quiere |
| Remote Control | Si la versión del CLI lo admite **en modo no interactivo** (compruébalo enviando la orden; en algunas versiones responde que no está disponible), botón para activarlo en la conversación; si no, el botón no aparece |
| Modelo y esfuerzo | Selector por conversación con los modelos que admite el CLI (y los de un backend propio si lo hay); el elegido se pasa al lanzar el turno |
| Agentes | Lista de los subagentes instalados con su descripción; al pulsar uno, se inserta un encargo para él |
| Ajustes | Panel con lo configurable (nombre, carpeta de proyectos, tope de conversaciones en paralelo, tema), guardado en la carpeta de datos |
| Kit disponible | Al arrancar y una vez al día, consulta la última versión publicada del repositorio del kit (ver `actualizar.md`). Si es mayor que la instalada, muestra un botón «kit vX.Y disponible» que pide al asistente ejecutar la skill `actualizar`. Si no hay marca de instalación, el botón es «Instalar Claudio». Antes de lanzarlo, el botón explica qué hace: instala o actualiza el kit (las instrucciones, skills y agentes del asistente), no la aplicación; fusiona con lo existente tras una copia de seguridad; y desaparece cuando la marca coincide con la última versión. Nunca aplica nada solo. La versión instalada se **lee** de `<CONFIG>/instalacion-claudio.md` (la marca) cada vez que se consulta, nunca se escribe en el código de la interfaz: así, tras actualizar el kit, el botón se apaga sin tocar la interfaz |

**Aspecto**: que funcione no basta; una interfaz de una sola columna con estilos por defecto es la
queja habitual, y en la prueba de 2026-11-19 (sin exigencia explícita) salió una página con 61 líneas de
CSS. Por eso el aspecto **no se inventa: se copia de las plantillas del kit** (HTML, CSS y, desde la
versión siguiente a 4.2, también el JS del front-end: sin él, cada instalación reinventaba ~1800 líneas
de `app.js` y salía una interfaz visiblemente más pobre que la de referencia).
- `plantillas/ui-esqueleto.html` → `static/index.html`: barra lateral plegable (conversaciones con búsqueda,
  proyectos, personalidades), zona de chat con el cuadro de entrada fijo abajo, selector de modelo
  `#sel-modelo` y las vistas de agentes, skills, modelos, sesiones y ajustes. Sus `id` son el contrato:
  el `app.js` se escribe contra ellos; no se renombran ni se quitan.
- `plantillas/ui-estilo.css` → `static/estilo.css`, sin recortar: tema claro y oscuro (por defecto el del
  sistema), insignias de estado (trabajando, esperando permiso, en cola), diálogos y adaptación a pantallas
  estrechas (barra lateral como cajón). Personalizar es cambiar las variables de `:root`, no reescribir.
- Además: código con resaltado servido en local (sin librerías desde una CDN: la CSP lo exige), Intro
  envía, Mayús+Intro salto de línea, Esc cierra diálogos, estados visibles (escribiendo, herramienta en
  curso con su tiempo, error).
- `plantillas/ui-js/` (`app.js`, `acceso.js`, `agentes.js`, `canal.js`, `panel-agentes.js`, `iconos.js`,
  `logo.svg`; ver su `README.md`) → `static/`, **sin reescribirlos**: se copian y se adaptan solo en lo que
  la máquina exija. Las librerías de `vendor/` (marked, DOMPurify, highlight.js, Chart.js) se descargan
  con la versión indicada en ese README y se sirven en local.
- `plantillas/ui-api.md` es el **contrato del backend**: rutas, parámetros, respuestas y formato de los
  eventos del WebSocket que ese JS espera. El backend se escribe contra él (los endpoints marcados
  OBLIGATORIO siempre; los de módulo, solo si el módulo está instalado). Si el backend no cumple el
  contrato, la interfaz falla en silencio en esa pantalla: se prueba cada endpoint (ver criterios).
- `plantillas/ui-referencia/`: capturas de la interfaz de referencia con datos de demostración. Son el
  listón de calidad (ver criterios), no un diseño a calcar.
- El nombre visible del asistente se rellena desde la configuración (`GET /api/ajustes`); las plantillas
  no llevan ninguno.
- Que se vea bien no lo mide el número de líneas: se comprueba con capturas reales (ver criterios).

**Cómo construirla**: es el módulo más grande del kit (una interfaz completa ronda varios miles de
líneas) y escribirla al final de una sesión larga de instalación sale peor que en una sesión limpia
(el contexto lleno recorta funciones y aspecto). Por eso la construcción **no se hace en la sesión de
instalación**, es obligatorio delegarla:
- lanza un subagente o una sesión nueva que reciba solo esta especificación, las dos plantillas y los datos
  de la máquina (SO, puertos, rutas del archivo de entorno), no el historial de la instalación. Si el CLI
  no permite subagentes, una sesión nueva del propio CLI en modo no interactivo con ese encargo. Si
  la instalación corre dentro de una interfaz que lanza un proceso del CLI por mensaje, el subagente
  va en **primer plano**: uno en segundo plano muere al cerrarse el turno;
- por etapas, cada una probada antes de pasar a la siguiente:
  1. backend, seguridad, chat en streaming y permisos;
  2. conversaciones en paralelo y reanudación;
  3. archivos, gráficas, árbol y aspecto (copiar las plantillas);
  4. el resto de la tabla de funciones (modelo, agentes y ajustes incluidos);
- termina con un informe que tenga una fila por función de la tabla: **hecha**, **parcial** o **no
  hecha**, con la prueba que lo demuestra. Las parciales y no hechas se le dicen al usuario y quedan en
  el `ESTADO.md` de la interfaz; la instalación no da M4 por terminado ni lo presenta como completo
  mientras queden funciones sin hacer sin avisar.

**Interfaz heredada (v2.x) con actualización por servidor**: las interfaces de la serie 2 traían dos
avisos que leían de un servidor configurado (`<servidor>/…/version.json` para actualizarse a sí mismas y
`…/kit/kit.json` para el kit). En la v3 la interfaz no se distribuye y el kit vive en el repositorio, así
que al instalar o actualizar sobre una interfaz así:
- el aviso del kit pasa a consultar el repositorio, como dice la fila «Kit disponible», y su botón pide
  la skill `actualizar`; ya no descarga nada del servidor;
- la autoactualización de la propia interfaz desde el servidor se desactiva (botón oculto, ajuste
  vacío), salvo que el usuario diga que él mismo publica en ese servidor; en ese caso se conserva, pero
  separada del aviso del kit;
- criterio: con el ajuste del servidor vacío o sin red local, la interfaz no muestra ningún aviso de
  ese servidor, y el aviso del kit compara la marca instalada con la última etiqueta del repositorio.

**Nombre**: todo lo visible (título, marca, saludo, lanzadores, notificaciones) lleva el nombre del
asistente, nunca el del programa ni el del modelo. En una instalación nueva, la carpeta, el servicio y el comando se llaman
`<nombre>-ui`, en minúsculas y sin acentos. El nombre vive en la configuración de la interfaz, no
escrito en el código.

**Modelo servido por un backend propio** (proxy, LiteLLM, llama-server): fija en el entorno del servicio
el tope de salida del CLI al límite real del modelo (variable en el adaptador). Si no, el CLI puede pedir
más de lo que el servidor admite.

**Mover la carpeta de proyectos sin perder sesiones** (si `<SESIONES>` va por ruta de trabajo, como en
Claude Code: `~/.claude/projects/<ruta con / → ->`). Si la carpeta cambia de sitio:
1. copia y sha256 de todo;
2. la ruta vieja pasa a ser un enlace a la nueva;
3. crea en `<SESIONES>` el enlace `<ruta-nueva>` → `<ruta-vieja>`;
4. cambia la ruta en el archivo de entorno único.

## Criterios de aceptación

Pruébala con un **navegador automatizado** recorriendo el flujo real (M2 si está instalado):
- La página carga en el puerto local; desde otro `Origin` o sin token, HTTP y WebSocket se rechazan.
- Enviar «hola» devuelve respuesta en streaming con el nombre del asistente.
- Una petición que necesite permiso muestra el diálogo, y al aceptarlo la herramienta se ejecuta.
- Una respuesta con un bloque `grafica` se dibuja (hay un `canvas`/`svg` en la página).
- Reanudar una conversación tras reiniciar el servicio conserva el contexto.
- Intentar leer `~/.ssh` o un `.env` por la interfaz se rechaza, y pedirle al asistente que lea un
  `.env` de un proyecto (con su herramienta de lectura y por shell) también se bloquea.
- **Paralelo**: con un turno largo en curso en la conversación A (p. ej. «cuenta hasta 30 despacio con
  una orden de shell»), abrir la B y enviar un mensaje funciona; A sigue trabajando (su JSON crece) y al
  volver a A se ve el resultado completo. Recargar la página durante el turno de A no lo corta.
- Una petición de permiso de una conversación en segundo plano aparece marcada en la lista y se puede
  responder al abrirla.
- Superar el tope de conversaciones activas deja el turno en cola visible, sin error.
- **Listado con un archivo roto**: se trunca a mano un JSON de conversación en una copia de la carpeta de
  datos; `GET /api/conversaciones` devuelve 200 con las demás, y el log nombra el archivo roto (se
  muestra la línea). Con un temporal de nombre único y `fsync` antes de `os.replace`, dos guardados
  simultáneos de la misma conversación no dejan un archivo vacío (prueba con hilos, anotada).
- **Sugerencia**: tras un turno, `#entrada` muestra el texto sombreado de la sugerencia, `Tab` lo acepta y
  escribir lo oculta (comprobado con el navegador automatizado, con la captura).
- **Contrato de API**: con el servicio en marcha, cada ruta OBLIGATORIA de `ui-api.md` responde con
  la forma documentada (se prueba con `curl` y se anota la orden y el código devuelto), y al abrir la
  interfaz con el navegador automatizado la consola no muestra errores JS ni respuestas 404/500.
- **Comparación con la referencia**: las capturas de tu instalación (conversación abierta, panel de
  skills, panel de agentes, vista móvil, sugerencia, tema oscuro, Modelos, Sesiones, Ajustes y lectura en voz) se comparan con `plantillas/ui-referencia/`. Si falta
  funcionalidad visible (paneles, insignias, streaming de herramientas, resaltado de código) o el
  aspecto es más pobre, no está terminado: corrígelo, no lo entregues como «primera versión».
- **Aspecto** (con el navegador automatizado que haya en el equipo, p. ej. el de M2; si no hay ninguno, el
  usuario mira las capturas y se anota «sin verificar» en el `ESTADO.md` de la interfaz): a 1300 px y a 360 px la página tiene
  barra lateral (a 360 px, como cajón que se abre con `#btn-lateral`, con fondo opaco), zona de chat y
  cuadro de entrada visibles con el botón de enviar entero, con el esquema oscuro del sistema el fondo cambia, no hay
  desbordamiento horizontal y `estilo.css` conserva las variables de tema de la plantilla. Se guardan las
  dos capturas para que el usuario las vea. Queda sin comprobar lo que solo se ve a ojo (que guste).
- **Modelo**: elegir otro modelo en `#sel-modelo` y enviar un mensaje lanza el turno con ese modelo
  (visible en el registro del servicio o en la conversación guardada).
- **Agentes**: `#vista-agentes` lista los subagentes instalados con su descripción, y pulsar uno inserta un
  encargo en el cuadro de entrada.
- **Ajustes**: cambiar un valor en `#vista-ajustes`, guardar, reiniciar el servicio y comprobar que se
  conserva (incluido el tope de conversaciones en paralelo).
- **Escritura concurrente**: varios hilos escribiendo y leyendo a la vez el archivo de ajustes durante
  unos segundos; ningún lector obtiene un archivo vacío ni un JSON roto.
- Cada función de la tabla tiene su comprobación en el informe final (hecha / parcial / no hecha).
- El servicio sobrevive a cerrar la ventana y tiene techo de memoria (`systemctl --user show -p MemoryMax`).

Las pruebas que crean artefactos (conversaciones, skills) llevan copia previa y limpieza. Si hay una
instancia en uso, las pruebas van en otra con **puerto y carpeta de datos fijados en cada orden** (no
heredados del shell: una variable de puerto exportada puede apuntar al servicio real), y nada de la
prueba (importar el backend, arrancarlo) puede reescribir el token ni los datos de la instancia en uso. El
autoarranque solo se confirma reiniciando la sesión: dilo en vez de darlo por probado. Que la ventana se
ve bien lo confirma el usuario.
