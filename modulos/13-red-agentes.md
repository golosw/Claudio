# M13 — Red de agentes entre instalaciones

Para: perfiles `linux`, `macos` y `windows`, **con M4 y M11 instalados** (los demás equipos llegan por
la red local al mismo puerto de la interfaz).

Necesita: dos o más instalaciones del kit con interfaz en la misma red local de confianza.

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
| Descubrimiento | UDP en el **mismo puerto** que el HTTP. Al arrancar, un `sondeo` por difusión; cada 15–30 s (con variación aleatoria) y como respuesta a un sondeo, un `hola` con solo `id`, nombre, URL y `revision`. El descriptor completo (rol, capacidades) se pide por HTTP a `/info` |
| Catálogo | `datos/agentes.json`: descubiertos, semillas, conflictos y última sincronización. Uno pasa a `inactivo` tras ~90 s sin anuncio. Se deduplica por `id`; el mismo `id` con otra URL queda como **conflicto** visible, no se sustituye |
| Semillas | Lista opcional de URLs en Ajustes, para cuando el Wi-Fi aísla clientes, hay VLAN o contenedores y la difusión no llega (pasó en la prueba real: llegaba de forma intermitente por Wi-Fi). Un mantenimiento por HTTP cada 30 s refresca las semillas y los activos |
| Sobre | `POST /api/agente` con `id` (único por envío), `de`, `flujo`, `padre`, `saltos`, `url` de respuesta y la tarea. Validación estricta (campos, tipos, tamaños); **deduplicado por `id`**: un reintento no ejecuta dos veces. Se acepta solo si `de` está en el catálogo como activo y la IP de origen coincide con la de su URL |
| Llamada | El modelo escribe un bloque de código con una etiqueta reservada (p. ej. `agente`) con solo `para`, `tarea` y `contexto`. La base rellena el resto, valida `para` contra el catálogo activo y, si no existe, devuelve el error al modelo en el mismo turno en vez de inventar un destino. Lo que el modelo no puede hacer por instrucciones (validar, deduplicar, contar saltos) lo hace el código |
| Ejecución | El sobre recibido abre o continúa una conversación propia de ese flujo en la interfaz, visible y marcada como «pedido por <nombre>»; sus permisos van por el canal de M4 como cualquier conversación en segundo plano |
| Rastro | Un archivo por flujo en `datos/rastro/<flujo>.json` y segmentos compactos en la conversación: «Enviando a … → … respondió», en los dos equipos |
| Límites | Solo IPs de origen privadas (RFC 1918, enlace local y loopback); datagramas de más de 1 KB o JSON inválido se ignoran; límite de anuncios y de sobres por IP y minuto; máximo 50 agentes y 20 semillas; límite de saltos por flujo (p. ej. 4) y de reintentos; botón **Parar** que corta un flujo en los dos extremos |
| Seguridad | Difusión sin firma, coherente con «solo mi red». Los endpoints entre agentes (`/info`, `/api/agente`, UDP) son los únicos exentos del inicio de sesión de M11, y solo para IPs privadas. Firmar el sobre con una clave compartida es compatible con este diseño sin cambiar el descubrimiento: si el usuario lo quiere, se añade |
| Cortafuegos | TCP **y** UDP del puerto, solo a la subred local, con la misma regla de confirmación expresa que M11 |

## Instalación

1. Explica que otros equipos podrán pedir trabajo y pregunta si sigue adelante.
2. Escribe el protocolo concreto (formato de `hola`, `sondeo`, sobre y bloque de llamada) en el
   `DECISIONES.md` de la interfaz antes de programarlo: las demás instalaciones lo implementan igual.
3. Implementa por etapas: identidad y sobre; descubrimiento UDP; catálogo y semillas; llamada y rastro.
4. El usuario escribe el `ROL.md` de cada instalación (por entrevista).
5. Cortafuegos: propuesta y confirmación.
6. Línea del módulo en «Módulos instalados» de `<INSTRUCCIONES>`.

## Criterios de aceptación

Tres pruebas e2e, con copias aisladas (puerto y carpeta de datos fijados) y un CLI falso que responde
sin gastar cuota:
- **Sobre**: un `POST /api/agente` válido abre un turno y su respuesta vuelve a la URL de respuesta; el
  mismo `id` reenviado no abre otro; uno con campos de más, tipos erróneos o `de` desconocido se rechaza;
  uno con `saltos` por encima del límite, también. «Parar» corta el flujo.
- **UDP**: dos copias en el mismo equipo se ven en el catálogo en menos de un ciclo de anuncio; al parar
  una, pasa a `inactivo` a los ~90 s; un datagrama de 2 KB o con JSON roto no cambia nada; el mismo `id`
  con otra URL aparece como conflicto. Con la difusión bloqueada, una semilla basta para verse.
- **LAN**: entre dos equipos reales, una llamada del modelo con `para` de un vecino activo llega,
  responde y deja rastro en los dos; con `para` inexistente, el modelo recibe el error. Si no hay segundo
  equipo, «sin verificar» con la orden para repetirla.
- Editar el `ROL.md` cambia la `revision` y el vecino lo ve en el siguiente anuncio.
