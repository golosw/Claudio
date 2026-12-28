# Retorno — actualización · kit v4.5 · 2026-12-28

## Sistema

| Dato | Valor |
|---|---|
| SO y versión | Ubuntu 26.04.1 LTS |
| Escritorio | GNOME Shell 50.1, Wayland |
| Arquitectura · CPU · núcleos | x86_64 · AMD Ryzen 5 serie 5000 móvil · 6 núcleos / 12 hilos |
| RAM | 14 GB |
| GPU · VRAM | Radeon integrada (Renoir), memoria compartida |
| Disco libre (aprox.) | 76 GB |
| Virtualización | KVM presente |
| Runtimes | Python 3.14.4, sin Node |

## Asistente

| Dato | Valor |
|---|---|
| Programa y versión | Claude Code 2.1.358 (nativo) |
| Adaptador | del kit (claude-code) |
| Modelos usados en la actualización | Opus (hilo principal) |
| Modo de permisos | auto |

## Resultado

| Fase o módulo | Estado | Motivo si no quedó instalado | Verificación (orden → resultado) |
|---|---|---|---|
| Instrucciones y marca v4.5 | fusionado | | VERIFICADO: copia previa comparada con `cmp` |
| Agentes `revisor-visual`, `revisor-codigo`, `control-calidad`, `depurador` | instalado | | sin verificar en un encargo real |
| Skill `orquestar` | fusionado (personalizado) | se conserva la política de delegación propia | sin verificar en un encargo real |
| Salud (`comprobar-salud.py`, 14 comprobaciones) | instalado | | VERIFICADO: `comprobar-salud.py ejecutar` → 12 OK, M10 aviso (ningún uso en 7 días), M15 falla hasta desplegar la interfaz; revisión programada a 0 días y sesión nueva `claude -p` → dio el resultado sin pedirlo |
| M4 interfaz | fusionado (personalizado), despliegue pendiente al redactar | solo «Autocontinuar y límites»; «Planificar y ejecutar» y «Buscador y comodidad» rechazados por el usuario | VERIFICADO en una copia: `e2e_avanzado`, `e2e_proyectos`, `e2e_ajustes_modulos`, `e2e_paneles_grafo` → sin fallos; `e2e_agentes` → 29 OK, 1 fallo de causa sin confirmar. No verificable aquí: continuar tras un límite de uso real (probado con un CLI falso) |
| M6 permisos ampliados | omitido | rechazado: es un equipo de uso diario | |
| M7 modelo local | fusionado, despliegue pendiente al redactar | | FALLA parcial: `e2e_m7` → 3 fallos (vídeo de varios pasos con un modelo de 2B, ya conocido, y «hola» en 2,47 s con el equipo cargado) |
| M10 memoria en grafo | fusionado | | VERIFICADO: prueba de aceptación → 30 OK; paquetes → 17 OK; base real migrada con 112 nodos |
| M11 acceso LAN | sin verificar en producción | despliegue pendiente al redactar | VERIFICADO en una copia: 38 OK |
| M12 Telegram | sin verificar en producción | despliegue pendiente al redactar | VERIFICADO en una copia: 21 OK |
| M13 red de agentes | sin verificar en producción | despliegue pendiente al redactar | VERIFICADO en una copia: red 28, cadena 5, descubrir_semilla 3, inversa 1, semilla 1 |
| M14 fondo vivo | fusionado | | VERIFICADO: servicio activo y repintando; el aspecto lo tiene que mirar el usuario |
| M15 modelos externos | instalado, despliegue pendiente al redactar | | VERIFICADO en una copia con el CLI real contra un servidor local; sin verificar con un proveedor de pago |
| M16 autocontinuar en el CLI | instalado | | VERIFICADO: `pruebas_autosec` → 18 OK; sesión real → 3 continuaciones y para |
| Hook `aviso-delegacion.py` | omitido | rechazado: se mantiene la política propia | |

Revisión aplazada: programada para 2026-12-30 (`comprobar-salud.py estado`) · resultado: pendiente

Capacidades degradadas y plan B usado: ninguna.

## Capacidades comprobadas

omitido (cuestionario hecho en el retorno de v3.6).

