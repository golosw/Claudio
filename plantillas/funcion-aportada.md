# Función aportada — {{TEMA}}

<!-- Plantilla de la Fase 9, punto 3. Una función por archivo: algo que esta instalación hace y el kit no
     (sale del inventario de divergencias o de `<CONFIG>/kit/mejoras-locales.md`). Sin datos personales: rutas y
     nombres generalizados (`<CONFIG>`, `{{PROYECTOS}}`, `<equipo>`, `<usuario>`), sin cuentas, correos, claves ni
     valores de ajustes. El código no se pega entero: se describe y, como mucho, un fragmento corto que lo aclare. -->

| Dato | Valor |
|---|---|
| Módulo o pieza | p. ej. M4 interfaz, M7…, una skill, un hook, una regla |
| Kit de partida | versión del kit sobre la que se añadió |
| Probado en | SO y versión · programa del asistente y versión · fecha |
| Perfil de plataforma | linux / macos / windows / terminal |

## Qué hace para el usuario

En una o dos frases, desde fuera: qué ve o qué puede hacer ahora que antes no podía
(p. ej. «un desplegable en la cabecera cambia de cuenta del asistente sin reiniciar la interfaz»).

## Por qué hacía falta

El problema o la incomodidad que resuelve, con el caso real que lo motivó.

## Cómo está hecho

Lo que cambia, sin el código entero:
- **Interfaz**: controles nuevos (id, dónde están, qué etiqueta tienen).
- **Backend**: rutas nuevas o cambiadas (método, ruta, qué recibe y qué devuelve) y qué orden del sistema lanza.
- **Ajustes**: claves nuevas, su significado y valor por defecto (nunca el valor de esta instalación).
- **Dependencias**: programas o paquetes que necesita, y en qué perfiles de plataforma existen.

## Cómo se comprueba

Los pasos que demuestran que funciona y lo que debe pasar (orden y salida, o clics y resultado visible).

## Para generalizarla

Qué es propio de esta instalación (nombres, rutas, una cuenta concreta) y cómo quedaría como opción del kit.
Riesgos que tiene: credenciales, datos que salen del equipo, lo que pasa si falla.

## Lo que no se ha verificado

Lo que falta por probar o solo se ha probado en parte.
