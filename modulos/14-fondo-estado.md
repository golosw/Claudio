# M14 — Fondo vivo con el estado del asistente

Para: perfil `linux` con GNOME (probado). Otros escritorios de Linux, `macos` y `windows`: solo el modo
de imagen fija, con el mecanismo propio de cada sistema para cambiar el fondo, **sin verificar**. En
`terminal` no se ofrece.

Necesita: Python 3 con Pillow y numpy (preferir los del sistema). Cada fuente es opcional y su tarjeta
solo aparece si la pieza existe: M10 para el grafo, M4 para la actividad de agentes (M13 para ver la
red; sin M4, solo las sesiones del CLI que se ven en el propio equipo).

## Por qué

El estado de {{ASISTENTE}} vive repartido en varios sitios: sesiones del CLI abiertas, agentes en
marcha, proyectos con `ESTADO.md`, el grafo de memoria, y la máquina (CPU, RAM, GPU, discos, servicios).
Este módulo lo pinta en el fondo de escritorio para verlo de un vistazo al minimizar las ventanas, sin
abrir nada. (Origen: implementación en uso real sobre GNOME, validada en pantalla por su usuario.)

**Aviso al ofrecerlo:** el fondo muestra nombres de proyectos, de sesiones y de agentes, y se ve al
compartir pantalla o en una captura. Dilo antes de instalarlo.

## Diseño

