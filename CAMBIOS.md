# CAMBIOS

## v4.5

- `actualizar.md`: la lista de plantillas de código permitidas incluye `comprobar-salud.py` y `aviso-delegacion.py`.
- Los archivos de la v4.4 quedaron marcados como ejecutables; se publican sin ese permiso.

- **M13, respuestas y tope de sobres**: una `respuesta` solo se acepta del agente al que se pidió, con el `flujo`
  del pedido y una vez (si no, 409 y no abre turno). Cupos separados por IP y minuto (30 pedidos, 30 «parar», 30
  inválidos o repetidos; la respuesta esperada no tiene cupo); la respuesta y el «parar» se reintentan ante 429, con
  error visible si no entran; un pedido sin respuesta avisa a la hora (sin abrir turno), acepta la respuesta tardía
  hasta 24 h y entonces manda «parar»; «Parar» cierra los pendientes del flujo y muestra el fallo si el vecino no
  contesta. El sobre se recorta para caber en 64 KB (UTF-8). Los sobres que rompen la validación dan 400 y gastan cupo. Si el puerto de
  otro protocolo coincide con el de descubrimiento, se abre un solo socket (con dos, cada difusión se procesa dos veces).
- Interfaz (M4, `plantillas/ui-estilo.css`): los campos numéricos de Ajustes («Se considera larga a partir de» y
  «contexto ocupado al (%)») llevan el mismo estilo que el resto.

## v4.4

- **El kit ya no trae recetas**: se retiran las recetas base, la opción de adjuntar recetas al informe de
  retorno y «recetas» como tipo exportable en los paquetes de memoria (M4 y M10). Las reglas que enlazaban
  a una receta conservan lo esencial en una frase. Las instalaciones existentes no reciben recetas ni se
  les vuelven a proponer, y las que el usuario ya tiene no se tocan. La memoria propia del usuario
  (`memoria/recetas/`, tipo `receta` del grafo) sigue igual.
