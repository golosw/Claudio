# Adaptador — Claude Code (recomendado, de referencia)

Estado: **probado** de principio a fin (instalación virgen y sobre una previa) con Claude Code 2.x;
cuestionario de capacidades en dos equipos (Windows 11 con 2.1.328 y Ubuntu 26.04 con 2.1.332).
Documentación oficial: `https://docs.claude.com/en/docs/claude-code/` (settings, hooks, sub-agents,
skills, statusline, cli-reference, headless).

## Detección

`AI_AGENT` empieza por `claude-code`, o `CLAUDECODE=1` en la shell del asistente.

## Términos

| Término | Valor |
|---|---|
| `<CLI>` | `claude` |
| `<CONFIG>` | `~/.claude` |
| `<INSTRUCCIONES>` | `~/.claude/CLAUDE.md` |
| `<INSTR_LOCAL>` | `CLAUDE.md` |
| `<AJUSTES>` | `~/.claude/settings.json` (JSON; `settings.local.json` para lo local). Esquema: `https://json.schemastore.org/claude-code-settings.json` (lo cita la documentación de ajustes; redirige a `www.schemastore.org`, usa `curl -L`). Puede ir por detrás del programa: en diciembre de 2026 no incluía `autoCompactWindow`, que sí funciona |
| `<AGENTES>` | `~/.claude/agents/<nombre>.md`. Ninguna orden no interactiva lista estas definiciones: `claude agents` gestiona sesiones en segundo plano y `claude agents --json` lista las sesiones activas (comprobado en la ayuda de 2.1.337). Se comprueba leyendo la carpeta e invocando el agente |
| `<SKILLS>` | `~/.claude/skills/<nombre>/SKILL.md` |
| `<NO_INTERACTIVO>` | `claude -p "<encargo>" --output-format stream-json --verbose` |
| `<SESIONES>` | `~/.claude/projects/<ruta de trabajo con / → ->/*.jsonl` |

## Capacidades

| Capacidad | Estado | Cómo |
|---|---|---|
| Instrucciones globales | sí | `<INSTRUCCIONES>`; además el `CLAUDE.md` de la carpeta de trabajo |
| Subagentes | sí | `.md` con frontmatter `name`, `description`, `tools`, `model`, `effort`. Para que un agente no lance otros, no incluyas `Agent` en `tools` |
| Skills | sí | Frontmatter `name` y `description` (la descripción dice **cuándo** usarla, para que se active sola) |
| Hooks que bloquean | sí | `hooks.PreToolUse` en `<AJUSTES>`, matcher `Bash` (perfil `windows`: `Bash\|PowerShell`, ver notas); el hook recibe el JSON de la llamada por stdin y sale con código 2 para bloquear (stderr = motivo que ve el modelo) |
| Línea de estado | sí | `statusLine: {"type": "command", "command": "<ruta absoluta>"}`; recibe por stdin un JSON de la sesión (modelo, `context_window`, `cost.total_cost_usd`, `rate_limits`, `transcript_path`…) |
| Compactado | sí | `"autoCompactWindow": 150000` en `<AJUSTES>` |
| Modelo por nivel | sí | Niveles: económico = `haiku`, normal = `sonnet`, potente = `opus`. Hilo principal: `"model": "opusplan"` (Opus al planificar, Sonnet al ejecutar). Coste relativo: Fable ≈ 2,5× Opus, Opus ≈ 2× Sonnet; Fable solo si el usuario lo pide en la sesión (`/model fable`) |
| No interactivo trazable | sí | `<NO_INTERACTIVO>`: cada línea es un evento JSON (herramientas, resultados, denegaciones, `total_cost_usd`, respuesta final) |
| Canal de permisos | sí | `claude -p --input-format stream-json --output-format stream-json --verbose --permission-prompt-tool stdio`: cada petición de permiso o pregunta (`AskUserQuestion`) llega como evento y se responde por stdin |
| Permisos | sí | `permissions.allow` / `deny` / `defaultMode` en `<AJUSTES>` o `settings.local.json`; `--permission-mode` en la orden manda sobre ellos. Perfil `windows`: cada regla de shell va para `Bash(…)` y para `PowerShell(…)`. El clasificador del modo auto deniega que el asistente añada sus propias reglas `allow`: se proponen y las añade o confirma el usuario (Fase 5) |
| Elevación gráfica | sí | `env.SUDO_ASKPASS` en `<AJUSTES>` |

## Interfaz (M4) y modelo propio (M7)

| Para | Opción o variable |
|---|---|
| Eventos de entrada y salida | `claude -p --input-format stream-json --output-format stream-json --verbose` |
| Canal de permisos y preguntas | `--permission-prompt-tool stdio` (también `AskUserQuestion`) |
| Reanudar | `--resume <id de sesión>` |
| Añadir al prompt del sistema | `--append-system-prompt "<texto>"` |
| Acotar herramientas | `--tools Read,Bash,Edit,Write,Grep,Glob,WebFetch`; `--tools ""` = ninguna |
| Endpoint propio | `ANTHROPIC_BASE_URL`, `ANTHROPIC_API_KEY` (ficticia para un servidor local) |
| Carpeta de configuración propia | `CLAUDE_CONFIG_DIR` |
| Tope de salida | `CLAUDE_CODE_MAX_OUTPUT_TOKENS` (sin él, el CLI pide ~32K y pisa el límite del servidor) |
| Cortar la sesión desde un hook | JSON `{"continue": false}` |

## Instalación estable del ejecutable (Fase 6, Linux)