| Pieza | Comportamiento |
|---|---|
| Fuentes | **Sesiones**: procesos del CLI del equipo (`/proc` en Linux), su carpeta de trabajo y si están «trabajando» (su transcripción en `<SESIONES>` se escribió hace menos de ~45 s); las lanzadas en `<NO_INTERACTIVO>` se marcan aparte. **Agentes**: la API de M4 con su token (el que la página recibe al cargar) y, con M13, `/api/red/actividad` (yo, subagentes, red). **Proyectos**: subcarpetas de la carpeta de trabajo con `ESTADO.md`, ordenadas por la fecha del archivo de primer nivel más reciente, con `DESCRIPCION.md` como descripción; se muestran N. Se excluyen por patrón (`excluir_proyectos`: copias, `*-backup-*`, `*.bak`…) para que una copia de seguridad no tape a los proyectos vivos. **Grafo**: la base de M10 abierta **en solo lectura**, comprobando antes las columnas que lee (las fija M10: `fuente_md`, `ultimo_uso_en`, `uso_count`, `from_id`, `to_id`…); si faltan, la tarjeta muestra el error con las columnas que sí hay, nunca un grafo vacío; recuentos por tipo y notas recientes (72 h por defecto). **Sistema**: CPU por diferencia entre dos lecturas, RAM disponible, carga, tiempo encendido, GPU si hay herramienta del fabricante (p. ej. `nvidia-smi`), discos configurados y estado de los servicios de usuario configurados |
| Tarjetas | Una por fuente. Las cifras salen de la fuente en esa vuelta, nunca de una caché vieja presentada como actual |
| Errores | Una fuente que falla pinta **su** tarjeta con el error y lo escribe en el log; las demás siguen. Sin valores por defecto silenciosos: un disco configurado que no está montado es un error visible, no un 0 % |
| Modo por defecto: imagen fija | Cada ~10 min lee todas las fuentes y repinta; entre medias no consulta nada (ni la interfaz ni `/proc`). Así lo usa la implementación de origen. Animar el fondo cuesta mucho al compositor: en la implementación de origen, ~65 % de un núcleo en el proceso del escritorio frente a ~0,1 % en fijo (GNOME 46, 1080p). Por eso la animación es opcional y apagada |
| Repintar al cambiar (opcional) | Ajuste `repintar_al_cambiar`, apagado por defecto: sondea las fuentes cada pocos segundos y repinta cuando cambia la huella, un resumen de lo que cambia el contenido: agentes, sesiones, proyectos, fecha de la base del grafo, servicios y errores. CPU, RAM y hora **no** entran (cambiarían en cada vuelta y forzarían repintar siempre); se refrescan con el repintado periódico |
| Animación (opcional) | Ajuste `animar` (suele ir con `repintar_al_cambiar`). Pocos fotogramas y fundido hecho por el escritorio (en GNOME, una extensión que lee un manifiesto con la lista de fotogramas y los funde en la GPU; al menos 2 fotogramas). Un pase de diapositivas XML de GNOME sirve sin extensión, con 1 s mínimo por fotograma y más coste |
| Cambio de fondo en GNOME | GNOME solo relee el fondo si **cambia la URI**: sin extensión, alternar dos nombres (`…-a.jpg` / `…-b.jpg`) y poner `picture-uri` y `picture-uri-dark` (las dos, porque el tema decide cuál se usa). Con extensión, la URI se pone una vez y se cambia el manifiesto |
| Archivos | Fotogramas en memoria temporal del usuario (`$XDG_RUNTIME_DIR` en Linux), nunca en el disco de trabajo, que puede ser externo o lento. Manifiesto escrito de forma atómica (temporal + renombrar). Una copia fija «testigo» en la carpeta de datos del usuario para que el fondo exista tras reiniciar antes de la primera vuelta |
| Imagen | JPG calidad ~88 sin submuestreo de color (los textos pequeños se ven borrosos con él). PNG pesa más y, animado, cuesta más al compositor |
| Márgenes | Zonas reservadas configurables para el dock o la barra y para los iconos del escritorio (en origen: 84 px a la izquierda y 300 px a la derecha a 1920x1080). Nada importante debajo de ellos |
| Grafo estable | Posiciones con un algoritmo de fuerzas (Fruchterman-Reingold) **guardadas entre vueltas**, para que los nodos no salten en cada repintado; compresión radial (`(r/rmax)^0.5`) para que no se amontonen en el centro. La «fecha» de una nota es la de su `.md` o su último uso, no la de reconstrucción de la base (que reescribe todas) |
| Memoria | Lo caro (degradados, fondos) se calcula a menor resolución y se escala: en origen, el pico bajó de 489 a 175 MB al calcular el degradado a 1/4. Arrays de fotogramas en enteros de 8 bits, no en coma flotante |
| Robustez del dibujo | Coordenadas enteras en las primitivas (en origen, Pillow 10.2 lanzaba `ValueError` en `rounded_rectangle` con decimales y tumbó el servicio) |
| Servicio | Proceso de usuario ligado a la sesión gráfica (systemd `--user` con `graphical-session.target` en Linux) con techo de memoria (`MemoryMax` ~400 MB), de CPU (`CPUQuota` ~50 %) y prioridad baja (`Nice`). La configuración se relee en cada vuelta: cambiarla no exige reiniciar |
| Configuración | Archivo propio sin rutas fijas: tamaño, intervalos, animación, URL de M4, base de M10, carpeta de proyectos, N proyectos, horas de «reciente», márgenes, discos y servicios a vigilar. Lo de la máquina se detecta al instalar y se escribe ahí |
| Colores del grafo | Uno por tipo de nota conocido (error, receta, proyecto, agente, módulo…). Un tipo inesperado no se omite ni cae en un gris común: recibe un color estable derivado de su nombre y entra en la leyenda |
| Volver | `--activar` guarda el fondo actual (las tres claves: `picture-uri`, `picture-uri-dark`, `picture-options`) sin pisar una copia previa, y falla si el fondo ya es el propio y no hay copia. `--desactivar` (con el servicio parado) restaura el fondo anterior y **retira el manifiesto** de la extensión: si no, la extensión sigue mostrando los fotogramas viejos encima del fondo restaurado (pasó en origen) |

No es clicable: lo tapan iconos y ventanas, así que no se diseña nada que haya que pulsar.

## Instalación

1. Detecta sistema, escritorio, versión y tipo de sesión (x11/wayland); fuera de GNOME, ofrece solo el
   modo fijo y di que no está verificado.
2. Avisa de lo que se verá en el fondo (arriba) y pregunta si sigue.
3. Comprueba Pillow y numpy; instala desde el repositorio oficial si faltan.
4. Detecta resolución, discos montados, GPU y qué fuentes existen (M4, M10, M13) y escribe la
   configuración. Con M10, comprueba que su base tiene las columnas que fija M10; si no (instalación
   anterior), regenera el índice antes de seguir.