- **M12 y M13 en perfil `terminal`, sin interfaz** (#13): M12 como puente propio entre el bot y el CLI, con permisos
  por botones; M13 como servidor propio (loopback salvo opción de red). M13 documenta ahora el formato del protocolo
  nativo. Sin interfaz, la red local exige un secreto compartido, los turnos con contenido de otro agente corren
  aislados de los ajustes del usuario y ningún encargo sale sin permiso. Probado solo en Linux; sin verificar en Termux
  ni entre dos equipos reales.
- **Interfaz** (M4, `plantillas/ui-js/corte.js` y `app.js`): en una conversación larga (≥100 turnos o contexto ≥60 %),
  un encargo nuevo abre solo otra conversación; la decisión la toma un modelo barato y ante la duda se sigue en la
  misma. Aviso con «Seguir en la anterior». Se puede desactivar en Ajustes.
- **Interfaz** (M4, `plantillas/ui-js/continuar.js`): tras un límite de uso o un corte de red el encargo sigue solo
  (programado en el servidor, visible y cancelable, con tope) y la ventana de contraseña de `sudo` avisa en la
  interfaz, con botón de reintentar si caduca.
- **Interfaz** (M4, `plantillas/ui-js/app.js`): ⏹ mata también los procesos que cuelgan del CLI; «Planificar y
  ejecutar» ya no abre un plan ante «si», «ok continua» o un aviso de agente; la aprobación del plan no se pierde si se
  corta el canal, y la conexión perdida se reintenta.
- **M16 Autocontinuar en el CLI (módulo nuevo)**: `/autosec [N|off]`, acepta el paso recomendado sin intervención.

- Interfaz: al preparar el kit, cada fallo (`kit.json`, descarga, zip o disco) explica la causa en el aviso, en vez de
  un «500» sin texto.
- **Interfaz, «Planificar y ejecutar»** (M4): sin plan aprobado no se lanza ningún turno automático en modo de
  ejecución; con la lista de herramientas limitada se añade `ExitPlanMode`; el gasto por modelo ya no suma
  acumulados; un plan autoaprobado no avisa de permiso pendiente; `ExitPlanMode` sin texto muestra un aviso y espera.
- Interfaz: en el cajón lateral (≤1180 px) los paneles ya no se aplastan; el cajón se desplaza.
- Interfaz, panel «Agentes» (M13): el resumen de la cabecera ya no se recorta; muestra una luz y un número de
  trabajando y de disponibles (el texto completo sigue al pasar el ratón y para lectores de pantalla).

- **Agentes de revisión y diagnóstico** (M8, `plantillas/agentes/`): `revisor-codigo` (normal) revisa el diff de un
  cambio con lógica, datos o seguridad; `depurador` (potente) busca la causa de un fallo no obvio. Reglas: quien
  construye no se aprueba; un «hecho» sin evidencia se devuelve; ante causa no obvia o segundo intento, `depurador`,
  y tras 3 ciclos con el mismo defecto se consulta al usuario.
- **Interfaz: la conversación nueva usa el modelo por defecto.** Antes heredaba el de la conversación abierta. Los
  modos guiados lanzados desde una conversación vacía conservan el que se haya elegido (M4, `plantillas/ui-js/app.js`).
- **Delegar pasa a ser lo normal.** La regla «delega solo lo voluminoso» hacía que el hilo principal lo hiciera
  casi todo. Ahora se delegan por defecto el barrido, el cambio y la prueba; el hilo hace las preguntas y lo que
  se resuelve en 1-2 pasos. Coordina el modelo normal; el potente planifica antes solo si hay algo que decidir (instrucciones y M8,
  `orquestar`, con las mediciones).
- **Aviso de delegación** (M8, `plantillas/aviso-delegacion.py`): hook que avisa una vez por petición si el hilo
  acumula lecturas sin delegar. No bloquea. Prueba: `update/pruebas/prueba_aviso_delegacion.py <script>`.
- **Dos agentes que miran** (M8, `plantillas/agentes/`): `revisor-visual` (económico) mira capturas ya hechas y
  devuelve sospechas; `control-calidad` (normal) evalúa el producto entero antes de entregar o publicar, con
  veredicto. Regla nueva: para ver algo, `revisor-visual`; el hilo principal no abre imágenes.
- **Prompt de planificación** (M4): el plan pregunta antes lo que cambie el diseño, justifica las decisiones, da rutas,
  dependencias y riesgos, y no añade mejoras no pedidas.
- **Interfaz: «Planificar y ejecutar»** (M4 y sus plantillas): el modelo potente planifica en solo lectura, el plan
  sale como tarjeta y el modelo normal lo ejecuta con subagentes en el mismo turno. Ajuste para esperar la
  aprobación, y coste por modelo al pasar el ratón. Prueba: `e2e_opusplan.py`.
- **Interfaz: modelo de cada agente** junto a su nombre (panel, catálogo y actividad del chat; evento
  `modelo_sub` y campo `modelo`).
- **Interfaz: cuatro fallos corregidos**: un modo o personalidad desconocido ya no se guarda en la
  conversación; el zip del kit con entrada `./` se rechaza sin dejar restos; sin `systemd-run` la
  actualización informa del motivo; en pantalla estrecha el botón de ir al final ya no tapa la tarjeta de plan.
- **Canal de mensajería** (M12): los permisos que se aprueban solos (`automatico: true`) no generan aviso; el módulo
  añade el criterio de aceptación.

## v4.3

- **Lo instalado se prueba, ahora y dos días después.** Varias instalaciones incorporaban las novedades sin
  probarlas (p. ej. un grafo de memoria creado que no sincronizaba, y nadie lo notó en días). Ahora:
  - Cada módulo tiene una sección **«Comprobación rápida»**: órdenes de solo lectura, de segundos, con
    código 0 = OK, 3 = AVISO y otro = FALLA (M5 no tiene). M10 gana el subcomando `memoria-grafo salud`.
  - Nuevo `plantillas/comprobar-salud.py` (solo biblioteca estándar), en `<CONFIG>/salud/` con
    `comprobaciones.json`: `ejecutar`, `programar --dias 2`, `si-toca` y `estado`; deja `historial.jsonl`.
  - **Revisión aplazada**: la Fase 5 registra `si-toca` en el hook de inicio de sesión (plan B: una línea
    en `<INSTRUCCIONES>`). Al vencer, ejecuta las comprobaciones y le cuenta el resultado al asistente; con
    una FALLA avisa en cada sesión hasta que se arregle.
  - Fase 7, punto 7, y `actualizar.md` (3c.4, 4.4, 4b nuevo, 7): una tabla de evidencias (criterio · orden ·
    salida · VERIFICADO / FALLA / no verificable aquí). Una FALLA se arregla, se deshace o el usuario la
    acepta expresamente.
  - Retorno (Fase 9 y plantilla): columna de verificación obligatoria, «instalado» a secas no vale, y un
    campo «Revisión aplazada»; si falla después, retorno complementario.
  - Adaptadores: capacidad «Hook de inicio de sesión» (Claude Code: `hooks.SessionStart`).
  - Prueba: `update/pruebas/prueba_comprobar_salud.py <kit>`.
- **Instrucciones más cortas**: las reglas largas quedan resumidas.
- **Fase 9: «Funciones propias» en el retorno**. Los retornos decían «fusionado (personalizado), se conserva lo
  propio, más completo» sin contar qué: funciones útiles añadidas por los usuarios (p. ej. cambiar de cuenta desde la
  interfaz) no llegaban al kit. Ahora:
  - Punto 2c obligatorio al actualizar. El inventario determinista `plantillas/inventario-divergencias.py` (nuevo)
    compara lo instalado con el kit recién descargado: rutas de API, controles con su etiqueta, claves de ajustes
    sin valores, archivos y agentes, skills y hooks.
  - Se suman `<CONFIG>/kit/mejoras-locales.md`, una regla nueva en `plantillas/instrucciones.md`, y una pregunta
    directa al usuario.
  - Sección «Funciones propias» en `plantillas/retorno.md`.
  - Funciones adjuntables con `plantillas/funcion-aportada.md` (punto 3b, `aportaciones/funciones/`).
  - `aportaciones/README.md` devuelve para completar un «fusionado (personalizado)» sin funciones.
  - Paso 7 de `actualizar.md` actualizado.
  - Prueba: `update/pruebas/prueba_inventario_divergencias.py`.
- **M4/M15: fallos de pantalla estrecha y casos límite** (hallazgos del retrofit, en claudio-ui y plantillas): cajón
  de conversaciones por debajo de 760 px y fondo del panel derecho; cabecera a 380 px sin reducir el título; avatar
  que no se aplasta; `/api/limites` sin 500 y error claro al enviar con la raíz inexistente; listado robusto a JSON
  ilegible y a `actualizada` vacía; modelo externo desaparecido visible como «(ya no está)» y con error del servidor,
  sin caer al modelo por defecto. Prueba `claudio-ui/pruebas/e2e_fallos_retrofit.py`.
- **`actualizar.md`, paso 6b: contratos entre módulos.** Tras aplicar, se comprueban los contratos cuyo otro lado
  vive en otro módulo o se generó al instalar y no viaja en el kit:
  - M4↔M10: `postMessage({grafo:"abrir"|"cerrar"})` de la página del grafo contra `ev.data.grafo` en `app.js`;
  - M4↔M13: las rutas `/api/red/*` del front existen en el backend;
  - M14↔M10: las columnas que lee el fondo de estado existen en `nodes` y `edges`;
  - M15 en la lista de la autoactualización de M4.

  Cada uno con su orden de comprobación. Un contrato nuevo se añade a la lista en la versión que lo crea. El prompt
  «Actualizar el kit» de la interfaz remite a este paso. (Origen: una actualización a 4.2 cambió el protocolo de la
  miniatura en `app.js` y dejó el grafo instalado con el viejo.)
- **M15 Modelos externos (módulo nuevo)**: aportado desde otra instalación y reimplementado.
  - En la vista Modelos se dan de alta servidores compatibles con la API de Anthropic, como `llama-server`, vLLM,
    un proxy u otro equipo de la red. Tras «Probar», sus modelos salen en el selector como uno más.
  - La conversación que elige uno lanza el CLI contra ese servidor y conserva instrucciones, skills, hooks y
    memoria. Elegir un modelo de Claude vuelve al de siempre.
  - La clave no pasa por la interfaz: se guarda solo el nombre de la variable, y su valor va en el entorno del
    servicio o en un `.env` con permisos 600.
  - «Probar» detecta si la clave va en `Authorization: Bearer` o en `x-api-key`, y avisa si el servidor no habla
    la API de Anthropic.
  - Remote Control no está disponible con un modelo externo (409).
  - M7 pasa a depender de M15 para apuntar el CLI a un servidor propio, y se queda con las muletas de modelo
    pequeño.
  - `plantillas/ui-api.md`: filas 61–63, y las filas 5 y 13 explican lo que cambia. El total pasa a 63: decía
    59 y ya estaba desfasado, porque la fila 60 ya existía.
  - Prueba: `claudio-ui/pruebas/e2e_modelos_externos.py`, con un servidor falso de la API
    (`pruebas/anthropic_falso.py`). MANIFIESTO: M15 entra en 4.3.

- **Tarjetas de archivo para lo que crea una orden de shell (M4)**: aportado desde otra instalación, donde solo salían
  tarjetas para Write/Edit. La interfaz del kit ya lo hacía (compara las carpetas vigiladas antes y después del
  turno); ahora M4 lo exige de forma explícita y explica por qué no basta con mirar la herramienta.
  - Prueba nueva: `claudio-ui/pruebas/e2e_archivos_bash.py`, con un control negativo que debe fallar.
  - El CLI falso de pruebas sabe ejecutar una orden que escribe archivos (`BASH_CREA:<ruta>`).
- **Autocontinuar (M4)**: aportado desde otra instalación y reimplementado.
  - Botón ↻ junto a Enviar: marcado, la sugerencia de la siguiente acción se envía sola tras 3 s de cuenta atrás.
  - Escribir, desmarcar o cambiar de conversación lo cancela; tras 10 envíos seguidos sin intervención se
    desmarca solo y avisa. Desmarcado por defecto; el navegador recuerda la elección.
  - `claudio-ui` incorpora también la sugerencia de la siguiente acción, que M4 ya pedía y le faltaba (la ayuda
    de atajos ya anunciaba «Tab: aceptar la sugerencia»): `--prompt-suggestions`, ajuste «Sugerir la siguiente
    acción» y Tab/→ para aceptarla.
  - Prueba: `claudio-ui/pruebas/e2e_autocontinuar.py`.

- **Buscador de conversaciones por contenido (M4)**: aportado desde otra instalación y reimplementado.
  - La lupa de la lista (o Alt+B) abre un buscador que filtra los títulos al instante y busca también dentro de
    los mensajes (`GET /api/buscar?q=`, leído en un hilo aparte para no frenar la interfaz).
  - Cada resultado enseña un trozo del mensaje con la palabra resaltada; Intro abre el primero y Esc cierra.
  - Una conversación con el archivo dañado se salta en la búsqueda en vez de dar error.
  - Prueba: `claudio-ui/pruebas/e2e_buscador.py`.

- **Atajos de teclado (M4)**: aportado desde otra instalación y reimplementado.
  - Alt+N (nueva), Alt+↑/↓ (conversación anterior/siguiente), Alt+1…6 (vistas), Alt+M (cuadro de mensaje),
    Alt+D (detener) y Alt+A o «?» para una ayuda con todos los atajos. Van por tecla física, así que funcionan
    igual con cualquier distribución de teclado.
  - Prueba: `claudio-ui/pruebas/e2e_atajos.py`.

- **Vista de actividad desplegable (M4)**: aportado desde otra instalación y reimplementado.
  - Cada acción muestra el icono de su tipo, su duración y ✓ o ⚠, y se despliega por separado (también con
    teclado). Los errores enseñan su primera línea sin desplegar.
  - El resumen dice qué se está haciendo ahora, el tiempo total al terminar y cuántas acciones fallaron.
  - Prueba: `claudio-ui/pruebas/e2e_actividad.py`.

- **Tamaño de letra (M4)**: aportado desde otra instalación y reimplementado.
  - Selector en Ajustes (pequeño, normal, grande, muy grande) que se aplica al momento y se recuerda en cada navegador
    (el móvil y el PC tienen el suyo); no pasa por el servidor ni necesita Guardar.
  - Todos los tamaños de letra del CSS, el panel de agentes y las gráficas siguen la variable `--escala-letra`.
  - El resumen del panel de agentes se recorta con puntos suspensivos (y lo muestra al pasar el ratón) en vez de
    empujar los botones fuera de la columna.
  - Prueba: `claudio-ui/pruebas/e2e_letra.py`.

- **Interfaz en pantallas estrechas y táctiles (M4)**: aportado desde otra instalación y reimplementado.
  - Cuadro de mensaje por contenedor: con la columna del chat estrecha (móvil o escritorio con paneles), el texto ocupa
    la fila y adjuntar, modelo y enviar van debajo; los botones no se aplastan.
  - Tablas del chat con desplazamiento propio, botón de copiar visible en táctil, avisos que no tapan el cuadro,
    saludo de bienvenida en columna, controles de Sesiones que saltan de línea con sombra de desplazamiento, y el
    error del mini-grafo legible sobre su fondo oscuro.
  - Gráficas: `destacados` en forma corta (etiquetas o posiciones, como ya decía el contrato), leyenda debajo en lienzos
    estrechos y eje Y sin decimales con datos enteros.
  - Límites: la fila de la sesión no desaparece cuando `/usage` no la trae; muestra «sin dato» y el motivo.
  - Prueba: `claudio-ui/pruebas/e2e_estrecho.py` (360, 820 y 1300 px).

- **Memoria entre instalaciones (M10 + M4)**: cada instalación crece a su manera; ahora su conocimiento se
  lleva a otra en un paquete `.zip` (`memoria-paquete/1`).
  - CLI: `memoria-grafo exportar` (bloquea notas con credenciales, avisa de datos de la máquina, la base no
    viaja) e `importar` (plan sin escribir; `--aplicar` con copia previa del vault en un lote, notas nuevas
    marcadas con su origen en `INDICE.md`, solución curada restaurada; `--cerrar`).
  - Lo que choca con una nota local (`distinta`, `parecida`) no se pisa: lo fusiona el asistente sobre la
    nota local sin perder nada, marcando lo que es de cada instalación.
  - Interfaz: bloque en Ajustes, endpoints 56–59 de `ui-api.md` y modo `fusionar_memoria`.
  - Plantillas `ui-esqueleto.html`, `ui-js/` y `ui-api.md` pasan a 4.3. La captura `ui-referencia/ui-ajustes.png`
    aún no lleva el bloque nuevo: regenerarla antes de publicar.
  - Transporte por red (M13): pendiente, con el mismo formato.

- **Retorno #15** (los 9 puntos cotejados con la v4.2; todos recogidos):
  - **M10: nombres de columna fijados** (`fuente_md`, `ultimo_uso_en`, `uso_count`, `from_id`, `to_id`,
    `relacion`, `tags.node_id`…). El esquema hablaba de «fuente, uso, origen, destino», y la plantilla de M14,
    que lee la base directamente, fallaba con `no such column`. Una instalación con otros nombres regenera el índice.
  - **Plantilla del fondo (M14)**:
    - `datos.py` comprueba las columnas y, si faltan, da un error que nombra las que hay; `fuente_md` se resuelve
      contra la carpeta padre del vault, no contra `~/.claude`.
    - `--activar` y `--desactivar` en `fondo_estado.py` guardan y restauran `picture-uri`, `picture-uri-dark` y
      `picture-options`. No pisan una copia previa, retiran el manifiesto y fallan de forma visible en lugar de
      adivinar.
    - Nueva clave obligatoria `excluir_proyectos` (patrones fnmatch).
    - Los tipos de nota no previstos (p. ej. `modulo`) reciben un color estable y aparecen en la leyenda.
    - El módulo y el README están al día y hay criterios nuevos.
  - **M7**:
    - Plantilla de chat que acepte mensajes de sistema a mitad de conversación (`--chat-template-file`).
    - Backend de aceleración del repositorio (Vulkan) con `-ngl 99`, y `-np 2`.
    - Descarga del modelo reanudable, con comprobación de tamaño y sha256 (`lfs.oid`).
    - Dos reglas deterministas en el planificador: todo archivo con ruta queda comprobado, y una duración pedida
      obliga a `duracion_media`.
    - Aviso de que con un 2B el criterio de varios pasos puede no cumplirse; en ese caso el turno acaba en
      `error`, nunca como hecho.
  - **M4**:
    - Al actualizar sobre un JS propio, se compara función a función y se porta, sin sustituir.
    - Criterio de la sugerencia: usar un encargo con un siguiente paso evidente y esperar por selector, porque la
      CSP impide `wait_for_function`.
  - **`actualizar.md`**:
    - `plantillas/fondo-estado/` entra en la lista de plantillas de código declaradas; antes, una actualización
      se habría parado al encontrar sus `.py`.
    - La misma regla de portar en vez de sustituir.
  - MANIFIESTO v4.3: suben a 4.3 M4, M7, M10, M14, la plantilla del fondo y `actualizar.md`.

- **Arreglos de sistema de una instalación en USB** (retorno local, no por PR; Ubuntu/Xubuntu 24.04):
  - **M5, inventario**: diagnóstico sin root del hardware sin driver (PCI y USB), de los adaptadores en modo
    «CD de drivers» que necesitan `usb-modeswitch` y del firmware que falta. Reproducido en un equipo de
    sobremesa (sin hallazgos de USB ahí); el caso del adaptador Wi-Fi en modo CD solo se ha visto en el equipo
    de origen.
  - **M5, aplicación**: kernel más nuevo (HWE) sin recomendados y con el anterior conservado (aquí solo
    simulado: 9 paquetes); y unidades tempranas de systemd con `DefaultDependencies=no`. El ciclo de orden
    se reproduce con `systemd-analyze verify` en una unidad de prueba (2 líneas «cycle» → 0).
  - **Fase 6**: `~/.config/environment.d/999-local-bin.conf` para servicios de usuario. Reproducido con el
    generador de systemd: con prefijo `10-` el PATH no lleva `~/.local/bin`; con `999-`, sí.
  - MANIFIESTO: M5 y Fase 6 suben a 4.3.

## v4.2

- **Interfaz (M4): sugerencia de siguiente acción, cajón móvil y capturas**: sugerencia sombreada en el campo de entrada
  (`--prompt-suggestions true`, evento WS `sugerencia`, ajuste `sugerencias`; Tab/→ la acepta, nunca se envía sola);
  la plantilla `ui-js/app.js` gana manejador del cajón lateral móvil y el CSS móvil se reordena; nueva captura
  `ui-referencia/ui-sugerencia.png` y capturas regeneradas.
- **Plantillas de código + capturas de referencia para la interfaz (M4) y el fondo (M14)** (queja de los
  betatesters: lo que se generaba era «muy básico» frente a la interfaz y el fondo de referencia; el CSS/HTML
  ya era casi igual, lo que faltaba era el JS y el pintor, que se reescribían desde la prosa):
  - `plantillas/ui-js/` (app.js, acceso, agentes, canal, panel-agentes, iconos, logo + README con las
    librerías de `vendor/`), `plantillas/ui-api.md` (contrato de API: rutas, respuestas, eventos del
    WebSocket, obligatorio/por módulo) y `plantillas/ui-referencia/` (capturas con datos de demostración).
    `ui-esqueleto.html` y `ui-estilo.css` sincronizados con la interfaz de referencia (`.aviso-turno`, panel de
    subskills).
  - `plantillas/fondo-estado/` (pintar.py, datos.py, fondo_estado.py, config.ejemplo.json, README y captura de
    referencia). Fuentes activables por `fuentes` en la configuración; el nombre del asistente sale de la
    configuración.
  - M4 y M14: se parte de la plantilla (no se reescribe) y nuevo criterio de aceptación «comparación con la
    referencia» comprobado con el navegador automatizado; M4 añade el criterio «contrato de API».
  - Excepción explícita a «Sin código» (v3.0): igual que `ui-esqueleto.html` y `revisar-repo.sh`, son datos
    que el instalador copia y adapta, nunca se ejecutan desde la descarga.
- **Propuestas de los retornos #12, #13 y #14** (cotejadas con los módulos de la v4.1; lo ya recogido no se repite):
  - M13: número del puerto de descubrimiento (8765, para oír a las 3.7); la respuesta al `sondeo` va también por
    difusión (`SO_REUSEPORT` en Linux); `hola` por unicast a las semillas; `saltos` inicial 1; límite de anuncios
    también por `id` y sin destinos de difusión duplicados; `POST /api/agente` fuera de la comprobación de `Origin`;
    variable solo de pruebas con los puertos a los que difundir; respuesta del vecino como turno nuevo.
  - M10: regla `allow` `Bash(memoria-grafo:*)` propuesta al instalar y condición del criterio; `revisar` acepta
    `**Síntoma:**` y viñeta.
  - M4: el endpoint de archivos sirve Escritorio/Documentos/Descargas; token de pruebas desde el `<meta>`.
  - M11: CSP del WebSocket por petición; criterio y token de pruebas.
  - `actualizar.md`: subagentes en primer plano desde la interfaz (5b); «retorno pendiente» (paso 7).
  - `fases/09-retorno.md`: ruta con `gh` pero sin `git` (2b).
  - **No llevado a la spec**: variante `terminal` de M12/M13 (Telegram y red de agentes sin M4, #13) y panel de
    servicios en la app móvil: sin entorno para probarlos aquí; queda como propuesta pendiente de decidir alcance.

- **`actualizar.md`: auditoría del estado completo (apartado 3c)**. El apartado 3b solo cubría módulos
  opcionales; las fases obligatorias (instrucciones, agentes, skills, ajustes, hooks) seguían comparándose
  solo por versión, así que un cambio saltado o rechazado antes, o algo que nunca se incorporó con la marca
  al día, no volvía a aparecer. Ahora, siempre, se compara lo instalado con el kit entero (reglas de la
  plantilla, agentes/skills esperados, ajustes y hooks, criterios de la Fase 7), con estados
  `al día`/`falta`/`difiere`/`personalizado`/`rechazado <fecha>`/`falla` y registro de rechazos
  ampliado a reglas, agentes y ajustes.

- **M12: configuración del canal desde Ajustes**. La spec decía «Ajustes» pero no exigía pantalla, y la
  implementación de referencia solo tenía la API: el token y los dispositivos autorizados se ponían a mano.
  Ahora el módulo exige el apartado en la interfaz (token, dispositivos autorizados, intentos con
  Autorizar/Rechazar/Desautorizar, prueba) y criterios de aceptación recorridos en un navegador real.

- **`actualizar.md`: catálogo de módulos no instalados (apartado 3b)**. Antes, una actualización solo
  revisaba los apartados que subían de versión o eran nuevos, así que un módulo disponible desde hacía
  versiones y nunca instalado no se volvía a ofrecer. Ahora, haya o no versión nueva, se lista todo lo
  del manifiesto que falta, filtrado por perfil y dependencias, ordenado por señales de uso reales
  y con memoria de lo rechazado (`rechazado <fecha>`) para no insistir.

## v4.1

- **M14 corregido**: el modo por defecto lee las fuentes y repinta solo cada ~10 min, sin consultar nada
  entre medias (así funciona la implementación de origen); repintar al cambiar la huella es el ajuste
  opcional `repintar_al_cambiar`. La v4.0 decía «por huella o cada ~10 min» y lo exigía en los criterios.
- **README** (inglés y español): `git clone --branch v4.1`.

## v4.0

Cierra la serie en la que el asistente deja de vivir solo en un equipo: grafo
de memoria (M10), acceso desde la red local (M11), canal de mensajería (M12) y red de agentes (M13),
añadidos en v3.7 y corregidos en v3.8 tras probarlos en una red real; ahora, fondo vivo con su estado (M14).

- **M14 nuevo: fondo vivo con el estado del asistente** (sesiones del CLI, agentes de M4/M13, proyectos con
  `ESTADO.md`, grafo de M10, CPU, RAM, GPU, discos y servicios). Imagen fija por defecto, repintada por
  huella o cada ~10 min, porque animar costó ~65 % de un núcleo al escritorio frente a ~0,1 % en fijo;
  animación opcional. Recoge las trampas de la implementación de origen: GNOME solo relee si cambia la
  URI, fotogramas en memoria temporal, grafo con posiciones guardadas, degradado a 1/4 de resolución,
  coordenadas enteras en Pillow, servicio con techo de memoria y CPU, y retirar el manifiesto de la
  extensión al volver.
- **README** (inglés y español): `git clone --branch v4.0` (decía v3.4), módulos M1-M14 (decía M1-M9) y
  lista completa de módulos opcionales.

## v3.8

- **M13 corregido tras una cadena real entre tres agentes en la LAN** (este kit, otra instalación y un
  agente de otra implementación): el descubrimiento UDP va en un puerto común con `SO_REUSEADDR`/
  `SO_REUSEPORT`, no en el HTTP (con él no caben dos copias en un equipo, y el criterio lo exigía); exige
  M11 activado; las llamadas desde una conversación abierta por un pedido heredan `flujo` y `saltos + 1`;
  semilla inversa en `/info`; el error de `para` vuelve como turno de seguimiento; nueva pieza «Otros
  protocolos» (adaptador opcional, conviven, gana el nativo; el otro lado puede no propagar el flujo ni
  enviar una sola vez, así que la red de seguridad es el límite por IP; esperas síncronas en minutos);
  criterio nuevo de cadena.
- **M13, apartado «Agentes» en Ajustes**: catálogo, semillas y botón «Descubrir agentes» (sondeo y `/info`
  inmediatos, nuevos y vueltos, pausa con 429, datos de la red pintados como texto), con su criterio.
- **M13, actividad y panel «Agentes»**: `/info` lleva `ocupado` (sin el campo = actividad desconocida), `GET /api/red/actividad` y panel en la columna lateral con este equipo (conversaciones y subagentes en uso) y la red, cada uno disponible, trabajando o no disponible; con su criterio.
- **M13, «Descubrir» con ventana de escucha**: los agentes de otra implementación pueden no contestar al
  sondeo y aparecer solo en su anuncio (~20 s en la prueba real), así que el botón escucha algo más que el
  anuncio más lento (p. ej. 25 s), informa mientras tanto y una segunda pulsación conserva la foto inicial.
  El panel lateral lleva el mismo botón. Criterios: vecino que solo se anuncia tarde; vecino que solo
  contesta al sondeo encontrado desde el panel.
- **M13, banco de pruebas aislado de la instalación en uso**: puerto de descubrimiento propio y adaptadores
  de otros protocolos apagados (una copia de prueba acabó en el catálogo real); la configuración de prueba
  la crea el script que prepara las copias; criterio «ningún agente ajeno en el catálogo».
- **M11, entrada desde otro equipo**: con `Referrer-Policy: no-referrer` el navegador envía el formulario
  con `Origin: null` y la regla de `Origin` lo rechazaba; la pantalla de entrada lleva `same-origin` y
  `Origin: null` sigue sin aceptarse. Errores y 429 en la misma pantalla. La contraseña solo se cambia desde
  loopback, impuesto en el servidor. Criterios: formulario enviado desde un navegador real; cambio de
  contraseña desde la red → 403.
- **M11 y M12**: secretos en un sistema de archivos sin permisos POSIX (exFAT…) → carpeta de secretos
  aparte o fallo visible al arrancar; `chmod` allí no da error pero no protege.

## v3.7

- **Nuevo módulo M10 — Grafo de memoria** (`modulos/10-memoria-grafo.md`). Índice SQLite generado desde
  el vault (un nodo por nota, `[[enlaces]]` como aristas), `memoria-grafo search` que devuelve solución y
  nota de origen, hook que sincroniza al escribir en el vault y vista en red servida en loopback.
  Probado en uso real: una sesión nueva solo consultaba el grafo con una regla imperativa («lo primero,
  antes de contestar…»); con la redacción descriptiva lo ignoraba.
- **M10: búsqueda y filtro de entrada mejorados.** La búsqueda pliega tildes, casa por raíz o inicio de
  palabra (no por subcadena: `oom` ya no casa con `zoom`), pondera por rareza (IDF), normaliza por longitud
  y admite sinónimos (base + archivo del usuario). Buscar ya no cuenta como uso: lo cuenta el hook al leer
  la nota (`usar`). Nuevo `revisar`: al escribir una nota el hook avisa de posible duplicado, de que falta
  en el índice o, en `errores/`, de secciones Síntoma/Causa/Solución ausentes. Sin nodos `mod/` para
  archivos genéricos (`app.py`, `install.sh`…) ni para módulos de una sola nota; título sin confundir un
  `# comentario` de código con el H1. Matcher del hook: `Write|Edit|Read`. Medido sobre un vault real de
  154 notas con 25 consultas: primer resultado correcto de 18 a 21, entre los tres primeros de 21 a 25.
- **Interfaz (M4): paneles plegables y grafo de memoria.** Personalidades y Proyectos se pliegan (estado
  recordado); debajo, si M10 está instalado, una miniatura del grafo que al pulsarla se abre a pantalla
  completa. Arreglado de paso en la plantilla del grafo: las etiquetas salían desplazadas al mover la cámara.
- **Interfaz: sin tarjetas de trabajo interno.** Ya no se adjunta como tarjeta descargable cada archivo
  que el CLI toca en la carpeta de proyectos (salía una por cada retoque de estado o código); solo lo de
  Escritorio, Documentos y Descargas, y los adjuntos de la interfaz.
- **Del retorno de una actualización 3.4→3.6 (propuesta #11):**
  - **Nuevo M11 — Acceso a la interfaz desde la red local** (`modulos/11-acceso-lan.md`): pantalla de
    entrada propia, cookie firmada, contraseña con PBKDF2, lista de IPs y bloqueadas, límite de intentos y
    registro con acciones. Es la **única excepción** a «escucha solo en loopback»; la regla de la
    plantilla de instrucciones, de M4 y de la skill `puertos` la nombra. Añadido respecto a la propuesta:
    lista de `Host` permitidos (que `Origin` coincida con `Host` no para un *DNS rebinding*) y loopback
    exento solo si coinciden IP y `Host`.
  - **Nuevo M12 — Canal de mensajería** (`modulos/12-canal-mensajeria.md`): bot de Telegram por sondeo
    largo, sin librería, con token en archivo `600`, lista de chats, registro de intentos con
    Autorizar/Rechazar y espera según `retry_after`. Los permisos no se aprueban por el bot.
  - **Nuevo M13 — Red de agentes entre instalaciones** (`modulos/13-red-agentes.md`): identidad, rol con
    revisión por hash, descubrimiento UDP en el puerto de la interfaz con semillas como plan B, sobre
    deduplicado, llamada validada por código y rastro por flujo. Añadido: el sobre solo se acepta de un
    agente activo del catálogo cuya IP coincida, y lo que pide permiso espera en el equipo que lo ejecuta.
  - **Skill `actualizar`**: lleva anotada la versión de `actualizar.md` de la que sale, y `actualizar.md`
    la regenera si sube o si la anotada es menor o falta (antes una skill podía quedarse en un flujo
    antiguo sin que la comparación de manifiestos lo notara).
  - **Adaptador Claude Code**: las verificaciones con `claude -p` gastan cuota; agotada, el criterio queda
    «sin verificar» con la orden exacta para repetirlo, nunca dado por bueno con una comprobación
    estructural.
  - **M4**: la versión instalada del kit se lee de la marca de instalación, no se escribe en el código.
- **De dos retornos de actualización a 3.6 (propuestas #9, Windows 11, y #10, Ubuntu 26.04):**
  - **Perfil `windows`: hooks para todas las shells.** El programa ejecuta también con la herramienta
    PowerShell; un hook registrado solo para `Bash` no la ve. Adaptador Claude Code (matcher
    `Bash|PowerShell`), M1 y C12.
  - **C10**: no hay orden no interactiva que liste las definiciones de subagentes; esa parte acepta
    `NO APLICA` y la prueba es invocarlo o leer `<AGENTES>`. Anotado en el adaptador.
  - **C12**: el hook de prueba se prueba con un archivo de ajustes propio en la carpeta de pruebas, sin
    tocar `<AJUSTES>`.
  - **C14**: copia con contenido oculto (`cp -a origen/. destino/`) y sin contar en el `diff` lo que el
    programa sincroniza solo (papelera `.trash` de las skills), que daba diferencias falsas.
  - **Fase 9 (2b)**: la evidencia copiada es la salida de la orden; los avisos del programa en stderr se
    filtran o van aparte.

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
  como incidencia, el cuerpo es el informe entero.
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