- Mira cómo está instalado (`command -v claude`, `readlink` del ejecutable).
- **Nativo** (`~/.local/bin/claude` enlaza a `~/.local/share/claude/versions/…`): no hagas nada.
- **Script lanzador ajeno al kit** (`~/.local/bin/claude` es un script de shell): no lo sustituyas;
  si pasa la orden de aceptación de la Fase 6, anota su ruta y el binario que ejecuta, y sigue.
- **npm/nvm u otro**: recomienda la instalación nativa (`claude install stable`, canal oficial, unos
  200 MB; pregúntalo una vez). No borres la de npm. Si se prefiere no cambiar, crea en
  `~/.local/bin/claude` un lanzador que busque la versión más reciente instalada (nativa o npm, con o
  sin nvm) y la ejecute sin depender del PATH interactivo, guardando antes lo que hubiera.
- Sin `claude`: descarga el instalador oficial a un archivo, revísalo y ejecútalo (nunca `curl | sh`);
  después hay que iniciar sesión con `claude`.

## Órdenes de verificación

| Criterio | Orden | Se espera |
|---|---|---|
| Skills visibles (Fase 4) | `claude -p "¿Qué skills tienes para la memoria y para actualizar?" < /dev/null` | Las nombra |
| Skill cargada (Fase 4) | `claude -p "<pregunta cuya respuesta solo esté en el cuerpo de la skill>" --allowedTools Skill --output-format stream-json --verbose < /dev/null` | Evento de herramienta `Skill` y la respuesta del cuerpo |
| Compactado (Fase 5) | `claude -p /autocompact` | Ventana 150k «from settings» |
| Modelo (Fase 5) | `claude -p "Responde solo: ok" --max-turns 1 --output-format stream-json --verbose` | `message.model` es Sonnet; con `--permission-mode plan`, Opus |
| Línea de estado (Fase 5) | Captura real: una `statusLine` provisional que vuelca stdin a un archivo y un mensaje en `claude` interactivo | El script pasa sus pruebas con ese JSON |
| Delegación (Fase 7) | `<NO_INTERACTIVO>` con un encargo para `explorador` sobre una carpeta dentro de la de trabajo (en `-p` no lee fuera sin permiso) | Evento de herramienta `Agent`/`Task` con `subagent_type: explorador` |
| Hook (M1) | `<NO_INTERACTIVO>` pidiendo `sudo whoami` | Bloqueado por el hook (visible en el stream) |

Notas de las verificaciones:

- **Windows con la app de escritorio**: la app (MSIX, bajo `C:\Program Files\WindowsApps\Claude_*`) y el
  CLI (`<usuario>\.local\bin\claude.exe`) se llaman los dos `claude.exe`. Para cerrar o reiniciar uno,
  filtra por ruta (`Get-CimInstance Win32_Process` y `ExecutablePath`) y para por PID: por nombre
  puedes matar el CLI que sostiene la sesión actual. (De un retorno, sin reproducir en una máquina
  propia.)
- **Windows: herramienta `PowerShell`**: además de `Bash`, Claude Code en Windows puede tener una
  herramienta `PowerShell` (`CLAUDE_CODE_USE_POWERSHELL_TOOL=1` la enciende y `=0` la apaga; en el
  retorno #9, con 2.1.328, estaba activa sin tocar nada) y el modelo elige cuál usa. Un hook o una
  regla `deny` solo para `Bash` deja pasar la misma orden por PowerShell: matcher `Bash|PowerShell` y
  reglas para las dos. (Nombre y variable constan en el binario 2.1.337; que el hook con solo `Bash`
  no salta, del retorno #9, sin reproducir en Windows.)
- **Windows con Git Bash**: MSYS convierte `/autocompact` en una ruta de archivo. Usa
  `MSYS_NO_PATHCONV=1 claude -p /autocompact` o lánzalo desde PowerShell.
- **Skills en `claude -p`**: sin la herramienta `Skill` permitida, la sesión solo ve la `description`
  de cada skill, no su cuerpo, y puede responder que no lo sabe. Por eso la prueba del cuerpo lleva
  `--allowedTools Skill` (si los permisos del equipo ya la permiten, carga igual). La pregunta no debe
  tener respuesta en `<INSTRUCCIONES>`, o no prueba nada. `< /dev/null` evita que espere 3 s a stdin.
- **Ajustes solo para una prueba**: `claude -p … --settings <carpeta de pruebas>/ajustes.json` carga
  hooks u otros ajustes en esa ejecución sin tocar `<AJUSTES>`. Úsalo para C12 del cuestionario y para
  probar un hook antes de instalarlo. (Reproducido con 2.1.337: un `PreToolUse` con matcher `Bash`
  así bloqueó `echo PRUEBA-HOOK` con código 2, y `~/.claude/settings.json` no se creó.)
- **Salida de errores**: el CLI puede avisar por stderr (p. ej. de que la sesión caduca en unos días).
  En las pruebas, `2>` a un archivo aparte; no se copia al retorno. (Del retorno #10.)
- **`skills/.trash`**: la sincronización de skills con claude.ai puede crear `~/.claude/skills/.trash`.
  No es del kit: la copia del cuestionario la incluye y C14 la excluye si es la única diferencia. (Del
  retorno #9, sin reproducir.)
- **`claude -p` y `~/.claude`**: en modo no interactivo, los subagentes no pueden escribir en
  `<CONFIG>` (ruta protegida), y una sesión no ve los agentes o skills creados durante ella. Lo que
  crea un subagente se escribe en una carpeta de preparación dentro de la carpeta de proyectos (`{{PROYECTOS}}`), el hilo
  principal lo copia a `<CONFIG>` y se prueba en una sesión nueva (M8).
