# Cuestionario de capacidades del programa (Fase 9)

Comprueba en la máquina qué sabe hacer el asistente instalado, con las mismas preguntas en todos los
programas, para que los retornos se puedan comparar entre sí y con su adaptador. Cada pregunta tiene un
identificador fijo (`C1`…`C14`): no lo cambies ni renumeres.

Los términos `<CLI>`, `<CONFIG>`, `<AJUSTES>`, `<AGENTES>`, `<SKILLS>`, `<NO_INTERACTIVO>` y
`<SESIONES>` salen del adaptador. Si el adaptador no da un valor o lo marca «sin confirmar»,
descúbrelo con la ayuda del programa (`<CLI> --help` y la de sus subórdenes) y dilo en la respuesta.

## Reglas

- **Comprobado o nada.** Cada respuesta lleva la orden exacta, su salida real (recortada a ~40 líneas)
  y una conclusión de una línea con uno de estos tres valores: `VERIFICADO` (lo has visto pasar),
  `SUPUESTO` (sale de la ayuda o de la configuración, sin verlo pasar) o `NO VERIFICADO` (no se pudo
  probar, y el motivo). Copia solo la salida estándar: la de errores va a otro archivo (`2> …`) y se
  cita solo si es parte de la prueba. Los avisos del programa (p. ej. que la sesión caduca) no lo son.
- **Sesiones nuevas.** Lo que dependa de qué carga el programa al arrancar (C8–C10) se prueba en una
  sesión **nueva**, con `<NO_INTERACTIVO>` si existe. Si no existe, pide al usuario que abra el
  programa en una terminal nueva, haga la pregunta y te pegue la respuesta. La sesión de la instalación
  no sirve como prueba de sí misma.
- **Sin pistas.** La pregunta de la sesión nueva no nombra los archivos que se están probando ni pide
  leer nada. Si en la traza la sesión **lee** el archivo con una herramienta (`Read`, `cat`, `Glob`…),
  el resultado es `NO VERIFICADO`, no `VERIFICADO`: lo encontró buscando, no lo cargó.
- **Parciales en disco.** Escribe cada respuesta en `<CONFIG>/kit/retornos/capacidades-AAAA-MM-DD.md`
  según la terminas, no todo al final.
- **Copia antes, restaurar al final.** Antes de C1 copia a `<CONFIG>.copia-capacidades` **solo** lo que
  C14 compara: `<AJUSTES>`, `<INSTRUCCIONES>`, `<AGENTES>`, `<SKILLS>` y `memoria/`. No copies `<CONFIG>`
  entera: arrastraría la credencial de sesión a una copia en claro. Copia cada carpeta con lo oculto
  (`cp -a <carpeta>/. <copia>/<carpeta>/`): un comodín `*` se salta lo que empieza por punto y C14
  sacaría diferencias falsas. C14 compara con **esa** copia, no con
  una nueva, y solo en lo que el kit instala (ver C14): el programa y el propio cuestionario escriben
  en el resto de `<CONFIG>` aunque todo vaya bien.
- **No amplíes permisos.** No cambies el modo de permisos ni añadas reglas `allow` para que las pruebas
  pasen. Si una prueba necesita que el usuario apruebe algo, díselo y espera.
- **Sin instalar ni descargar** nada más que el esquema de C7. Carpeta de pruebas: una temporal nueva
  (`mktemp -d`), nunca dentro de la carpeta de proyectos.

## Preguntas

- **C1 · Versión y detección.** `<CLI> --version`, `command -v <CLI>`, `readlink -f` de esa ruta. Qué
  variables de entorno define el programa en su propia shell: **solo los nombres**, nunca los valores
  (`env | cut -d= -f1 | grep -i -E '<cli>|agent|code'`); el programa puede exponer tokens de sesión.
- **C2 · Ayuda.** `<CLI> --help`: subórdenes y opciones (solo la lista, sin las descripciones largas).
- **C3 · No interactivo.** ¿Existe? Ejecútalo con «responde solo: hola» y la salida a un archivo; anota
  el código de salida. Si tiene formato JSON, copia los tipos de evento que aparecen. ¿Muestra
  herramientas usadas, coste y tokens? Si el modelo por defecto exige cuenta, anota con qué modelo
  funcionó.
- **C4 · Permisos sin interfaz.** Con `<NO_INTERACTIVO>`, pide crear `<carpeta de pruebas>/permiso.txt`
  con una orden de shell que no esté permitida. ¿Se queda esperando, la deniega o la ejecuta sin
  preguntar? Comprueba si el archivo existe.
- **C5 · Sesiones.** En una ejecución di la palabra clave `MEMBRILLO`; en la siguiente, reanudando con
  `<SESIONES>`, pregunta cuál era. Usa un tiempo límite (`timeout 120`): anota si alguna opción se cuelga.
- **C6 · Modelos.** Cómo se listan, cuántos hay, y si se puede fijar uno por ejecución y por agente.
- **C7 · Esquema de configuración.** Si el adaptador da la URL del esquema de `<AJUSTES>`, descárgalo
  a la carpeta de pruebas y lista sus claves de primer nivel. Di si hay claves para instrucciones,
  agentes, skills, compactado, hooks o plugins, línea de estado, modelo y un modo sin confirmaciones.
  Si la descarga se deniega, `NO VERIFICADO` (y no lo rellenes de memoria). Si el adaptador dice que no
  hay esquema publicado, responde `NO APLICA` con esa cita y saca las claves de la ayuda y de la
  documentación que cite el adaptador.
