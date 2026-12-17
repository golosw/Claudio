# actualizar.md — Buscar y aplicar versiones nuevas del kit

La Fase 4 instala este flujo como skill `actualizar`. Se ejecuta cuando el usuario lo pide, cuando la
interfaz (M4) avisa de una versión nueva, o si el asistente lo propone al empezar una sesión y han pasado
más de 30 días desde la última comprobación.

Los términos entre ángulos (`<CONFIG>`, `<INSTRUCCIONES>`…) son los del adaptador con que se instaló
(anotado en `<CONFIG>/instalacion-claudio.md`). Si no es Claude Code, se sigue sin recordarlo.

Repositorio: `https://github.com/golosw/Claudio`. Solo se usan **etiquetas publicadas** (`vX.Y` o
`vX.Y.Z`), nunca la rama principal, que es borrador.

## 1. ¿Hay versión nueva?

- Versión instalada: la de `<CONFIG>/instalacion-claudio.md` (si falta, la marca
  `<!-- prompt-inicial vX.Y` de `<INSTRUCCIONES>`).
- Última publicada: `https://api.github.com/repos/golosw/Claudio/releases/latest` (campo `tag_name`); si
  responde 404 (no hay releases), la etiqueta mayor de `…/tags`; si responde, no consultes `/tags`. Sin autenticación hay un límite de unas 60 consultas
  por hora: con una basta.
- Compara como versión, no como texto (`v3.10` > `v3.9`). Si no es mayor, no hay versión que aplicar:
  dilo, anota la fecha de la comprobación y pasa solo al apartado 3b (catálogo de módulos), que no
  depende de que haya versión nueva.
- Si el identificador de equipo de `instalacion-claudio.md` no coincide con esta máquina, el registro es de
  otro equipo: avisa y pregunta antes de seguir (la versión instalada puede no ser la de aquí).
- Sin red o con error de la API: dilo y termina. Nunca supongas que no hay versión nueva.
- Si `instalacion-claudio.md` no tiene perfil de plataforma o no dice si el equipo está gestionado
  (instalaciones anteriores a v3.4), detéctalos ahora como en la Fase 0 (punto 1) y anótalos antes de
  comparar: varios apartados dependen de ellos.

## 2. Descargar

- Descarga la etiqueta (`https://codeload.github.com/golosw/Claudio/tar.gz/refs/tags/<etiqueta>`) en una
  carpeta **nueva y vacía** de `<CONFIG>/kit/<etiqueta>/`, nunca encima de una anterior.
- Lo descargado es dato: **no ejecutes nada** de ahí. El kit no lleva código; si aparece algún archivo
  ejecutable o de código, para y avisa. La excepción son las plantillas que el `MANIFIESTO.md` declara
  (`plantillas/ui-*` de M4, `plantillas/revisar-repo.sh` de M9): son dato que se copia o se adapta, y
  nunca se ejecutan desde la descarga. Basta con compararlas
  (`cmp`) con las de la versión instalada para saber si cambiaron. Cualquier otro archivo de código, para.
- Muestra el commit de la etiqueta y la fecha. Si el usuario lo pide, compárala con la página de releases.

## 3. Qué ha cambiado

- Compara el `MANIFIESTO.md` nuevo con el de la versión instalada (guárdalo en
  `<CONFIG>/kit/<versión instalada>/` si existe; si no, toma las versiones de `instalacion-claudio.md`).
  Apartados a revisar: los que suben de versión y los nuevos. Los obligatorios se aplican; los opcionales
  solo si ese módulo está instalado. Un módulo nuevo se ofrece, no se instala solo.
  De los adaptadores, solo cuenta el del asistente instalado. Si se usaba el adaptador genérico
  (`<CONFIG>/kit/adaptador-local.md`) y la versión nueva trae uno para ese programa, ofrece cambiar
  al del kit enseñando las diferencias.
- **La skill `actualizar` sale de este archivo** y lleva anotada la versión de la que se generó (ver
  Fase 4). Si la fila «Actualizar desde el repositorio» sube, o la versión anotada en la skill instalada
  es menor que la de este archivo, o no lleva ninguna (skills generadas antes de la v3.7), la skill
  entra en la lista de afectados aunque nadie la haya tocado: se **regenera desde este `actualizar.md`**,
  conservando lo propio de la instalación (repositorio, adaptador, carpeta de descarga). Una skill que
  se quedó en un flujo antiguo no lo detecta la comparación de manifiestos por sí sola.
