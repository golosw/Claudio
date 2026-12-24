# M7 — Modelo local pequeño

Para: perfiles `linux`, `macos` y `windows` (necesita M4 y M15).

Solo si la interfaz de M4 va a hablar con un **modelo local de 1-4B** (servido por `llama-server` u otro
servidor compatible) en vez de con un modelo grande en la nube. Con uno grande no se ofrece: sobra y
añade latencia.

Necesita: M4, M15 (que es el que apunta `<CLI>` a un servidor de modelos propio y guarda su clave fuera de la
interfaz), hooks que bloquean, y que `<CLI>` admita una carpeta de configuración propia (cómo, en el adaptador).
Si falta algo de eso, no se ofrece. Este módulo añade solo lo que necesita un modelo **pequeño**; un modelo grande
servido fuera usa M15 sin M7.

## Por qué

Un modelo pequeño no obedece un prompt como uno grande. Se desboca escribiendo llamadas inventadas,
repite la misma herramienta en bucle, dice que ha hecho lo que no ha hecho y no converge en tareas de
varios pasos. Lo crítico se mueve a **código determinista**; el modelo solo rellena huecos con salida
forzada (gramática o `json_schema`).

## Qué construir (en el backend de la interfaz)

Se activa con una variable de entorno (p. ej. `<NOMBRE>_MODELO_LOCAL_URL` con la URL del endpoint de chat).
Sin ella, la interfaz se comporta exactamente igual que antes.

| Pieza | Qué hace |
|---|---|
| Clasificador charla/tarea | Lista de palabras de acción, asimétrica: ante la duda, tarea. Además, el modelo responde con salida forzada a una palabra (`charla\|tarea`), con unos pocos ejemplos |
| Charla directa | La charla se responde llamando al modelo directamente, **sin el CLI**. A través del CLI, un 2B gasta miles de tokens en llamadas inventadas para un «hola» |
| Guardián de bucles | Hook previo a cada herramienta (todas) en la carpeta de configuración propia del modelo local. Deniega la 3.ª llamada igual o casi igual (similitud de Jaccard ≥0,85), pone topes de exploración y de acciones por intercambio, y a la 3.ª denegación corta la sesión (en Claude Code, `continue:false`) |
| Forzar acción | Una tarea respondida sin ninguna herramienta se reintenta hasta 2 veces con una orden concreta; si sigue igual, se marca como `error`. No se da por hecha |
| Tareas por pasos | Plan con salida forzada (`json_schema`). Datos con nombre, incluidos los derivados; 1-6 pasos, cada uno con una comprobación de lista cerrada (`archivo_existe`, `carpeta_existe`, `no_existe`, `duracion_media`, `ninguna`). Un `<NO_INTERACTIVO>` por paso, comprobación en disco y 1 reintento con el fallo exacto. Dos reglas **en código**, no en el prompt (un 2B se conforma con la comprobación más débil: dio por bueno con `archivo_existe` un vídeo de 0,04 s que debía durar 6 s): todo archivo nombrado con ruta en el encargo queda comprobado por algún paso (si no, se añade un paso final que lo comprueba), y si el encargo pide una duración, la comprobación de ese archivo multimedia pasa a `duracion_media` |

Umbrales, textos y ejemplos en un archivo de configuración, no en el código. Con plantillas de
razonamiento, la salida forzada puede llegar en `reasoning_content`: lee ambos campos y desactiva el
pensamiento en clasificador, charla y planificador.

Entorno obligatorio del servicio:
- El CLI apunta al servidor local a través de M15 (el servidor se da de alta y se prueba allí; sin clave, M15
  pone un valor de relleno) y usa una carpeta de configuración propia (variable en el adaptador).
- Herramientas acotadas (leer, ejecutar, editar, escribir, buscar, leer web). El juego completo ocupa
  ~22K tokens y desborda un contexto de 32K.
- Tope de salida del CLI igual al límite real del modelo (p. ej. 4096). Sin este tope, el CLI
  pide ~32K y se han visto respuestas desbocadas hasta llenar el contexto.
- Plantilla de chat que admita mensajes de sistema a mitad de conversación: el CLI los manda y algunas
  plantillas jinja abortan (Qwen3.5: HTTP 500 «System message must be at the beginning»). Si pasa,
  `llama-server --chat-template-file` con una copia de la plantilla que acepte ese bloque donde llegue.
  Se comprueba con un turno de tarea por el CLI, no solo con la charla directa.
- En CPU lo que pesa es procesar el prompt (~100 tok/s; el del CLI con las herramientas acotadas tarda
  decenas de segundos). Si hay GPU, aunque sea integrada, prueba el backend de aceleración del
  repositorio de la distribución (en Ubuntu, `libggml0-backend-vulkan`) con `-ngl 99` y mide: en un
  retorno subió a ~226 tok/s. Con un solo hueco (`-np 1`) la charla y el CLI expulsan de la caché el
  prompt del clasificador y «hola» pasó de 0,4 a 2,6 s; con `-np 2` volvió a cumplir (1,3 s).
- Descarga del modelo (p. ej. de Hugging Face): las descargas largas se cuelgan a mitad con velocidad
  0 y sin error. Descarga desacoplada con `curl -C - --speed-limit <bytes/s> --speed-time <s>` en un
  bucle que reanuda, y al terminar comprueba tamaño y sha256 contra los de la API (`lfs.oid` en
  `https://huggingface.co/api/models/<repo>/tree/main`). Sin esa comprobación, no está descargado.

## Comprobación rápida

Órdenes de solo lectura, de segundos, sobre lo instalado de verdad; van a `<CONFIG>/salud/comprobaciones.json` (Fase 7, punto 7) y se repiten en la revisión aplazada. Código 0 = OK, 3 = AVISO, otro = FALLA.

- El servidor del modelo local, dado de alta en M15, lista el modelo configurado (`/v1/models` en loopback).
- El hook guardián sigue registrado en la configuración propia del modelo local y su ruta existe.

## Criterios de aceptación

Por el WebSocket real de la interfaz, no importando módulos:
- «hola» → clasificado como charla, respuesta en <2 s.
- «crea una carpeta X en /tmp/…» → tarea; la carpeta existe.
- Una tarea de 2+ pasos (p. ej. un vídeo de N s a partir de M fotos con ffmpeg) → plan con pasos y
  comprobación en disco superada (para el vídeo, `duracion_media`). Con un 2B puede no cumplirse (en un
  retorno no acertó la orden de ffmpeg): entonces el turno debe acabar en `error` con el fallo exacto,
  nunca como hecho, y se anota «no cumple con este modelo» en el `ESTADO.md`.
- 4 llamadas idénticas seguidas → las 2 últimas, bloqueadas por el guardián.
- Sin la variable de activación, la misma tarea da el mismo resultado que antes de instalar el módulo.
