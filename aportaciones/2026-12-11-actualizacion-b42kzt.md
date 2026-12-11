# Retorno — actualización · kit v3.6 · 2026-12-11

## Sistema

| Dato | Valor |
|---|---|
| SO y versión | Ubuntu 24.04.5 LTS |
| Escritorio | Xfce (Xubuntu) |
| Arquitectura · CPU · núcleos | x86_64 · Intel Core i5-4200U · 2 núcleos / 4 hilos |
| RAM | 7,7 GiB (≈5 GiB libres) |
| GPU · VRAM | Intel HD 4400 integrada, sin VRAM propia |
| Disco libre (aprox.) | 173 GB de 229 GB |
| Virtualización | KVM disponible (`/dev/kvm` con permiso de usuario) |
| Runtimes | Python 3.12.3; OpenCode v2.4.4; Node ausente |

## Asistente

| Dato | Valor |
|---|---|
| Programa y versión | Claude Code 2.1.337 (nativo, binario en `<HOME>/.local/share/claude/versions/…`) |
| Adaptador | del kit (Claude Code) |
| Modelos usados en la instalación | Sonnet (instalación original); esta actualización la ejecutó OpenCode con Big Pickle sobre el mismo registro |
| Modo de permisos | `bypassPermissions` en `settings.local.json` (lo activa el usuario con el script de M6) |

## Resultado

| Fase o módulo | Estado | Motivo si no quedó instalado |
|---|---|---|
| Actualización v3.4 → v3.6 | fusionado | copia por archivo verificada, diff mostrado |
| Instrucciones globales | fusionado | aviso «organización gestionada»; bloque `perfiles: terminal` no aplicado (perfil con escritorio) |
| Skill `actualizar` | actualizado | reescrito desde `actualizar.md` 3.6: equipo, copia por archivo, releases→tags solo con 404, Fase 9 + cuestionario |
| Adaptador Claude Code | aplicado como documentación | `settings.json` sin cambios; el CLI es nativo |
| M2 Navegador | ya cumplía | Chromium de Playwright en venv; prueba real de carga OK |
| M4 Interfaz | omitido por decisión del usuario | ya lo era desde v3.4; el servicio sigue en marcha |
| M6 Permisos | ya cumplía | rutas y usuario no fijos, reglas documentadas, `quitar` determinista |
| M9 GitHub (nuevo) | no instalado | se ofrece, no se instala solo |
| Línea de estado y compactado | sin verificar | requieren sesión interactiva / `claude -p`, con la cuota agotada |

Capacidades degradadas y plan B: la prueba de aceptación «skill cargada» en `claude -p` no se pudo
ejecutar (límite de 5 h de la cuenta, reseteo 19:20). Plan B: validación estructural del `SKILL.md`
(frontmatter y ruta base) y orden exacta guardada para repetirla. No se dio por buena sin prueba.

## Capacidades comprobadas

**Omitido por el usuario** (cuota de Claude agotada en el momento del cierre). De lo ya verificado
fuera del cuestionario: C1 versión (`claude --version` → 2.1.337, nativo) y C7 esquema (el kit ya
documenta que el esquema de diciembre de 2026 no incluye `autoCompactWindow`).

## Problemas que el kit no tenía previstos

| Archivo y paso del kit | Qué decía | Qué pasó | Cambio propuesto |
|---|---|---|---|
| `fases/04-memoria-agentes-skills.md` y `MANIFIESTO.md` | Instala `actualizar.md` como skill `actualizar` | El skill instalado es una condensación del flujo y no tiene versión propia; quedó en el flujo 3.2 mientras el kit iba por 3.6, y la comparación de manifiestos no lo detecta | Declarar el `SKILL.md` generado como apartado con versión en el manifiesto, o que `actualizar.md` ordene explícitamente «regenera el skill desde este archivo» |
| `adaptadores/claude-code.md` · criterios de aceptación | Manda ejecutar `claude -p` para skills, compactado, modelo y línea de estado | Consumen cuota del plan del usuario; con la cuota agotada no hay forma de cerrar el criterio (no es un fallo: es un límite de tiempo) | Anotar que esos criterios gastan cuota y que, agotada, se dejan «sin verificar» con la orden exacta para repetir |

## Solo al actualizar

Versión de partida → llegada: **v3.4 → v3.6**

