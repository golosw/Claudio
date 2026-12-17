# Plantillas del fondo de estado (módulo M14)

Pintor de fondo de escritorio con el estado del asistente: agentes, sesiones del CLI, proyectos
recientes, grafo de memoria y recursos de la máquina. Contrato completo en `modulos/14-fondo-estado.md`.

Esto es **dato, no se ejecuta desde la descarga**: al instalar M14, el constructor copia estos
archivos a la carpeta del módulo en la máquina del usuario, sustituye los marcadores de
`config.ejemplo.json` con lo detectado, y adapta lo que haga falta (otro escritorio, otras fuentes).

## Archivos

| Archivo | Qué es |
|---|---|
| `datos.py` | Recoge cada fuente. Si falla, devuelve `{"error": ...}` (se pinta en su tarjeta y va al log); si está apagada en `fuentes`, devuelve `{"omitida": ...}` (se pinta «fuente desactivada» y va al log) |
| `pintar.py` | Dibuja con Pillow/numpy: tarjetas, grafo (Fruchterman-Reingold con posiciones guardadas) y animaciones opcionales |
| `fondo_estado.py` | Orquesta: `--una-vez` (pinta una serie) y `--servicio` (bucle). Publica en GNOME con `gsettings`, o con la extensión `fondo-animado@<asistente>` si está activa |
| `config.ejemplo.json` | Configuración con marcadores `<ASISTENTE>`, `<PUERTO_INTERFAZ>`, `<CARPETA_BASE>` |
| `referencia/fondo-referencia.png` | Resultado de referencia, 1920x1080, con datos inventados de demostración |

## Configuración (`config.json` junto a los scripts, o `--config RUTA`)

- `asistente`: nombre que se pinta en la cabecera y del que deriva el identificador de la extensión (`fondo-animado@<asistente-en-minúsculas>`).
- `equipo`: nombre de equipo a pintar; `null` usa el nombre real del sistema.
- `interfaz`: URL base de la interfaz de M4 (loopback y puerto). Solo se usa con `fuentes.agentes`.
- `grafo_db`: base de M10 (se abre en solo lectura). `carpeta_proyectos`, `proyectos_mostrados`, `reciente_horas`.
- `discos` (nombre → ruta; uno sin montar es un error visible) y `servicios` (unidades `systemd --user`).
- `fuentes`: `agentes`, `sesiones`, `proyectos`, `grafo`, `gpu` en `true`/`false`. Desactiva las de piezas no instaladas (sin M4: `agentes`; sin M10: `grafo`; sin GPU de fabricante: `gpu`).
- `ancho`, `alto`, `margen_izquierdo`, `reserva_derecha`: tamaño y zonas para dock e iconos.
- `animar`, `fotogramas`, `fps`, `repintar_al_cambiar`, `sondeo_s`, `repintado_max_s`: ver el módulo (por defecto, imagen fija).

Todas las claves son obligatorias: si falta una, falla con `KeyError` en vez de usar un valor por defecto.

## Ejecución

```
python3 fondo_estado.py --una-vez --salida DIR [--config config.json]   # solo guarda 000.jpg en DIR, no toca el fondo
python3 fondo_estado.py --una-vez                                       # pinta y publica en GNOME
python3 fondo_estado.py --servicio                                      # bucle como servicio de usuario
```

Los fotogramas van a `$XDG_RUNTIME_DIR/fondo-estado`; la copia fija, a `~/.local/share/fondo-estado`.

## Requisitos

Python 3, Pillow y numpy (mejor los paquetes del sistema). Fuentes Ubuntu o Noto en
`/usr/share/fonts/truetype`. Publicar el fondo necesita GNOME (`gsettings`; `gnome-extensions` solo para
la animación). Fuera de GNOME solo sirve `--una-vez --salida`; el cambio de fondo del sistema sin verificar.
