# CAMBIOS

## v3.7

- **Retornos #9 y #10** (actualizaciones v3.4→v3.6 en Windows 11 gestionado y v3.5→v3.6 en Ubuntu
  26.04, los mismos equipos de retornos anteriores, con Claude Code 2.1.328 y 2.1.332; los dos con el
  cuestionario de capacidades completo):
  - Cuestionario (`plantillas/cuestionario-capacidades.md`):
    - C10: si el programa no tiene orden que liste definiciones de agentes, esa parte es `NO APLICA`;
      el estado lo decide la invocación.
    - C12: el matcher cubre todas las herramientas de shell (en Windows, Claude Code puede usar
      `PowerShell` en vez de `Bash` y el hook solo con `Bash` no saltó); el hook va en un archivo de
      ajustes de la carpeta de pruebas si el programa lo admite por opción, no en `<AJUSTES>`.
    - Copia previa con lo oculto (`cp -a <carpeta>/. …`): con `skills/*` no se copiaba
      `skills/.trash` y C14 daba una diferencia falsa. C14 puede excluir lo que el programa sincroniza
      por su cuenta si el adaptador lo nombra.
    - Solo se copia la salida estándar; los avisos del programa por stderr (caducidad de la sesión)
      van aparte.
  - Adaptador Claude Code: `claude agents` gestiona sesiones y `--json` lista las activas, no las
    definiciones; herramienta `PowerShell` en Windows (matcher `Bash|PowerShell` y reglas `deny` para
    las dos); `--settings` para ajustes de una sola prueba; stderr aparte; `skills/.trash`. Estado:
    cuestionario en dos equipos.
  - M1: hook y reglas `deny` para cada herramienta de shell, rutas de credenciales también como
    `deny` de la herramienta de lectura, y prueba de bloqueo por cada herramienta de shell.
  - Plantilla de instrucciones: parar o reiniciar procesos por PID o ruta, nunca solo por nombre
    (en Windows la app de escritorio y el CLI se llaman los dos `claude.exe`; el retorno #9 pedía
    convertir la nota del adaptador en regla).
  - Reproducido aquí (Ubuntu 24.04, Claude Code 2.1.337): la ayuda de `claude agents` (`--json`
    imprime sesiones activas) y C12 con un hook `PreToolUse` pasado por `--settings`, que bloqueó
    `echo PRUEBA-HOOK` con código 2 sin crear `~/.claude/settings.json`; el nombre de la herramienta
    `PowerShell` y `CLAUDE_CODE_USE_POWERSHELL_TOOL` constan en el binario. Sin reproducir: el hook
    en Windows con y sin `PowerShell`, `skills/.trash` y el aviso de caducidad por stderr.

## v3.6

- **Hallazgos de la segunda prueba con retorno** (mismo entorno):
  - C1 volcaba con `env` los valores de las variables del programa, entre ellas un token de sesión, al
    archivo de parciales; ahora solo lista nombres, y la Fase 9 revisa también ese archivo.
  - La copia previa del cuestionario copiaba `<CONFIG>` entera, con la credencial; ahora copia solo lo que
    compara C14.
  - Fase 1: si la carpeta de Documentos no existe, se dice al recomendar `{{PROYECTOS}}`.
  - Fase 5: texto exacto para pedir al usuario que confirme la línea de estado.
- **Hallazgos de la prueba de instalación de v3.6** (carpeta aislada, Claude Code, retorno en local con
  cuestionario):
  - C14 comparaba toda `<CONFIG>` y nunca podía salir vacío; ahora compara solo lo que instala el kit.
  - C7 tiene ya la URL del esquema en el adaptador de Claude Code (verificada; el esquema no trae
    `autoCompactWindow`) y admite `NO APLICA` si un programa no publica esquema.
  - C11: la regla «permitir siempre» se marca «solo interactivo» si no hay sesión interactiva.
  - Fase 0: el archivo de progreso es la única excepción a «no crees nada».
  - Fase 5: sin sesión interactiva, la línea de estado queda instalada y se pide confirmarla en la
    primera tarea.
  - Fase 6: no se crea una carpeta de Escritorio que no existe; un lanzador ajeno en el PATH se respeta
    si pasa la aceptación (también en el adaptador de Claude Code).

