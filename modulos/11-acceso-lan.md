# M11 — Acceso a la interfaz desde la red local

Para: perfiles `linux`, `macos` y `windows`, **solo con M4 instalado**. En `terminal` no se ofrece.

Necesita: M4 funcionando y una red local de confianza (casa, oficina propia). Nunca para una red
pública ni para exponer la interfaz a Internet: para entrar desde fuera, M12 (canal de mensajería) o
una VPN que el usuario ya tenga.

## Por qué

M4 solo escucha en `127.0.0.1`: la interfaz no se puede usar desde el móvil o el portátil de casa. Este
módulo la abre a la red local **con pantalla de entrada propia**, sin autenticación básica del navegador,
sin proxy y sin túneles. (Origen: retorno de una actualización 3.4→3.6, en uso real con pruebas e2e.)

**Es una excepción a la regla «un servidor local escucha solo en loopback»** de `<INSTRUCCIONES>`. Se
ofrece diciéndolo así: quien lo instala acepta que cualquier equipo de su red pueda llegar a la pantalla
de entrada. Al instalarlo, la regla de `<INSTRUCCIONES>` se queda como está y lleva la excepción
escrita (ver la plantilla), no se borra.

## Diseño

| Pieza | Comportamiento |
|---|---|
| Escucha | `0.0.0.0:<puerto>` (el mismo de M4). Un ajuste lo apaga y vuelve a `127.0.0.1` sin desinstalar nada |
| Loopback exento | Entra sin credenciales **solo** si la dirección del cliente es de loopback **y** `Host` es `localhost`/`127.0.0.1` con el puerto. Mirar solo `Host` o solo la IP no basta |
| `Host` permitido | Lista calculada al arrancar: loopback, las IP de las interfaces de red del equipo, su nombre (`<equipo>`, `<equipo>.local`) y los que añada el usuario. Otro `Host` → 403. Que `Origin` coincida con `Host` no protege contra *DNS rebinding* (en ese ataque coinciden los dos): la lista es lo que lo para |
| `Origin` | En peticiones que cambian algo y en el WebSocket, `Origin` debe coincidir con `Host` y estar en la lista |
| Entrada | Pantalla propia de usuario y contraseña, servida sin sesión. Todo lo demás (página, token de M4, API, WebSocket, `/grafo/`) responde 401 sin sesión. Si las demás respuestas llevan `Referrer-Policy: no-referrer`, la de entrada necesita `same-origin`: con `no-referrer` el navegador envía el formulario con `Origin: null` y la regla de `Origin` lo rechaza (pasó en la prueba real: nadie podía entrar desde otro equipo). `Origin: null` no se acepta como válido (también lo mandan los iframes con sandbox); cualquier otro formulario nativo necesita lo mismo. Los errores y el 429 se muestran en la misma pantalla, con el tiempo de espera |
| Sesión | Cookie firmada con HMAC-SHA256 (identificador, caducidad, versión de contraseña), `HttpOnly`, `SameSite=Lax`, `Max-Age` de 30 días. Clave aleatoria de 32 bytes en un archivo de la carpeta de datos con permisos `600` (en Windows, ACL solo del usuario). El WebSocket valida la misma cookie |
| Secretos fuera de la carpeta de datos | Si la carpeta de datos está en un sistema de archivos sin permisos POSIX (exFAT, FAT32, NTFS montado en Linux), `chmod 600` no falla pero no se aplica. Al escribir el archivo se comprueba el modo real; si no es `600`, se usa una carpeta de secretos configurable (p. ej. `EXT_SECRETOS`, por defecto en el home del usuario) y, si tampoco ahí se puede, **el arranque falla con un mensaje claro**, nunca se sigue con el secreto legible. Pasó en la prueba real: copia en un disco exFAT |
| Contraseña | Hash PBKDF2-SHA256 con sal aleatoria y 120 000 iteraciones como mínimo, en el mismo archivo `600`. La API nunca devuelve ni el hash ni la contraseña; guardar el campo vacío conserva la anterior; cambiarla sube la versión y **invalida todas las sesiones abiertas**. La contraseña (la primera y cada cambio) se pone en Ajustes **solo desde loopback**, nunca en el chat; lo impone el servidor (403 desde la red), no solo la pantalla, que desde otro equipo deja esos campos desactivados y dice por qué |
| Sin contraseña | Si no hay contraseña guardada, desde la red solo se ve un aviso «falta configurar el acceso»; nunca entra nadie |
| Lista de IPs | Opcional. Vacía: cualquier equipo de la red que sepa la contraseña. Con IP o CIDR: solo esos. Las **bloqueadas ganan a todo**, también a la lista |
| Fuerza bruta | 5 fallos por IP en 60 s → 429 con `Retry-After`; un acierto reinicia el contador. Comparación del hash en tiempo constante |
| Registro | Últimos 50 intentos (fecha, IP, usuario probado, resultado; nunca la contraseña probada) en la carpeta de datos, visibles en Ajustes con **Bloquear / Desbloquear / Permitir solo esta IP / Quitar permiso**, y **Cerrar sesión** (la propia y «cerrar todas») |
| Cortafuegos | Si el equipo tiene uno activo, la regla que abre el puerto **solo a la subred local** se propone con la orden exacta y se aplica únicamente con confirmación expresa del usuario en ese momento (toca la red del equipo). Nunca se abre a todo |
| Ajustes | Activado, usuario, contraseña, lista de IPs, bloqueadas, `Host` extra. Cambiar la escucha pide reiniciar el servicio (dilo; con el proceso desacoplado de `actualizar.md` si la conversación corre sobre la propia interfaz) |

