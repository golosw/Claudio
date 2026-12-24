# M13 — Red de agentes entre instalaciones

Para: perfiles `linux`, `macos`, `windows` y `terminal`. En los tres primeros, **con M4 y M11 instalados y M11
activado** (los demás equipos llegan por la red local al mismo puerto de la interfaz; con M11 apagado la interfaz
escucha solo en loopback y las rutas exentas de M13 no son alcanzables desde fuera). En `terminal`, **como servidor
propio sin interfaz** (ver «Sin interfaz»), que habla el mismo protocolo.

Necesita: dos o más instalaciones del kit en la misma red local de confianza, con interfaz o sin ella.

## Por qué

Pasar de «un asistente» a «varios asistentes que se reparten trabajo» (p. ej. el del equipo con GPU
recibe lo que necesita GPU) **sin servidor central ni configuración por pareja**: se descubren solos por
la red y, si la red no deja difundir, por semillas. (Origen: retorno de una actualización 3.4→3.6;
probado con dos copias aisladas y una llamada real entre dos máquinas.)

Al ofrecerlo, dilo claro: otro equipo de la red puede **pedir trabajo** a este asistente. Ese trabajo
corre con los permisos de este equipo y lo que pida confirmación espera aquí, nunca se aprueba solo.

## Diseño