- **`PROBADO.md`**: matriz de dónde se ha probado el kit (sistema, arquitectura, perfil, programa y
  versión, fuente) a partir de los retornos y de las pruebas del mantenedor, con resumen por programa
  y lo que nunca se ha probado. `aportaciones/README.md` lleva ahora la lista de lo que se actualiza al
  aceptar un retorno. Corregido el estado de opencode, que seguía como «sin probar» en su adaptador y en
  los README pese a dos retornos (v2.0.31 en Termux y v2.3.2 en Armbian).

- **Cuestionario de capacidades** (`plantillas/cuestionario-capacidades.md`, Fase 9 punto 2b): 14
  comprobaciones con identificador fijo (C1–C14) que el retorno recorre en la máquina y resume en la
  sección nueva «Capacidades comprobadas», para comparar programas y corregir adaptadores con datos
  reales. Sale del cuestionario hecho a Kilo CLI, con dos correcciones: la prueba de instrucciones
  locales no nombra los archivos ni deja usar herramientas (si los lee, no cuenta), y la restauración
  compara con la copia hecha antes de empezar.

- **M9 Publicar y posicionar en GitHub** (`modulos/09-github.md`): skills `github-repo-nuevo` (de carpeta
  local a repo, con plan y confirmación antes de tocar GitHub) y `github-posicionamiento` (auditoría,
  competencia, descripción/topics/README, lanzamiento y medición, sin estrellas compradas).
- **Revisor determinista** (`plantillas/revisar-repo.sh`): bloquea secretos, datos personales y archivos
  enormes en el índice antes del primer push. Bash 3.2+, sin `mapfile` ni `stat -c`.
- **Adaptador Kilo CLI** (`adaptadores/kilo.md`), desde el primer retorno real (Ubuntu live): términos,
  capacidades y aviso de patrones `allow` demasiado amplios en `permission.bash`. Con un cuestionario
  en la misma máquina (Kilo 7.8.40): `kilo run --format json` como modo no interactivo, `--session`
  para reanudar, `-m`/`--variant`, variables `KILO*`; `kilo run` no pide permiso para lo no permitido,
  así que M4 no se ofrece y las pruebas van en carpeta desechable.
  Segunda tanda: skills en `~/.config/kilo/skills/<n>/SKILL.md` y subagentes en
  `~/.config/kilo/agents/<n>.md` (verificados), Kilo conserva claves y comentarios de `kilo.jsonc`;
  hooks, línea de estado y compactado sin evidencia.
- **Fase 0**: comprueba que la carpeta de `xdg-user-dir` existe (live en un idioma usada en otro),
  detecta `pip`/`venv` ausentes y anota el disco libre (aviso por debajo de 2 GB).
- **Fase 6**: disco libre antes de módulos que descargan (pregunta si quedaría menos de 1 GB); accesos
  directos en la carpeta que muestra el escritorio.
- **M2**: Chromium de Playwright en el venv cuando el gestor de paquetes no puede instalar Chromium
  (Snap en live/contenedores); `pip`/`venv` primero si faltan.
- **M6**: registro de lo añadido en un archivo propio (el programa puede reescribir su configuración y
  borrar claves desconocidas), sin claves inventadas para `bypass`, sin rutas ni usuario fijos.

