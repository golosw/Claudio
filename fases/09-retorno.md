# Fase 9 — Informe de retorno (opcional)

Sirve para que el kit mejore con cada instalación: un `.md` con el sistema donde se ha instalado, lo
que ha fallado o no estaba previsto y, en una actualización, lo que el usuario tiene y podría servir a
otros. Se ofrece **una vez**, al terminar la Fase 8 (o el paso 6 de `actualizar.md`); si el usuario dice
que no, no se vuelve a ofrecer en esa instalación.

## 1. Ofrecer

Pregunta con tres opciones:
- **Crear y enviar** (recomendada): se crea, lo revisa y se propone al repositorio.
- **Solo crearlo**: queda en local; puede enviarlo más tarde o por otra vía.
- **No**.

Explica en una línea qué incluye (también una comprobación de capacidades del programa de unos
minutos, punto 2b) y que **nada sale de la máquina sin que vea el texto final y lo confirme**.

## 2. Reunir los datos

Usa lo que ya está en `<CONFIG>/instalacion-claudio.md` y en lo hecho en esta sesión; lo que falte, lo
detectas con órdenes de solo lectura. Si ese registro no existe (instalaciones anteriores a la v3), lo
que no puedas comprobar va como «no consta»: no lo reconstruyas de memoria. Rellena `plantillas/retorno.md`:
- **Sistema**: SO y versión, escritorio, arquitectura, modelo de CPU y núcleos, RAM, GPU y VRAM,
  disco libre (redondeado), virtualización disponible, runtimes (Python, Node…) con versión.
- **Asistente**: programa y versión, adaptador usado (del kit o genérico), modelos con los que se ha
  hecho la instalación y el modo de permisos.
- **Resultado**: cada fase y módulo con su estado (instalado, fusionado, omitido, fallido, sin
  verificar), el motivo si no quedó instalado y su **verificación**: `VERIFICADO`, `FALLA` o
  `no verificable aquí`, con la orden que lo comprobó (la «Comprobación rápida» del módulo o el
  criterio de la fase) y lo que devolvió, resumido. «Instalado» sin verificación no vale: si no se
  probó, el estado es «sin verificar».
- **Revisión aplazada**: fecha para la que quedó programada (`comprobar-salud.py estado`) y, si ya se
  hizo, su resultado. Si falló después de enviar el retorno, se envía un retorno complementario con lo
  que falló (actualizar.md, punto 4b).
- **Problemas**: lo que falló, cómo se resolvió y, sobre todo, **qué no tenía previsto el kit**:
  archivo y paso del kit, qué decía, qué pasó en realidad y el cambio que propones. Un error que el
  kit ya preveía y se resolvió como dice no es un problema: no lo listes.
- **Capacidades degradadas** y el plan B que se usó.
- **Solo al actualizar**: versión de partida y de llegada; qué apartados se aplicaron y cuáles no (y
  por qué: personalización que choca, módulo no instalado, rechazado por el usuario). Un apartado
  «fusionado (personalizado)» o «se conserva lo propio» dice **qué** tiene lo propio que el kit no
  (las funciones, no «es más completo»): sale del punto 2c.
- **Funciones propias** (al actualizar, y al instalar si se fusionó con algo que ya había): punto 2c.

## 2b. Capacidades comprobadas

Recorre `plantillas/cuestionario-capacidades.md` (C1–C14) en la máquina: es lo que permite comparar
cómo responde cada programa y corregir su adaptador con datos reales. Sus reglas mandan: sesiones
nuevas para lo que depende del arranque, preguntas sin pistas, copia antes y `diff` al final.
- Las salidas que se copian como evidencia son las de la orden (stdout); los avisos del programa en
  stderr (actualizaciones, telemetría) se filtran o se dejan aparte, para que no parezcan el resultado.
- Copia su tabla resumen en la sección «Capacidades comprobadas» del retorno. Cada discrepancia con
  el adaptador va además a «Problemas», con el cambio propuesto.
- Si el usuario no quiere gastar el tiempo o el coste, se omite y la sección dice «omitido por el
  usuario». No se rellena desde el adaptador.

## 2c. Funciones propias (obligatorio al actualizar)

