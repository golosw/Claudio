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
  no admite la opción, no se pasa y la función no aparece (sin error). Se desactiva en Ajustes
  (`sugerencias`: sí/no; otro valor → 400).
- **Autocontinuar** (↻ junto a Enviar, casilla `#chk-autocontinuar` dentro de `#auto-continuar`): marcada, la
  sugerencia del turno recién terminado se envía sola tras una cuenta atrás visible en `#aviso-turno` (3 s por
  defecto, `AUTO_CONTINUAR.segundos`), y así en cadena. Es la única excepción a «nunca se envía sola», y la elige
  el usuario. Reglas:
  - desmarcada por defecto; la preferencia es del navegador (`localStorage['ui-autocontinuar']`, `'1'`/`'0'`), no
    del servidor;
  - solo actúa sobre un turno **recién terminado bien** en la conversación abierta: abrir una conversación antigua,
    cambiar de conversación, escribir en el cuadro o desmarcar cancelan la cuenta atrás, y antes de enviar se
    vuelve a comprobar (casilla, nada en curso, misma conversación, cuadro vacío, misma sugerencia);
  - tope de envíos seguidos sin intervención (`AUTO_CONTINUAR.maxSeguidos`, 10): al alcanzarlo se desmarca sola
    y lo dice con un aviso; cualquier envío a mano reinicia el contador;
  - accesible: casilla real (Espacio la cambia), `aria-label`, contorno con `:focus-visible`, animación del icono
    solo marcada y nula con `prefers-reduced-motion`; en la columna estrecha ocupa su propia celda junto a Enviar.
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
| Gráficas | Un bloque de código con lenguaje `grafica` y JSON (`tipo` linea/barras/tarta, `titulo`, `etiquetas`, `series`, `destacados`) se dibuja en la página. `destacados` admite la forma corta (etiquetas o posiciones: se marcan en la primera serie) y la larga (`{indice, serie, nombre, color}`); un destacado que no está en la gráfica es un error visible, no se ignora. Con el lienzo por debajo de 480 px la leyenda va debajo, y si todos los datos son enteros el eje Y no muestra decimales. El backend añade al prompt del sistema (en Claude Code, `--append-system-prompt`) cómo pedirlas |
| Archivos | Los archivos que el CLI crea o edita en Escritorio, Documentos o Descargas (resueltas con `xdg-user-dir`) aparecen como tarjeta descargable, **también los que escribe una orden de shell** (`navegador captura`, ffmpeg, una conversión): no basta con mirar el `file_path` de Write/Edit, porque el archivo de una orden no existe aún cuando llega su `tool_use`; se detectan comparando los mtimes de esas carpetas (con subcarpetas) antes y después del turno, y van en `archivos` del mensaje (el endpoint de archivos sirve esas tres carpetas, además de la de proyectos y los adjuntos, con los mismos vetos de rutas y credenciales; si solo sirve las dos últimas, las tarjetas no se pueden descargar); los de la carpeta de proyectos no (son trabajo interno: estado, logs, código), salvo los adjuntos de la propia interfaz. El prompt del sistema le dice al modelo que guarde ahí lo que el usuario pida para descargar. Adjuntar archivos al mensaje |
| Modelo de cada agente | Junto al nombre de cada agente se ve su modelo: en el panel de agentes, en el catálogo (`hereda` si no fija uno) y en las líneas de subagente de la actividad del chat (evento `modelo_sub`). Si aún no se conoce el modelo en uso, el definido; nunca se inventa |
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
| Detener (⏹) | Mata el CLI **y sus descendientes** (su Bash puede usar otro grupo de procesos): se recorre el árbol antes de matar al padre, deteniendo cada proceso antes de buscar sus hijos (`SIGSTOP` y `ps -A -o pid=,ppid=`; en Windows, `taskkill /T /F`). Lo ya desacoplado (reparentado, `systemd-run`) no es descendiente y sigue. Si el recorrido falla, el CLI muere igual y se avisa |
| Continuar solo | El turno que no acaba deja una continuación **en el servidor**, guardada en la conversación (sobrevive a recargar y a reiniciar el servicio), visible con hora, intento y «Cancelar»/«Reintentar ahora». La causa se lee de los campos del CLI, no del texto (en Claude Code: el `assistant` con `error` y `api_error` = `usage_limit_reached` con `api_error_params.rate_limit_info.resetsAt`, o `connection_failed` con `connection: network`; también `rate_limit_event`). **Límite de uso:** a la hora de reinicio más 60 s, máximo 3 seguidas. **Sin red:** tras 15, 30, 60, 120 y 300 s (además de los reintentos del propio CLI). La continuación reanuda la sesión con un mensaje de continuación que pide comprobar lo hecho y no repetirlo; el encargo original solo se reenvía si el CLI no llegó a iniciar la sesión en ese turno. Un turno en plan sin aprobar continúa en modo plan, nunca en auto; con una tarjeta de plan pendiente no se programa nada. Un mensaje a mano, «Cancelar» o ⏹ la descartan; con una pendiente no actúa Autocontinuar ↻. **Contraseña de sudo:** mientras un descendiente del CLI es un askpass (hijo de `sudo` con el usuario propio) se avisa en la interfaz; si caduca (`sudo: no password was provided`) queda un botón «Reintentar», que no se lanza solo. La contraseña nunca pasa por la interfaz. Lógica en un módulo aparte (`continuaciones.py`) y `plantillas/ui-js/continuar.js`. En Windows no hay vigilancia de la ventana. **Reglas de borde:** la programación arranca con el ciclo de vida del backend, también cuando lo envuelven M11–M13; todo mensaje del usuario cancela la pendiente antes de validar nada; si la continuación no puede arrancar (raíz sin montar, CLI ausente) queda a mano con el motivo; borrar una conversación en curso detiene su turno y no la recrea ni programa nada; lanzarse no saca al usuario de la vista en que está; tras un plan aprobado conserva el permiso con el que se ejecutaba; lo encolado durante un turno que acabó en continuación vuelve al cuadro, no se envía solo; `sudo` cuenta solo si la orden lo ejecuta, no si lo nombra; al arrancar, una pendiente vencida hace más de 1 h queda a mano |
| Corte automático | Una conversación larga con varios encargos encarece cada turno: ante un encargo nuevo, el **servidor** abre solo otra conversación (lógica en `corte.py`, aviso en `plantillas/ui-js/corte.js`). **Solo se evalúa** si es larga: ≥100 respuestas del modelo o contexto ≥60 % del tope real (el de autocompactado si está fijado; si no, el del modelo), medido en la transcripción del CLI. Ajustes `corte_auto` (activado), `corte_turnos` y `corte_contexto`. **Nunca** con: respuesta corta de continuación, comando «/», mensaje de la cola, de Autocontinuar, de una continuación o de un cliente que no marque `manual`, plan o pregunta pendiente (también una última respuesta que acaba preguntando), agentes sin terminar, último turno sin éxito, personalidad o modo guiado, modelo local o externo. **Decide** una llamada al modelo barato (en Claude Code: `claude -p --model haiku --tools "" --strict-mcp-config --setting-sources "" --no-session-persistence --disable-slash-commands --system-prompt …`, 20 s) con el mensaje y un resumen corto; solo un `NUEVO` exacto corta; duda, error o plazo = seguir, con el motivo en el log. **Al cortar:** conversación nueva con la misma carpeta, modelo y permisos del usuario (sin plan aprobado ni permisos concedidos en la anterior), con un traspaso (últimos mensajes recortados y ruta del `ESTADO.md`) antepuesto solo en lo que recibe el CLI; la anterior no se toca. **«Seguir en la anterior»** detiene el turno nuevo y lleva allí el mensaje; si ya había terminado, el usuario lo había detenido o había hecho algo más que leer, no lo relanza: lo deja en el cuadro; si la nueva ya ha seguido, responde 409 sin detener nada. Mientras se decide: el mensaje está en disco (escrito con fsync y reemplazo; uno ilegible se aparta como `.roto` sin impedir el arranque), se ve al recargar, la conversación consta como ocupada (otra pestaña no duplica; ⏹ funciona) y la pestaña ya tiene su id, así que una caída del WebSocket reengancha, también si el corte ocurrió entretanto. Cada envío lleva un identificador (`envio`): no se deduce «guardado» comparando texto. Hasta que el CLI da señales la respuesta queda marcada `sin_ejecutar`: tras un reinicio se avisa de que no se ejecutó, con «Reintentar» a mano |
| Modelo y esfuerzo | Selector por conversación con los modelos que admite el CLI (y, con M15, los de servidores externos compatibles con la API de Anthropic, con id `ext:…`); el elegido se pasa al lanzar el turno. Los `id` de modelo se escapan al pintarlos como cualquier otro texto: con M15 los pone un servidor ajeno |
| Planificar y ejecutar | Opción del selector (`opusplan` en Claude Code; se omite si el adaptador no tiene modo plan con cambio de modelo). El turno arranca en modo plan con el modelo potente y `prompts/planificar.md` añadido (plan proporcional al encargo: pregunta antes lo que cambie el diseño; justifica las decisiones; por paso, objetivo, subagente, rutas y prueba; riesgos solo si los hay; una pregunta se responde sin plan). Al llegar `ExitPlanMode` por el canal de permisos se pinta el plan como tarjeta y se contesta `allow` con `updatedPermissions: [{"type":"setMode","mode":<permisos del usuario>,"destination":"session"}]`: el mismo proceso sigue con el modelo normal. Ajuste `aprobar_plan`: apagado, se ejecuta sin parar; encendido, espera a «Aprobar y ejecutar» o «Pedir cambios» (`deny` con el texto). Con permisos `plan`, espera siempre. No se aplica a los modos especiales ni a las continuaciones automáticas. **Solo se planifican encargos nuevos**, por regla en código: con un plan aprobado como último estado de la conversación (guardado en disco), sin adjuntos y con permisos distintos de `plan`, un mensaje formado solo por frases cortas conocidas («si», «ok continua», «adelante», «como va») corre sin modo plan; ante la duda, planifica. Un plan rechazado, detenido o no presentado anula la aprobación anterior. **La aprobación no se pierde si se corta el canal:** la entrada del CLI no se cierra con un `result` cuyo `origin.kind` sea `task-notification` (puede preceder al del mensaje; se cierra a los 30 s si no empieza otro turno; ese plazo solo corre sin turno en curso) ni mientras, planificando sin aprobación, quede un agente en segundo plano (`background_tasks_changed`). Si aun así el CLI muere, el servidor se reinicia o el CLI responde `Tool permission request failed`, el plan queda pendiente y se vuelve a pedir: aprobarlo reanuda la sesión sin modo plan con el plan adjunto; pedir cambios vuelve a planificar. El cliente reintenta la conexión perdida (1, 2, 4, 8, 15 y 30 s) y no da un plan por aprobado sin conexión. El coste del turno se desglosa por modelo (`modelUsage` del último `result`, sin sumar entre `result`). Sin plan aprobado (rechazado o no presentado) el servidor no lanza ningún turno de seguimiento propio, que correría fuera del modo plan. Si las herramientas están limitadas, al planificar se añade `ExitPlanMode`. Un `ExitPlanMode` sin texto muestra un aviso y nunca se aprueba solo |
| Agentes | Lista de los subagentes instalados con su descripción; al pulsar uno, se inserta un encargo para él |
| Ajustes | Panel con lo configurable (nombre, carpeta de proyectos, tope de conversaciones en paralelo, tema), guardado en la carpeta de datos. El **tamaño de letra** (`#sel-letra`: pequeño, normal, grande, muy grande) es la excepción: es de cada navegador (`localStorage['ui-letra']`, sin `name` para que no viaje con el formulario), se aplica al momento con la variable `--escala-letra` y no necesita Guardar; todos los tamaños de letra del CSS, los del panel de agentes y las letras de las gráficas se multiplican por ella. Si el navegador no deja recordarlo, se avisa. Con M10, el bloque «Memoria: exportar / importar» (`#grupo-memoria`): exporta un paquete y lo descarga; importa uno, enseña el plan, pide confirmación y, si quedan notas por fusionar, abre una conversación en modo `fusionar_memoria` (ver M10, «Paquetes entre instalaciones»; filas 56–59 de `plantillas/ui-api.md`) |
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
- **Atajos de teclado**: Alt + tecla física (`e.code`, para no depender de la distribución ni chocar con
  Ctrl+N/T/W, que el navegador reserva): Alt+N nueva conversación, Alt+↑/↓ conversación anterior/siguiente de
  la lista visible, Alt+1…6 las vistas, Alt+M cuadro de mensaje, Alt+D detener (si no hay respuesta en curso,
  se avisa), Alt+A o «?» (fuera de los campos de texto) la ayuda `#dlg-atajos`, que se pinta desde la lista
  `ATAJOS` del `app.js` (fuente única). Con un diálogo abierto los atajos de acción no actúan.