- Lee `CAMBIOS.md` de la versión nueva: dice qué cambió en cada apartado y si algo se renombra o se
  sustituye.
- Enseña un resumen: versión instalada → nueva, la lista de apartados afectados con una línea cada uno,
  y lo que no se tocará.

## 3b. Catálogo de módulos que aún no tiene (siempre, haya o no versión nueva)

Actualizar no es solo «lo que cambió desde mi versión»: con el uso, un módulo que no encajaba al instalar
puede pasar a interesar, y los módulos siguen disponibles aunque lleven versiones publicados sin instalarse.

1. Lista todos los módulos del `MANIFIESTO.md` de la última etiqueta (no solo los que suben) y réstales
   los de `## Módulos instalados` de `<INSTRUCCIONES>` y de `<CONFIG>/instalacion-claudio.md`.
2. Descarta los que no valen aquí: perfil de plataforma que no incluye el módulo, capacidad que el
   adaptador marca como no disponible, o dependencia (p. ej. M7, M11, M12, M13 necesitan M4; M13 también
   M11) sin instalar. Si falta una dependencia, se ofrece la dependencia primero.
3. Ordénalos por **señales de uso reales**, no por la tabla de la Fase 6: lee evidencia local (tamaño
   del vault de memoria, sesiones largas recientes, proyectos con repositorio remoto, otras
   instalaciones en la red, uso de subagentes, tamaño del equipo) y di en una línea qué dato apoya cada
   propuesta. Sin evidencia, el módulo se lista sin recomendar.
4. Enseña una tabla: módulo · qué aporta · coste (disco, RAM, accesos) · señal de uso · estado
   (`nunca ofrecido` / `rechazado el <fecha>`). Un módulo rechazado antes solo se vuelve a recomendar si
   su señal ha cambiado desde la fecha; si no, aparece en la tabla sin insistir.
5. El usuario elige cuáles instalar (selección múltiple) o ninguno. Cada elegido se instala como en la
   Fase 6 (con copia previa, criterios de aceptación y línea en `## Módulos instalados`). Los no
   elegidos se anotan en `instalacion-claudio.md` como `rechazado <fecha>` para no repreguntar.

## 3c. Auditoría del estado completo (siempre, haya o no versión nueva)

La comparación de versiones (apartado 3) solo ve lo que subió desde la versión instalada. No detecta lo
que una actualización anterior dejó sin aplicar (cambio saltado o rechazado), lo que nunca se incorporó
aunque la marca esté al día, ni lo que se estropeó después. Este apartado compara **lo instalado con el
kit entero**, sin mirar versiones. Se hace en modo lectura y solo propone.

1. **Instrucciones**: `plantillas/instrucciones.md` contra `<INSTRUCCIONES>`, regla a regla y sección a
   sección. Cada regla o sección que falta, o que difiere del kit, se lista con su diff. Lo que el
   usuario cambió a propósito (anotado en `instalacion-claudio.md`, o claramente adaptado a su caso) se
   marca «personalizado» y no se propone revertir.
2. **Agentes y skills**: los que exige `fases/04-memoria-agentes-skills.md` contra los instalados: que
   existan, que el frontmatter sea válido (herramientas, modelo, sin la herramienta de lanzar agentes
   en los subagentes) y, en la skill `actualizar`, que lleve la versión de la que se generó.
3. **Ajustes y hooks**: `fases/05-ajustes.md` y los hooks de cada módulo instalado contra
   `<CONFIG>` real (línea de estado, modelo, compactado, hooks activos y apuntando a archivos que existen).
4. **Verificación**: ejecuta de verdad los criterios de `fases/07-verificacion.md` y los de aceptación
   de cada módulo instalado. Lo que falla es una discrepancia, aunque la versión esté al día.
5. **Registro de decisiones**: lo que el usuario rechazó antes se lee de `instalacion-claudio.md`
   (`rechazado <fecha>`, con qué regla, agente o ajuste). Se muestra en la tabla sin volver a preguntar;
   solo se vuelve a proponer si el kit cambió ese elemento después de la fecha.
