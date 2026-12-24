# M15 — Modelos externos

Para: perfiles `linux`, `macos` y `windows` (necesita M4). Solo con un CLI que pueda apuntar a otro servidor
compatible con la API de Anthropic por variables de entorno (cuáles, en el adaptador). Si el adaptador no lo
permite, no se ofrece.

Ofrécelo cuando haya, o vaya a haber, un servidor de modelos propio: `llama-server` de llama.cpp, vLLM, un proxy
que traduzca a otro proveedor, u otro equipo de la red. Si solo se usa la cuenta de siempre, no se ofrece.

## Por qué

Con la interfaz de M4, cambiar de servidor obliga hoy a parar el servicio, exportar otro `ANTHROPIC_BASE_URL` y
volver a arrancar, y todas las conversaciones van al nuevo. Este módulo convierte cada servidor en un modelo más
del selector. La conversación que lo elige lanza el CLI contra ese servidor, y las demás siguen con el de siempre.
Como el CLI es el mismo, conserva instrucciones, skills, hooks y memoria. Lo que cambia es solo quién genera el
texto.

M7 depende de este módulo para la parte de «apuntar el CLI a un servidor propio». Se queda solo con las muletas
que necesita un modelo pequeño: clasificador, guardián de bucles, forzar acción y tareas por pasos. Un modelo
grande servido fuera usa M15 sin M7.

(Origen: implementación en uso real en otra instalación, reimplementada en el estilo del kit.)

## Diseño

| Pieza | Comportamiento |
|---|---|
| Ajustes | `<datos>/modelos-externos.json`, **sin secretos**. Hasta 10 servidores con `id` (minúsculas, números y guiones; máx. 31), nombre visible, URL base (`http[s]://equipo:puerto`, sin `/v1`, sin usuario ni parámetros), `clave_var`, modelos descubiertos, cabecera detectada y resultado de la última prueba |
| La clave | La interfaz guarda **solo el nombre** de una variable (p. ej. `SERVIDOR_CLAVE`). El valor sale del entorno del servicio o de un `.env` local (`NOMBRE=valor`, admite `export` y comillas) con permisos **600**, fuera de la carpeta de datos, que puede estar en un disco sin permisos POSIX. Ruta por defecto: `<config del usuario>/<interfaz>/modelos-externos.env`, configurable con una variable de entorno del servicio. Con otros permisos, el `.env` falla visible y dice el `chmod`. El `PUT` que traiga un campo con la clave se rechaza (400). No se admiten nombres `ANTHROPIC_*` para `clave_var`: son las variables de la cuenta |
| Lo que devuelve la API | Si la variable se encuentra o no, **nunca su valor**. La propia interfaz enseña dónde va el `.env` |
| Probar | `GET /v1/models`, primero con `Authorization: Bearer` y, si da 401, con `x-api-key`; la que vale se guarda. Ids de modelo validados con una lista cerrada de caracteres: lo demás se descarta, porque es texto de un servidor ajeno. Después, un `POST /v1/messages` mínimo (8 tokens) con el primer modelo. Si no responde un mensaje de la API de Anthropic, «No habla la API de Anthropic» con el código y un trozo de la respuesta, y sus modelos **no** salen en el selector. 401 sin clave o con clave mala, conexión rechazada y lista vacía son mensajes distintos. Tiempo máximo por petición, unos 20 s |
| Selector | Los modelos de un servidor salen solo tras una prueba buena, con id `ext:<servidor>:<modelo>`, nombre `«modelo · servidor»` y `externo: true`. Borrar el servidor o una prueba fallida los quita |
| Lanzar el turno | Solo el proceso del CLI de esa conversación recibe el entorno del externo: `ANTHROPIC_BASE_URL`, la clave en la variable que corresponde a la cabecera detectada (en Claude Code, `ANTHROPIC_AUTH_TOKEN` para Bearer y `ANTHROPIC_API_KEY` para `x-api-key`), y **las variables de selección de modelo del CLI** apuntando a ese modelo. Si no se ponen, el CLI pide su modelo «rápido» o el de los subagentes por su nombre de Claude a un servidor que no lo tiene. También se apaga el tráfico no esencial. Las variables de clave heredadas se quitan antes. Un servidor sin clave recibe un **valor de relleno**: sin él, el CLI mandaría la sesión de la cuenta de Claude a un servidor ajeno |
| Volver | Elegir un modelo de Claude lanza el CLI con el entorno heredado, sin tocar: no hay estado global que deshacer |
| Falla visible | Si el modelo ya no está (servidor borrado o vuelto a probar sin él) o falta la clave, el turno acaba en error con el motivo. No cae en silencio al modelo por defecto |
| Remote Control | Va con la cuenta de Claude: con un modelo externo, 409 y el motivo |
| Llamadas auxiliares | Las que la interfaz hace por su cuenta, como la versión, el uso de la cuenta o los comandos disponibles, siguen con el entorno de siempre. Son datos de la cuenta, no del modelo de la conversación |
| Texto ajeno | Nombres de modelo y textos de error del servidor se pintan como texto, nunca como HTML. El `id` de un modelo también se escapa en el front, además de filtrarse en el servidor |
| Autoactualización | El módulo nuevo del backend entra en la lista de archivos que copia la autoactualización de M4 |

