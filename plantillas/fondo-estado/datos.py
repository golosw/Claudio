"""Recogida del estado del sistema para el fondo. Cada fuente devuelve un dict; si falla,
devuelve {"error": "..."} con el motivo, que el fondo pinta tal cual (nada se oculta)."""
import fnmatch
import json
import os
import re
import shutil
import socket
import sqlite3
import subprocess
import time
import urllib.request
from datetime import datetime
from pathlib import Path

PROYECTOS_CLAUDE = Path.home() / ".claude" / "projects"


def _omitida(fuente):
    print(f"[datos] {fuente}: omitida (fuentes.{fuente} = false en la configuración)", flush=True)
    return {"omitida": f"{fuente} desactivada en la configuración"}


def _fallo(fuente, e):
    msg = f"{type(e).__name__}: {e}"
    print(f"[datos] {fuente}: {msg}", flush=True)
    return {"error": msg[:160]}


# ------------------------------------------------------------------ agentes (interfaz del asistente)
def interfaz(base):
    try:
        html = urllib.request.urlopen(base + "/", timeout=4).read().decode()
        m = re.search(r'name="token" content="([^"]+)"', html)
        if not m:
            raise RuntimeError("la página de la interfaz no trae token")
        r = urllib.request.Request(base + "/api/red/actividad", headers={"X-Token": m.group(1)})
        d = json.loads(urllib.request.urlopen(r, timeout=8).read())
        return {"yo": d["yo"], "subagentes": d.get("subagentes", []), "red": d.get("red", [])}
    except Exception as e:  # cualquier fallo se pinta en la tarjeta y queda en el log
        return _fallo("interfaz", e)


# ------------------------------------------------------------------ sesiones de Claude Code
def _carpeta_sesiones(cwd):
    return PROYECTOS_CLAUDE / re.sub(r"[^A-Za-z0-9]", "-", cwd)


def sesiones_claude():
    """Procesos de Claude Code vivos: su carpeta y si escribieron en su transcripción hace poco."""
    try:
        sesiones = []
        ahora = time.time()
        for pid in filter(str.isdigit, os.listdir("/proc")):
            try:
                argv = Path(f"/proc/{pid}/cmdline").read_bytes().split(b"\0")
                if Path(argv[0].decode(errors="replace")).name not in ("claude", "claude.exe"):
                    continue
                cwd = os.readlink(f"/proc/{pid}/cwd")
            except (FileNotFoundError, PermissionError, ProcessLookupError):
                continue  # el proceso terminó mientras se leía: no es un error del fondo
            no_interactiva = b"-p" in argv or b"--print" in argv
            carpeta = _carpeta_sesiones(cwd)
            ultima = max((f.stat().st_mtime for f in carpeta.glob("*.jsonl")), default=None) if carpeta.is_dir() else None
            sesiones.append({"pid": int(pid), "cwd": cwd, "nombre": Path(cwd).name or cwd,
                             "trabajando": ultima is not None and ahora - ultima < 45,
                             "hace_s": None if ultima is None else int(ahora - ultima),
                             "no_interactiva": no_interactiva})
        sesiones.sort(key=lambda s: (not s["trabajando"], s["hace_s"] if s["hace_s"] is not None else 1e9))
        return {"sesiones": sesiones}
    except Exception as e:
        return _fallo("sesiones", e)


# ------------------------------------------------------------------ proyectos recientes
def proyectos(carpeta, n, excluir):
    """Subcarpetas con ESTADO.md, ordenadas por el último cambio de sus archivos de primer nivel.
    `excluir`: patrones fnmatch sobre el nombre de la carpeta (copias, backups) que no cuentan como proyecto."""
    try:
        lista = []
        for d in Path(carpeta).iterdir():
            if not d.is_dir() or d.name.startswith(".") or not (d / "ESTADO.md").exists():
                continue
            if any(fnmatch.fnmatch(d.name, pat) for pat in excluir):
                continue
            mt = max((f.stat().st_mtime for f in d.iterdir() if f.is_file()), default=d.stat().st_mtime)
            desc = ""
            if (d / "DESCRIPCION.md").exists():
                desc = " ".join((d / "DESCRIPCION.md").read_text(errors="replace").split())
            lista.append({"nombre": d.name, "mtime": mt, "descripcion": desc})
        lista.sort(key=lambda p: -p["mtime"])
        return {"proyectos": lista[:n], "total": len(lista)}
    except Exception as e:
        return _fallo("proyectos", e)


# ------------------------------------------------------------------ grafo de memoria
COLUMNAS_M10 = {"nodes": ("id", "tipo", "titulo", "estado", "fuente_md", "ultimo_uso_en", "uso_count"),
                "edges": ("from_id", "to_id")}