| Pieza | Comportamiento |
|---|---|
| Identidad | `datos/identidad.json` con `id` (aleatorio, fijo), `slug` y nombre del asistente. `GET /api/identidad`. El nombre aparece en la interfaz, en el prompt del sistema y en el nombre de la cookie de M11 (dos instalaciones en el mismo navegador no se pisan la sesión) |
| Rol | `manifiesto.json` (qué sabe hacer, en una línea por capacidad) y `ROL.md` (texto libre) por instalación. `revision` es un hash corto de los dos: un vecino nota un rol editado en el siguiente anuncio, sin números a mano |
| Descubrimiento | UDP en un **puerto de descubrimiento común** a todas las instalaciones (fijo por defecto — **el 8765**, el puerto HTTP por defecto de M4, para seguir oyendo a las instalaciones 3.7, que escuchaban UDP en su puerto HTTP —, configurable), abierto con `SO_REUSEADDR` (y `SO_REUSEPORT` donde exista) para que varias copias del mismo equipo lo compartan. **Aviso**: en Linux, con `SO_REUSEPORT` un datagrama unicast llega solo a uno de los sockets, así que la respuesta a un `sondeo` va **también por difusión** (si no, no llega a todas las copias del equipo). No en el puerto HTTP: con él, dos copias en un equipo no pueden escuchar a la vez y cada instalación con otro puerto queda sorda a las demás. Al arrancar, un `sondeo` por difusión; cada 15–30 s (con variación aleatoria) y como respuesta a un sondeo, un `hola` con solo `id`, nombre, URL y `revision`. El descriptor completo (rol, capacidades) se pide por HTTP a `/info` |
| Catálogo | `datos/agentes.json`: descubiertos, semillas, conflictos y última sincronización. Uno pasa a `inactivo` tras ~90 s sin anuncio. Se deduplica por `id`; el mismo `id` con otra URL queda como **conflicto** visible, no se sustituye |
| Semillas | Lista opcional de URLs en Ajustes, para cuando el Wi-Fi aísla clientes, hay VLAN o contenedores y la difusión no llega (pasó en la prueba real: llegaba de forma intermitente por Wi-Fi). Un mantenimiento por HTTP cada 30 s refresca las semillas y los activos, y manda el `hola` también por unicast a las semillas (si no, con la difusión bloqueada A ve a B pero B no ve a A). Para las pruebas con dos copias en un equipo (puertos de descubrimiento distintos), una variable **solo de pruebas** lista los puertos a los que difundir. **Semilla inversa**: quien pide `/info` mandando su `id` y su URL en cabeceras entra en el catálogo tras pedirle su propio `/info` (misma IP), así basta con que uno de los dos tenga al otro como semilla |
| Sobre | `POST /api/agente` con `id` (único por envío), `de`, `flujo`, `padre`, `saltos`, `url` de respuesta y la tarea. Validación estricta (campos, tipos, tamaños); **deduplicado por `id`**: un reintento no ejecuta dos veces. Se acepta solo si `de` está en el catálogo como activo y la IP de origen coincide con la de su URL. Una `respuesta` solo vale si hay un pedido pendiente con ese `id`, enviado a ese `de` y con ese `flujo`, y una sola vez: si no, 409 y no abre turno |
| Llamada | El modelo escribe un bloque de código con una etiqueta reservada (p. ej. `agente`) con solo `para`, `tarea` y `contexto`. La base rellena el resto, valida `para` contra el catálogo activo y, si no existe, devuelve el error al modelo como **turno de seguimiento en la misma conversación** (el bloque se lee al acabar el turno, así que no puede ser el mismo) con la lista de activos, en vez de inventar un destino. Lo que el modelo no puede hacer por instrucciones (validar, deduplicar, contar saltos) lo hace el código. Las llamadas que salen de una conversación abierta por un pedido **heredan su `flujo` y `saltos + 1`** (lo pone el código, no el modelo); el primer sobre de un flujo lleva `saltos` **1**. La respuesta de un vecino vuelve al modelo como turno nuevo en la conversación de origen |
| Ejecución | El sobre recibido abre o continúa una conversación propia de ese flujo en la interfaz, visible y marcada como «pedido por <nombre>»; sus permisos van por el canal de M4 como cualquier conversación en segundo plano |
| Rastro | Un archivo por flujo en `datos/rastro/<flujo>.json` y segmentos compactos en la conversación: «Enviando a … → … respondió», en los dos equipos |
| Límites | Solo IPs de origen privadas (RFC 1918, enlace local y loopback); datagramas de más de 1 KB o JSON inválido se ignoran; límite de anuncios y de sobres por IP y minuto, con **cupos separados** para que unos no dejen fuera a otros (p. ej. 30 pedidos, 30 «parar» y 30 sobres inválidos o repetidos; la `respuesta` a un pedido pendiente no tiene cupo, porque solo entra una) (con varias copias en un equipo comparten IP: cuenta además por `id`, y no dupliques destinos de difusión —interfaz y `255.255.255.255`—, que duplica cada anuncio y agota el límite); máximo 50 agentes y 20 semillas; límite de saltos por flujo (p. ej. 4). Una `respuesta` o un `parar` que reciben 429 **se reintentan** con esperas crecientes que sumen más de un minuto (p. ej. 5, 15 y 45 s); si no entran, error visible en la conversación. Un pedido sin respuesta pasado un primer plazo (p. ej. 1 h) **solo avisa**, sin abrir turno (invitaría a reencargar lo que sigue en marcha), y la respuesta tardía se acepta hasta un tope (p. ej. 24 h); vencido, se cierra el pedido, se manda `parar` y queda el aviso. Lo inválido gasta su cupo aunque rompa el análisis (anidado sin fin, tipos inesperados, URL malformada), y un pedido rechazado no deja estado. Botón **Parar** que corta un flujo en los dos extremos, sin hacer esperar a la interfaz, y cierra sus pedidos pendientes; el `parar` se manda también al vecino marcado `inactivo` y, si no llega, se ve el error |
| Seguridad | Difusión sin firma, coherente con «solo mi red». Los endpoints entre agentes (`/info`, `/api/agente`, UDP) son los únicos exentos del inicio de sesión de M11 **y de la comprobación de `Origin`** (un `POST` de servidor a servidor no lo lleva), y solo para IPs privadas. Firmar el sobre con una clave compartida es compatible con este diseño sin cambiar el descubrimiento: si el usuario lo quiere, se añade |
| Otros protocolos | Si en la red hay agentes de **otra implementación** con su propio protocolo, se habla también el suyo con un adaptador (su anuncio UDP, su descriptor y su sobre), sin cambiar el nativo: conviven, y si un agente habla los dos gana el nativo. Lo que no se puede suponer del otro lado: que oiga nuestros anuncios (en la prueba real, el otro solo conocía sus semillas), que conserve `flujo` y `saltos` al reenviar (abría flujo nuevo con salto 0, así que el tope de saltos no protege la cadena) ni que envíe una sola vez (mandó el mismo encargo tres veces). La red de seguridad entre implementaciones es el límite de sobres por IP y minuto y el botón Parar. Si su sobre es síncrono, la espera de la respuesta va en minutos (un modelo real tardó ~3,5 min por salto), no en segundos |
| Ajustes | Apartado propio **«Agentes»** en Ajustes: identidad de este equipo y si la difusión UDP está activa; tabla del catálogo (nombre, estado, URL, protocolo, primera línea del rol); editor de semillas; y botón **«Descubrir agentes»**, que lanza ya un sondeo UDP y pide `/info` a semillas y conocidos (sin esperar al anuncio ni al mantenimiento) y abre una **ventana de escucha** algo más larga que el periodo de anuncio más lento de los protocolos que habla (p. ej. 25 s): un agente de otra implementación puede no contestar al sondeo y aparecer solo en su siguiente anuncio (en la prueba real, cada ~20 s; con 3 s de espera el botón no lo encontraba nunca). Durante la ventana dice cuánto queda y los nuevos hasta ahora; al cerrarla, cuántos hay activos, cuáles son nuevos y cuáles volvieron de `inactivo`. Pulsar otra vez dentro de la ventana la alarga pero conserva la foto inicial (nuevos y vueltos se cuentan desde la primera pulsación). El estado de la búsqueda va también en la respuesta del catálogo, para que cualquier pantalla lo pinte. Pausa mínima entre dos búsquedas (p. ej. 5 s; antes, 429). Todo lo que llega de la red (nombres, URLs, roles) se pinta como texto, nunca como HTML |
| Actividad | `/info` lleva `ocupado` (booleano: hay conversaciones en marcha o pedidos de otro agente atendiéndose). Si un vecino no trae el campo (versiones anteriores, otras implementaciones), su actividad es **desconocida**, no «libre»; con otro protocolo se usa su comprobación de salud si informa de ello. `GET /api/red/actividad` (solo la interfaz) devuelve este equipo (ocupado, tope de turnos, conversaciones en marcha con su estado y los subagentes que cada una tiene abiertos ahora), los subagentes definidos con cuántos están en uso, y el catálogo con `ocupado` (nulo si está inactivo o el dato tiene más de un minuto). Pregunta a los vecinos en segundo plano, como mucho cada pocos segundos, nunca una vez por cliente. Los avisos de pedidos sin respuesta salen en el panel y como notificación. Panel **«Agentes»** en la columna lateral, debajo del de Memoria si existe: este equipo y la red, cada uno disponible / trabajando / actividad desconocida / no disponible, recuento en la cabecera; los subagentes en uso van uno por fila y los libres en una sola (sus nombres al pasar el ratón); junto a cada conversación y subagente en uso, su modelo (el que declara el CLI o, hasta entonces, el definido); reparte el alto con las demás tarjetas de la columna (sin dejarlas sin sitio) y desplaza su lista; consulta a menudo desplegado, poco plegado y nada con la pestaña oculta. Lleva el mismo botón «Descubrir» en su cabecera, con la misma ventana y pausa (si está plegado, se despliega para enseñar el resultado), y marca los nuevos de la búsqueda. Todo lo que llega de la red se pinta como texto |
| Cortafuegos | TCP del puerto de la interfaz **y** UDP del de descubrimiento (y el de cada protocolo extra), solo a la subred local, con la misma regla de confirmación expresa que M11 |