- **Retornos #6, #7 y #8** (actualizaciones v3.2→v3.4 en Windows 11 gestionado y Ubuntu 26.04, y
  v3.4→v3.5 en Ubuntu 26.04, los tres con Claude Code):
  - `actualizar.md`: detecta perfil y equipo gestionado si el registro no los tiene; las plantillas que
    declara el MANIFIESTO (`ui-*`, `revisar-repo.sh`) no disparan la alarma de «código en el kit»;
    copia por archivo (`.antes-vX.Y`) para actualizaciones pequeñas; reinicio de un servicio del que
    depende la sesión con un proceso desacoplado que comprueba y vuelve atrás solo.
  - Fase 1 y plantilla de instrucciones: «uso de la máquina» dice si la gestiona una organización.
  - `promptinicial.md` y Fase 9: el nombre de host puede llevar el del usuario; en el retorno pasa a
    `<equipo>`.
  - Adaptador Claude Code: la prueba de una skill usa `--allowedTools Skill` y `< /dev/null` (sin la
    herramienta, `-p` solo ve la descripción); en Windows, la app de escritorio y el CLI comparten
    nombre de proceso.
  - M4: escritura atómica con temporal único y prueba concurrente; el token en scripts de salud;
    subagente de construcción en primer plano dentro de una interfaz; pruebas con puerto y datos
    fijados en cada orden. Plantillas: a ≤760 px, botón `#btn-lateral` que abre la barra lateral como
    cajón, botón de enviar sin recortar y panel derecho con fondo (comprobado con capturas a 360,
    1000 y 1300 px).
  - Lo aplicado sale de lo que consta en los informes; aquí solo se ha reproducido la prueba de skills
    en `claude -p` y el arreglo de las plantillas.

## v3.5

Origen: los informes de retorno de las propuestas #3 (actualización v3.4 en Android/Termux) y #5
(instalación v3.4 en Armbian), ambos con opencode v2. Lo aplicado es lo que consta en esos informes;
no se ha reproducido en una máquina propia.

- **Adaptador opencode** (`adaptadores/opencode.md`): `opencode run --format json` confirmado como modo no
  interactivo (v2.3.2); `permissions` de los agentes es una lista `{ action, resource, effect }` y se
  comprueba con `opencode debug agents`.
- **Ejecutable estable** (`fases/06-modulos.md`): si el CLI ya es nativo y está en una ruta fija, no hace
  falta lanzador.
- **Perfil `terminal`** (`plantillas/instrucciones.md`): si la búsqueda integrada falla (ripgrep en
  Android/arm64), usar `grep`/`find` de la shell.
- **Actualizar** (`actualizar.md`): `releases/latest` solo cae a `/tags` si da 404.
- **Identificador de equipo** (`promptinicial.md`, `fases/00-detectar.md`, `actualizar.md`): el registro de
  instalación lleva el equipo; si no coincide con la máquina, es de otro equipo y se pregunta antes de seguir.

## v3.4

Origen: la prueba de M4 desde cero (2026-11-19): salió una página con 61 líneas de CSS, sin selector
de modelo, panel de agentes ni ajustes, y el contexto de una instalación real (sesión larga) lo empeora.

- **Interfaz** (`modulos/04-interfaz.md`): el aspecto deja de ser un mínimo escrito y pasa a copiarse de
  `plantillas/ui-esqueleto.html` y `plantillas/ui-estilo.css` (los `id` son el contrato). La construcción
  en sesión o subagente dedicado pasa de consejo a obligatoria, con informe por función (hecha / parcial /
  no hecha) como puerta de salida. Criterios nuevos: aspecto, modelo, agentes y ajustes.

## v3.3

Origen: la incidencia #1 (opencode v2 en Termux) y el informe de retorno de la propuesta #2
(Windows con Claude Code), más las quejas sobre la interfaz de una instalación nueva.

- **Perfiles de plataforma** (`fases/00-detectar.md`, `fases/06-modulos.md`, `fases/03-instrucciones.md`,
  `plantillas/instrucciones.md`, línea «Para:» de cada módulo): la Fase 0 fija un perfil (`linux`,
  `macos`, `windows`, `terminal`) y detecta si el equipo está gestionado por una organización. La Fase 6
  solo ofrece los módulos de ese perfil y dice por qué omite los demás. La plantilla marca con
  `<!-- perfiles: … -->` las reglas que solo valen en algunos (servicios y autoarranque, origen de las
  herramientas, máquinas virtuales, elevación) y la Fase 3 deja solo los del perfil detectado.