def grafo(ruta_db, reciente_horas):
    try:
        ruta = Path(ruta_db).expanduser()
        con = sqlite3.connect(f"file:{ruta}?mode=ro", uri=True, timeout=3)
        try:
            # Columnas fijadas en modulos/10-memoria-grafo.md («Esquema»). Si la base usa otros nombres, error claro.
            for tabla, cols in COLUMNAS_M10.items():
                hay = {f[1] for f in con.execute(f"pragma table_info({tabla})")}
                if not hay:
                    raise RuntimeError(f"la base {ruta} no tiene la tabla {tabla}")
                if falta := [c for c in cols if c not in hay]:
                    raise RuntimeError(f"{tabla} sin columnas {falta} (esquema de M10); tiene {sorted(hay)}")
            nodos = [dict(zip(("id", "tipo", "titulo", "md", "uso", "usos"), f)) for f in con.execute(
                "select id, tipo, titulo, fuente_md, ultimo_uso_en, uso_count from nodes where estado='activo'")]
            ids = {n["id"] for n in nodos}
            aristas = [(a, b) for a, b in con.execute("select from_id, to_id from edges") if a in ids and b in ids and a != b]
        finally:
            con.close()
        # actualizado_en se reescribe al reconstruir la BD: la fecha real de cada nota es la de su archivo.
        limite = time.time() - reciente_horas * 3600
        # fuente_md es relativa a <CONFIG>, la carpeta que contiene el vault (base por defecto: <vault>/grafo.db).
        raiz = ruta.parent.parent
        for n in nodos:
            fechas = [datetime.fromisoformat(n["uso"]).timestamp()] if n["uso"] else []
            md = raiz / n["md"] if n["md"] else None
            if md and md.exists():
                fechas.append(md.stat().st_mtime)
            n["t"] = max(fechas) if fechas else 0
            n["reciente"] = n["t"] >= limite
        return {"nodos": nodos, "aristas": aristas, "mtime": ruta.stat().st_mtime}
    except Exception as e:
        return _fallo("grafo", e)


# ------------------------------------------------------------------ sistema
_cpu_prev = None


def _cpu_pct():
    global _cpu_prev
    campos = list(map(int, Path("/proc/stat").read_text().split("\n", 1)[0].split()[1:]))
    inactivo, total = campos[3] + campos[4], sum(campos)
    prev, _cpu_prev = _cpu_prev, (inactivo, total)
    if prev is None:
        time.sleep(0.25)
        return _cpu_pct()
    dt = total - prev[1]
    return 100.0 * (1 - (inactivo - prev[0]) / dt) if dt else 0.0


def sistema(discos, servicios, con_gpu, equipo):
    try:
        mem = dict(re.findall(r"^(\w+):\s+(\d+)", Path("/proc/meminfo").read_text(), re.M))
        total, disp = int(mem["MemTotal"]) * 1024, int(mem["MemAvailable"]) * 1024
        d = {"host": equipo or socket.gethostname(), "cpu": _cpu_pct(), "nucleos": os.cpu_count(),
             "carga": os.getloadavg()[0], "ram_usada": total - disp, "ram_total": total,
             "uptime_s": float(Path("/proc/uptime").read_text().split()[0]), "discos": [], "servicios": []}
        for nombre, ruta in discos.items():
            if os.path.ismount(ruta) or ruta == "/":
                u = shutil.disk_usage(ruta)
                d["discos"].append({"nombre": nombre, "usado": u.used, "total": u.total})
            else:
                d["discos"].append({"nombre": nombre, "error": "no montado"})
        if con_gpu and shutil.which("nvidia-smi"):
            r = subprocess.run(["nvidia-smi", "--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu",
                                "--format=csv,noheader,nounits"], capture_output=True, text=True, timeout=5)
            if r.returncode == 0:
                nom, util, usada, tot, temp = [x.strip() for x in r.stdout.splitlines()[0].split(",")]
                d["gpu"] = {"nombre": nom.replace("NVIDIA GeForce ", ""), "util": float(util),
                            "vram_usada": float(usada), "vram_total": float(tot), "temp": float(temp)}
            else:
                d["gpu"] = {"error": r.stderr.strip()[:120] or f"nvidia-smi salió con {r.returncode}"}
        for s in servicios:
            r = subprocess.run(["systemctl", "--user", "is-active", s], capture_output=True, text=True)
            d["servicios"].append({"nombre": s, "estado": r.stdout.strip()})
        return d
    except Exception as e:
        return _fallo("sistema", e)


def todo(cfg):
    f = cfg["fuentes"]
    return {"agentes": interfaz(cfg["interfaz"]) if f["agentes"] else _omitida("agentes"),
            "sesiones": sesiones_claude() if f["sesiones"] else _omitida("sesiones"),
            "proyectos": proyectos(cfg["carpeta_proyectos"], cfg["proyectos_mostrados"], cfg["excluir_proyectos"]) if f["proyectos"] else _omitida("proyectos"),
            "grafo": grafo(cfg["grafo_db"], cfg["reciente_horas"]) if f["grafo"] else _omitida("grafo"),
            "sistema": sistema(cfg["discos"], cfg["servicios"], f["gpu"], cfg["equipo"]), "ahora": time.time()}