- **Buscador de conversaciones**: la lupa de la cabecera de la lista (`#buscar-conv`, `aria-expanded`), Alt+B o
  doble clic en «Conversaciones» abren `#filtro-conv`. Filtra los títulos al instante y, a partir de 2 caracteres,
  busca también en los mensajes con `GET /api/buscar?q=&limite=` (endpoint síncrono: FastAPI lo ejecuta en su
  grupo de hilos y no bloquea el bucle; sin distinguir mayúsculas; título y texto de cada mensaje, incluidos los
  segmentos; un JSON ilegible se omite y se anota en stderr, no tumba la búsqueda; ordenado por `actualizada`
  descendente, `limite` de 1 a 200; menos de 2 caracteres → 400). Cada acierto por contenido muestra un
  fragmento de ~120 caracteres alrededor de la coincidencia con el término resaltado (`<mark>`) y el número de
  mensajes. Espera de 300 ms entre teclas y las respuestas atrasadas se descartan. Intro abre la primera
  coincidencia; Esc cierra, vacía, restaura la lista y devuelve el foco a la lupa.
- **Vista de actividad**: cada acción del grupo lleva el icono de su tipo de herramienta, su duración y ✓ o ⚠,
  y se despliega por separado (clic, Intro o Espacio; `aria-expanded`). Si falló, la primera línea del error
  se ve sin desplegar. El resumen del grupo dice «N acciones · ahora: X» mientras corre algo y «N acciones ·
  total s» al terminar, más «· M con error». Una acción abierta sigue abierta cuando termina y se repinta.