| Apartado | Aplicado | Por qué no, si no |
|---|---|---|
| Entrada y Fases 0, 1, 5, 6 | sí (especificación) | — |
| Plantilla de instrucciones | sí, fusionada | — |
| Adaptador Claude Code | sí (documentación) | — |
| Skill `actualizar` | sí, regenerado | — |
| Fase 9, plantilla de retorno, cuestionario C1–C14 | disponibles | La comprobación C1–C14 se omite por cuota |
| M2 Navegador | sin cambios | Ya cumplía la especificación nueva |
| M4 Interfaz | no | Decisión del usuario desde v3.4; se respeta |
| M6 Permisos | sin cambios | Ya cumplía |
| M9 GitHub | no | Módulo nuevo: se ofrece, no se instala solo |
| M1, M3, M5, M7, M8 | sin cambios | Sin subida de versión |

### Lo que este sistema tiene y podría interesar al kit

Los tres bloques siguientes son piezas del producto de interfaz que **no existen en el kit** y que
otros usuarios de M4 van a necesitar. Se describen genéricamente; el detalle técnico está probado con
pruebas e2e y con uso real en producción.

#### 1. Acceso a la interfaz desde la LAN con pantalla de entrada propia

Abrir la interfaz a otros equipos de la red sin Basic auth ni túneles, con control de acceso propio.

| Pieza | Comportamiento |
|---|---|
| Vinculación | El servicio escucha en `0.0.0.0:<puerto>`; `localhost` sigue entrando sin credenciales |
| Entrada | Pantalla propia de usuario/contraseña; la API privada no responde sin sesión |
| Sesión | Cookie firmada con HMAC-SHA256 e `HttpOnly`, `SameSite=lax`, 30 días; la clave es aleatoria y vive en un archivo de datos con permisos `600`. El WebSocket valida la misma cookie |
| Contraseña | Hash PBKDF2-SHA256 (120 000 iteraciones) en el mismo archivo `600`; la API nunca devuelve ni el hash ni la contraseña, y guardar el campo vacío conserva la anterior. Cambiarla rota las sesiones abiertas |
| Lista de IPs | Opcional: vacía permite cualquier equipo que sepa la contraseña; con IP o CIDR restringe. Las IPs bloqueadas ganan a todo |
| Fuerza bruta | 5 fallos por IP en 60 s → 429; un acierto reinicia el contador |
| Registro | Intentos recientes (máx. 50) con acciones **Bloquear / Desbloquear / Permitir solo esta IP / Quitar permiso** y **Cerrar sesión** en Ajustes |
| Rebinding | `Origin` debe coincidir con `Host`, también en el WebSocket |

Por qué interesa: es la diferencia entre «la interfaz solo en localhost» y «usable desde el móvil o
el portátil de la casa» sin montar un proxy. Se generalizaría como módulo de **acceso LAN** con las
mismas garantías y su `e2e` (copia aislada en otro puerto que hace de «otro ordenador»): pantalla
pública y API cerrada, hash `600`, login bueno/malo, cookie `HttpOnly` con `Max-Age`, logout,
`localhost` exento, IPs vacías/restringidas, bloqueo/desbloqueo y rotación de sesión.

#### 2. Bot de Telegram como canal de chat de la interfaz

Un puente de chat que convierte cada mensaje de Telegram en un turno del asistente, sin dependencias.

| Pieza | Comportamiento |
|---|---|
| Transporte | Long polling de 25 s y `sendMessage` con `urllib` en hilo aparte, sin librería de Telegram; reintentos con espera |
| Configuración | Activar al arrancar, token de BotFather, chats permitidos y modelo propio (vacío = el general). Token, offset y conversación por chat en un archivo `600`; la API solo dice si el token está configurado |
| Recarga | Guardar en Ajustes recarga el bot en caliente, sin reiniciar el servicio; solo recarga si cambió activo/token/chats/modelo |
| Alcance | Solo chats privados y solo los IDs listados; `/id` responde a cualquiera para darse de alta; `/nuevo` reinicia la conversación; `/ayuda` lista comandos. Sin IDs, no se procesan mensajes |
| Intentos | Registro de quién escribió (nombre, @usuario, chat, fecha, texto) con **Autorizar / Rechazar / Desautorizar** y **Ver conversación**; autorizar añade a la lista blanca y recarga en caliente |
| Límites de la API | Backoff que lee `parameters.retry_after` y crece hasta 90 s (un reintento fijo renueva el bloqueo); botón de prueba con 60 s de espera |
| Logs | Archivo sin el token |
| Entrega | Solo texto: los archivos que crea el asistente no viajan |