Lo que el usuario ha añadido por su cuenta (un control nuevo en la interfaz, una ruta del backend, una
skill, un hook) es lo que más puede servir a otros, y es lo que menos se recuerda al redactar: no se
reúne de memoria. Tres fuentes, por este orden:
1. **Inventario determinista**: `plantillas/inventario-divergencias.py` compara lo instalado con el kit
   **recién descargado** (`<CONFIG>/kit/<etiqueta>/`), así solo salen las cosas que el kit aún no tiene.
   Se copia fuera de la descarga y se ejecuta desde allí (como toda plantilla, la descarga no se
   ejecuta); solo lee:
   `python3 inventario-divergencias.py --kit <CONFIG>/kit/<etiqueta> --interfaz <carpeta de la interfaz>
   --config <CONFIG> --salida <CONFIG>/kit/retornos/inventario-AAAA-MM-DD.md`
   (`--interfaz` solo si M4 está instalado; para un programa que no sea Claude Code, `--patron
   etiqueta=glob` con los términos de su adaptador). Lista rutas de API, controles con su etiqueta,
   claves de ajustes (sin valores), archivos y agentes, skills, hooks y comandos que el kit no menciona.
   Sin Python, la misma comparación a mano con búsqueda de texto, y el informe lo dice.
2. **Registro de mejoras locales**: `<CONFIG>/kit/mejoras-locales.md`, donde el asistente anota cada
   función que añade fuera del kit (regla de las instrucciones, sección «Mejoras locales»).
3. **Pregunta directa** al usuario, siempre, aunque las dos anteriores ya tengan cosas: «¿Qué has
   añadido o cambiado por tu cuenta desde la última versión que uses a menudo? Por ejemplo, un botón o
   desplegable nuevo en la interfaz, un atajo, una skill.» Lo que diga se busca en el inventario para
   localizar sus archivos.

Con las tres, agrupa el inventario en **funciones** (varias rutas, controles y archivos suelen ser una
sola cosa para el usuario) y rellena la tabla «Funciones propias» de `plantillas/retorno.md`: qué hace
para el usuario, dónde está y si es generalizable. Lo que sea ruido (pruebas, copias, datos) no se lista.
Si de verdad no hay nada, la sección dice «inventario ejecutado, 0 diferencias» con la orden usada; un
«fusionado (personalizado)» con esa sección vacía es incoherente y se devuelve.

## 3. Funciones para compartir (opcional)

De la tabla «Funciones propias», las que el usuario marque como generalizables pueden ir detalladas:
- Enséñale la lista y que **marque él cuáles**. Ninguna por defecto.
- Cada elegida se describe con `plantillas/funcion-aportada.md`: qué hace para el usuario, controles,
  rutas, claves de ajustes (sin sus valores) y dependencias, cómo se comprueba y qué habría que
  generalizar. Se describe, no se pega el código entero.
- Pasan por la anonimización del punto 4 (las cuentas, correos y nombres de perfil, también) y el
  usuario ve cada una entera antes del envío.
- Se guardan en `<CONFIG>/kit/retornos/funciones/AAAA-MM-DD-<tema>.md`.

## 4. Anonimizar (obligatorio, antes de enseñarlo)

El repositorio es público. Busca en el texto y sustituye por un genérico (`<usuario>`, `<equipo>`,
`<ruta>`, `<red>`):
- nombres de personas, también el del asistente si es propio; nombre de usuario y del equipo (el
  nombre de host suele llevar el del usuario: el identificador de `instalacion-claudio.md` también
  pasa a `<equipo>`);
- rutas personales (`/home/…`, `C:\Users\…`, unidades montadas con nombre propio);
- correos, IPs, nombres de red o de servidores propios, MAC, números de serie;
- tokens, claves, contraseñas o cualquier cosa con forma de secreto (también en el archivo de parciales
  del cuestionario, p. ej. variables `*_TOKEN=` volcadas por `env`): si aparece uno, **para**, no lo
  sustituyas sin más: avisa al usuario de que lo rote y quítalo con su contexto;
- nombres de proyectos, clientes o empresas.

Hazlo con búsqueda de texto real (los valores que conoces de la máquina: usuario, equipo, `HOME`,
nombre del asistente y del usuario, IPs locales) además de leerlo; anota en el informe cuántas
sustituciones hiciste, sin decir cuáles.

## 5. Guardar y revisar

