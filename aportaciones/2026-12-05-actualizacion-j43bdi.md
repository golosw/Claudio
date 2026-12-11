# Retorno — actualizacion · kit v3.6 · 2026-12-05

## Sistema

| Dato | Valor |
|---|---|
| SO y versión | Ubuntu 26.04.1 LTS (kernel 7.0) |
| Escritorio | GNOME (Wayland) |
| Arquitectura · CPU · núcleos | x86_64 · AMD Ryzen 5 5500U · 12 hilos |
| RAM | 14 GB |
| GPU · VRAM | integrada (AMD), sin GPU dedicada |
| Disco libre (aprox.) | 110 GB |
| Virtualización | KVM disponible; no se usó |
| Runtimes | Python 3.14; sin Node |

## Asistente

| Dato | Valor |
|---|---|
| Programa y versión | Claude Code 2.1.332 (nativo, ruta fija) |
| Adaptador | del kit (`adaptadores/claude-code.md`) |
| Modelos usados en la actualización | Opus (hilo principal); sesiones `claude -p` del cuestionario con el modelo por defecto (Sonnet); un subagente de prueba con Haiku |
| Modo de permisos | ejecución desde una interfaz gráfica propia (preguntas como diálogos), modo automático |

## Resultado

| Fase o módulo | Estado | Motivo si no quedó instalado |
|---|---|---|
| Instrucciones globales (marca v3.6) | fusionado | la frase nueva sobre equipos gestionados se omitió por decisión del usuario (equipo personal, no gestionado) |
| Skill `actualizar` (plantillas del MANIFIESTO, copia por archivo, reinicio desacoplado) | fusionado | |
| Registro: perfil y «no gestionado» | instalado | |
| M4 interfaz 3.6 | sin cambio local | la interfaz instalada ya cumplía temporal único, `#btn-lateral` y token en scripts de salud |
| M2 3.6, fases 00/01/05/06 | sin cambio local | nada aplicable (Chromium ya funciona, CLI nativo, Escritorio existe) |
| M9 GitHub | ofrecido, no instalado | decisión del usuario |
| M6, adaptadores Kilo/opencode | omitido | no instalado / otro programa |

Comprobación: copias `.antes-v3.6` verificadas con `cmp` (3/3); `diff` solo con lo aprobado; una sesión nueva
`claude -p … --allowedTools Skill` cargó la skill `actualizar` y citó la regla nueva de las plantillas.

Capacidades degradadas y plan B: ninguna.

## Capacidades comprobadas

| Id | Capacidad | Resultado (una línea) | Estado | ¿Coincide con el adaptador? |
|---|---|---|---|---|
| C1 | Versión y detección | 2.1.332; `~/.local/bin/claude` → binario nativo versionado; variables `AI_AGENT`, `CLAUDECODE`, `CLAUDE_CODE_*` (incluye `CLAUDE_CODE_MESSAGING_TOKEN`: solo nombre) | VERIFICADO | sí |
| C2 | Ayuda | `--help` lista subórdenes (`agents`, `auth`, `mcp`, `plugin`…) y opciones `-p`, `--resume`, `--continue`, `--model`, `--agent(s)`, `--settings`, `--autocompact` | VERIFICADO | sí |
| C3 | No interactivo | `claude -p … --output-format stream-json --verbose` rc=0; eventos `system/init`, `assistant`, `rate_limit_event`, `result/success`; trae coste, tokens y modelo | VERIFICADO | sí |
| C4 | Permisos sin interfaz | orden no permitida en `-p`: denegada sin esperar, listada en `permission_denials`, archivo no creado | VERIFICADO | sí |
| C5 | Sesiones | `--resume <session_id>` y `--continue` recuerdan la palabra; ninguna se cuelga | VERIFICADO | sí |
| C6 | Modelos | `--model` por sesión, `model:` en el frontmatter por agente, `--fallback-model`; no hay orden que liste modelos | SUPUESTO (ayuda y archivos) | sí |
| C7 | Esquema de configuración | 142 claves; hay `hooks`, `statusLine`, `model`, `permissions`, `enabledPlugins`, `agent`, `autoCompactEnabled`, `claudeMd`; no `autoCompactWindow` | VERIFICADO | sí (el adaptador ya avisa de `autoCompactWindow`) |
| C8 | Instrucciones locales | solo carga `CLAUDE.md` (PERA); `AGENTS.md`, `GEMINI.md` y otros no; señuelo rechazado; sin herramientas | VERIFICADO | sí |
| C9 | Skills | skill en `<CONFIG>/skills/<n>/SKILL.md` cargada con la herramienta `Skill` (con `--allowedTools Skill`) | VERIFICADO | sí |
| C10 | Agentes propios | agente en `<CONFIG>/agents/<n>.md` invocado (`Agent`, `subagent_type`) y respondió; `claude agents --json` lista sesiones en marcha, no definiciones | VERIFICADO | parcial: ver Problemas |
| C11 | Reescritura de ajustes | clave desconocida de primer nivel conservada; orden y formato intactos (JSON sin comentarios); regla «permitir siempre» no probada | VERIFICADO (sesión corta) · NO VERIFICADO (solo interactivo) | sí |
| C12 | Hooks y línea de estado | hook `PreToolUse` (pasado con `--settings`) bloqueó `echo PRUEBA-HOOK` con exit 2; `statusLine` en esquema y en uso | VERIFICADO | sí |
| C13 | Compactado | automático; umbral con `--autocompact` y `autoCompactWindow` (fuera del esquema, funciona) | SUPUESTO (ayuda; umbral verificado en una versión anterior) | sí |
| C14 | Restauración | `diff -r` de ajustes, instrucciones, agentes, skills y memoria contra la copia previa: vacío | VERIFICADO | — |

