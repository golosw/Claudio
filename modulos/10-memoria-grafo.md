# M10 — Grafo de memoria

Para: todos los perfiles (`terminal` incluido: sin la vista en red si no hay navegador; el servidor local
sigue sirviendo para abrirla desde otro equipo solo si el usuario lo pide, y nunca fuera de loopback).

Necesita: el vault de memoria de la Fase 4 (`<CONFIG>/memoria/` con `INDICE.md`) y Python 3 (solo
biblioteca estándar: `sqlite3`, `http.server`). Para la sincronización automática, que el programa
tenga hooks tras usar una herramienta (`<AJUSTES>`); si no los tiene, ver «Sin hooks».

## Por qué

El vault crece y `grep` deja de bastar: devuelve líneas sueltas, sin decir qué nota trata el tema ni
cuál es la solución. Un índice consultable en SQLite, generado desde el propio vault, devuelve de una
vez la solución, la confianza y la nota de origen, cuenta qué se consulta y dibuja la red de notas y
`[[enlaces]]`. Probado en uso real: el asistente deja de rediagnosticar lo ya resuelto.

El vault sigue siendo la fuente de verdad. La base de datos es un índice: se puede borrar y regenerar.

## Qué construir

- Una CLI `memoria-grafo` en el PATH del usuario (lanzador que llama al script; en `windows`, un
  `.cmd`), con estos subcomandos:
  - `sync [--force]`: recorre el vault y crea o actualiza un nodo por nota.
    - Carpeta → tipo: `errores/` → `error`, `recetas/` → `receta`, `agentes/` → `agente`,
      `proyectos/` → `proyecto`.
    - Título del H1 (o del frontmatter, o del nombre del archivo); solución de la primera sección tipo
      «Solución / Causa / Cómo / Uso» (máx. ~500 caracteres); etiquetas de las palabras del nombre.
    - Cada `[[enlace]]` es una arista `enlaza`; los enlaces sin nota destino se informan, no se inventan.
      Las aristas se crean **después** de crear o actualizar todos los nodos: con claves foráneas, una
      arista hacia una nota que aún no se ha procesado falla.
    - No pisa lo curado a mano (`set`) salvo con `--force`.
    - Archiva (no borra) los nodos cuya nota ha desaparecido y los reactiva si vuelve.
    - **Antes de abrir la base de datos** comprueba que la carpeta es un vault (existe `INDICE.md` y
      hay notas). Si no, sale con error y código ≠ 0 sin crear nada.
    - Idempotente: dos `sync` seguidos, el segundo no cambia nada.
  - `search --q "palabras" [--tipo …] [--limit N] [--json]`. Devuelve id, título, solución,
    confianza y `fuente` (ruta de la nota). Ranking:
    - Texto plegado (sin tildes ni mayúsculas) en consulta y notas; sin palabras vacías.
    - Una palabra casa por raíz (lematizador ligero de español: `lentísimo`→`lent`) o por **inicio de
      palabra**, nunca por subcadena (`oom` no casa con `zoom`). Una frase casa palabra a palabra por
      prefijo (`acceso directo` casa con `accesos directos`).
    - **Sinónimos**: grupos base en el código (p. ej. `oom | out of memory | memorymax`) más un archivo
      opcional del usuario (`MEMORIA_GRAFO_SINONIMOS`, por defecto `<vault>/sinonimos.txt`; un grupo
      por línea, términos separados por `|`). Si la variable apunta a un archivo que no existe, error.
    - Peso por rareza (IDF normalizado): una palabra que sale en todas las notas casi no puntúa.
    - Bonus si casa en la cabecera (id/título); normalización por longitud para que las notas largas no
      ganen por volumen. El contador de uso solo desempata.
    - Buscar **no** cuenta como uso.
  - `usar ID|RUTA`: anota un uso real (contador y fecha). Lo llama el hook al leer una nota.
  - `revisar RUTA [--nueva]`: filtro de entrada; imprime JSON `{nodo, avisos}`. Avisa de:
    - Posible duplicado (solo con `--nueva`): similitud de coseno TF-IDF sobre raíces ≥ 0,3 con otra nota
      activa del mismo tipo, más un poco por palabras compartidas en la cabecera.
    - La nota no está enlazada en `INDICE.md` (vale `[[nota]]` o `[[carpeta/nota]]`).
    - En `errores/`, falta alguna sección Síntoma / Causa / Solución. Se aceptan encabezados `#` o
      `**negrita**` (también con dos puntos dentro, `**Síntoma:**`, y con viñeta delante) y sinónimos (`Problema`, `Diagnóstico`, `Arreglo`, `Regla`…).
  - `show ID`, `list [--tipo …]`, `add`, `set ID --solucion …`, `replace --old-id … --version N`
    (versiona y archiva la anterior), `archivar-inactivos`.
  - Extracción del título: el primer `# H1` fuera de bloques de código; si no hay, `titulo`/`title` del
    frontmatter; si tampoco, el nombre del archivo legible.
  - Nodos `mod/`: se crea uno por archivo de código citado en la nota, salvo nombres genéricos
    (`app.py`, `main.js`, `install.sh`, `settings.json`…), ocultos, hashes o plantillas (`AAAAMMDD`).
    Un módulo con menos de dos notas activas se archiva en cada `sync` (no aporta relación).
  - `visual [--salida archivo.html] [--servir] [--puerto N]`: red de fuerzas en un HTML autocontenido
    (canvas, sin dependencias externas). Con `--servir`, servidor local que la página sondea cada pocos
    segundos; un destello marca el nodo recién consultado.
    La plantilla admite `?mini=1` (sin cabecera ni etiquetas, encuadre automático; un clic avisa a la
    página que la contiene con `postMessage` al propio origen) para incrustarla en la interfaz (M4).
