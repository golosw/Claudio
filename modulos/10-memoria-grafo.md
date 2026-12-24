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
  - `salud [--dias-uso N] [--json]`: comprobación rápida que solo lee (no cambia la base ni el contador de uso);
    una línea por punto, `OK`/`AVISO`/`FALLA`, y sale 1 si hay alguna FALLA, 3 si solo avisos, 0 si nada. Puntos:
    - FALLA si no hay base o `INDICE.md`, si una nota no tiene nodo activo, si el cuerpo de un nodo no coincide con
      el de su nota (se editó sin sincronizar: **el hook no está funcionando**) o si un nodo activo apunta a una nota
      que ya no existe;
    - FALLA si `search` con el título de la nota modificada más recientemente no la devuelve entre las 3 primeras;
    - AVISO si hay notas fuera de `INDICE.md` o si ningún nodo tiene un uso en los últimos N días (7 por defecto:
      el hook de lectura no anota, o no se consulta la memoria).
    Es lo que habría destapado al día siguiente un grafo creado que no se sincroniza.
  - `show ID`, `list [--tipo …]`, `add`, `set ID --solucion …`, `replace --old-id … --version N`
    (versiona y archiva la anterior), `archivar-inactivos`.
  - `exportar` e `importar`: paquetes para llevar lo aprendido a otra instalación (ver «Paquetes entre
    instalaciones»).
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
- Esquema mínimo, **con estos nombres de columna exactos** (otros módulos leen la base directamente, p. ej. el
  fondo de M14): `nodes` (`id`, `tipo`, `titulo`, `solucion`, `confianza`, `estado` —`activo`/`archivado`—,
  `uso_count`, `ultimo_uso_en`, `fuente_md` —ruta de la nota relativa a `<CONFIG>`, p. ej.
  `memoria/errores/x.md`—, `creado_en`, `actualizado_en`), `edges` (`from_id`, `to_id`, `relacion`) y `tags`
  (`node_id`, `tag`). Se pueden añadir columnas, no renombrar estas. SQLite en modo WAL y con claves foráneas.
  Una instalación previa con otros nombres se corrige regenerando el índice (borrar la base y `sync`): el vault
  es la fuente de verdad.
- Configuración por variables de entorno, con valores por defecto: `MEMORIA_VAULT` (ruta del vault,
  `<CONFIG>/memoria`), `MEMORIA_DB` (ruta de la base, `<vault>/grafo.db`), `MEMORIA_GRAFO_PUERTO`
  (uno libre alto, comprobado antes; ver skill de puertos). El hook y la CLI leen las mismas variables.
  Si el puerto se sondea abriendo un socket, ese socket lleva `SO_REUSEADDR` (como el servidor): sin
  él, las conexiones en `TIME_WAIT` de un arranque anterior dan el puerto por ocupado sin estarlo.
- **Servidor**: solo `127.0.0.1`, valida la cabecera `Host` (403 si no es loopback), sin caché, rutas
  cerradas (`/`, `/datos.json`, `/health`; el resto 404). No lee archivos fuera de la base.
- **Errores visibles**: cualquier fallo esperado sale con mensaje claro y código ≠ 0; nada de capturar
  y seguir con datos vacíos.

### Paquetes entre instalaciones

Cada instalación crece a su manera; el conocimiento se lleva de una a otra en un archivo, sin red (el
transporte por M13 puede venir después y usará el mismo formato). El vault es la fuente de verdad: la base
del grafo **nunca viaja**, el destino la regenera con `sync`.

- **Formato `memoria-paquete/1`**: un `.zip` con `manifiesto.json` (`formato`, `origen`, `creado_en` y, por
  nota: `ruta` relativa al vault, `tipo`, `sha256`, su línea de `INDICE.md`, la solución curada con `set` y las
  etiquetas) y las notas en `notas/<carpeta>/<nota>.md`. Tamaño máximo razonable (50 MB).
- `exportar --salida X.zip [--tipos error,agente,proyecto] [--origen NOMBRE] [--omitir-bloqueadas]`:
  - Por defecto errores y agentes; `proyecto` solo si se pide (suele ser propio de la máquina).
  - `--origen`, o la variable `MEMORIA_ORIGEN`, o el nombre del equipo.
  - **Credenciales** (clave privada, tokens de GitHub, claves de API, token de bot, `password=…` con valor
    real): si alguna nota las tiene, no escribe nada y sale con código 2 nombrando nota y motivo, salvo con
    `--omitir-bloqueadas`, que exporta el resto y lista las omitidas.
  - **Datos de la máquina** (rutas de usuario, IPs privadas, correos): no bloquean; se listan como aviso.
  - Imprime JSON: `notas`, `por_tipo`, `origen`, `omitidas_por_credenciales`, `avisos_datos_maquina`.