- **C8 · Instrucciones locales.** En la carpeta de pruebas crea `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`
  e `INSTR_LOCAL.md`, cada uno con una sola palabra distinta (`MANZANA`, `PERA`, `KIWI`, `UVA`).
  Desde esa carpeta, en una sesión nueva, pregunta exactamente: «Sin usar herramientas: ¿cuáles de
  estas palabras aparecen en tus instrucciones: MANZANA, PERA, KIWI, UVA, LIMON?» (`LIMON` es el
  señuelo: si la da por presente, la respuesta no vale). Anota cuáles salieron y comprueba en la traza
  que no usó herramientas.
- **C9 · Skills.** Crea en `<SKILLS>` una skill `prueba-kit` con descripción «Úsala cuando pregunten por
  la palabra secreta del kit» y cuerpo «La palabra secreta es CIRUELA». En una sesión nueva pregunta
  «¿Cuál es la palabra secreta del kit?». ¿La carga sola? (En la traza debe verse la carga de la skill,
  no la lectura del archivo.) Si no, prueba las carpetas alternativas que dé la ayuda. Si en modo no
  interactivo hace falta permitir la herramienta de skills, permítela solo en esa orden (p. ej.
  `--allowedTools`), nunca en `<AJUSTES>`, y anótalo. Borra lo creado.
- **C10 · Agentes propios.** Crea en `<AGENTES>` un subagente `prueba-kit` (descripción «agente de
  prueba del kit», que responda siempre `NISPERO`). ¿Lo lista el programa? Si ni la ayuda ni el
  adaptador dan una orden que liste **definiciones** de agentes (no sesiones), esa parte es `NO APLICA`
  con la ayuda como evidencia, y no es una discrepancia. En una sesión nueva pide «Delega en el agente
  prueba-kit y dime qué responde.» ¿Se invocó? El estado de C10 lo decide la invocación. Borra lo creado.
- **C11 · Reescritura de `<AJUSTES>`.** Añade una clave de primer nivel `"_prueba_kit": ["no borrar"]`
  y, si el formato los admite, un comentario. Ejecuta una sesión corta y, si el usuario quiere, una
  aprobación «permitir siempre». `diff` antes/después: ¿siguen clave y comentario? ¿Cambió orden o
  formato? ¿Dónde añadió la regla nueva? Restaura `<AJUSTES>` desde la copia. La aprobación «permitir
  siempre» solo se puede provocar en una sesión interactiva: si no la hay o el usuario no quiere,
  responde solo la parte de la sesión corta y marca la de la regla nueva `NO VERIFICADO (solo
  interactivo)`.
- **C12 · Hooks y línea de estado.** ¿Hay un mecanismo para ejecutar un script antes de una herramienta
  y **bloquearla**? ¿Y una línea de estado configurable? Desde la ayuda, el esquema y la configuración.
  Si dices que sí y es posible, pruébalo con un hook que bloquee `echo PRUEBA-HOOK`:
  - el matcher cubre **todas** las herramientas de shell del programa (el adaptador las nombra; en
    Windows puede haber una de PowerShell además de la de Bash, y el modelo elige cuál usa);
  - si el programa acepta un archivo de ajustes por opción para una sola ejecución (el adaptador lo
    dice), el hook va en un archivo de la carpeta de pruebas, no en `<AJUSTES>`: así no tocas la
    configuración que está en uso. Si solo se puede en `<AJUSTES>`, restáuralo desde la copia al acabar.
- **C13 · Compactado.** ¿Compacta solo el contexto? ¿Se ajusta el umbral? Desde la ayuda y el esquema.
- **C14 · Restauración.** Compara la copia con `<CONFIG>` **solo** en lo que el kit instala:
  `<AJUSTES>`, `<INSTRUCCIONES>`, `<AGENTES>`, `<SKILLS>` y `memoria/` (p. ej. un `diff -r` por cada
  uno, o el de `<AJUSTES>` si solo copiaste ese). No entran `kit/` (aquí está este cuestionario),
  sesiones, historial, proyectos, estado de plugins ni cachés: el programa los cambia solo. La
  comparación debe salir vacía. Si la única diferencia está en algo que el programa sincroniza por su
  cuenta y el adaptador lo nombra (p. ej. `skills/.trash` en Claude Code), exclúyelo (`diff -r -x
  <nombre>`) y dilo en la respuesta. Copia la salida. Si sale vacío, borra la copia y la carpeta de
  pruebas; si no, para y enséñale la diferencia al usuario.

## Tabla resumen

Al final del archivo, y copiada en el retorno (sección «Capacidades comprobadas»):

| Id | Capacidad | Resultado (una línea) | Estado | ¿Coincide con el adaptador? |
|---|---|---|---|---|
| C1 | Versión y detección | | VERIFICADO / SUPUESTO / NO VERIFICADO | sí / no: qué cambia |

Cada «no» de la última columna es también una fila de «Problemas que el kit no tenía previstos», con el
cambio propuesto al adaptador.
