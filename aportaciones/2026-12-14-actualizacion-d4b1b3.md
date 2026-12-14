# Retorno — actualización · kit v4.1 · 2026-12-14

## Sistema

| Dato | Valor |
|---|---|
| SO y versión | Ubuntu 26.04.1 LTS (kernel 7.0) |
| Escritorio | GNOME 50 (Wayland) |
| Arquitectura · CPU · núcleos | x86_64 · AMD Ryzen 5 5500U · 12 hilos |
| RAM | 14 GB |
| GPU · VRAM | integrada (AMD), sin GPU dedicada |
| Disco libre (aprox.) | 96 GB |
| Virtualización | KVM disponible; no se usó |
| Runtimes | Python 3.14; sin Node |

## Asistente

| Dato | Valor |
|---|---|
| Programa y versión | Claude Code 2.1.339 (nativo, ruta fija) |
| Adaptador | del kit (`adaptadores/claude-code.md`) |
| Modelos usados en la actualización | Opus (hilo principal); subagente `implementador` (sonnet) para el código de la interfaz |
| Modo de permisos | ejecución desde una interfaz gráfica propia (M4), modo automático |

## Resultado

| Fase o módulo | Estado | Motivo si no quedó instalado |
|---|---|---|
| Instrucciones (marca) | fusionado | solo cambia la marca |
| M11 3.8 | instalado (despliegue diferido) | — |
| M12 3.8 | instalado (despliegue diferido) | — |
| M13 3.8 | instalado salvo «Otros protocolos» | no hay otra implementación en la red |
| M14 4.1 | omitido | el usuario no lo quiso por ahora |

## Problemas que el kit no tenía previstos

| Archivo y paso del kit | Qué decía | Qué pasó | Cambio propuesto |
|---|---|---|---|
| `modulos/13-red-agentes.md`, Descubrimiento | «puerto de descubrimiento común (fijo por defecto, configurable)» | No da el número; cada instalación podría elegir uno distinto y quedar sorda a las demás. Se eligió el puerto HTTP habitual de M4 para seguir oyendo a las instalaciones v3.7 | Fijar el número en el módulo y decir cómo convive con las v3.7, que escuchan UDP en su puerto HTTP |
| `modulos/13-red-agentes.md`, Descubrimiento | `SO_REUSEADDR`/`SO_REUSEPORT` para que varias copias compartan el puerto | En Linux, con `SO_REUSEPORT` un datagrama unicast llega solo a uno de los sockets; la respuesta unicast a un `sondeo` no llegaba a todas las copias del equipo | Avisar de ello: responder al sondeo también por difusión |
| `modulos/13-red-agentes.md`, Llamada y criterio «Cadena» | `saltos + 1` al heredar; el criterio exige `saltos` 2 en C tras A→B→C | Solo cuadra si el primer sobre lleva `saltos` 1; el módulo no dice el valor inicial | Decir el valor inicial (1) o ajustar el criterio a 1 |
| `modulos/13-red-agentes.md`, Límites | límite de anuncios por IP y minuto | Con varias copias en un equipo (misma IP) y difusión por interfaz más `255.255.255.255`, cada anuncio salía duplicado y agotaba el límite | Avisar de no duplicar destinos de difusión, o contar el límite por `id` además de por IP |
| `actualizar.md` paso 5 (interfaz gráfica) | subagentes para adaptar la interfaz | Dentro de la interfaz, un subagente reanudado en segundo plano murió al cerrarse el turno y dejó la etapa a medias | Indicar que, desde la interfaz, los subagentes van siempre en primer plano y que reanudar uno (mensaje a un agente ya terminado) también corre en segundo plano |

## Solo al actualizar

Versión de partida → llegada: v3.7 → v4.1

| Apartado | Aplicado | Por qué no, si no |
|---|---|---|
| Plantilla de instrucciones | sin cambios (misma versión) | — |
| M11 3.7 → 3.8 | sí | — |
| M12 3.7 → 3.8 | sí | — |
| M13 3.7 → 3.8 | sí, sin «Otros protocolos» | sin otra implementación que probar |
| M14 (nuevo) | no | decisión del usuario |