## Problemas que el kit no tenía previstos

| Archivo y paso del kit | Qué decía | Qué pasó | Cambio propuesto |
|---|---|---|---|
| `modulos/10-memoria-grafo.md`, esquema mínimo, y orden de aplicación en `actualizar.md` | Corregir una base con otros nombres de columna regenerándola; no dice qué pasa con lo que ya la tiene abierta | Con la base ya migrada y la interfaz aún sin reiniciar, el panel «Memoria» respondió 500 en `/grafo/datos.json`: tenía cargado el módulo anterior | Avisar de que M10 y el reinicio de M4 van en el mismo despliegue, con la base dentro de la vuelta atrás |
| `modulos/10-memoria-grafo.md`, «borrar la base y `sync`» | El vault es la fuente de verdad, así que se puede borrar la base | Los contadores de uso (`uso_count`, `ultimo_uso_en`) no están en el vault y se perderían; se conservaron migrando la base | Ofrecer una migración que renombre columnas, o decir que se pierde el historial de uso |
| `modulos/04-interfaz.md`, criterio de «Sugerencia» | Tras un turno aparece la sugerencia | El CLI no la emite en todos los turnos, tampoco con la versión anterior de la interfaz: la prueba sale distinta de una vez a otra | Que el criterio admita repetir el turno, o probarlo con un evento simulado y dejar el CLI real como comprobación aparte |

## Solo al actualizar

Versión de partida → llegada: v4.2 → v4.5

| Apartado | Aplicado | Por qué no, si no |
|---|---|---|
| Fases, agentes, salud, M10, M14, M16 | sí | |
| M4 | fusionado (personalizado) | se conserva el JS propio; dos bloques rechazados (arriba) |
| M7, M11, M12, M13, M15 | sí, con la interfaz | |
| M6, hook de delegación | no | rechazados |

## Funciones propias

Inventario: `inventario-divergencias.py --kit <kit> --interfaz <interfaz> --config <CONFIG>` contra el kit v4.5 — 21 rutas, 53 controles, 4 claves, 69 archivos, 8 de configuración.

| Función | Qué hace para el usuario | Dónde (rutas, controles, archivos) | ¿Generalizable? | Adjunta |
|---|---|---|---|---|
| Cambio rápido de cuenta | elegir, añadir y borrar cuentas del asistente, con aviso de sesión caducada | `/api/cuentas*`, `cuentas.py` | sí, opción de M4 | no |
| Pegar archivos y borradores | Ctrl+V de varios archivos con miniatura; borrador por conversación | `/api/adjuntar-portapapeles` | sí, opción de M4 | no |
| Dictado por voz local | mantener pulsado para hablar; texto provisional y envío al soltar | `/api/dictado` | sí, según el equipo | no |
| Proyectos en la lista | agrupar conversaciones en grupos plegables | `/api/proyectos` | sí, opción de M4 | no |
| Continuar en conversación nueva | abre la «parte N» con el contexto heredado y avisa si la conversación es larga | `/api/conversaciones/{}/continuar` | sí, opción de M4 | no |
| Menú lateral compacto | iconos en una fila y tarjeta de sistema plegable | `#btn-compactar` | sí | no |
| Esfuerzo por conversación | nivel de razonamiento distinto en cada una | `app.py`, `static/app.js` | sí | no |
| Frases de skills editables | cambiar el texto con que se ofrece cada skill | `/api/skills/etiquetas` | sí | no |
| Disco y memoria en el panel | disco de proyectos y consumo de la interfaz frente a su techo | `app.py`, `static/app.js` | sí | no |
| Aviso de versión nueva del CLI | avisa una vez por conversación y no actualiza sin permiso | `hooks/aviso_cli.py` | sí | no |
| Escudo sudo ampliado | veta también lecturas de secretos y rutas de una lista configurable | `hooks/sudo_guard.py` | sí, opción de M1 | no |
| Transcripciones caducadas | si el CLI ya borró la sesión, la regenera desde la conversación guardada | `transcripciones.py`, `/api/sesiones/{}/reanudar` | sí, opción de M4 | no |

## Anonimización

Sustituciones hechas: 0 (redactado sin datos personales y comprobado con una búsqueda).