5. **Parte de la plantilla, no de cero**: copia `plantillas/fondo-estado/` (`pintar.py`, `datos.py`,
   `fondo_estado.py`, `config.ejemplo.json`; ver su `README.md`) y adáptala: rellena la configuración
   con lo detectado (asistente, equipo, puerto de la interfaz, carpeta base, `fuentes` activas) y
   ajusta solo lo que la máquina exija (márgenes, discos, servicios). Reescribir el pintor desde la
   prosa de este módulo da un fondo más pobre que el de referencia: no lo hagas. Construye el servicio;
   prueba primero una vuelta suelta que deje la imagen en un archivo,
   sin tocar el fondo, y enséñasela al usuario.
6. `fondo_estado.py --activar` (guarda el fondo actual para poder volver y publica una vuelta), y
   después el servicio. Animación solo si el usuario la pide, diciendo el coste medido.
7. Línea del módulo en «Módulos instalados» de `<INSTRUCCIONES>`: dónde viven código, configuración y
   log, y cómo volver al fondo anterior.

## Comprobación rápida

Órdenes de solo lectura, de segundos, sobre lo instalado de verdad; van a `<CONFIG>/salud/comprobaciones.json` (Fase 7, punto 7) y se repiten en la revisión aplazada. Código 0 = OK, 3 = AVISO, otro = FALLA.

- El servicio está activo con techo de memoria, y el log tiene un repintado de los últimos ~15 min (con el modo por defecto, uno cada ~10).
- El log no tiene errores de una fuente en el último repintado (AVISO si los tiene: la tarjeta ya lo muestra).

## Criterios de aceptación

- Con una fuente caída a propósito (M4 parado, la base de M10 renombrada en una copia, un disco
  configurado sin montar): su tarjeta muestra el error, el log lo registra y las demás tarjetas siguen.
- Los recuentos pintados coinciden con la fuente en ese momento (sesiones con los procesos, proyectos
  con las carpetas con `ESTADO.md`, nodos con una consulta a la base).
- Activar cambia el fondo en menos de 60 s (comprobado leyendo la clave del sistema, no por el código
  de salida). Con el modo por defecto, el log muestra un repintado periódico cada ~10 min y ninguna
  consulta a las fuentes entre medias; con `repintar_al_cambiar`, un cambio en la huella repinta antes.
- Dos repintados seguidos sin cambios en el grafo dejan los nodos en el mismo sitio.
- Uso de CPU del proceso del escritorio en modo fijo, medido y anotado; si se activa la animación,
  medido también.
- Tras una hora: pico de memoria del servicio por debajo del techo y cero reinicios.
- Los fotogramas están en la memoria temporal del usuario, no en el disco de trabajo.
- Desactivar restaura el fondo anterior y la extensión, si la hay, deja de animar.
  Probado sin tocar el escritorio real (GSettings con `GSETTINGS_BACKEND=keyfile` y `HOME` temporal):
  activar dos veces no pisa la copia; desactivar sin copia y activar con el fondo ya propio y sin copia fallan
  con un error visible.
- Una carpeta que casa con `excluir_proyectos` no aparece; una base de M10 con una columna renombrada da el
  error en la tarjeta del grafo.
- **Comparación con la referencia**: genera una vuelta suelta con datos reales y compárala con
  `plantillas/fondo-estado/referencia/fondo-referencia.png` (datos de demostración). Deben coincidir
  composición, tarjetas (agentes, proyectos, sistema), grafo con nodos y enlaces, tipografía y jerarquía
  de color. Si el resultado es visiblemente más pobre (sin grafo, sin tarjetas, texto plano), no se da
  por terminado: señala la diferencia y corrígela. La referencia es el listón de calidad, no un diseño
  a copiar píxel a píxel.
- Lo visual lo confirma el usuario en su pantalla (legible, nada bajo el dock ni los iconos); sin esa
  confirmación queda «sin verificar» en el `ESTADO.md` del módulo.
