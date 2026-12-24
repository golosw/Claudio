# Adaptador — Kilo CLI

Estado: **probado una vez** con el kit (v3.5, Ubuntu live persistente, retorno del 2026-12-02) y con un
cuestionario de comprobación en la misma máquina (Kilo 7.8.40, 14 preguntas, 2026-12-02 y 2026-12-04). La tabla sale de esas
pruebas, no de la documentación oficial: lo marcado «sin confirmar» compruébalo en la
máquina (`kilo --help`, `kilo run --help`, su carpeta) antes de usarlo y anota el resultado en el
progreso. Kilo CLI parece derivar de opencode: si algo falta aquí, mira `adaptadores/opencode.md` como
pista, no como dato.

## Detección

Variables en la shell de Kilo (7.8.40): `KILO=1`, `KILO_PID`, `KILOCODE_VERSION`, `KILO_RUN_ID` y
también `OPENCODE=1` (deriva de opencode: comprueba `KILO` antes que `OPENCODE`).

## Términos

| Término | Valor |
|---|---|
| `<CLI>` | `kilo` |
| `<CONFIG>` | `~/.config/kilo` |
| `<INSTRUCCIONES>` | `~/.config/kilo/instructions.md` |
| `<INSTR_LOCAL>` | `INSTR_LOCAL.md` en la carpeta de trabajo (convención del kit). Sin confirmar que Kilo lo cargue solo: en la prueba lo leyó con `Read` porque el mensaje lo nombraba, igual que `AGENTS.md` y `CLAUDE.md`. Que `<INSTRUCCIONES>` diga que se lea |
| `<AJUSTES>` | `~/.config/kilo/kilo.jsonc` (`"$schema": "https://app.kilo.ai/config.json"`) |
| `<AGENTES>` | `~/.config/kilo/agents/<nombre>.md` (también vale `agent/`), frontmatter `description` y `mode: subagent`; el cuerpo es el prompt. Verificado: aparece en `kilo agent list` y `kilo debug agent <nombre>` |
| `<SKILLS>` | `~/.config/kilo/skills/<nombre>/SKILL.md` (frontmatter `name`, `description`). Verificado: una skill de prueba se cargó sola (`→ Skill "prueba-kit"`) por su descripción |
| `<NO_INTERACTIVO>` | `kilo run -m <modelo> --format json "<mensaje>"` (verificado). Sin `-m`, el modelo por defecto puede exigir cuenta (`PAID_MODEL_AUTH_REQUIRED`, salida 1); `kilo/kilo-auto/free` funciona sin cuenta |
| `<SESIONES>` | `kilo run --session <id>` reanuda (verificado); `kilo session list` las lista. `--continue` se quedó colgado 120 s en la prueba: no lo uses en scripts |

## Capacidades

| Capacidad | Estado | Cómo |
|---|---|---|
| Instrucciones globales | sí | `<INSTRUCCIONES>` |
| Subagentes | sí | Archivos en `<AGENTES>` (además de los integrados `explore` y `general` vía `task`). Sin probar: que la sesión principal delegue sola en uno propio, y modelo o herramientas por agente |
| Skills | sí | `<SKILLS>`. La descripción decide el disparo: «Úsala cuando…» |
| Hooks que bloquean | no confirmado | Sin clave `hooks` en `kilo debug config` y `~/.config/kilo/hooks/` vacía. Hay plugins npm (`kilo plugin <módulo>`, clave `plugin`): pista sin probar. La red de seguridad de M1 se reduce a no poner `allow` en lo peligroso |
| Permisos | sí | `permission.bash` en `<AJUSTES>`: objeto `"<orden> *": "allow"` por patrón; `permission.external_directory` para rutas fuera del proyecto (`"/ruta/*": "allow"`) |
| Línea de estado | no | Nada en `--help` ni en la configuración. Plan B |
| Compactado | sin confirmar | Nada en `--help` ni en `kilo debug config`; esquema remoto sin descargar. Plan B |
| Modelo por nivel | parcial | `-m proveedor/modelo` por ejecución y `--variant` (esfuerzo), verificados; `kilo models` lista ~200. Enrutadores `kilo/kilo-auto/{small,efficient,balanced,frontier,free}`: solo `free` probado sin cuenta. Modelo por agente: sin confirmar |
| No interactivo trazable | sí | `--format json`: un evento por línea (`step_start`, `text`, `step_finish` con `cost` y `tokens`). Eventos de herramientas: sin observar todavía |
| Canal de permisos | no (en `run`) | `kilo run` **no pregunta**: ejecutó `touch` (no permitido en `permission.bash`) sin `--auto` y sin pedir nada. M4 no se ofrece; `kilo acp` (Agent Client Protocol) es la pista para un canal de permisos, sin probar |

## Permisos: cuidado con lo que se acumula

**`kilo run` ejecuta lo que no está permitido sin preguntar** (prueba del 2026-12-02, sin `--auto`). Las
pruebas de sesión del kit con `<NO_INTERACTIVO>` se lanzan en una carpeta desechable y con encargos que
no tocan nada fuera de ella; nunca para probar si algo «pediría permiso».

En la interfaz interactiva, «permitir siempre» añade el patrón **al final** de `permission.bash` en
`kilo.jsonc` y el resto del archivo queda igual (comprobado con `diff`). Kilo no reescribe el archivo:
una clave desconocida y un comentario sobrevivieron a una sesión, sin reordenar (solo avisa
«Unrecognized key»). Aun así, M6 lleva su registro en un archivo propio.

Cada «permitir siempre» añade un patrón a `permission.bash`. En el retorno acabaron permitidos
`"sudo *"`, `"rm *"`, `"bash *"` y `"sed *"`, que equivalen a no pedir confirmación para nada. En la
Fase 5, revisa `permission.bash` y propón quitar los patrones genéricos de órdenes que ejecutan o borran
cualquier cosa (`sudo`, `bash`, `sh`, `rm`, `python3`, `node`); deja los de solo lectura. M6 añade los
suyos con una marca para poder quitarlos (ver `modulos/06-permisos.md`).

## Perfil `terminal`

Sin probar.

## Órdenes de verificación

Las de las fases con `<NO_INTERACTIVO>` si se confirma; si no, verificación manual (el usuario abre
`kilo` en una sesión nueva, hace la pregunta y pega la respuesta).
