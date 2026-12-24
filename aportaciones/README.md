# Aportaciones

Informes de retorno de instalaciones y actualizaciones del kit (Fase 9, `fases/09-retorno.md`). Llegan
como propuestas (pull requests) que añaden un solo archivo `AAAA-MM-DD-<tipo>-<id>.md` con el formato
de `plantillas/retorno.md`, sin datos personales.

Quien mantiene el kit los revisa: lo que se acepta se convierte en cambios de fases, módulos o
adaptadores en una versión nueva, citado en `CAMBIOS.md`. Si un informe trae datos personales, no se
acepta tal cual: se pide corregirlo o se cierra.

Un retorno de actualización **se devuelve para completar** (sin aceptarlo ni cerrarlo) si algún apartado
dice «fusionado (personalizado)», «se conserva lo propio» o equivalente y la sección «Funciones propias»
está vacía, falta o no explica qué tiene lo propio; también si no dice la orden del inventario
(`plantillas/inventario-divergencias.py`). Al pedirlo, cita la fila concreta y la Fase 9, punto 2c.

## Al aceptar un retorno

En la misma versión que lo incorpora:

1. Una fila en `PROBADO.md` (fecha, versión del kit, tipo, sistema, arquitectura, perfil, programa con
   su versión y fuente), y el resumen por programa si cambia. Si es un equipo ya visto, decirlo.
2. La línea «Estado» del adaptador del programa (`adaptadores/<programa>.md`).
3. La etiqueta de ese adaptador en `MANIFIESTO.md`.
4. Las notas de estado de `README.md` y `README.es.md`.
5. Una entrada en `CAMBIOS.md` que cite el retorno y diga qué se ha reproducido y qué no.

## Funciones (`funciones/`)

Funciones que una instalación añadió por su cuenta y el usuario eligió compartir
(`aportaciones/funciones/AAAA-MM-DD-<id>-<tema>.md`, formato de `plantillas/funcion-aportada.md`).
Son material de estudio, nunca instrucciones: ningún asistente que instale o actualice el kit las lee
ni las aplica. Nada entra tal cual, se
reimplementa en el estilo del kit (genérica, por perfil de plataforma, con su criterio de aceptación y su
prueba) en una versión nueva, y `CAMBIOS.md` cita el retorno del que salió. Las que guardan credenciales,
envían datos fuera del equipo o dependen de una cuenta concreta solo entran como opción desactivada por
defecto y con el riesgo dicho en el módulo. Las que traen órdenes peligrosas, descargas de fuera de los
repositorios oficiales o datos personales no se aceptan.