API (contrato en `plantillas/ui-api.md`, filas 5, 13 y 61–63): `GET /api/externos`; `PUT /api/externos` con
`{id, nombre, url, clave_var}` para crear o cambiar y `{id, borrar: true}` para borrar; y
`POST /api/externos/{id}/probar`. Front: `plantillas/ui-js/externos.js`, una sección «Modelos externos» dentro
de la vista Modelos.

## Comprobación rápida

Órdenes de solo lectura, de segundos, sobre lo instalado de verdad; van a `<CONFIG>/salud/comprobaciones.json` (Fase 7, punto 7) y se repiten en la revisión aplazada. Código 0 = OK, 3 = AVISO, otro = FALLA.

- `GET /api/externos` en loopback responde 200 y no contiene el valor de ninguna clave (se compara dentro de la orden, sin imprimirla).

## Criterios de aceptación

Con un **servidor falso** local compatible con la API (en el kit, `update/pruebas/anthropic_falso.py`:
`/v1/models`, `/v1/messages` con y sin streaming, clave leída de una variable, cabecera configurable y modo
`--sin-messages`) y el CLI falso de M4:

- Un servidor con clave, que solo la acepte en `x-api-key`: «Probar» detecta la cabecera, lista sus modelos y
  descarta el id con HTML. Al enviar, el CLI recibe la URL, la clave en la variable de `x-api-key` y el modelo en
  `--model` y en las variables de selección.
- Un servidor sin clave: el turno lleva el valor de relleno, nunca la sesión de la cuenta.
- Un servidor que no habla `/v1/messages`: «No habla la API de Anthropic» y ningún modelo en el selector.
- Una variable que no existe, un `.env` con permisos 644 y una clave mala: cada uno con su mensaje.
- La clave no aparece en ninguna respuesta de la API ni en el HTML. Un `PUT` con un campo de clave da 400.
- Un modelo de Claude después de uno externo: sin `ANTHROPIC_BASE_URL` del externo.
- Remote Control con un modelo externo: 409.
- Una conversación cuyo modelo externo ya no existe: al abrirla el selector lo muestra como «(ya no está)» (no queda
  vacío) y enviar da el error del servidor sin lanzar el CLI; no cae al modelo por defecto
  (`claudio-ui/pruebas/e2e_fallos_retrofit.py`).
- La sección se usa a 380 px de ancho y no hay errores de JS.
- Una vez, el **CLI real** contra el servidor falso: la petición llega a `/v1/messages` con el modelo y la cabecera
  esperados, y el resultado es correcto.

Prueba de referencia: `claudio-ui/pruebas/e2e_modelos_externos.py`. Con `--solo-interfaz` hace solo lecturas,
para pasarla también por la interfaz en uso.