- `plantillas/ui-js/` (`app.js`, `acceso.js`, `agentes.js`, `canal.js`, `panel-agentes.js`, `iconos.js`,
  `logo.svg`, `continuar.js`, `corte.js`; ver su `README.md`) → `static/`, **sin reescribirlos**: se copian y se adaptan solo en lo que
  la máquina exija. En una **actualización** sobre una interfaz que ya tiene JS propio, no se sustituye:
  se compara función a función con la plantilla y se porta lo que falte, conservando lo que la
  instalación ya hacía de más. Las librerías de `vendor/` (marked, DOMPurify, highlight.js, Chart.js) se descargan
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

## Comprobación rápida

Órdenes de solo lectura, de segundos, sobre lo instalado de verdad; van a `<CONFIG>/salud/comprobaciones.json` (Fase 7, punto 7) y se repiten en la revisión aplazada. Código 0 = OK, 3 = AVISO, otro = FALLA.

- El servicio está activo y tiene techo de memoria (`MemoryMax` distinto de `infinity`).
- `GET /` en loopback → 200; una ruta de la API con un `Origin` ajeno → 403.
- Ninguna comprobación envía mensajes ni crea conversaciones.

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
  escribir lo oculta (comprobado con el navegador automatizado, con la captura). El CLI no la da en todos
  los turnos (no si la respuesta cerró el asunto): prueba con un encargo con siguiente paso evidente. La
  CSP (`script-src 'self'`) impide las esperas que evalúan JS (Playwright `wait_for_function`): espera
  por selector.