- Esquema mínimo: tablas `nodes` (id, tipo, título, solución, confianza, estado, uso, fuente, fechas),
  `edges` (origen, destino, relación) y `tags`. SQLite en modo WAL y con claves foráneas.
- Configuración por variables de entorno, con valores por defecto: `MEMORIA_VAULT` (ruta del vault,
  `<CONFIG>/memoria`), `MEMORIA_DB` (ruta de la base, `<vault>/grafo.db`), `MEMORIA_GRAFO_PUERTO`
  (uno libre alto, comprobado antes; ver skill de puertos). El hook y la CLI leen las mismas variables.
  Si el puerto se sondea abriendo un socket, ese socket lleva `SO_REUSEADDR` (como el servidor): sin
  él, las conexiones en `TIME_WAIT` de un arranque anterior dan el puerto por ocupado sin estarlo.
- **Servidor**: solo `127.0.0.1`, valida la cabecera `Host` (403 si no es loopback), sin caché, rutas
  cerradas (`/`, `/datos.json`, `/health`; el resto 404). No lee archivos fuera de la base.
- **Errores visibles**: cualquier fallo esperado sale con mensaje claro y código ≠ 0; nada de capturar
  y seguir con datos vacíos.

### Sincronización automática

- Hook tras escribir o leer (en Claude Code: `PostToolUse` con matcher `Write|Edit|Read`), solo para
  `.md` dentro del vault; fuera no hace nada:
  - Escritura: `memoria-grafo sync` con tiempo máximo y, si es una nota, `revisar` (con `--nueva` si el
    sync la añadió).
  - Lectura de una nota: `memoria-grafo usar` (así el uso mide lecturas reales, no resultados de búsqueda).
- Si el sync falla o `revisar` da avisos, el hook lo hace **visible al asistente** (en Claude Code:
  mensaje a stderr y código 2). El asistente arregla el fallo o la nota antes de seguir (fusionar con el
  duplicado, añadirla al índice, completar secciones).
- **Sin hooks** (otros programas): la regla de memoria de `<INSTRUCCIONES>` añade «tras escribir en el
  vault, ejecuta `memoria-grafo sync`».

### Instrucciones

- En la sección de memoria de `<INSTRUCCIONES>`, una regla **imperativa** (probado: una redacción
  descriptiva como «la búsqueda empieza por…» la ignora una sesión nueva):
  «ante un fallo, algo que montar o configurar, o un "por qué pasa X", lo primero —antes de contestar,
  aunque creas saberlo— es `memoria-grafo search --q "<palabras clave>"`; si hay resultado, lee su
  `fuente` y responde citándola; si no, dilo y sigue».
- La skill `memoria` (Fase 4) remite al grafo primero y a `grep` como respaldo, tanto al consultar como
  al comprobar si ya hay nota antes de crear otra, y dice qué hacer con cada aviso de `revisar`.
- **Permiso**: propón al usuario la regla `allow` exacta `Bash(memoria-grafo:*)` en los ajustes (el asistente no la escribe él mismo). Sin ella, en modo no interactivo (`-p`) la orden se deniega y la sesión responde sin la nota; el criterio «una sesión nueva consulta el grafo» solo cuenta como cumplido con la regla puesta.
- Línea del módulo en «Módulos instalados» con dónde viven código, base y hook.

## Criterios de aceptación

- `memoria-grafo sync` sobre el vault real crea un nodo por nota; repetido, informa 0 cambios.
- `sync` sobre una carpeta sin `INDICE.md` sale con código ≠ 0 y no deja `grafo.db` en ella.
- Un valor puesto con `set` sobrevive a un `sync` normal; con `--force`, se regenera.
- Al quitar una nota, su nodo queda archivado; al devolverla, vuelve a activo.
- `search` con las palabras de una nota concreta la devuelve la primera.
- `search` casa sin tildes en ambos sentidos, no casa por subcadena (`oom`≠`zoom`), resuelve un
  sinónimo base y uno del archivo del usuario, y no cambia el contador de uso; `usar` sí lo cambia.
- `revisar` avisa de duplicado, de nota fuera del índice y de secciones que faltan en un error; una nota
  completa e indexada no da avisos.
- Un archivo genérico citado (`app.py`) no crea nodo `mod/`.
- El hook con una lectura de nota incrementa su uso; con una escritura que da avisos sale con código 2.
- Servidor: `/health` responde; con `Host: ejemplo.com` devuelve 403; una ruta desconocida, 404; la
  página muestra la red (captura con M2 si está instalado; si no, lo confirma el usuario).
- El hook: escribir una nota nueva en el vault crea su nodo sin `sync` manual; si el vault no existe,
  el aviso llega al asistente.
- Una sesión nueva a la que se le pregunta por un fallo ya documentado en `errores/`, sin mencionar el
  grafo, ejecuta `memoria-grafo search` y responde desde la nota (visible en `<NO_INTERACTIVO>`).