- **Windows** (`fases/05-ajustes.md`, `adaptadores/claude-code.md`, `modulos/02-navegador.md`,
  `modulos/01-elevacion-seguridad.md`): scripts `.ps1` con BOM UTF-8 y salida UTF-8 en sus pruebas;
  `MSYS_NO_PATHCONV=1` para `claude -p /autocompact` en Git Bash; lanzador `navegador.cmd` y comillas
  simples en el JS de `evaluar` con PowerShell 5.1; elevación con UAC en un solo script.
- **Equipos gestionados** (`modulos/05-auditoria.md`): lo corporativo se inventaría pero no se toca;
  lo que requiere administrador va en un solo script con log y marca de fin.
- **Permisos propios** (`fases/05-ajustes.md`, `plantillas/instrucciones.md`, adaptador de Claude Code):
  el asistente no escribe reglas `allow` para sí mismo; las propone y el usuario las añade.
- **Agentes avanzados** (`modulos/08-agentes-avanzados.md`, adaptador de Claude Code): si el programa no
  deja a un subagente escribir en `<CONFIG>`, escribe en una carpeta de preparación y el hilo principal
  la copia; lo creado se prueba en una sesión nueva.
- **Interfaz** (`modulos/04-interfaz.md`): conversaciones en paralelo (cambiar de conversación no para la
  anterior; turnos por conversación, cola con tope según la RAM, permisos en segundo plano en cola);
  aspecto mínimo exigible; selector de modelo, lista de agentes y panel de ajustes; el veto de archivos
  vale también para las herramientas del CLI; el árbol parte de `{{PROYECTOS}}`; el botón del kit
  explica qué instala antes de lanzarlo.
- **opencode v2** (`adaptadores/opencode.md`): compactado con `compaction.keep.tokens` y
  `compaction.buffer` (verificado en la documentación oficial), equivalencias desde v1, perfil
  `terminal` (Termux). El pie de estado por plugin queda «sin verificar». La Fase 5 explica cómo
  traducir el umbral de 150 000 tokens a un margen. El adaptador sigue sin probar con el kit.
- **Retorno** (`fases/09-retorno.md`, `plantillas/retorno.md`, `aportaciones/README.md`): si se envía
  como incidencia, el cuerpo es el informe entero. Nuevo punto 3, **recetas para compartir**: el usuario
  elige qué recetas o diagnósticos de infraestructura adjuntar; se reescriben con la nueva
  `plantillas/receta-aportada.md`, se anonimizan y van en `aportaciones/recetas/`. En el repositorio
  son material de estudio: nada se incorpora sin reproducirlo y reescribirlo.
- Plantilla: marca `v3.3`.

## v3.2

- **Informe de retorno** (`fases/09-retorno.md`, `plantillas/retorno.md`, nuevos): al terminar una
  instalación o una actualización se ofrece crear un `.md` con el sistema (SO, máquina, asistente,
  modelos), el estado de cada fase y módulo, los problemas que el kit no tenía previstos con el cambio
  propuesto y, al actualizar, lo aplicado y lo no aplicado y lo que el sistema tiene que podría servir al
  kit. Se anonimiza, el usuario lo revisa entero y puede enviarlo como propuesta (pull request) a
  `aportaciones/`, o como incidencia si no usa `gh`.
- `actualizar.md`: paso 7, ofrece el informe de retorno.
- `promptinicial.md`: fase 9 en la tabla; `fases/08-informe.md` remite a ella. Plantilla: marca `v3.2`.

## v3.1