- **Autocontinuar**: con un CLI falso que sugiere «paso N+1» (nunca contra la instancia de uso: envía mensajes),
  desmarcada no envía nada; marcarla guarda `'1'` y arranca la cuenta atrás; la sugerencia se envía sola y
  encadena; escribir, desmarcar (guarda `'0'`) y cambiar de conversación cancelan sin enviar; con tope 2 se
  desmarca tras dos envíos con aviso y un envío a mano reinicia el contador; tras recargar se recuerda y abrir una
  conversación antigua no cuenta; Tab sigue aceptando la sugerencia; a 380 y 800 px cabe junto a Enviar sin
  desbordar; sin errores JS (`claudio-ui/pruebas/e2e_autocontinuar.py URL [capturas]`; contra la instancia real,
  `--solo-interfaz`, que no envía).
- **Continuar solo**: con un CLI falso que emita los eventos de límite de uso y de red, y un guion llamado `sudo`
  con un hijo: la continuación se ve, sobrevive a recargar y a reiniciar, se cancela, no pasa de sus topes, no reenvía
  el encargo tras usar herramientas y no ejecuta en auto un plan sin aprobar; la ventana de contraseña avisa mientras
  espera y al caducar (`claudio-ui/pruebas/e2e_continuar.py URL cli.jsonl`, solo contra una instancia desechable **arrancada por la misma
  entrada que el servicio real**, con sus envoltorios).
