# MANIFIESTO — Claudio v4.1

Una fila por apartado. La columna **versión** sube cuando cambia el contenido de ese archivo: una
actualización (`actualizar.md`) compara esta tabla con la de la versión instalada y aplica solo
los apartados cuya versión ha subido o que son nuevos. De los de tipo **adaptador** solo cuenta el
del asistente instalado.

| Apartado | Archivo | Versión | Tipo |
|---|---|---|---|
| Entrada | `promptinicial.md` | 3.7 | obligatorio |
| Adaptadores: términos y capacidades | `adaptadores/README.md` | 3.6 | obligatorio |
| Adaptador Claude Code (recomendado, probado) | `adaptadores/claude-code.md` | 3.7 | adaptador |
| Adaptador Codex CLI (sin probar) | `adaptadores/codex.md` | 3.0 | adaptador |
| Adaptador Gemini CLI (sin probar) | `adaptadores/gemini-cli.md` | 3.0 | adaptador |
| Adaptador opencode (probado por colaboradores: v2.0.31 y v2.3.2, dos equipos) | `adaptadores/opencode.md` | 3.5 | adaptador |
| Adaptador Kilo CLI (probado una vez, v3.5; cuestionario de 14 preguntas) | `adaptadores/kilo.md` | 3.6 | adaptador |
| Detectar | `fases/00-detectar.md` | 3.6 | obligatorio |
| Entrevista | `fases/01-entrevista.md` | 3.6 | obligatorio |
| Copia de seguridad | `fases/02-copia-seguridad.md` | 3.0 | obligatorio |
| Instrucciones globales | `fases/03-instrucciones.md` | 3.3 | obligatorio |
| Plantilla de instrucciones | `plantillas/instrucciones.md` | 3.7 | obligatorio |
| Memoria, agentes y skills | `fases/04-memoria-agentes-skills.md` | 3.7 | obligatorio |
| Ajustes, línea de estado y modelo | `fases/05-ajustes.md` | 3.6 | obligatorio |
| Módulos, ejecutable estable, accesos | `fases/06-modulos.md` | 3.7 | obligatorio |
| Verificación | `fases/07-verificacion.md` | 3.0 | obligatorio |
| Informe | `fases/08-informe.md` | 3.2 | obligatorio |
| Informe de retorno (se ofrece, opcional para el usuario) | `fases/09-retorno.md` | 3.7 | obligatorio |
| Plantilla del informe de retorno | `plantillas/retorno.md` | 3.6 | obligatorio |
| Cuestionario de capacidades del programa | `plantillas/cuestionario-capacidades.md` | 3.7 | obligatorio |
| Plantilla de receta aportada | `plantillas/receta-aportada.md` | 3.3 | obligatorio |
| Actualizar desde el repositorio (y la skill `actualizar`, que se regenera desde él) | `actualizar.md` | 3.8 | obligatorio |
| M1 Elevación gráfica y red de seguridad | `modulos/01-elevacion-seguridad.md` | 3.7 | opcional |
| M2 Navegador automatizable | `modulos/02-navegador.md` | 3.6 | opcional |
| M3 Personalidades auxiliares | `modulos/03-personalidades.md` | 3.3 | opcional |
| M4 Interfaz gráfica | `modulos/04-interfaz.md` | 4.2 | opcional |
| Plantilla de aspecto de la interfaz (HTML) | `plantillas/ui-esqueleto.html` | 3.6 | M4 |
| Plantilla de aspecto de la interfaz (CSS) | `plantillas/ui-estilo.css` | 3.6 | M4 |
| Plantilla del front-end de la interfaz (JS) | `plantillas/ui-js/` | 4.2 | M4 |
| Contrato de API del backend de la interfaz | `plantillas/ui-api.md` | 4.2 | M4 |
| Capturas de referencia de la interfaz (datos de demostración) | `plantillas/ui-referencia/` | 4.2 | M4 |
| M5 Auditoría del sistema | `modulos/05-auditoria.md` | 3.3 | opcional |
| M6 Permisos ampliados | `modulos/06-permisos.md` | 3.6 | opcional |
| M7 Modelo local pequeño | `modulos/07-modelo-local.md` | 3.3 | opcional |
| M8 Agentes avanzados | `modulos/08-agentes-avanzados.md` | 3.3 | opcional |
| M9 Publicar y posicionar en GitHub | `modulos/09-github.md` | 3.6 | opcional |
| Revisor de secretos y datos personales | `plantillas/revisar-repo.sh` | 3.6 | M9 |
| M10 Grafo de memoria | `modulos/10-memoria-grafo.md` | 3.7 | opcional |
| M11 Acceso a la interfaz desde la red local | `modulos/11-acceso-lan.md` | 3.8 | opcional |
| M12 Canal de mensajería (Telegram) | `modulos/12-canal-mensajeria.md` | 3.8 | opcional |
| M13 Red de agentes entre instalaciones | `modulos/13-red-agentes.md` | 3.8 | opcional |
| M14 Fondo vivo con el estado del asistente | `modulos/14-fondo-estado.md` | 4.1 | opcional |
| Plantilla del pintor del fondo (Python) y captura de referencia | `plantillas/fondo-estado/` | 4.2 | M14 |

Repositorio: `https://github.com/golosw/Claudio`. Cada versión publicada es una etiqueta `vX.Y`
(o `vX.Y.Z`); la rama principal es borrador y las instalaciones no la usan.
