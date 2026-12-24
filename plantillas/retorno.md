# Retorno — {{TIPO}} · kit {{VERSION}} · {{FECHA}}

<!-- Plantilla de la Fase 9. Sin datos personales: ver la sección «Anonimizar» de fases/09-retorno.md.
     Borra las secciones que no apliquen; no inventes datos que no hayas comprobado. -->

## Sistema

| Dato | Valor |
|---|---|
| SO y versión | |
| Escritorio | |
| Arquitectura · CPU · núcleos | |
| RAM | |
| GPU · VRAM | |
| Disco libre (aprox.) | |
| Virtualización | |
| Runtimes | |

## Asistente

| Dato | Valor |
|---|---|
| Programa y versión | |
| Adaptador | del kit / genérico |
| Modelos usados en la instalación | |
| Modo de permisos | |

## Resultado

| Fase o módulo | Estado | Motivo si no quedó instalado | Verificación (orden → resultado) |
|---|---|---|---|
| | instalado / fusionado / omitido / fallido / sin verificar | | VERIFICADO / FALLA / no verificable aquí: `orden` → salida resumida |

<!-- «Instalado» sin verificación no vale: lo que no se probó va como «sin verificar». -->

Revisión aplazada: programada para AAAA-MM-DD (`comprobar-salud.py estado`) · resultado: pendiente / pasa / FALLA en …

Capacidades degradadas y plan B usado:

## Capacidades comprobadas

<!-- Tabla resumen de plantillas/cuestionario-capacidades.md (Fase 9, punto 2b). Mismos Id en todos los
     retornos. Si se omitió: «omitido por el usuario». -->

| Id | Capacidad | Resultado (una línea) | Estado | ¿Coincide con el adaptador? |
|---|---|---|---|---|
| C1 | Versión y detección | | | |
| C2 | Ayuda | | | |
| C3 | No interactivo | | | |
| C4 | Permisos sin interfaz | | | |
| C5 | Sesiones | | | |
| C6 | Modelos | | | |
| C7 | Esquema de configuración | | | |
| C8 | Instrucciones locales | | | |
| C9 | Skills | | | |
| C10 | Agentes propios | | | |
| C11 | Reescritura de ajustes | | | |
| C12 | Hooks y línea de estado | | | |
| C13 | Compactado | | | |
| C14 | Restauración | | | |

## Problemas que el kit no tenía previstos

| Archivo y paso del kit | Qué decía | Qué pasó | Cambio propuesto |
|---|---|---|---|
| | | | |

## Solo al actualizar

Versión de partida → llegada:

| Apartado | Aplicado | Por qué no, si no |
|---|---|---|
| | | |

Un apartado «fusionado (personalizado)» dice en «Por qué» qué tiene lo propio, y esa función está abajo.

## Funciones propias

<!-- Obligatoria al actualizar (Fase 9, punto 2c): lo que esta instalación hace y el kit no. Sale del inventario
     (`inventario-divergencias.py`), de `<CONFIG>/kit/mejoras-locales.md` y de preguntar al usuario. Una fila por
     función tal como la ve el usuario, no por archivo. Si no hay ninguna: «inventario ejecutado, 0 diferencias»
     y la orden usada. -->

Inventario: `<orden usada>` contra el kit <etiqueta> — <n> rutas, <n> controles, <n> claves, <n> archivos, <n> de configuración.

| Función | Qué hace para el usuario | Dónde (rutas, controles, archivos) | ¿Generalizable? | Adjunta |
|---|---|---|---|---|
| p. ej. Cambio de cuenta en caliente | desplegable en la cabecera que cambia de cuenta sin reiniciar | `GET/PUT /api/<recurso>`, `#<id del control>`, `<archivo>` | sí, como opción de M4 | `funciones/<fecha>-<id>-<tema>.md` |

## Funciones adjuntas

<!-- Solo si el usuario eligió alguna (Fase 9, punto 3). Una línea por función; el detalle va en su archivo,
     con el formato de plantillas/funcion-aportada.md. -->

## Anonimización

Sustituciones hechas: {{N}} (sin detallar).
