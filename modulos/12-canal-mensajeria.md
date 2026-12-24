# M12 — Canal de mensajería (bot de Telegram)

Para: perfiles `linux`, `macos`, `windows` y `terminal`. En los tres primeros, **sobre M4** (el canal es una
entrada más de la interfaz y usa sus conversaciones, su canal de permisos y sus ajustes); en `terminal`, **como
servicio propio sin interfaz** (ver «Sin interfaz», al final).

Necesita: M4 (o, sin interfaz, un `<CLI>` con modo no interactivo trazable y canal de permisos programable), salida a Internet hacia la API del servicio de mensajería y una cuenta del usuario en ese
servicio. Hoy se especifica Telegram; la interfaz interna (mensaje entrante → turno → respuesta) es la
misma para otro transporte.

## Por qué

Hablar con el asistente desde fuera de casa **sin abrir puertos**: el bot pregunta al servicio por
mensajes nuevos (sondeo largo) en vez de recibir conexiones. El registro de intentos con
Autorizar/Rechazar evita el fallo clásico de «el bot contesta a cualquiera que encuentre su nombre».
(Origen: retorno de una actualización 3.4→3.6, en uso real con pruebas e2e.)

Al ofrecerlo, dilo claro: **lo que se escribe y se responde por el bot pasa por los servidores de
Telegram**. Es enviar datos fuera de la máquina; el usuario decide qué conversaciones lleva por ahí.

## Diseño

| Pieza | Comportamiento |
|---|---|
| Transporte | `getUpdates` con sondeo largo de 25 s y `sendMessage`, con la biblioteca HTTP estándar del runtime (en Python, `urllib`), en un hilo aparte del backend. Sin librería de Telegram |
| Token | Lo crea el usuario con BotFather y lo pega en Ajustes de la interfaz, **nunca en el chat**. Vive con el offset y la conversación de cada chat en un archivo de la carpeta de datos con permisos `600` (si la carpeta está en un sistema sin permisos POSIX, la misma carpeta de secretos que M11, o fallo visible). La API de ajustes solo dice si hay token (`configurado: sí/no`), nunca lo devuelve |
| Ajustes | Activar al arrancar, token, IDs de chat permitidos, modelo propio (vacío = el general). Guardar recarga el bot **en caliente**, sin reiniciar el servicio, y solo si cambió alguno de esos cuatro |
| Apartado en Ajustes | Todo se configura **desde la interfaz**, sin editar archivos ni usar consola: sección «Canal de mensajería» con aviso de que los mensajes pasan por Telegram, estado en una línea (token sí/no, activo, hilos de sondeo, sin dispositivos autorizados), interruptor de activar, campo de **token** (tipo contraseña, se vacía al guardar; vacío = conservar el actual), modelo propio, **lista de dispositivos autorizados** (ID de chat con «Desautorizar», más un campo para añadir un ID a mano), tabla de **intentos** (fecha, quién, ID, primeras palabras, con Autorizar / Rechazar) y botón «Enviar prueba» (deshabilitado 60 s con cuenta atrás). Todo lo que viene de terceros se pinta con `textContent`. Va antes del apartado de agentes |
| Alcance | Solo chats **privados** y solo los IDs de la lista. Sin IDs, no se procesa ningún mensaje. Grupos y canales se ignoran |
| Comandos | `/id` responde a cualquiera con su ID de chat (para darse de alta); `/nuevo` empieza conversación nueva; `/ayuda` los lista. Nada más se atiende fuera de la lista |
| Turno | Cada mensaje autorizado es un turno de la conversación de ese chat, con las mismas reglas de M4 (un turno a la vez por conversación, tope de activas, cola). Las peticiones de permiso **no se aprueban por el bot**: quedan en la interfaz como en una conversación en segundo plano, y el bot responde «esperando permiso en el equipo». Solo avisa de los permisos que esperan a una persona: los que llegan con `automatico: true` (se aprueban solos, p. ej. el plan sin «aprobar plan»; ver `plantillas/ui-api.md`) no generan aviso |
| Intentos | Registro de quién escribió sin estar autorizado (nombre, @usuario, ID de chat, fecha, primeras palabras) con **Autorizar / Rechazar / Desautorizar** y **Ver conversación**. Autorizar añade el ID a la lista y recarga en caliente. Tope de entradas (p. ej. 50) |
| Límites de la API | Con error 429, espera lo que diga `parameters.retry_after` y, si se repite, dobla la espera hasta 90 s (un reintento fijo renueva el bloqueo). Errores de red: reintento con espera creciente. Mensajes largos se parten al tope del servicio (4096 caracteres en Telegram) |
| Prueba | Botón «Enviar prueba» en Ajustes al primer ID de la lista, deshabilitado 60 s tras usarlo |
| Logs | Archivo propio sin el token (la URL de la API lo lleva dentro: se enmascara antes de escribir) |
| Entrega | Solo texto. Los archivos que crea el asistente no viajan por el bot: se dice en la respuesta dónde quedaron |

