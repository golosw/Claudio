# M8 — Agentes avanzados

Para: todos los perfiles.

## Por qué

La base trae solo `explorador` y `verificador`: delegar cuesta (un subagente arranca frío) y para un uso
ligero no compensa. Con desarrollo intensivo sí compensa separar quien diseña (caro) de quien ejecuta
(barato), y que el asistente pueda crearse perfiles nuevos.

Necesita: subagentes (sin ellos no se ofrece; las skills solas no compensan) y, para que tenga sentido
el reparto de coste, modelo por nivel. Formatos de agente y skill, en el adaptador.

## Qué construir

**Agentes** en `<AGENTES>`, sin la herramienta de lanzar agentes (un agente nunca lanza a otro):

| Agente | Nivel / esfuerzo | Herramientas | Qué hace |
|---|---|---|---|
| `implementador` | normal / medio | leer, editar, escribir, buscar, ejecutar | Cambio acotado (1-5 archivos) ya localizado y especificado por quien lo invoca. No explora ni decide arquitectura |
| `arquitecto-agentes` | potente / alto | leer, escribir, editar, buscar, ejecutar | Crea `.md` de agente o skill con frontmatter correcto, nombrado por función y no por proyecto, y lo prueba con un encargo real antes de darlo por bueno |
| `revisor-visual` | económico / bajo | leer, buscar archivos | Mira capturas o imágenes ya hechas con una lista cerrada (cortado, solapado, ilegible, roto) y devuelve sospechas por archivo, sin veredicto |
| `control-calidad` | normal / medio | leer, buscar, ejecutar | Antes de entregar o publicar: arranca una instancia desechable, recorre los flujos en un navegador, detecta por DOM y mira capturas, y da APROBADO / CON RESERVAS / RECHAZADO con evidencia. No modifica código |
| `revisor-codigo` | normal / medio | leer, buscar, ejecutar | Revisa el diff de un cambio con lógica, datos o seguridad y devuelve defectos confirmados o dudas con `archivo:línea`. No modifica nada |
| `depurador` | potente / alto | leer, buscar, ejecutar | Diagnostica la causa de un fallo no obvio o que ya resistió un arreglo, con evidencia, y propone el cambio mínimo y su prueba. No lo aplica |

`revisor-visual`, `control-calidad`, `revisor-codigo` y `depurador` se copian de `plantillas/agentes/`, con el nivel y los
nombres de herramientas del adaptador. Los dos últimos no necesitan visión. Los dos visuales exigen
un modelo que vea imágenes en ese nivel: si el económico no las ve, `revisor-visual` sube al normal; si ninguno las
ve, no se instalan. `control-calidad` necesita además un navegador automatizable (M2 u otro); sin él, declara lo
visual sin probar.

**Skills** en `<SKILLS>` (o procedimientos, según el plan B):
- `orquestar`:
  - cuándo delegar en paralelo, en serie o en el hilo principal;
  - regla: «por defecto se delega el barrido, el cambio y la prueba; el hilo principal hace solo las
    preguntas y lo que se resuelve en 1-2 pasos» (en trabajo pequeño, delegar sale más caro);
  - el hilo coordina con el modelo normal; plan previo en solo lectura con el potente (por paso: objetivo,
    agente y prueba) si hay decisiones de diseño, riesgo o ambigüedad. Medido una vez por variante en Claude
    Code: en una tarea con mucha lectura, 3,60 $ el potente solo, 2,45 $ con plan del potente y 0,93 $ el
    normal delegando; en una mediana, 0,81 $, 0,95 $ y 0,44 $ (este sin delegar);
  - tabla tarea → agente → nivel/esfuerzo: explorador económico/bajo; implementador y verificador
    normal/medio; arquitecto potente/alto; `revisor-visual` económico/bajo; `control-calidad` normal/medio; `revisor-codigo` normal/medio; `depurador` potente/alto; hilo principal y modelos caros a petición, según el
    adaptador (valores concretos sustituidos al instalar);
  - regla «para ver algo, `revisor-visual`»: el hilo no abre imágenes (se quedan en su contexto y se releen en cada
    turno); las sospechas se confirman por DOM o código;
  - quien construye no se aprueba: lo de `implementador` lo comprueba `verificador` y, si hay lógica, datos o
    seguridad, además `revisor-codigo` (solo en esos cambios);
  - sin evidencia, un «hecho» se devuelve;
  - con un fallo de causa no obvia o al segundo intento, `depurador` (es caro: solo en esos casos); tras 3 ciclos
    con el mismo defecto, parar y consultar al usuario;
  - si un agente falla, repetir un nivel por encima (económico → normal → potente);
  - cómo redactar un encargo completo: contexto, qué se descartó, formato de respuesta, y que el agente
    no puede lanzar otros;
  - el **plan autocontenido**: el hilo principal escribe `<proyecto>/plans/<fecha>-<tema>.md` sin tocar
    código, para el ejecutor más barato posible. Lleva:
    - estado actual con extractos;
    - convenciones con un ejemplo;
    - pasos, cada uno con una puerta verificable;
    - límites y condiciones de parada;
    - sello de fecha/commit.

    `implementador` recibe solo la ruta del plan.