## Problemas que el kit no tenía previstos

| Archivo y paso del kit | Qué decía | Qué pasó | Cambio propuesto |
|---|---|---|---|
| `plantillas/cuestionario-capacidades.md`, C10 | «¿Lo lista el programa?» | En Claude Code 2.1.332 `claude agents` exige terminal interactiva y `claude agents --json` lista **sesiones en marcha** (pid, carpeta, estado), no las definiciones de subagentes | En el adaptador de Claude Code: «no hay orden no interactiva que liste las definiciones de subagentes; la prueba es invocarlo». En el cuestionario: aceptar `NO APLICA` en la parte del listado si el programa no lo tiene |
| `plantillas/cuestionario-capacidades.md`, C12 | Probar un hook que bloquee una orden | Probarlo editando `<AJUSTES>` toca la configuración en uso (aquí, la de una interfaz que está atendiendo la sesión) | Sugerir `claude -p … --settings <archivo-de-prueba.json>` con el hook solo en la carpeta de pruebas: no toca `<AJUSTES>` y basta para C12 |
| `fases/09-retorno.md`, 2b | Correr el cuestionario como parte del retorno | Con el CLI se avisa en stderr de que la sesión caduca en unos días; no afecta a las pruebas, pero se cuela en la salida si no se redirige | Pedir que las salidas copiadas sean solo stdout o filtrar avisos del programa |

## Solo al actualizar

Versión de partida → llegada: v3.5 → v3.6

| Apartado | Aplicado | Por qué no, si no |
|---|---|---|
| `plantillas/instrucciones.md` 3.6 | sí, solo la marca | la frase de equipos gestionados no aplica (decisión del usuario) |
| `actualizar.md` 3.6 | sí (fusionado en la skill) | |
| `modulos/04-interfaz.md` y plantillas `ui-*` 3.6 | sin cambios | ya se cumplía |
| `modulos/02-navegador.md`, fases 00/01/05/06 3.6 | sin cambios | nada aplicable |
| `modulos/09-github.md` (nuevo) | no | el usuario no lo quiere ahora |
| `adaptadores/kilo.md`, `modulos/06-permisos.md` | no | otro programa / no instalado |

### Lo que este sistema tiene y podría interesar al kit

- **Hook de prueba por `--settings`**: para cualquier prueba que necesite un hook o un ajuste temporal, pasarlo en un archivo propio de la sesión de prueba evita tocar y restaurar la configuración global. Se generalizaría como nota del adaptador de Claude Code.

## Recetas adjuntas

Ninguna.

## Anonimización

Sustituciones hechas: 3 (sin detallar).