El envoltorio ASGI que arranca el descubrimiento ejecuta además el `lifespan` de M4 (ver M11).

## Formato del protocolo nativo

Lo comparten las instalaciones con y sin interfaz. `hex32` = 32 cifras hexadecimales en minúscula.

| Mensaje | Formato |
|---|---|
| UDP `hola` / `sondeo` | JSON con exactamente `tipo`, `id` (hex32), `nombre` (≤60), `url` (`http://<IP de origen>:<puerto>`), `revision` (≤16 hex), `v`: 1 |
| `GET /info` | Devuelve `id`, `nombre`, `slug`, `revision`, `manifiesto`, `rol`, `ocupado`, `url`. Quien pregunta manda `X-Agente-Id` y `X-Agente-Url` (semilla inversa) |
| Sobre `pedido` | Exactamente `tipo`, `id`, `de`, `flujo` (hex32), `padre` (hex32 o nulo), `saltos` (entero ≥ 1), `url` (la de respuesta, `…/api/agente`), `tarea` (≤8000), `contexto` (≤16000). Respuesta: 202 `{"aceptado":true}` |
| Sobre `respuesta` | Exactamente `tipo`, `id`, `de`, `flujo`, `a` (id del pedido), `estado` (`ok`\|`error`\|`parado`), `texto` (≤32000) |
| Sobre `parar` | Exactamente `tipo`, `id`, `de`, `flujo` |
| Errores | 400 formato, 403 remitente o IP, 409 flujo parado o `respuesta` sin pedido pendiente, 429 límite; `{"error":"…"}`. Un `id` ya visto: 200 `{"duplicado":true}`. Cuerpo máximo 64 KB: quien envía serializa en UTF-8 (sin escapar lo no ASCII) y recorta `texto` o `contexto`, marcándolo, hasta que quepa |