- `nuevo-agente`: cómo decidir si una necesidad es un agente (rol con criterio propio y herramientas
  propias), un skill (una lista de pasos o conocimiento) o ninguna de las dos (una secuencia simple).

**Aviso de delegación** (si el adaptador tiene hooks tras usar una herramienta y al enviar un mensaje; si no,
queda solo la regla escrita): copia `plantillas/aviso-delegacion.py` a `<CONFIG>/hooks/` y regístralo en los dos
eventos, sumándolo a los hooks que ya haya. Cuenta lo que lee el hilo principal en cada petición; al pasar de 12
lecturas u órdenes, o de unos 10K tokens, sin haber delegado, añade un aviso al contexto, una vez por petición.
No bloquea nada, y lo que lee un subagente no cuenta. Límites: `DELEGACION_MAX_LECTURAS` y
`DELEGACION_MAX_CARACTERES`. Una regla escrita sola no bastó: con ella instalada, el hilo principal seguía
haciendo casi todo el trabajo.

Añade la fila de estos agentes a la tabla de delegación de `<INSTRUCCIONES>` (la plantilla ya prevé la línea
para cuando el módulo está instalado). No sobrescribas agentes ni skills con el mismo nombre: propón diff.

Dónde escribe `arquitecto-agentes`: algunos programas no dejan a un subagente escribir en `<CONFIG>`
(ruta protegida, sobre todo en modo no interactivo; ver el adaptador). Entonces escribe en una carpeta
de preparación dentro de la carpeta de proyectos (`{{PROYECTOS}}`) y el hilo principal revisa y copia el resultado a `<AGENTES>` o
`<SKILLS>`. Un agente o skill creado en una sesión no siempre se ve en esa misma sesión: pruébalo
en una sesión nueva.

## Comprobación rápida

Órdenes de solo lectura, de segundos, sobre lo instalado de verdad; van a `<CONFIG>/salud/comprobaciones.json` (Fase 7, punto 7) y se repiten en la revisión aplazada. Código 0 = OK, 3 = AVISO, otro = FALLA.

- Los seis agentes (los visuales, solo si hay modelo con visión) y las dos skills existen, su cabecera tiene `name` y `description`, y ningún agente lleva la herramienta de lanzar agentes.
- El aviso de delegación está registrado en los dos eventos y, con `DELEGACION_ESTADO` en una carpeta temporal y
  `DELEGACION_MAX_LECTURAS=1`, una entrada de ejemplo devuelve el aviso.

## Criterios de aceptación

- Los seis agentes (los visuales, solo si hay modelo con visión) y las dos skills existen, con formato válido según el adaptador y sin la herramienta de lanzar agentes.
- Un encargo real a `arquitecto-agentes` (p. ej. «crea un skill para comprobar el espacio en disco antes de
  un build») produce un skill que una sesión nueva usa sin que se lo nombren. Bórralo después: era de
  prueba. Los proyectos que se creen para probarlo van dentro de la carpeta de proyectos (`{{PROYECTOS}}`) y se borran también.
- Con `DELEGACION_MAX_LECTURAS=3`, una sesión nueva que lee cuatro archivos recibe el aviso una sola vez.
- Con una captura a la que se le ha metido un fallo (un botón tapando texto) y otra limpia, sin pistas en el nombre,
  `revisor-visual` señala la primera y no la segunda. Si no, sube de nivel.
- Con un diff con un defecto metido y otro limpio, `revisor-codigo` señala el primero y nada grave en el segundo.
  Ni él ni `depurador` modifican el proyecto.
- Un plan autocontenido pequeño ejecutado por `implementador` pasa sus puertas.