## Sin interfaz (perfil `terminal`)

Un proceso propio hace de puente entre el bot y `<NO_INTERACTIVO>`. Valen la tabla de arriba (transporte, alcance,
comandos, límites, logs, entrega) y los criterios, con estas diferencias:

| Pieza | Comportamiento |
|---|---|
| Sesión | Una por chat, reanudada con el identificador que da `<CLI>`; `/nuevo` la olvida; `/parar` detiene el turno, su **árbol de procesos entero** (el Bash de `<CLI>` va en su propio grupo: matar el grupo no basta) y, con M13, los pedidos de otros agentes. Un turno a la vez por chat, tope de turnos del dueño (p. ej. 2) y duración máxima |
| Permisos | Aquí **sí se aprueban por el bot**: no hay otro sitio. Cada petición llega al chat con la **entrada entera** (no solo la orden: también segundo plano, sin sandbox, etc.), lo invisible escapado, y botones Permitir / Denegar (`inline_keyboard` y `callback_query`). Las partes de una petición larga no se intercalan con otra y van numeradas. El botón lleva un identificador aleatorio de un solo uso: solo vale desde el chat al que se envió, si sigue autorizado y dentro del plazo (p. ej. 5 min); sin respuesta, **denegado**; lo que no cabe para revisarlo entero, denegado |
| Modo de permisos | Siempre el que pregunta (`--permission-mode default` en Claude Code), pasado en la orden para que mande sobre los ajustes. Nunca uno que apruebe solo ni que se salte las comprobaciones, ni opción para configurarlo; si `<CLI>` declara otro al arrancar el turno, se corta. Las reglas `allow` del usuario siguen valiendo: dilo al instalar |
| Carpeta de trabajo | Propia y explícita. La de configuración (con el token) queda **fuera** de ella y vetada a las herramientas de `<CLI>` por regla de denegación; si está dentro, no arranca. Dentro de la carpeta de trabajo `<CLI>` lee sin preguntar |
| Token y ajustes | Token en `.env` con `600` (si el sistema de archivos no guarda permisos, no arranca), escrito con una orden que lo pide sin mostrarlo, nunca en el chat ni como argumento. El resto en un JSON que se relee en cada uso; una clave desconocida es un error visible |
| Intentos | Órdenes de consola: listar, autorizar, desautorizar. `/id` e intentos de desconocidos van con límite por chat y global, y ningún envío de respuesta detiene el sondeo |
| Desautorizar | Vale también para lo pendiente: ni turno ni mensaje a ese chat cuando llegue una respuesta o se apruebe algo |
| Gasto | Topes diarios de turnos (total y pedidos por otros agentes) y de coste declarado por `<CLI>` |
| Entradas | Todo texto de fuera se limpia de NUL, controles y surrogates, y ningún hilo de servicio muere por una entrada mala: se registra y sigue |
| Servicio | Unidad de usuario con techo de memoria para el proceso y los `<CLI>` que lance. Donde no haya gestor de servicios (p. ej. Termux), se lanza a mano y se dice. Arrancar sin sesión abierta (`loginctl enable-linger`) cambia el sistema: con confirmación |