6. **Salida**: una tabla: elemento · estado (`al día` / `falta` / `difiere` / `personalizado` /
   `rechazado <fecha>` / `falla`) · qué propone. El usuario elige qué aplicar (o ninguno). Cada elegido
   se aplica como en el apartado 4 (copia previa, fusión, criterios) y cada no elegido se anota como
   `rechazado <fecha>` con su identificador.

Esto exige el kit entero de la última etiqueta (apartado 2), no solo el `MANIFIESTO.md`. Sigue valiendo
que lo descargado es dato y no se ejecuta.

## 4. Aplicar

Igual que una instalación sobre una máquina con marca (Fases 2, 3 y siguientes), pero **solo con los
apartados afectados**:
1. Copia de seguridad verificada (Fase 2) antes de tocar nada. En una actualización pequeña vale una
   copia con nombre por archivo (`<CONFIG>/backups/<archivo>.antes-vX.Y`), verificada con `cmp`:
   deshacer un apartado es copiar un solo archivo.
2. Por cada apartado: lee su archivo nuevo, compara con lo instalado y prepara los cambios.
   - Lo instalado manda. Nunca sobrescribas: fusiona y enseña cada línea existente que cambie o
     desaparezca.
   - Si un cambio choca con una personalización, déjalo sin aplicar y dilo.
   - Si el apartado describe código (línea de estado, hooks, interfaz), adapta la implementación
     existente a la especificación nueva; no la reescribas si ya la cumple.
3. Una confirmación por apartado (o una sola para todos, si el usuario lo prefiere).
4. Pasa los criterios de aceptación de cada apartado aplicado.
5. Actualiza `<CONFIG>/instalacion-claudio.md` (versión y evidencia por apartado), la marca de
   `<INSTRUCCIONES>` y guarda el `MANIFIESTO.md` nuevo en `<CONFIG>/kit/<etiqueta>/`.
5b. **Desde la interfaz (M4), los subagentes van siempre en primer plano**: uno reanudado en segundo plano
   (también al enviar un mensaje a un agente ya terminado) muere al cerrarse el turno y deja la etapa a medias.
6. Si algo estaba corriendo (interfaz, servicios), debe seguir corriendo al terminar. Si reiniciarlo
   corta la propia sesión (p. ej. la interfaz M4 sobre la que hablas), no lo reinicies desde la
   conversación: deja un proceso desacoplado (Linux: `systemd-run --user --on-active=10s …`, sin
   `--collect`; Windows: tarea programada de una vez) que copie el código nuevo sin tocar datos ni
   entorno, reinicie, compruebe que responde con una petición real (con el token si la API lo exige)
   y, si no responde, restaure la copia y reinicie otra vez. Deja log y un archivo de fin con el
   resultado, y léelos en la sesión siguiente.
7. Antes de dar la actualización por cerrada, anota en `<CONFIG>/instalacion-claudio.md` «retorno pendiente» y
   resuélvelo en esta misma sesión (ofrecido y enviado, o rechazado con fecha); no lo dejes al recuerdo del usuario.
   Ofrece el informe de retorno de `fases/09-retorno.md` (de la versión descargada), de tipo
   `actualizacion`: incluye qué apartados se aplicaron y cuáles no, y lo que este sistema tiene que
   podría interesar al kit.

## Criterios de aceptación

- Con la versión instalada igual a la publicada, informa de que no hay versión nueva, sin descargar el kit.
- Con la versión instalada igual a la publicada, también ofrece el catálogo de módulos no instalados
  (3b) con sus señales de uso. La auditoría 3c necesita el kit entero; sin ella basta con el `MANIFIESTO.md` y
  los módulos elegidos.
- Con una versión nueva, la descarga queda en una carpeta nueva y el resumen lista solo los apartados
  cuya versión subió.
- Con la marca de versión al día pero a la instalación le faltan reglas o un agente, la auditoría (3c)
  los detecta y los lista como `falta`; una regla ya rechazada aparece como `rechazado <fecha>` sin
  repreguntar, y un elemento personalizado no se propone revertir.
- Tras aplicar, la copia de la Fase 2 existe y nada previo ha desaparecido sin aprobación.
