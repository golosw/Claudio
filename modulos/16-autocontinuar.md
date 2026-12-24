# M16 — Autocontinuar en el CLI

Para: perfiles `linux`, `macos`, `windows` y `terminal`. Solo con un CLI que permita a una skill (o equivalente)
registrar un hook al final del turno que pida seguir. Si el adaptador no lo permite, no se ofrece.

Ofrécelo a quien trabaje en el CLI con tareas de varios pasos y quiera dejarlo avanzar solo.

## Diseño

| Pieza | Comportamiento |
|---|---|
| Activación | Comando escrito por el usuario (`/autosec`, `/autosec N`, `/autosec off`). El modelo no puede activarlo por su cuenta |
| Alcance | El hook se declara en la skill: solo existe en la conversación donde se invoca. No se toca `<AJUSTES>` |
| Continuar | Al acabar el turno, el hook pide seguir con el paso que el asistente recomiende, hasta N seguidas (10 por defecto). La cuenta vuelve a cero con cada turno que inicia el usuario |
| Esperar | Con tareas en segundo plano en marcha no empuja: su aviso abre otro turno |
| Parar | `off`, el tope, o que la respuesta termine con `AUTOSEC-FIN` (nada útil pendiente o decisión del usuario) |
| Determinista | N y `off` los lee el hook de la transcripción, no de lo que escriba el modelo (probado: un modelo pequeño omite las marcas que se le piden) |
| Límites | No aprueba acciones irreversibles ni responde a las preguntas con opciones |
| Límite de uso | Si el CLI ya espera al reinicio y sigue solo, no se construye nada: se comprueba que no esté desactivado y se dicen sus condiciones (adaptador). Si no lo hace, se dice al usuario que no está cubierto |

## Comprobación rápida

- Los archivos de la skill existen en `<SKILLS>/autosec/` y el script del hook compila. Código 0 = OK.

## Criterios de aceptación

- Lógica, sin modelo: tope, reinicio de la cuenta, fin, `off` persistente y reactivación.
- Una sesión real con tope 3, pidiendo que nunca declare el fin: continúa 3 veces y para.
- Una sesión sin invocar el comando: el hook no se ejecuta.