Criterios propios: Permitir ejecuta la orden y Denegar o no contestar no; un botón pulsado desde otro chat o por
segunda vez no decide nada; la orden al CLI no lleva ninguna opción que salte permisos; el `.env` legible por otros
impide arrancar; `<CLI>` no puede leer el `.env`. Además del servidor y el CLI falsos, **una vuelta con el CLI real**
(modelo económico) con permiso concedido, denegado y sin respuesta, comprobando el efecto en disco.

## Instalación

1. Explica el envío de datos a Telegram y pregunta si sigue adelante.
2. Implementa sobre el backend de M4 (o el servicio propio de «Sin interfaz»), primero contra el servidor falso de las pruebas.
3. El usuario crea el bot con BotFather y pega el token en Ajustes (sin interfaz, en la orden que lo pide); escribe
   `/id` al bot y añade su ID.
4. Línea del módulo en «Módulos instalados» de `<INSTRUCCIONES>`: dónde vive el archivo `600` (sin su
   contenido) y cómo desactivarlo.

## Comprobación rápida

Órdenes de solo lectura, de segundos, sobre lo instalado de verdad; van a `<CONFIG>/salud/comprobaciones.json` (Fase 7, punto 7) y se repiten en la revisión aplazada. Código 0 = OK, 3 = AVISO, otro = FALLA.

- El archivo del token tiene permisos `600` y `GET` de ajustes no lo contiene.
- Si el bot está activado, el log tiene un sondeo de los últimos minutos. No se envía nada.

## Criterios de aceptación

Sin interfaz, los puntos de Ajustes, navegador e interfaz no aplican y valen además los de «Sin interfaz».

Con un **servidor falso** que imita `getUpdates`/`sendMessage` (URL base configurable; no gasta nada ni
llega a Telegram) y una copia de la interfaz en otro puerto y carpeta de datos:
- El archivo del token tiene permisos `600`; `GET` de ajustes no lo contiene; el log tampoco (búsqueda
  del token de prueba en todo lo escrito: 0 coincidencias).
- Mensaje de un ID autorizado → un turno y su respuesta llegan a `sendMessage`.
- Un turno con un permiso `automatico: true` → ningún aviso de permiso por el bot; el mismo permiso sin ese
  campo → uno.
- Mensaje de un ID no autorizado → no hay turno, aparece en Intentos; «Autorizar» lo añade y el siguiente
  mensaje sí se atiende sin reiniciar el servicio.
- Mensaje de un grupo → ignorado. `/id` desde un ID desconocido → responde con su ID y nada más.
- `/nuevo` crea una conversación nueva para ese chat.
- Un 429 con `retry_after: 3` del servidor falso → el siguiente intento llega a los 3 s o más, y uno
  repetido espera más (sin pasar de 90 s).
- Cambiar los chats en Ajustes recarga el bot (un solo hilo de sondeo vivo después, no dos).
- El botón de prueba queda deshabilitado 60 s.
- **Desde la interfaz, con navegador sin ventana** (sin tocar la API a mano): el apartado aparece en Ajustes;
  un ID no numérico da aviso y no se guarda; añadir un ID lo lista; pegar el token y activar recarga el
  bot (un hilo de sondeo) y vacía el campo; un intento ajeno aparece con nombre, ID y texto, y Autorizar /
  Rechazar / Desautorizar cambian la lista; el ID autorizado se atiende sin reiniciar.
- Con el token real: el usuario manda un mensaje desde el móvil y recibe la respuesta (lo confirma él).