La CSP de M4 fija `connect-src ws://127.0.0.1:<p> ws://localhost:<p>`, que bloquea el WebSocket desde la red:
se genera **por petición** con el `Host` ya validado. El resto de la seguridad de M4 (CSP, vetos de rutas y de credenciales, también para las herramientas
del CLI) sigue igual. Quien entra desde la red usa el mismo asistente con los mismos permisos: las
peticiones de permiso le llegan como diálogo igual que en local.

Si M11 (o M12/M13) envuelve la aplicación de M4 con otro objeto ASGI que atiende él el `lifespan`, tiene que ejecutar
también el de M4 (arranque y parada): de él depende la continuación automática. Se prueba arrancando por la entrada
envuelta, no por `app:app`.

## Instalación

1. Comprueba que M4 cumple su especificación de seguridad; si no, primero eso.
2. Explica la excepción a loopback y pregunta si sigue adelante.
3. Implementa sobre el backend de M4, por etapas y con la instancia de pruebas (abajo) antes de tocar la
   de uso.
4. El usuario pone la contraseña en Ajustes desde el propio equipo.
5. Cortafuegos: propuesta y confirmación, como dice la tabla.
6. Línea del módulo en «Módulos instalados» de `<INSTRUCCIONES>`: dónde viven la clave y el hash (sin su
   contenido) y cómo volver a solo loopback.

## Comprobación rápida

Órdenes de solo lectura, de segundos, sobre lo instalado de verdad; van a `<CONFIG>/salud/comprobaciones.json` (Fase 7, punto 7) y se repiten en la revisión aplazada. Código 0 = OK, 3 = AVISO, otro = FALLA.

- Desde loopback con `Host: ejemplo.com` → 403.
- El archivo de clave y hash tiene permisos `600` (o está en la carpeta de secretos con `600`).

## Criterios de aceptación

Con una **copia aislada en otro puerto y otra carpeta de datos** (fijados en cada orden, como en M4),
a la que se llega por la IP de red del equipo, que hace de «otro ordenador»:
- Desde la IP de red: la pantalla de entrada carga; la página, el token, la API y el WebSocket dan 401.
- El archivo de clave y hash tiene permisos `600`; ninguna respuesta de la API contiene el hash. Con la
  carpeta de datos en un sistema sin permisos POSIX, el archivo acaba en la carpeta de secretos con `600`,
  o el arranque falla visible.
- Contraseña mala → 401; buena → cookie con `HttpOnly`, `SameSite=Lax` y `Max-Age`; con ella la API
  responde y el WebSocket abre. La entrada se prueba también **enviando el formulario desde un navegador real**
  (automatizado): un cliente HTTP no reproduce las cabeceras que pone el navegador (`Origin: null`).
- Desde la IP de red, cambiar la contraseña → 403, también con sesión.
- Cerrar sesión invalida la cookie. Cambiar la contraseña invalida una cookie anterior todavía vigente.
  Guardar con el campo vacío conserva la contraseña.
- Desde `127.0.0.1` entra sin credenciales; con `Host: ejemplo.com` desde `127.0.0.1`, 403.
- Con la lista de IPs vacía entra; con una lista que no incluye la IP de prueba, 403; bloquear esa IP la
  rechaza aunque esté en la lista; desbloquearla la devuelve.
- Seis contraseñas malas seguidas desde la misma IP → la sexta da 429.
- WebSocket con `Origin` distinto de `Host` → rechazado; desde la IP de red, con sesión, el WebSocket conecta (CSP por petición).
- Las pruebas que necesitan el token lo sacan del `<meta name="token">` de la portada, desde loopback (la red de seguridad de M1 veta leer su archivo).
- El registro muestra los intentos y no contiene ninguna contraseña probada.
- Desde otro equipo real de la red, abrir la interfaz y entrar: lo confirma el usuario (si no hay otro
  equipo, «sin verificar» en el `ESTADO.md` de la interfaz).

La copia de pruebas se borra al terminar y no toca la clave, el hash ni el token de la instancia en uso.
