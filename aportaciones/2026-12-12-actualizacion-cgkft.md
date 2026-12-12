# Retorno — actualizacion · kit v3.7 · 2026-12-12

## Sistema

| Dato | Valor |
|---|---|
| SO y versión | Ubuntu 26.04.1 LTS (kernel 7.0) |
| Escritorio | GNOME (Wayland) |
| Arquitectura · CPU · núcleos | x86_64 · AMD Ryzen 5 5500U · 12 hilos |
| RAM | 14 GB |
| GPU · VRAM | integrada (AMD), sin GPU dedicada |
| Disco libre (aprox.) | 100 GB |
| Virtualización | KVM disponible; no se usó |
| Runtimes | Python 3.14; sin Node |

## Asistente

| Dato | Valor |
|---|---|
| Programa y versión | Claude Code 2.1.339 (nativo, ruta fija) |
| Adaptador | del kit (`adaptadores/claude-code.md`) |
| Modelos usados en la actualización | Opus (hilo principal); una sesión `claude -p` de comprobación con el modelo por defecto |
| Modo de permisos | ejecución desde una interfaz gráfica propia (M4), modo automático |

## Resultado

| Fase o módulo | Estado | Motivo si no quedó instalado |
|---|---|---|
| Instrucciones globales (marca v3.7, excepción M11 en la regla de loopback, regla imperativa del grafo) | fusionado | |
| Skill `actualizar` (versión anotada «generada desde actualizar.md 3.7») | fusionado | |
| Skills `puertos` y `memoria` | fusionado | |
| M4 v3.7 (tarjetas solo de Escritorio/Documentos/Descargas, paneles plegables, panel del grafo) | instalado | probado en una copia aislada; despliegue al quedar libre la interfaz |
| M10 Grafo de memoria | instalado | criterio de «sesión nueva» a medias (ver Problemas, 1) |
| M11 Acceso LAN | instalado | desactivado hasta que el usuario ponga contraseña; sin verificar desde otro equipo real |
| M12 Telegram | instalado | probado con servidor falso; falta que el usuario cree el bot |
| M13 Red de agentes | instalado | probado con dos copias en el mismo equipo; sin segundo equipo real |
| Adaptador (PowerShell, C10/C12/C14) | sin cambio local | perfil `linux`; las notas de cuestionario solo afectan a retornos |
| M1 (hooks para todas las shells) | sin cambio local | solo perfil `windows` |
| Cortafuegos (M11/M13) | no aplica | ufw inactivo en este equipo |

## Capacidades comprobadas

No repetido en esta actualización: el cuestionario C1–C14 se hizo completo en el retorno anterior (v3.6, mismo equipo y
programa) y el tiempo se dedicó a los cuatro módulos nuevos.

## Problemas que el kit no tenía previstos

1. **M10, criterio «una sesión nueva consulta el grafo» (`modulos/10-memoria-grafo.md`, criterios).** Con la regla
   imperativa, la sesión `claude -p` nueva sí lanzó `memoria-grafo search` sin que se lo mencionara, pero la orden
   necesita permiso y en modo no interactivo se denegó; respondió sin la nota. **Propuesta:** el paso de instalación
   debe proponer al usuario la regla `allow` exacta (`Bash(memoria-grafo:*)`) — el asistente no la escribe él mismo
   — y el criterio debe darse por cumplido solo con la regla puesta.
2. **M10 `revisar`: formato real de las notas de `errores/`.** Muchas usan listas `- **Síntoma:** …` (dos puntos dentro
   de la negrita) y otras están en prosa. La especificación habla de encabezados `#` o `**negrita**`; hubo que aceptar
   también la viñeta delante. **Propuesta:** decirlo en la especificación y avisar de que las notas antiguas en prosa
   darán aviso en cuanto se editen (aquí, 13 de 22).
3. **M13, «UDP en el mismo puerto que el HTTP» frente al criterio «dos copias en el mismo equipo se ven».** Dos copias
   en un equipo escuchan en puertos distintos, así que la difusión de una no llega a la otra. Se añadió una variable
   solo para pruebas con los puertos a los que difundir. **Propuesta:** prever esa lista en la especificación.
4. **M13, «con la difusión bloqueada, una semilla basta para verse».** Si solo A tiene a B de semilla, A ve a B (por
   `/info`) pero B no ve a A. Se resolvió enviando el `hola` también por unicast a las semillas en cada mantenimiento.
   **Propuesta:** escribirlo así en la especificación.
5. **M13, «devuelve el error al modelo en el mismo turno».** Con `claude -p` y el bloque ```` ```agente ```` al final de
   la respuesta, el error solo puede llegar en un turno nuevo (una sola vez, para no entrar en bucle). Tampoco se dice
   cómo vuelve la respuesta del vecino al modelo: se hizo como turno nuevo en la conversación de origen.
   **Propuesta:** especificar las dos cosas.
6. **M4 v3.7, tarjetas de Escritorio/Documentos/Descargas.** Desde v3.4 el endpoint de archivos solo servía la carpeta
   de proyectos y los adjuntos: las tarjetas nuevas no se podían descargar hasta ampliarlo a esas tres carpetas (con
   los mismos vetos). **Propuesta:** mencionarlo en M4.
7. **M11, CSP del WebSocket.** La CSP de M4 fija `connect-src ws://127.0.0.1:<p> ws://localhost:<p>`; desde la red el
   WebSocket se bloquea. Se genera por petición con el `Host` ya validado. **Propuesta:** mencionarlo en M11.
8. **M11 + M13, `Origin` en peticiones entre agentes.** M11 exige `Origin` en lo que cambia algo; un `POST /api/agente`
   de servidor a servidor no lo lleva. **Propuesta:** decir en M13 que esos endpoints quedan también fuera de esa
   comprobación (ya están fuera del inicio de sesión).
9. **Pruebas de la interfaz y la red de seguridad (M1).** El hook veta leer el archivo del token de la interfaz; las
   pruebas lo sacan del `<meta name="token">` de la portada desde loopback. **Propuesta:** indicarlo en los criterios
   de M4/M11 que usan el token.

## Solo al actualizar

- De v3.6 a v3.7. Aplicado todo lo obligatorio y los cuatro módulos nuevos (a petición del usuario).
- **Lo que este sistema tiene y podría servir al kit:**
  - **Dobles de prueba sin cuota**: un `claude` falso en el `PATH` que habla stream-json (responde «ECO», pide un
    permiso o escribe un bloque `agente` según el texto) y un servidor falso de `getUpdates`/`sendMessage`. Con ellos
    las baterías de M11–M13 (30 + 21 + 21 criterios) corren en minutos sin gastar cuota ni salir a Internet. Se
    generalizaría como `plantillas/claude-falso` y `plantillas/telegram-falso` citadas en los criterios.
  - **Variables para copias en paralelo** (`CLAUDIO_DATOS`, `CLAUDIO_ENTORNO`): dos instancias de la interfaz con
    carpetas de datos y archivo de entorno propios, sin tocar los de la instancia en uso.
  - **Despliegue al quedar libre**: el script espera a que no haya respuestas en curso antes de reiniciar la
    interfaz, con copia verificada y marcha atrás automática.

Anonimización: 0 sustituciones necesarias (redactado ya sin usuario, equipo, rutas personales ni IPs).