- **Corte automático**: con un CLI falso que además responda como clasificador (nunca contra la instancia de uso),
  una conversación larga más un encargo nuevo abre otra sin tocar la anterior; ante seguimiento, duda, error o plazo
  sigue; las exclusiones no llegan a consultar; dos pestañas y un reinicio no pierden ni duplican el mensaje
  (`claudio-ui/pruebas/e2e_corte.py URL destino`, con `CLAUDE_CONFIG_DIR=destino/claude` y `CLAUDIO_CORTE_ESPERA=3`).
- **Archivos de una orden de shell**: con un CLI falso que ejecuta una orden que escribe archivos y carpetas de usuario
  falsas bajo `$HOME` (`XDG_CONFIG_HOME` con su `user-dirs.dirs`; nunca el Escritorio real ni la instancia de uso),
  lo creado en el Escritorio y en una subcarpeta de Documentos sale como tarjeta («PNG · tamaño», descarga con los mismos
  bytes, guardada en `archivos`, sigue tras recargar), modificar un archivo existente vuelve a dar tarjeta, y no salen ni un
  archivo previo sin tocar ni lo escrito en la carpeta de proyectos; a 380 px cabe; sin errores JS
  (`claudio-ui/pruebas/e2e_archivos_bash.py URL [capturas] --carpetas BASE`; contra la instancia real, `--solo-interfaz`).
  Control negativo: sin la comparación de mtimes la prueba debe fallar.
