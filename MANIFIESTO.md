# MANIFIESTO — Claudio v4.4

Una fila por apartado. La columna **versión** sube cuando cambia el contenido de ese archivo: una
actualización (`actualizar.md`) compara esta tabla con la de la versión instalada y aplica solo
los apartados cuya versión ha subido o que son nuevos. De los de tipo **adaptador** solo cuenta el
del asistente instalado.

| Apartado | Archivo | Versión | Tipo |
|---|---|---|---|
| Entrada | `promptinicial.md` | 3.7 | obligatorio |
| Adaptadores: términos y capacidades | `adaptadores/README.md` | 4.3 | obligatorio |
| Adaptador Claude Code (recomendado, probado) | `adaptadores/claude-code.md` | 4.4 | adaptador |
| Adaptador Codex CLI (sin probar) | `adaptadores/codex.md` | 3.0 | adaptador |
| Adaptador Gemini CLI (sin probar) | `adaptadores/gemini-cli.md` | 3.0 | adaptador |
| Adaptador opencode (probado por colaboradores: v2.0.31 y v2.3.2, dos equipos) | `adaptadores/opencode.md` | 3.5 | adaptador |
| Adaptador Kilo CLI (probado una vez, v3.5; cuestionario de 14 preguntas) | `adaptadores/kilo.md` | 3.6 | adaptador |
| Detectar | `fases/00-detectar.md` | 3.6 | obligatorio |
| Entrevista | `fases/01-entrevista.md` | 3.6 | obligatorio |
| Copia de seguridad | `fases/02-copia-seguridad.md` | 3.0 | obligatorio |
| Instrucciones globales | `fases/03-instrucciones.md` | 3.3 | obligatorio |
| Plantilla de instrucciones | `plantillas/instrucciones.md` | 4.4 | obligatorio |
| Memoria, agentes y skills | `fases/04-memoria-agentes-skills.md` | 4.4 | obligatorio |
| Ajustes, línea de estado y modelo | `fases/05-ajustes.md` | 4.3 | obligatorio |
| Módulos, ejecutable estable, accesos | `fases/06-modulos.md` | 4.4 | obligatorio |
| Verificación | `fases/07-verificacion.md` | 4.3 | obligatorio |
| Informe | `fases/08-informe.md` | 3.2 | obligatorio |
| Informe de retorno (se ofrece, opcional para el usuario) | `fases/09-retorno.md` | 4.4 | obligatorio |
| Plantilla del informe de retorno | `plantillas/retorno.md` | 4.4 | obligatorio |
| Cuestionario de capacidades del programa | `plantillas/cuestionario-capacidades.md` | 3.7 | obligatorio |
| Plantilla de función aportada | `plantillas/funcion-aportada.md` | 4.4 | obligatorio |
| Inventario de divergencias (lo propio frente al kit; se copia fuera de la descarga y solo lee) | `plantillas/inventario-divergencias.py` | 4.3 | obligatorio |
| Comprobación rápida y revisión aplazada (se copia a `<CONFIG>/salud/`; Fase 5 y Fase 7) | `plantillas/comprobar-salud.py` | 4.3 | obligatorio |
| Actualizar desde el repositorio (y la skill `actualizar`, que se regenera desde él) | `actualizar.md` | 4.4 | obligatorio |
| M1 Elevación gráfica y red de seguridad | `modulos/01-elevacion-seguridad.md` | 4.3 | opcional |
| M2 Navegador automatizable | `modulos/02-navegador.md` | 4.3 | opcional |
| M3 Personalidades auxiliares | `modulos/03-personalidades.md` | 4.3 | opcional |
| M4 Interfaz gráfica | `modulos/04-interfaz.md` | 4.4 | opcional |
| Plantilla de aspecto de la interfaz (HTML) | `plantillas/ui-esqueleto.html` | 4.4 | M4 |
| Plantilla de aspecto de la interfaz (CSS) | `plantillas/ui-estilo.css` | 4.4 | M4 |
| Plantilla del front-end de la interfaz (JS) | `plantillas/ui-js/` | 4.4 | M4 |
| Contrato de API del backend de la interfaz | `plantillas/ui-api.md` | 4.4 | M4 |
| Capturas de referencia de la interfaz (datos de demostración) | `plantillas/ui-referencia/` | 4.4 | M4 |
| M5 Auditoría del sistema | `modulos/05-auditoria.md` | 4.3 | opcional |
| M6 Permisos ampliados | `modulos/06-permisos.md` | 4.3 | opcional |
| M7 Modelo local pequeño | `modulos/07-modelo-local.md` | 4.3 | opcional |
| M8 Agentes avanzados | `modulos/08-agentes-avanzados.md` | 4.4 | opcional |
| M9 Publicar y posicionar en GitHub | `modulos/09-github.md` | 4.3 | opcional |
| Aviso de delegación (hook) | `plantillas/aviso-delegacion.py` | 4.4 | M8 |
| Agentes visuales (`revisor-visual` y `control-calidad`) | `plantillas/agentes/` | 4.4 | M8 |
| Agentes de revisión y diagnóstico (`revisor-codigo` y `depurador`) | `plantillas/agentes/` | 4.4 | M8 |
| Revisor de secretos y datos personales | `plantillas/revisar-repo.sh` | 3.6 | M9 |
| M10 Grafo de memoria | `modulos/10-memoria-grafo.md` | 4.4 | opcional |
| M11 Acceso a la interfaz desde la red local | `modulos/11-acceso-lan.md` | 4.4 | opcional |
| M12 Canal de mensajería (Telegram) | `modulos/12-canal-mensajeria.md` | 4.4 | opcional |
| M13 Red de agentes entre instalaciones | `modulos/13-red-agentes.md` | 4.4 | opcional |
| M14 Fondo vivo con el estado del asistente | `modulos/14-fondo-estado.md` | 4.3 | opcional |
| Plantilla del pintor del fondo (Python) y captura de referencia | `plantillas/fondo-estado/` | 4.4 | M14 |
| M15 Modelos externos | `modulos/15-modelos-externos.md` | 4.4 | opcional |
| M16 Autocontinuar en el CLI | `modulos/16-autocontinuar.md` | 4.4 | opcional |

Repositorio: `https://github.com/golosw/Claudio`. Cada versión publicada es una etiqueta `vX.Y`
(o `vX.Y.Z`); la rama principal es borrador y las instalaciones no la usan.
