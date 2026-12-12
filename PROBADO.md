# Dónde se ha probado el kit

Cada fila sale de un informe de retorno (`aportaciones/` o una propuesta abierta) o de una prueba
del mantenedor con evidencia guardada. Aquí no entra nada que no tenga una de esas dos fuentes. Para
añadir una fila, ver la lista de `aportaciones/README.md`.

## Resumen por programa

| Programa | Estado | Equipos distintos | Perfiles | Versiones del programa |
|---|---|---|---|---|
| Claude Code | probado de principio a fin | 3 (Windows 11 gestionado, Ubuntu 26.04, Ubuntu 24.04 en pruebas automáticas) | `linux`, `windows` | 2.1.32x–2.1.332 |
| opencode | probado por colaboradores | 2 (Android/Termux, Armbian), los dos aarch64 sin escritorio | `terminal` | 2.0.31, 2.3.2 |
| Kilo CLI | probado una vez, con cuestionario | 1 (Ubuntu en USB live) | `linux` | 7.8.40 |
| Codex CLI | sin probar | — | — | — |
| Gemini CLI | sin probar | — | — | — |

Perfil `macos`: sin probar en ningún programa.

## Retornos y pruebas

| Fecha | Kit | Tipo | Sistema | Arquitectura | Perfil | Programa | Fuente |
|---|---|---|---|---|---|---|---|
| 2026-11-19 | 3.2 | instalación | Windows 11 Enterprise 26300, equipo gestionado | x86_64 | `windows` | Claude Code 2.1.328 | `aportaciones/2026-11-19-instalacion-5v1uon.md` |
| 2026-11-20 | 3.4 | actualización | Android 13, Termux 0.118.3 | aarch64 | `terminal` | opencode 2.0.31 | propuesta #3 |
| 2026-11-22 | 3.4 | instalación | Armbian 26.11 (Debian 12), en remoto | aarch64 | `terminal` | opencode 2.3.2 | propuesta #5 |
| 2026-11-25 | 3.2→3.4 | actualización | Windows 11 Enterprise 26300, equipo gestionado (el mismo del 2026-11-19) | x86_64 | `windows` | Claude Code 2.1.328 | propuesta #6 |
| 2026-11-25 | 3.2→3.4 | actualización | Ubuntu 26.04.1, GNOME Wayland | x86_64 | `linux` | Claude Code 2.1.326 | propuesta #7 |
| 2026-11-30 | 3.4→3.5 | actualización | Ubuntu 26.04.1 (el mismo del 2026-11-25) | x86_64 | `linux` | Claude Code 2.1.332 | propuesta #8 |
| 2026-12-02 | 3.5 | instalación + cuestionario | Ubuntu en USB live | x86_64 | `linux` | Kilo CLI 7.8.40 | prueba del mantenedor |
| 2026-11-16 a 2026-12-04 | 3.0, 3.3, 3.5, 3.6 | instalación automática en carpeta aislada, sin módulos (3.6: también retorno local con cuestionario; C7 y C14 verificados, C11 solo en sesión interactiva) | Ubuntu 24.04 LTS | x86_64 | `linux` | Claude Code 2.1.x | pruebas del mantenedor |
| 2026-12-11 | 3.6 + M10 | instalación automática en carpeta aislada con M10 (grafo de memoria): pruebas del módulo 35/35, `sync` idempotente, búsqueda antes de responder citando la nota, hook verificado con entrada simulada; vista de red y hook en sesión interactiva sin confirmar | Ubuntu 24.04 LTS | x86_64 | `linux` | Claude Code 2.1.325 | prueba del mantenedor |
| 2026-12-12 | 3.7 + M11–M13 | copia aislada con CLI falso en la LAN real: cadena de tres agentes (este kit → otra instalación → agente de otra implementación → vuelta), sobre síncrono del otro protocolo con respuesta en ~3,5 min; hallazgos llevados a M11–M13 (ver CAMBIOS, «Sin publicar») | Ubuntu 24.04 LTS, carpeta en disco exFAT | x86_64 | `linux` | CLI falso | prueba del mantenedor |
| 2026-12-12 | 3.7 + M11–M13 | banco de dos copias aisladas de la red real (descubrimiento en otro puerto) hecho solo con su script de preparación: M11 30/30 y entrada con formulario en navegador automatizado 13/13; red de agentes de punta a punta 26/26 (descubrimiento, sobre, flujos, canal de mensajería falso), panel «Agentes» 26/26 y «Descubrir» 11/11 (incluido un agente que solo se anuncia a los 10 s). Entrada desde otro equipo real de la LAN y aspecto de la página de entrada: confirmados por el usuario; «Descubrir» entre dos equipos reales, también | Ubuntu 24.04 LTS, carpeta en disco exFAT | x86_64 | `linux` | CLI falso | prueba del mantenedor |

## Lo que nunca se ha probado

- Codex CLI y Gemini CLI: los adaptadores salen solo de la documentación.
- macOS.
- Una instalación desde cero en Windows sin interfaz previa, y la Fase 9 con envío real a GitHub.
- El cuestionario de capacidades en opencode, y la regla «permitir siempre» de C11 en Claude Code (solo interactiva).