- **Pantalla estrecha y casos límite**: a 380 px nada de la cabecera se sale, no hay scroll horizontal y el título mide al
  menos 100 px (exportar y renombrar pasan al menú ⋮); por debajo de 760 px hay cajón de conversaciones (botón en la
  cabecera) que se cierra al elegir una, con Escape y tocando fuera, y el panel derecho tiene fondo opaco y se cierra
  con Escape; el avatar de una tarjeta de personalidad con descripción larga sigue cuadrado. Con la carpeta raíz
  inexistente, `/api/limites` no da 500 (las llamadas auxiliares usan la carpeta personal) y enviar acaba en un error
  que nombra la carpeta que falta, no en «Fallo interno». Un JSON de conversación ilegible o sin `actualizada` no
  tumba el listado. Con M15, una conversación cuyo modelo ya no existe lo deja elegido como «(ya no está)» y el envío
  da el error del servidor sin llegar al CLI; una conversación nueva vuelve al modelo por defecto
  (`claudio-ui/pruebas/e2e_fallos_retrofit.py URL [capturas] --datos DIR --cli-log RUTA`; contra la instancia real,
  `--solo-interfaz`). Control negativo: con el front y el `app.py` anteriores la prueba debe fallar.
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
  desbordamiento horizontal y `estilo.css` conserva las variables de tema de la plantilla. Se repite a 820 px en táctil: con la columna del chat estrecha (por contenedor, no por ventana) el texto ocupa su fila y los controles van debajo sin aplastarse; una tabla ancha se desplaza dentro de sí misma; el botón de copiar código se ve sin hover; los avisos no tapan el cuadro de mensaje. La fila de la sesión en los límites se ve siempre: si `/usage` no la trae, «sin dato» con el motivo en el título, sin inventar el porcentaje. Referencia: `claudio-ui/pruebas/e2e_estrecho.py`. Se guardan las
  dos capturas para que el usuario las vea. Queda sin comprobar lo que solo se ve a ojo (que guste).
- **Modelo**: elegir otro modelo en `#sel-modelo` y enviar un mensaje lanza el turno con ese modelo
  (visible en el registro del servicio o en la conversación guardada).
- **Fallos que no deben darse**: un `modo` o `personalidad` desconocido se rechaza sin guardarlo en la conversación; un zip del kit con una entrada `./` da 502 sin dejar restos; actualizar sin `systemd-run` responde con el motivo y deja el estado en `error`; a 390 px el botón de ir al final no tapa los botones de la tarjeta de plan.
- **Agentes**: `#vista-agentes` lista los subagentes instalados con su descripción y su modelo, y pulsar uno inserta un
  encargo en el cuadro de entrada.
- **Ajustes**: cambiar un valor en `#vista-ajustes`, guardar, reiniciar el servicio y comprobar que se
  conserva (incluido el tope de conversaciones en paralelo).
- **Tamaño de letra**: con «Muy grande» la letra del cuerpo pasa de 14 a 18,2 px al momento, se conserva al recargar, no aparece en los datos del formulario, la letra de las gráficas pasa de 11 a 14 y no hay desbordamiento horizontal a 360 ni a 1300 px (`claudio-ui/pruebas/e2e_letra.py`).
- **Atajos**: Alt+1…6 cambian de vista, Alt+↑/↓ recorren la lista, Alt+D sin respuesta en curso avisa, «?»
  dentro del cuadro se escribe y fuera abre la ayuda, y con la ayuda abierta Alt+2 no actúa
  (`claudio-ui/pruebas/e2e_atajos.py`; necesita al menos dos conversaciones guardadas).
- **Buscador**: `/api/buscar` responde 400 con 1 carácter y encuentra por contenido una palabra que no está en
  ningún título (también en mayúsculas), con fragmento y orden por fecha; la lupa y Alt+B abren con foco, el título
  se filtra y resalta al instante, el fragmento resalta el término, un término inexistente dice «Sin resultados»,
  Intro abre la primera, Esc cierra y devuelve el foco, la ayuda lista Alt+B y a 800 px no hay desbordamiento
  (`claudio-ui/pruebas/e2e_buscador.py`; necesita una conversación con texto en sus mensajes).
- **Actividad**: con tres acciones sintéticas (correcta, con error y en curso) el resumen, los iconos, la línea de
  error, el despliegue por clic y teclado y la conservación del estado abierto se cumplen
  (`claudio-ui/pruebas/e2e_actividad.py`).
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
