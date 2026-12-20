# Retorno — actualización · kit v4.2 · 2026-12-20

## Sistema

| Dato | Valor |
|---|---|
| SO y versión | Ubuntu 26.04.1 LTS |
| Escritorio | GNOME Shell 50.1, Wayland |
| Arquitectura · CPU · núcleos | x86_64 · AMD Ryzen 5 serie 5000 móvil · 6 núcleos / 12 hilos |
| RAM | 14 GB |
| GPU · VRAM | Radeon integrada (Renoir), memoria compartida |
| Disco libre (aprox.) | 78 GB |
| Runtimes | Python 3, sin Node |

## Asistente

| Dato | Valor |
|---|---|
| Programa y versión | Claude Code 2.1.339 (nativo) |
| Adaptador | del kit (claude-code) |
| Modelos usados en la actualización | Opus (hilo principal) |
| Modo de permisos | auto |

## Resultado

| Fase o módulo | Estado | Motivo si no quedó instalado |
|---|---|---|
| Marca de instrucciones v4.2 | instalado | |
| Skill `actualizar` (desde actualizar.md 3.8) | fusionado | |
| Auditoría 3c | sin discrepancias | instrucciones, agentes, skills, hooks y baterías al día |
| M4 interfaz 4.2 | fusionado (personalizado) | se conserva el JS propio, más completo que `plantillas/ui-js/`; se portaron sugerencia y listado tolerante |
| M10, M11, M12, M13 4.2 | sin cambio local | la instalación ya cumplía lo nuevo |
| M9 GitHub | instalado | |
| M14 fondo vivo | instalado | dos adaptaciones (abajo) |
| M7 modelo local | instalado, criterio de varios pasos fallido | el modelo de 2B no resuelve la tarea de ffmpeg |

## Problemas

1. **M14 — `plantillas/fondo-estado/datos.py` no casa con el esquema de M10.** Consulta `fuente_md`,
   `ultimo_uso_en`, `uso_count` (nodes) y `from_id`, `to_id` (edges); el esquema mínimo de
   `modulos/10-memoria-grafo.md` usa `fuente`, `ultimo_uso`, `uso` y `origen`, `destino`. La tarjeta del grafo sale
   con `OperationalError: no such column: fuente_md`. Propuesta: alinear la plantilla con el esquema de M10 o fijar
   los nombres de columna en el módulo 10.
2. **M14 — la plantilla no guarda ni restaura el fondo anterior**, que el módulo exige («Volver»). Hubo que escribir
   `activar.sh`/`desactivar.sh`. Propuesta: incluirlos en la plantilla.
3. **M14 — la lista de proyectos incluye copias** (`*-backup-*`, copias de trabajo con su `ESTADO.md`). Propuesta: clave
   `excluir_proyectos` (patrones fnmatch) en `config.ejemplo.json`. También falta color para tipos de nota no previstos
   (p. ej. `modulo`).
4. **M7 — Qwen3.5 + Claude Code: HTTP 500** «System message must be at the beginning»: el CLI manda mensajes de sistema
   a mitad de conversación y la plantilla jinja del modelo aborta. Arreglo: `--chat-template-file` con la plantilla
   cambiada para emitir ese bloque en su sitio. Conviene una nota en el módulo o en el adaptador.
5. **M7 — rendimiento en CPU**: lo que pesa es procesar el prompt (≈100 tok/s; el del CLI con 7 herramientas tarda
   decenas de segundos). Con `libggml0-backend-vulkan` (repositorio de Ubuntu) y `-ngl 99` en una GPU integrada sube a
   ≈226 tok/s. Con un solo hueco (`-np 1`) la charla y el CLI expulsan de la caché el prompt del clasificador y «hola»
   pasa de 0,4 a 2,6 s; con `-np 2` cumple (1,3 s). Propuesta: mencionarlo en «Entorno obligatorio».
6. **M7 — un modelo de 2B se conforma con comprobaciones débiles**: eligió `archivo_existe` para un vídeo que debía
   durar 6 s (salió de 0,04 s y se dio por bueno) y cortó el plan en el primer paso. Se añadieron dos reglas
   deterministas: todo archivo nombrado con ruta en el encargo debe quedar comprobado (si no, paso final), y una
   duración pedida convierte la comprobación de un archivo multimedia en `duracion_media`. Aun así, el 2B no acierta la
   orden de ffmpeg; el turno termina en error con el fallo exacto. Propuesta: llevar ambas reglas a la spec y avisar de
   que con 2B el criterio de varios pasos puede no cumplirse.
7. **M4 — sugerencia**: `prompt_suggestion` no aparece en todos los turnos (no si la respuesta ya cerró el asunto); para
   el criterio de aceptación conviene un encargo con siguiente paso evidente. Y la CSP `script-src 'self'` impide
   `page.wait_for_function` de Playwright (usa eval): esperar por selector.
8. **M4 — instalaciones con JS propio**: «copiar sin reescribir» `plantillas/ui-js/` choca con interfaces ya más ricas.
   Propuesta: en actualización, comparar y portar funciones en vez de sustituir.
9. **Descargas de Hugging Face colgadas** a mitad (velocidad 0 sin error): `curl -C - --speed-limit --speed-time` en
   bucle y verificar tamaño y sha256 (`lfs.oid` de la API).

## Capacidades comprobadas

omitido (cuestionario hecho en el retorno de v3.6).