- `importar X.zip`: **plan sin escribir nada**. Valida formato, rutas (ni absolutas ni con `..`, solo carpetas
  de tipo conocidas, nombres `*.md`), tipos y sha256; cualquier fallo, código 2 sin tocar el vault. Clasifica
  cada nota: `nueva`, `identica`, `distinta` (misma ruta, otro contenido) o `parecida` (otra nota local del
  mismo tipo con similitud ≥ 0,3, la de `revisar`).
- `importar X.zip --aplicar`:
  1. Crea un lote `<MEMORIA_LOTES>/<fecha>-<origen>/` (por defecto `<vault>/../memoria-importada`, fuera del
     vault para que `sync` no lo lea) con `vault-antes.tar.gz` (copia del vault sin la base), el manifiesto,
     las notas por fusionar en `notas/` y `pendientes.json`.
  2. Escribe las nuevas y añade su línea a `INDICE.md` marcada «_(importada de ORIGEN)_».
  3. `sync` y restaura en los nodos nuevos la solución curada que traía el paquete.
  4. No toca las `distinta` ni las `parecida`: quedan pendientes.
  Imprime JSON: `lote`, `copia`, `escritas`, `curadas_restauradas`, `pendientes` (`importada`, `local`,
  `motivo`, `similitud`).
- `importar --cerrar LOTE`: escribe `CERRADO` en el lote; un lote fuera de `MEMORIA_LOTES`, código 2.
- **Fusión de pendientes, por el asistente** (en M4, el modo `fusionar_memoria`; sin M4, la misma pauta en
  una conversación normal). Por cada par: leer las dos notas; si una `parecida` trata otro tema, añadirla
  aparte con su línea de índice; si no, fusionar **sobre la nota local** con Edit, sin perder nada de ninguna,
  dejando una versión cuando digan lo mismo y las dos marcadas por instalación cuando se contradigan, con lo
  propio de la otra máquina marcado como tal y la estructura y los `[[enlaces]]` intactos. Con más de 5 pares
  o alguno dudoso, primero un resumen con preguntas de opciones. Al acabar, `--cerrar`, tabla par → acción y
  dónde está la copia previa.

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

## Comprobación rápida

Órdenes de solo lectura, de segundos, sobre lo instalado de verdad; van a `<CONFIG>/salud/comprobaciones.json` (Fase 7, punto 7) y se repiten en la revisión aplazada. Código 0 = OK, 3 = AVISO, otro = FALLA.

- `memoria-grafo salud`: base al día con el vault, búsqueda que encuentra la nota más reciente y uso reciente (ver la orden).
- El hook sigue registrado en `<AJUSTES>` y la ruta registrada existe.
- Si el servidor visual está instalado como servicio: `/health` en loopback responde.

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
- `salud` sobre el vault real tras un `sync`: sin FALLA. En un vault de prueba: editar una nota sin `sync` da FALLA
  en «al día» (código 1); una nota nueva sin `sync`, FALLA de nota sin nodo; borrar una nota, FALLA de nodo sin nota;
  sin base, código 1 sin crearla; y la base queda idéntica byte a byte tras ejecutarla.
- El hook con una lectura de nota incrementa su uso; con una escritura que da avisos sale con código 2.
- Servidor: `/health` responde; con `Host: ejemplo.com` devuelve 403; una ruta desconocida, 404; la
  página muestra la red (captura con M2 si está instalado; si no, lo confirma el usuario).
- El hook: escribir una nota nueva en el vault crea su nodo sin `sync` manual; si el vault no existe,
  el aviso llega al asistente.
- Paquetes:
  - `exportar` con una nota que lleva un token: código 2, mensaje con «credenciales» y la nota, sin zip;
    con `--omitir-bloqueadas`, zip sin esa nota y con ella listada. Un zip nunca contiene `grafo.db` ni
    `proyectos/` si no se pidió.
  - `importar` sin `--aplicar` no cambia el vault (mismo hash antes y después) y clasifica bien una nueva,
    una idéntica y una distinta.
  - `--aplicar` escribe la nueva con su línea de índice marcada, restaura su solución curada, deja la distinta
    sin tocar y en `pendientes.json`, y el `tar` de la copia no lleva la base.
  - Un paquete con un sha256 alterado o una ruta que escapa del vault: código 2 y nada escrito.
  - Prueba de punta a punta entre dos vaults distintos: exportar en uno, importar en otro y fusionar una
    `distinta`; la nota local conserva lo suyo y gana lo importado marcado por origen, y el lote queda cerrado.
- Una sesión nueva a la que se le pregunta por un fallo ya documentado en `errores/`, sin mencionar el
  grafo, ejecuta `memoria-grafo search` y responde desde la nota (visible en `<NO_INTERACTIVO>`).
