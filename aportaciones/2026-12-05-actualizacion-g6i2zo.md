# Retorno — actualizacion · kit v3.6 · 2026-12-05

## Sistema

| Dato | Valor |
|---|---|
| SO y versión | Windows 11 Enterprise, build 26300 (equipo gestionado por una organización: MDM y SCCM) |
| Escritorio | Windows (interfaz ClaudioUI) |
| Arquitectura · CPU · núcleos | AMD64 · Intel Core i7 de 12.ª gen. (portátil) · 10 núcleos / 12 hilos |
| RAM | 32 GB |
| GPU · VRAM | Intel Iris Xe (integrada) |
| Disco libre (aprox.) | ~630 GB |
| Virtualización | WSL disponible |
| Runtimes | PowerShell 5.1, Git Bash, Python 3.13 (ámbito de usuario); sin Node ni Docker |

## Asistente

| Dato | Valor |
|---|---|
| Programa y versión | Claude Code 2.1.328 dentro de ClaudioUI |
| Adaptador | del kit (`claude-code`) |
| Modelos usados en la instalación | Opus 5.5 en el hilo principal; Sonnet 5.5 (defecto de `-p`) y Haiku 5.5 en las pruebas |
| Modo de permisos | auto (sin `defaultMode` en ajustes) |

## Resultado

| Fase o módulo | Estado | Motivo si no quedó instalado |
|---|---|---|
| Copia de seguridad | hecho | tar.gz con el mismo número de ficheros que el origen (sin `skills/synced`) |
| Plantilla de instrucciones | fusionado | solo cambia la marca de versión y la fila de M9; lo demás ya estaba |
| Skill `actualizar` | fusionado | 404→/tags, identificador de equipo, perfil ausente, excepción de plantillas, copia por archivo, reinicio desacoplado de la interfaz |
| Adaptador / fases 00-09 | omitido | instalación ya hecha; un dato (app y CLI con el mismo nombre de proceso) pasado a la memoria |
| M2 / M4 | omitido | sin cambios aplicables; la interfaz se actualiza con su propio instalador |
| M6 | omitido | no instalado |
| M9 GitHub (nuevo) | instalado | — |
| Línea de estado | sin verificar | solo la confirma la persona en una sesión interactiva |

Capacidades degradadas y plan B usado: ninguna.

## Capacidades comprobadas

| Id | Capacidad | Resultado (una línea) | Estado | ¿Coincide con el adaptador? |
|---|---|---|---|---|
| C1 | Versión y detección | 2.1.328; detectado por AI_AGENT/CLAUDECODE | VERIFICADO | sí |
| C2 | Ayuda | `--help` lista las opciones esperadas | VERIFICADO | sí |
| C3 | No interactivo | `-p` stream-json rc0, eventos system/assistant/result | VERIFICADO | sí |
| C4 | Permisos sin interfaz | orden no permitida denegada al momento (permission_denials), sin esperar | VERIFICADO | sí |
| C5 | Sesiones | `--resume` y `--continue` recuperan el contexto | VERIFICADO | sí |
| C6 | Modelos | `--model haiku` → haiku; `model:` del frontmatter de agentes respetado | VERIFICADO | sí |
| C7 | Esquema de configuración | statusLine, hooks, permissions, model presentes; sin autoCompactWindow en el esquema | VERIFICADO | sí |
| C8 | Instrucciones locales | solo lee el CLAUDE.md, no otros nombres | VERIFICADO | sí |
| C9 | Skills | skill de prueba cargada con la herramienta Skill | VERIFICADO | sí |
| C10 | Agentes propios | subagente de prueba invocado con su modelo; `claude agents` pide terminal interactiva | VERIFICADO | parcial (ver problemas) |
| C11 | Reescritura de ajustes | clave y formato conservados; «permitir siempre» solo interactivo | VERIFICADO / NO VERIFICADO | sí |
| C12 | Hooks y línea de estado | hook PreToolUse bloquea con exit 2 solo si el matcher incluye PowerShell | VERIFICADO | parcial (ver problemas) |
| C13 | Compactado | `--autocompact` en la ayuda; ajuste autoCompactWindow aplicado | VERIFICADO (config) | sí |
| C14 | Restauración | diff de la copia vacío excluyendo `.trash` | VERIFICADO | parcial (ver problemas) |

## Problemas que el kit no tenía previstos

| Archivo y paso del kit | Qué decía | Qué pasó | Cambio propuesto |
|---|---|---|---|
| `plantillas/cuestionario-capacidades.md`, C12 (y M1 en Windows si se usa hook) | hook con matcher `Bash` | en Windows el modelo eligió la herramienta PowerShell y el hook no saltó; con `Bash\|PowerShell` bloqueó | en el perfil windows, matcher `Bash\|PowerShell` en todo hook de shell |
| `plantillas/cuestionario-capacidades.md`, C14 | copiar `skills/*` y comparar con diff | el glob no copia carpetas ocultas; la sincronización de skills de claude.ai deja `skills/.trash` → diff falso | copiar con `cp -a skills/. destino/` o excluir `.trash` en el diff |
| adaptador `claude-code`, agentes | listar agentes con `claude agents` | sin terminal interactiva no lista; sugiere `--json` | en modo no interactivo usar `claude agents --json` o leer `~/.claude/agents/` |

## Solo al actualizar

Versión de partida → llegada: v3.4 → v3.6

| Apartado | Aplicado | Por qué no, si no |
|---|---|---|
| Plantilla de instrucciones | sí (fusión) | — |
| `actualizar.md` → skill | sí (fusión) | — |
| Adaptador claude-code | parcial | dato app/CLI a la memoria; el resto ya cubierto |
| Fases 00/01/05/06/09 | no | solo afectan a instalaciones nuevas |
| M2 | no | ya cumplía |
| M4 (plantillas ui-*) | no | la interfaz instalada se actualiza con su instalador |
| M6 | no | módulo no instalado |
| M9 (nuevo) | sí | skills `github-repo-nuevo` (con `revisar-repo.sh` idéntico a la plantilla) y `github-posicionamiento`; revisor: repo sucio rc1 con 4 bloqueos, limpio rc0, vacío rc2; sesión nueva cargó la skill de posicionamiento ante «revisa si este repo está bien posicionado» y solo hizo lecturas |

### Lo que este sistema tiene y podría interesar al kit

- **Nota de memoria «app y CLI con el mismo nombre de proceso»**: en Windows la app de escritorio y el CLI se llaman los dos `claude.exe`; parar por nombre puede matar la sesión actual. El procedimiento (filtrar por `ExecutablePath`, parar por PID) podría ir al perfil windows del adaptador como regla, no solo como dato.
- **Red de seguridad duplicada por herramienta**: las reglas `permissions.deny` existen para Bash y para PowerShell (y Read). El kit podría generar ambas variantes en el perfil windows de forma explícita.

## Anonimización

Sustituidos: nombre de usuario, nombre del asistente personal, rutas de usuario, correo, cuenta de GitHub, nombre del equipo y nombres de proyectos. Búsqueda final de datos personales (usuario, nombre, correo, rutas, equipo, proyectos): 0 aciertos salvo el falso positivo «afectan».