- Guárdalo en `<CONFIG>/kit/retornos/AAAA-MM-DD-<tipo>.md` (tipo: `instalacion` o `actualizacion`).
- Enséñalo **entero** al usuario. Puede quitar o cambiar lo que quiera; aplica sus cambios y vuelve a
  enseñar lo que cambió.
- Con «solo crearlo», termina aquí diciendo la ruta.

## 6. Enviar

Un usuario cualquiera no puede escribir directamente en el repositorio del kit: lo que se envía es una
**propuesta** (pull request) que el mantenedor revisa y acepta. Antes de enviar, dile que la propuesta
quedará pública y asociada a su cuenta de GitHub, y pide confirmación explícita del envío.

Por orden, según lo que haya:
1. **Con `gh` y sesión iniciada** (`gh auth status`): si su cuenta puede escribir en `golosw/Claudio`
   (es quien lo mantiene), crea la rama en el propio repositorio en vez de bifurcarlo. Si no, bifurca `golosw/Claudio` en su cuenta si no
   lo está, crea una rama `retorno-AAAA-MM-DD-<6 caracteres al azar>`, añade el informe como
   `aportaciones/AAAA-MM-DD-<tipo>-<los mismos 6 caracteres>.md` y cada función elegida como
   `aportaciones/funciones/AAAA-MM-DD-<los mismos 6 caracteres>-<tema>.md` (nada más) y abre la propuesta
   contra `main` con título `Retorno: <tipo> <versión del kit> en <SO>`. Como cuerpo, los apartados
   «Problemas» y «Funciones propias» y la lista de funciones adjuntas. Trabaja en una carpeta temporal nueva, no dentro de
   ninguna instalación.
2. **Con cuenta de GitHub pero sin `gh`**: ofrece instalar `gh` (repositorio oficial del sistema) y
   que inicie sesión él (`gh auth login`, en una terminal suya: es interactivo); después, el punto 1.
   Si no quiere, abre en su navegador `https://github.com/golosw/Claudio/issues/new` y dile que pegue
   como cuerpo de la incidencia **el informe entero** (no un resumen ni la ruta del archivo, que nadie
   más puede abrir), con el título anterior. Las funciones van a continuación, cada una con su
   título. Si no caben, que abra una incidencia por cada una citando la primera.
2b. **Con `gh` pero sin `git`** (p. ej. Termux): sin crear rama en local. Abre una incidencia con el informe
   entero (`gh issue create`), o crea la rama y el archivo por la API (`gh api` sobre `git/refs` y `contents`).
3. **Sin cuenta**: queda en local; dile la ruta por si quiere enviarlo de otra forma.

Al terminar, enseña el enlace de la propuesta o de la incidencia. Si falla, dilo con el error real; el
archivo local se conserva.

## Criterios de aceptación

- Con «No», no se crea nada.
- El archivo existe en `<CONFIG>/kit/retornos/` y no contiene el usuario, el equipo, la ruta de `HOME`,
  IPs locales ni correos (búsqueda de texto con esos valores: sin coincidencias).
- Nada se ha enviado sin que el usuario haya visto el texto final y confirmado.
- La sección «Capacidades comprobadas» tiene las 14 filas con estado, o dice «omitido por el usuario»;
  ninguna fila `VERIFICADO` sin orden y salida en `capacidades-AAAA-MM-DD.md`, y C14 con `diff` vacío.
- Las funciones adjuntas (si las hay) las eligió el usuario una a una, siguen su plantilla y
  pasan la misma búsqueda de datos personales.
- En una actualización, «Funciones propias» tiene filas o dice «inventario ejecutado, 0 diferencias» con
  la orden; ningún apartado «fusionado (personalizado)» sin al menos una función que lo explique. El
  inventario (`inventario-AAAA-MM-DD.md`) no contiene la ruta de `HOME` ni valores de ajustes.
- Cada fila de «Resultado» con estado instalado o fusionado tiene verificación con orden y salida
  resumida; ninguna dice solo «instalado». «Revisión aplazada» tiene fecha o explica por qué no se
  programó.
- Si se envió, el enlace abre una propuesta en `golosw/Claudio` que solo añade el informe y las
  funciones elegidas, o una incidencia cuyo cuerpo es el informe entero.