## Sin interfaz (perfil `terminal`)

Un servidor propio con `/info`, `POST /api/agente` y el UDP; cada pedido es un turno de `<NO_INTERACTIVO>`. Vale la
tabla de diseño salvo lo que es de la interfaz (Ajustes, panel, cookie, «protocolo 1»), con estas diferencias:

| Pieza | Comportamiento |
|---|---|
| Escucha | **Loopback por defecto, sin UDP.** La red local es una opción explícita (`lan`) que **exige un secreto compartido**: sin él no arranca. Se activa diciendo lo mismo que M11: cualquier equipo de la red llega al puerto |
| Autenticación | La de la tabla de diseño (IP privada, remitente activo, IP igual a la de su URL) **más firma con el secreto** (ver «Firma»). Sin secreto solo hay loopback y protocolo sin firmar, que es el que habla la versión con interfaz: entre una instalación con interfaz y una sin ella, **solo en el mismo equipo**. Entre equipos, nodos con el mismo secreto |
| `Host` y `Origin` | `Host` en la lista (loopback; con `lan`, además IP, nombre del equipo y extras). No hay páginas propias: un `Origin` distinto de `Host` → 403 |
| Cliente entre agentes | Solo destinos de la red local, sin seguir redirecciones ni usar proxy |
| Permisos | Con el puente M12, la petición llega con botones al chat de permisos, diciendo quién lo pide (también en los turnos que nacen de una respuesta ajena); sin él, **denegado al momento** |
| Topes | Además de saltos y sobres por minuto: huecos propios para los turnos remotos (nunca los del dueño), cola, duración, llamadas salientes por flujo (p. ej. 8), topes diarios de turnos y de gasto, conexiones HTTP simultáneas con plazo total, y catálogo con tope por IP, desalojo y purga de inactivos. Una `respuesta` sin pedido pendiente de ese agente desde esa IP se rechaza (409); un `parar` de quien no participa en el flujo, 403 |
| Parar | `/parar` en el bot (alcanza también los pedidos ajenos en marcha o en cola), orden de consola `parar <flujo>` o el sobre `parar`. Mata el árbol de procesos |
| Turnos aislados | Todo turno cuyo texto viene de otro agente (pedido, o respuesta a un encargo) corre sin ajustes, reglas `allow`, hooks, MCP, plugins ni memoria del usuario o del proyecto (Claude Code: `--setting-sources "" --strict-mcp-config --safe-mode`). La conversación que ha recibido ese texto sigue aislada hasta `/nuevo` |
| Lo que entra al prompt | De un vecino, solo un alias saneado y corto, marcado como dato; **nunca su rol** ni su nombre tal cual |
| Encargos salientes | Ningún bloque «agente» sale sin que el dueño lo apruebe por el bot viendo destino, tarea y contexto; sin bot, no sale |
| Servicio | Como en M12 sin interfaz; si están los dos, un solo proceso |

### Firma (con secreto compartido)

Secreto de 32 caracteres o más en el `.env` `600`, generado en un nodo y copiado al otro sin pasar por ningún chat.
HTTP: cabecera `X-Agente-Firma: <t>:<nonce 32 hex>:<mac>`, con `mac` = HMAC-SHA256 en hexadecimal de estas líneas
unidas por `\n`: método, `Host`, ruta, `X-Agente-Id`, `X-Agente-Url` (vacías si no van), `t`, `nonce`, SHA-256 del
cuerpo. Se admite con `t` a ±120 s y el `nonce` sin repetir. La respuesta lleva `X-Agente-Firma-Resp` = HMAC de
`resp`, `nonce`, SHA-256 de la respuesta, y quien pide la exige. UDP: al datagrama se le añaden `t` y `firma` =
HMAC de `udp` y el JSON sin `firma` con las claves ordenadas. Da autenticidad, no cifrado: el contenido viaja en claro.

Criterios propios: sin `lan` no hay sockets fuera de loopback; con un nodo sin interfaz y una interfaz desechable,
los dos en loopback y sin difusión, cada uno llama al otro y la respuesta vuelve; `Host` u `Origin` ajenos → 403; un
permiso de un pedido sin puente se deniega sin esperar; `lan` sin
secreto no arranca, y con él un sobre sin firma o repetido → 401; un nombre o rol con instrucciones no aparece en el
prompt; un bloque «agente» sin aprobar no sale; un turno remoto no ejecuta los hooks del usuario; NUL, surrogates, URL
malformada o respuesta no HTTP no paran ningún hilo; `/parar` mata el proceso que lanzó el Bash (probado con el CLI real). La prueba entre dos equipos reales es la de abajo («LAN»).