- **Interfaces heredadas de v2.x** (`modulos/04-interfaz.md`, `fases/00-detectar.md`): al pasar a la v3,
  el aviso del kit de una interfaz v2.x seguía mirando el servidor antiguo y el botón «update disponible»
  llevaba a él. Ahora la Fase 0 marca esos canales como «a adaptar» y M4 dice cómo: aviso del kit contra
  el repositorio y autoactualización por servidor desactivada (salvo que el usuario publique en él).
  Quien ya instaló la v3.0 sobre una v2.x: «busca actualizaciones del kit» y aplica M4.
- **Plantilla**: solo cambia la marca a `v3.1`.

## v3.0

**Cambio de formato.** El kit deja de ser un único prompt con código de referencia adjunto y pasa a ser un
conjunto de especificaciones en Markdown, un archivo por apartado, que empieza por `promptinicial.md`.
**No lleva código**: cada instalación escribe el suyo, adaptado a su máquina, y lo que debe coincidir es
el comportamiento que piden los criterios de aceptación.

- **Distribución por GitHub**: las actualizaciones se buscan en las etiquetas publicadas del repositorio
  (`actualizar.md`, instalado como skill `actualizar`), no en un servidor local.
- **`MANIFIESTO.md`** con una versión por apartado: una actualización solo revisa lo que ha cambiado.
- **Universal, con adaptadores**: las fases y módulos hablan de capacidades y términos (`<CONFIG>`,
  `<INSTRUCCIONES>`, `<AJUSTES>`…), y `adaptadores/` los traduce para cada asistente de terminal. Claude
  Code es el recomendado y el único probado; Codex CLI, Gemini CLI y opencode tienen adaptador sin probar,
  y cualquier otro usa el adaptador genérico. Cada capacidad que falta tiene un plan B visible.
- **Renombrados**: `fases/03-claude-md.md` → `fases/03-instrucciones.md`, `fases/05-settings.md` →
  `fases/05-ajustes.md`, `plantillas/CLAUDE.md` → `plantillas/instrucciones.md`.
- **Progreso persistente** en `<CONFIG>/instalacion-claudio.md`: una instalación cortada se reanuda sin
  repetir preguntas.
- **Criterios de aceptación** en cada fase y módulo; la Fase 7 los repasa contra el manifiesto.
- **Poda de la base**: los subagentes base son `explorador` y `verificador`. `implementador`,
  `arquitecto-agentes` y las skills `orquestar` y `nuevo-agente` pasan al módulo opcional **M8 Agentes
  avanzados**. En instalaciones previas que ya los tengan, se conservan: no se borra nada.
- **Skill `actualizar`** nueva en la base.
- **Interfaz (M4)**: el aviso «kit vX disponible» consulta GitHub.
- **Verificación**: las pruebas de sesión usan el modo no interactivo del asistente (`<NO_INTERACTIVO>`)
  directamente, sin script auxiliar; si no lo tiene, verificación manual.
- **Sustituciones** (para la fusión de la Fase 3): en `<INSTRUCCIONES>`, la tabla de delegación pasa a
  usar niveles (económico/normal/potente) sustituidos por los modelos del adaptador, y a
  listar solo los agentes base, con una línea para los de M8 si está instalado. La sección del kit
  distribuible, si existía, es propia de quien distribuye y se conserva tal cual.

### Desde v2.x

Las instalaciones v2.x traían código copiado de las implementaciones de referencia (línea de estado,
hooks, interfaz, navegador). Es trabajo instalado y se conserva. La v3.0 lo compara con las
especificaciones nuevas y propone solo lo que falte.

Contenido heredado de la serie 2 que sigue vigente (ahora como especificación):
- actualización sin destruir;
- elevación gráfica y red de seguridad del hook;
- navegador automatizable;
- personalidades;
- interfaz con permisos como diálogos y seguridad de loopback;
- auditoría del sistema;
- permisos ampliados;
- guardianes para modelo local;
- línea de estado con compactado temprano y `opusplan` (v2.8).