Por qué interesa: da acceso al asistente desde fuera de la red sin abrir puertos, y el registro con
autorizar/rechazar evita el fallo clásico de «el bot contesta a cualquiera que encuentre su nombre».
Se generalizaría como módulo de **canal de mensajería** (Telegram hoy; la interfaz del sobre es la
misma para otro transporte) con su `e2e` contra un servidor falso que no gasta cuota.

#### 3. Red de agentes entre instalaciones y su detección

Varias instalaciones del producto (esta y otras máquinas de la red) se ven entre sí y se delegan
trabajo, sin configuración manual y sin servicio central.

| Pieza | Comportamiento |
|---|---|
| Identidad | `datos/identidad.json` con `id`, `slug` y nombre; `/api/identidad`; el nombre aparece en la UI, en el prompt y en el nombre de la cookie |
| Sobre | `POST /api/agente` con `id`, `de`, `flujo`, `padre`, `saltos`, `url`; validación estricta y deduplicación por `id` (un reintento no ejecuta dos veces) |
| Descubrimiento | UDP en el mismo puerto que el HTTP: `sondeo` al arrancar y `hola` cada 15–30 s con jitter y como respuesta al sondeo. El `hola` lleva solo identidad y URL; el descriptor completo se pide por HTTP a `/info` |
| Catálogo | `datos/agentes.json` con descubiertos, semillas, conflictos y última sincronización; `inactivo` tras ~90 s sin anuncio; dedup por `id` y **conflicto** si el mismo `id` aparece con otra URL |
| Semillas | Opcionales: sirven cuando el Wi-Fi aísla clientes, hay VLANs o contenedores (aquí hicieron falta: la difusión llegaba de forma intermitente por Wi-Fi). El mantenimiento HTTP refresca el catálogo cada 30 s |
| Manifiesto de rol | `manifiesto.json` + `ROL.md` por instalación; `revision` es un hash corto de ambos, así los vecinos notan un rol editado en el siguiente `hola` sin subir números a mano |
| Llamada | El modelo escribe un bloque con etiqueta reservada y solo `para`, `tarea` y `contexto`; la base rellena el resto, valida contra el catálogo activo y rechaza lo que no exista devolviendo el error al modelo |
| Rastro | Un archivo por flujo en `datos/rastro/<flujo>.json` y segmentos compactos en la conversación; se ve «Enviando a … → … respondió» |
| Límites | Solo IPs privadas de origen; datagramas > 1 KB o JSON inválido se ignoran; límite por IP y minuto; máx. 50 agentes y 20 semillas; límite de pasos y de reintentos, botón **Parar** |
| Seguridad | Difusión sin firma, coherente con «solo mi red»; el sobre podría firmarse sin cambiar el descubrimiento. Firewall: TCP y UDP del puerto a la LAN |

Por qué interesa: es el paso de «un asistente» a «varios asistentes que se reparten trabajo» sin
servidor de directorio ni ficheros de configuración por pareja. El protocolo completo está escrito y
probado (dos copias aisladas con CLI falso, y una llamada real entre dos máquinas con entrega en
Telegram y rastro completo en ambas). Se generalizaría como módulo de **red de agentes** con el
documento de protocolo como especificación y las tres pruebas `e2e` (sobre, UDP, LAN). El valor para
el kit es doble: el mecanismo y, sobre todo, la detección con plan B por semillas cuando la red no
deja difundir.

#### 4. Detalle menor que ya funciona

El panel de la interfaz consulta la versión instalada del kit y la última publicada, y el botón de
actualización se apaga solo cuando coinciden. Tras esta actualización mostró `v3.6` sin tocar el
código de la interfaz: lee el registro de instalación. Merece la pena que M4 lo use así en vez de
duplicar la versión en el código.

## Recetas adjuntas

Ninguna.

## Anonimización

Sustituciones hechas: 0 pendientes. El texto se ha redactado ya genérico y se ha comprobado con
búsqueda de los valores conocidos de la máquina (usuario, equipo, asistente, interfaz, IPs y hosts de
la red local, chat IDs y nombre del bot, rutas personales): sin coincidencias. Sin secretos: el token
del bot no aparece; solo se describe dónde vive y con qué permisos.
