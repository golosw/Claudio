#!/usr/bin/env python3
"""Fondo de escritorio vivo con el estado del asistente.

  fondo_estado.py --una-vez [--salida DIR]   pinta una serie y la publica (o solo la guarda en DIR)
  fondo_estado.py --activar                  guarda el fondo actual (para volver) y publica una serie
  fondo_estado.py --desactivar               restaura el fondo guardado y retira el manifiesto de la extensión
  fondo_estado.py --servicio                 bucle: sondea cada `sondeo_s` y repinta cuando cambian
                                             los datos, y como mucho cada `repintado_max_s` (reloj, CPU…)

Los fotogramas van a /run/user/<uid>/fondo-estado (tmpfs: no gasta disco) y los anima la extensión
fondo-animado@<asistente> a través de su manifiesto. Sin la extensión, queda el fotograma fijo como fondo.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import datos  # noqa: E402
import pintar  # noqa: E402

AQUI = Path(__file__).resolve().parent
CONFIG = AQUI / "config.json"
MANIFIESTO = Path.home() / ".local" / "share" / "fondo-animado" / "actual.json"
FIJO = Path.home() / ".local" / "share" / "fondo-estado"
CACHE = Path.home() / ".cache" / "fondo-estado"
ANTERIOR = FIJO / "fondo-anterior.json"
CLAVES_FONDO = ("picture-uri", "picture-uri-dark", "picture-options")
TMPFS = Path(os.environ.get("XDG_RUNTIME_DIR", f"/run/user/{os.getuid()}")) / "fondo-estado"


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def uuid_ext(cfg):
    return "fondo-animado@" + re.sub(r"[^a-z0-9]+", "-", cfg["asistente"].lower()).strip("-")


def extension_activa(cfg):
    r = subprocess.run(["gnome-extensions", "info", uuid_ext(cfg)], capture_output=True, text=True)
    return r.returncode == 0 and re.search(r"State:\s*(ACTIVE|ENABLED)", r.stdout) is not None


def poner_fondo(uri):
    for k in ("picture-uri", "picture-uri-dark"):
        subprocess.run(["gsettings", "set", "org.gnome.desktop.background", k, uri], check=True)
    subprocess.run(["gsettings", "set", "org.gnome.desktop.background", "picture-options", "zoom"], check=True)
    real = subprocess.run(["gsettings", "get", "org.gnome.desktop.background", "picture-uri"],
                          capture_output=True, text=True, check=True).stdout.strip().strip("'")
    if real != uri:
        raise RuntimeError(f"gsettings no aplicó el fondo: {real} != {uri}")


def leer_fondo():
    return {k: subprocess.run(["gsettings", "get", "org.gnome.desktop.background", k],
                              capture_output=True, text=True, check=True).stdout.strip() for k in CLAVES_FONDO}


def guardar_anterior():
    """Guarda el fondo actual para --desactivar. No lo pisa si ya hay uno guardado o si el actual ya es nuestro."""
    if ANTERIOR.exists():
        log("fondo anterior ya guardado en", ANTERIOR, "(no se pisa)")
        return
    actual = leer_fondo()
    if str(FIJO) in actual["picture-uri"]:
        raise RuntimeError(f"el fondo actual ya es el de fondo-estado y no hay copia en {ANTERIOR}: "
                           "no se puede saber cuál era el anterior; ponlo a mano antes de activar")
    FIJO.mkdir(parents=True, exist_ok=True)
    tmp = ANTERIOR.with_suffix(".tmp")
    tmp.write_text(json.dumps(actual, indent=1))
    tmp.replace(ANTERIOR)
    log("fondo anterior guardado:", actual["picture-uri"])


def restaurar_anterior():
    """Retira el manifiesto (si no, la extensión sigue animando encima) y restaura el fondo guardado."""
    if not ANTERIOR.exists():
        raise RuntimeError(f"no hay fondo anterior guardado en {ANTERIOR}: nada que restaurar")
    if MANIFIESTO.exists():
        MANIFIESTO.unlink()
        log("manifiesto retirado:", MANIFIESTO)
    previo = json.loads(ANTERIOR.read_text())
    for k in CLAVES_FONDO:
        # gsettings get devuelve el valor en sintaxis GVariant ('file:///…'); set lo acepta tal cual.
        subprocess.run(["gsettings", "set", "org.gnome.desktop.background", k, previo[k]], check=True)
    real = leer_fondo()
    if real != previo:
        raise RuntimeError(f"gsettings no restauró el fondo: {real} != {previo}")
    ANTERIOR.unlink()
    log("fondo anterior restaurado:", previo["picture-uri"])


def escribir_manifiesto(frames, fps, pausa_final=0):
    MANIFIESTO.parent.mkdir(parents=True, exist_ok=True)
    tmp = MANIFIESTO.with_suffix(".tmp")
    tmp.write_text(json.dumps({"frames": [str(f) for f in frames], "fps": fps, "pausa_final": pausa_final}))
    tmp.replace(MANIFIESTO)  # atómico: la extensión vigila este archivo


def huella(d):
    """Lo que obliga a repintar en cuanto cambia. CPU, RAM y la hora no entran: esos se refrescan
    con el repintado periódico."""
    ses = d["sesiones"]
    clave = {
        "agentes": d["agentes"],
        "sesiones": ses if "error" in ses or "omitida" in ses else [(s["pid"], s["nombre"], s["trabajando"]) for s in ses["sesiones"]],
        "proyectos": d["proyectos"] if "error" in d["proyectos"] or "omitida" in d["proyectos"] else
        [(p["nombre"], int(p["mtime"]), p["descripcion"]) for p in d["proyectos"]["proyectos"]],
        "grafo": d["grafo"].get("error") or d["grafo"].get("omitida") or d["grafo"]["mtime"],
        "servicios": d["sistema"].get("servicios"), "discos_error": [x for x in d["sistema"].get("discos", []) if "error" in x],
    }
    return hashlib.sha1(json.dumps(clave, sort_keys=True, default=str).encode()).hexdigest()


def pintar_serie(cfg, d, animador, destino):
    t0 = time.monotonic()
    base, anim = pintar.base(d, cfg, CACHE / "posiciones.json")
    t1 = time.monotonic()
    destino.mkdir(parents=True, exist_ok=True)
    frames = []
    n = cfg["fotogramas"] if cfg["animar"] else 1
    for k in range(n):
        f = destino / f"{k:03d}.jpg"
        animador.fotograma(base, anim, k / n).save(f, quality=88, subsampling=0)
        frames.append(f)
    log(f"serie {destino.name}: base {t1 - t0:.1f} s, {n} fotogramas {time.monotonic() - t1:.1f} s, {len(anim)} animaciones")
    return frames


def limpiar(conservar=2):
    series = sorted(p for p in TMPFS.iterdir() if p.is_dir())
    for p in series[:-conservar]:
        shutil.rmtree(p)


class Publicador:
    def __init__(self):
        self.uri_puesta = False
        self.turno = 0

    def publicar(self, cfg, frames):
        FIJO.mkdir(parents=True, exist_ok=True)
        # El fotograma fijo se escribe siempre: es también el testigo que sobrevive a un reinicio antes de la primera vuelta.
        fijo = FIJO / "fondo-estado.jpg"
        shutil.copyfile(frames[0], fijo.with_suffix(".tmp"))
        fijo.with_suffix(".tmp").replace(fijo)
        ext = extension_activa(cfg)
        if ext and cfg["animar"]:
            escribir_manifiesto(frames, cfg["fps"])
        elif ext:
            # Imagen fija: la extensión necesita 2 fotogramas; el mismo dos veces y una pausa igual
            # al intervalo, para que no vuelva a decodificar ni fundir hasta el siguiente repintado.
            escribir_manifiesto([frames[0], frames[0]], 1, cfg["repintado_max_s"])
            # Con la extensión, el fondo de GNOME solo se ve en la vista de actividades: basta
            # ponerlo una vez por arranque (cambiarlo en cada repintado le cuesta a gnome-shell).
            if not self.uri_puesta:
                poner_fondo(fijo.as_uri())
                self.uri_puesta = True
        else:
            # Sin extensión: GNOME solo relee el archivo si cambia la URI, así que se alterna entre dos.
            self.turno ^= 1
            fijo = FIJO / f"fondo-estado-{'ab'[self.turno]}.jpg"
            shutil.copyfile(frames[0], fijo)
            poner_fondo(fijo.as_uri())
        return ext


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--config", type=Path, default=CONFIG, help="por defecto config.json junto al script")
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--una-vez", action="store_true")
    g.add_argument("--servicio", action="store_true")
    g.add_argument("--activar", action="store_true", help="guarda el fondo actual y publica una serie")
    g.add_argument("--desactivar", action="store_true", help="restaura el fondo guardado (para antes el servicio)")
    ap.add_argument("--salida", type=Path, help="con --una-vez: solo guarda los fotogramas aquí, sin publicar")
    a = ap.parse_args()
    if a.desactivar:
        restaurar_anterior()
        return
    cfg = json.loads(a.config.read_text())
    animador = pintar.Animador()

    if a.activar:
        guardar_anterior()
    if a.una_vez or a.activar:
        d = datos.todo(cfg)
        if a.salida:
            pintar_serie(cfg, d, animador, a.salida)
            return
        frames = pintar_serie(cfg, d, animador, TMPFS / time.strftime("%Y%m%d-%H%M%S"))
        log("publicado", "con extensión" if Publicador().publicar(cfg, frames) else "como fondo fijo")
        limpiar()
        return

    pub = Publicador()
    ultima_huella, ultimo = None, 0.0
    while True:
        cfg = json.loads(a.config.read_text())  # se puede retocar sin reiniciar el servicio
        vencido = time.time() - ultimo >= cfg["repintado_max_s"]
        if not (vencido or cfg["repintar_al_cambiar"]):
            time.sleep(cfg["sondeo_s"])  # sin sondear datos: solo se repinta al vencer el intervalo
            continue
        d = datos.todo(cfg)
        h = huella(d)
        if h != ultima_huella and cfg["repintar_al_cambiar"] or vencido:
            motivo = "periódico" if vencido else "cambio"
            frames = pintar_serie(cfg, d, animador, TMPFS / time.strftime("%Y%m%d-%H%M%S"))
            pub.publicar(cfg, frames)
            limpiar()
            ultima_huella, ultimo = h, time.time()
            log("repintado:", motivo)
        time.sleep(cfg["sondeo_s"])


if __name__ == "__main__":
    main()