## Instalación

1. Explica que otros equipos podrán pedir trabajo y pregunta si sigue adelante.
2. Escribe el protocolo concreto (el de «Formato del protocolo nativo» y el bloque de llamada) en el
   `DECISIONES.md` de la interfaz (o del servidor sin interfaz) antes de programarlo: las demás instalaciones lo implementan igual.
3. Implementa por etapas: identidad y sobre; descubrimiento UDP; catálogo y semillas; llamada y rastro.
4. El usuario escribe el `ROL.md` de cada instalación (por entrevista).
5. Cortafuegos: propuesta y confirmación.
6. Línea del módulo en «Módulos instalados» de `<INSTRUCCIONES>`.

## Comprobación rápida

Órdenes de solo lectura, de segundos, sobre lo instalado de verdad; van a `<CONFIG>/salud/comprobaciones.json` (Fase 7, punto 7) y se repiten en la revisión aplazada. Código 0 = OK, 3 = AVISO, otro = FALLA.

- `/info` en loopback responde con el `id` propio.

## Criterios de aceptación

Pruebas e2e con copias aisladas (puerto y carpeta de datos fijados) y un CLI falso que responde sin gastar
cuota. **Aisladas también en la red**: las copias usan entre ellas un puerto de descubrimiento distinto del de
la instalación en uso y los adaptadores de otros protocolos apagados; si no, entran en el catálogo real y la
real en el suyo (pasó en la prueba: una copia de prueba quedó en el catálogo de la instalación en uso). La
configuración de prueba (identidades, semillas, difusión sí/no, acceso de M11) la crea el script que prepara
las copias, no se hace a mano; así cualquiera repite el banco desde cero:
- **Sobre**: un `POST /api/agente` válido abre un turno y su respuesta vuelve a la URL de respuesta; el
  mismo `id` reenviado no abre otro; uno con campos de más, tipos erróneos o `de` desconocido se rechaza;
  uno con `saltos` por encima del límite, también. «Parar» corta el flujo.
- **UDP**: dos copias en el mismo equipo (puertos HTTP distintos, el de descubrimiento compartido) se ven
  en el catálogo en menos de un ciclo de anuncio completo (el máximo de la variación, no el mínimo); al parar
  una, pasa a `inactivo` a los ~90 s; un datagrama de 2 KB o con JSON roto no cambia nada; el mismo `id`
  con otra URL aparece como conflicto. Con la difusión bloqueada, una semilla basta para verse.
- **LAN**: entre dos equipos reales, una llamada del modelo con `para` de un vecino activo llega,
  responde y deja rastro en los dos; con `para` inexistente, el modelo recibe el error. Si no hay segundo
  equipo, «sin verificar» con la orden para repetirla.
- **Cadena**: A llama a B y B, desde esa conversación, llama a C: el sobre de A a B lleva `saltos` 1 y el que llega a C lleva el `flujo`
  de A y `saltos` 2. Con otra implementación en la red, la llamada de ida y vuelta por su protocolo llega
  y su respuesta entra como turno nuevo.
- **Descubrir**: con la difusión desactivada y el otro como semilla, el botón lo trae como nuevo en segundos,
  antes del mantenimiento de 30 s; repetido antes de la pausa → 429. Con difusión, el botón emite un sondeo y un
  vecino que responde entra como nuevo y `activo`; uno `inactivo` que responde sale como vuelto. Un vecino con
  nombre `<b>X</b>` aparece en la tabla como texto literal (sin elemento `<b>` en el DOM). Un vecino que **no
  contesta al sondeo** y se anuncia unos segundos después del clic (como uno de otro protocolo) entra como nuevo
  dentro de la ventana; mientras dura, la pantalla y el panel enseñan el tiempo que queda y los nuevos.
- **Actividad**: en reposo, `/info` da `ocupado: false` y el panel pone a todos disponibles; con un turno en marcha en B, A la ve trabajando en el siguiente refresco y vuelve a disponible al acabar; un subagente abierto en A sale en uso con su tarea; un vecino sin el campo sale como desconocido; un inactivo, no disponible. Nombres y roles con HTML aparecen como texto. El botón del panel encuentra a un vecino
  que no es semilla de nadie y solo contesta al sondeo. Ningún agente ajeno a la prueba aparece en el catálogo.
- Editar el `ROL.md` cambia la `revision` y el vecino lo ve en el siguiente anuncio.
