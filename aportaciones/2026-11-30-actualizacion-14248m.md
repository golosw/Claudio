# Retorno — actualizacion · kit v3.5 · 2026-11-30

## Sistema

| Dato | Valor |
|---|---|
| SO y versión | Ubuntu 26.04.1 LTS (kernel 7.0) |
| Escritorio | GNOME (Wayland) |
| Arquitectura · CPU · núcleos | x86_64 · AMD Ryzen 5 5500U · 12 hilos |
| RAM | 14 GB |
| GPU · VRAM | integrada (AMD Lucienne), sin GPU dedicada |
| Disco libre (aprox.) | 110 GB |
| Virtualización | KVM disponible (`/dev/kvm` con permiso para el usuario); no se usó |
| Runtimes | Python 3.14; sin Node |

## Asistente

| Dato | Valor |
|---|---|
| Programa y versión | Claude Code 2.1.332 (nativo, ruta fija) |
| Adaptador | del kit (`adaptadores/claude-code.md`) |
| Modelos usados en la actualización | Opus (hilo principal, elegido en esa sesión); sin subagentes |
| Modo de permisos | ejecución desde la interfaz gráfica propia (preguntas y permisos como diálogos) |

## Resultado

| Fase o módulo | Estado | Motivo si no quedó instalado |
|---|---|---|
| Instrucciones globales (marca v3.5) | fusionado | la nota nueva del perfil `terminal` no aplica (perfil linux) |
| Skill `actualizar` (`/tags` solo con 404 + comprobación de equipo) | fusionado | |
| Registro de instalación con identificador de equipo | instalado | |
| Fase 06, ejecutable estable | sin cambio local | el CLI ya es nativo en ruta fija y funciona con `env -i`; se anotó la ruta |
| Adaptador opencode | omitido | no es el asistente instalado |
| M1-M5, M8 | sin cambio local | no suben de versión en v3.5 |
| M6, M7 | omitido | no instalados |

Comprobación: copias previas idénticas (`cmp`, 3/3), `diff` solo con lo aprobado, y una sesión nueva
(`claude -p --allowedTools Skill`) cita literalmente las dos reglas nuevas de la skill.

Capacidades degradadas y plan B: ninguna.

## Problemas que el kit no tenía previstos

| Archivo y paso del kit | Qué decía | Qué pasó | Cambio propuesto |
|---|---|---|---|
| `actualizar.md`, §2 Descargar | «El kit no lleva código; si aparece algún archivo ejecutable o de código, para y avisa» | Desde v3.4 el kit trae `plantillas/ui-esqueleto.html` y `ui-estilo.css` (declarados en el MANIFIESTO, módulo M4). Cada actualización salta la alarma y obliga a parar e inspeccionarlos | Decir: «aparte de los archivos que el MANIFIESTO declara como plantillas (`plantillas/ui-*`), que también son dato y no se ejecutan». Comparar con la versión anterior (`cmp`) basta para ver si cambiaron |
| `promptinicial.md` / `fases/00-detectar.md`, identificador de equipo | «nombre de host y modelo, sin datos personales» | En Ubuntu el nombre de host por defecto es `<usuario>-<modelo>`: lleva el nombre del usuario | Aclarar que en el registro local puede ir tal cual, pero que en el retorno se anonimiza (`<equipo>`); o usar como identificador un resumen de `/etc/machine-id` |
| Criterios de aceptación de una skill (Fase 4) | Probar que una sesión nueva conoce la skill | `claude -p` sin herramientas solo ve la `description` de la skill, no su cuerpo, y responde que no lo sabe | En el adaptador de Claude Code: la prueba se hace con `claude -p "…" --allowedTools Skill < /dev/null` (el `< /dev/null` evita una espera de 3 s por stdin) |

## Solo al actualizar

Versión de partida → llegada: v3.4 → v3.5

| Apartado | Aplicado | Por qué no, si no |
|---|---|---|
| `plantillas/instrucciones.md` 3.5 | sí (solo la marca) | el bloque nuevo es del perfil `terminal` |
| `actualizar.md` 3.5 | sí (fusionado en la skill instalada) | |
| `fases/00-detectar.md` / `promptinicial.md` 3.5 | sí (línea `Equipo:` en el registro) | |
| `fases/06-modulos.md` 3.5 | sin cambios | ya se cumplía |
| `adaptadores/opencode.md` 3.5 | no | otro asistente |

### Lo que este sistema tiene y podría interesar al kit

- **Copias con nombre por apartado** (`backups/<archivo>.antes-vX.Y`) en vez de un tar por actualización: deshacer un solo apartado es un `cp`, y `cmp` contra el original verifica la copia al momento. Se generalizaría como recomendación en el paso 4.1 de `actualizar.md` para actualizaciones pequeñas.

## Recetas adjuntas

Ninguna.

## Anonimización

Sustituciones hechas: 1 (sin detallar).
