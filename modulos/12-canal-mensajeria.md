# M12 — Canal de mensajería (bot de Telegram)

Para: perfiles `linux`, `macos` y `windows`, **solo con M4 instalado** (el canal es una entrada más de
la interfaz y usa sus conversaciones, su canal de permisos y sus ajustes).

Necesita: M4, salida a Internet hacia la API del servicio de mensajería y una cuenta del usuario en ese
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
| Turno | Cada mensaje autorizado es un turno de la conversación de ese chat, con las mismas reglas de M4 (un turno a la vez por conversación, tope de activas, cola). Las peticiones de permiso **no se aprueban por el bot**: quedan en la interfaz como en una conversación en segundo plano, y el bot responde «esperando permiso en el equipo» |
| Intentos | Registro de quién escribió sin estar autorizado (nombre, @usuario, ID de chat, fecha, primeras palabras) con **Autorizar / Rechazar / Desautorizar** y **Ver conversación**. Autorizar añade el ID a la lista y recarga en caliente. Tope de entradas (p. ej. 50) |
| Límites de la API | Con error 429, espera lo que diga `parameters.retry_after` y, si se repite, dobla la espera hasta 90 s (un reintento fijo renueva el bloqueo). Errores de red: reintento con espera creciente. Mensajes largos se parten al tope del servicio (4096 caracteres en Telegram) |
| Prueba | Botón «Enviar prueba» en Ajustes al primer ID de la lista, deshabilitado 60 s tras usarlo |
| Logs | Archivo propio sin el token (la URL de la API lo lleva dentro: se enmascara antes de escribir) |
| Entrega | Solo texto. Los archivos que crea el asistente no viajan por el bot: se dice en la respuesta dónde quedaron |

## Instalación

1. Explica el envío de datos a Telegram y pregunta si sigue adelante.
2. Implementa sobre el backend de M4, primero contra el servidor falso de las pruebas.
3. El usuario crea el bot con BotFather y pega el token en Ajustes; escribe `/id` al bot y añade su ID.
4. Línea del módulo en «Módulos instalados» de `<INSTRUCCIONES>`: dónde vive el archivo `600` (sin su
   contenido) y cómo desactivarlo.

## Criterios de aceptación

Con un **servidor falso** que imita `getUpdates`/`sendMessage` (URL base configurable; no gasta nada ni
llega a Telegram) y una copia de la interfaz en otro puerto y carpeta de datos:
- El archivo del token tiene permisos `600`; `GET` de ajustes no lo contiene; el log tampoco (búsqueda
  del token de prueba en todo lo escrito: 0 coincidencias).
- Mensaje de un ID autorizado → un turno y su respuesta llegan a `sendMessage`.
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
