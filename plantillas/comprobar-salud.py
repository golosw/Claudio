#!/usr/bin/env python3
"""Comprobación rápida de lo instalado, ahora y unos días después (Fase 7 y actualizar.md, pasos 3c y 4).

Se instala en `<CONFIG>/salud/` junto a `comprobaciones.json`, que escribe la instalación con la "Comprobación rápida"
de cada módulo instalado:

  {"comprobaciones": [{"id": "m10-grafo", "modulo": "M10", "orden": "memoria-grafo salud", "timeout": 30}, ...]}

Cada `orden` se ejecuta con el intérprete de órdenes del sistema y solo debe leer. Código de salida: 0 = OK,
3 = AVISO, cualquier otro (o pasarse del `timeout`, 20 s por defecto) = FALLA.

  python3 comprobar-salud.py ejecutar [--modulo M10] [--json]   tabla + historial.jsonl; sale 1 si hay FALLA, 3 si AVISO
  python3 comprobar-salud.py programar --dias 2 --motivo TEXTO  deja una revisión pendiente para dentro de N días
  python3 comprobar-salud.py si-toca                            para el hook de inicio de sesión (ver abajo)
  python3 comprobar-salud.py estado                             revisión pendiente y últimos resultados

`si-toca` no imprime nada si no hay revisión pendiente o aún no vence. Si vence, ejecuta todas las comprobaciones e
imprime un resumen dirigido al asistente (la salida del hook entra en su contexto): con todo bien, borra la revisión
pendiente; con alguna FALLA, la conserva con el último resultado, de modo que avisa en cada sesión hasta que se
arregle. Un error de configuración al vencer también se imprime para el asistente (y por stderr), porque es justo lo
que la revisión tiene que destapar.

Solo biblioteca estándar. `--dir` cambia la carpeta de trabajo (por defecto, la de este archivo)."""
import argparse
import datetime as dt
import json
import subprocess
import sys
import time
from pathlib import Path

TIMEOUT_DEFECTO = 20
ESTADOS = {0: "OK", 3: "AVISO"}


class ErrorConfig(Exception):
    pass


def hoy(a):
    return dt.date.fromisoformat(a.hoy) if getattr(a, "hoy", None) else dt.date.today()


def cargar(carpeta: Path, modulo=None):
    ruta = carpeta / "comprobaciones.json"
    if not ruta.is_file():
        raise ErrorConfig(f"no existe {ruta.name} en la carpeta de salud: la instalación no lo escribió (Fase 7)")
    try:
        datos = json.loads(ruta.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise ErrorConfig(f"{ruta.name} no es JSON válido: {e}") from e
    lista = datos.get("comprobaciones") if isinstance(datos, dict) else None
    if not isinstance(lista, list) or not lista:
        raise ErrorConfig(f"{ruta.name} no tiene una lista 'comprobaciones' con contenido")
    for i, c in enumerate(lista):
        falta = [k for k in ("id", "modulo", "orden") if not isinstance(c, dict) or not c.get(k)]
        if falta:
            raise ErrorConfig(f"{ruta.name}: la comprobación {i + 1} no tiene {', '.join(falta)}")
    if modulo:
        lista = [c for c in lista if c["modulo"].lower() == modulo.lower()]
        if not lista:
            raise ErrorConfig(f"no hay comprobaciones del módulo {modulo}")
    return lista


def resumen_salida(texto: str) -> str:
    lineas = [l.strip() for l in texto.strip().splitlines() if l.strip()]
    malas = [l for l in lineas if l.startswith(("FALLA", "AVISO", "Error", "error", "Traceback"))]
    linea = (malas or lineas or [""])[-1 if not malas else 0]
    return linea[:160]


def correr(c) -> dict:
    t0 = time.monotonic()
    limite = c.get("timeout", TIMEOUT_DEFECTO)
    try:
        r = subprocess.run(c["orden"], shell=True, capture_output=True, text=True, timeout=limite)
        estado = ESTADOS.get(r.returncode, "FALLA")
        detalle = resumen_salida(r.stdout + "\n" + r.stderr) if estado != "OK" else resumen_salida(r.stdout)
        rc = r.returncode
    except subprocess.TimeoutExpired:
        estado, detalle, rc = "FALLA", f"no terminó en {limite} s", None
    return {"id": c["id"], "modulo": c["modulo"], "estado": estado, "rc": rc,
            "segundos": round(time.monotonic() - t0, 1), "detalle": detalle}


def ejecutar_todas(carpeta: Path, lista, origen: str):
    res = [correr(c) for c in lista]
    with (carpeta / "historial.jsonl").open("a", encoding="utf-8") as f:
        f.write(json.dumps({"fecha": dt.datetime.now().isoformat(timespec="seconds"), "origen": origen,
                            "resultados": res}, ensure_ascii=False) + "\n")
    return res


def codigo(res):
    estados = {r["estado"] for r in res}
    return 1 if "FALLA" in estados else 3 if "AVISO" in estados else 0


def tabla(res):
    filas = [f"{r['estado']:<6}{r['modulo']:<6}{r['id']:<22}{r['detalle']}" for r in res]
    return "\n".join(filas)


def cmd_ejecutar(a, carpeta):
    res = ejecutar_todas(carpeta, cargar(carpeta, a.modulo), "ejecutar")
    print(json.dumps(res, ensure_ascii=False, indent=1) if a.json else tabla(res))
    return codigo(res)


def cmd_programar(a, carpeta):
    if a.dias < 0:
        raise ErrorConfig("--dias no puede ser negativo")
    cargar(carpeta)  # programar una revisión sin comprobaciones sería un aviso que nunca puede salir bien
    p = {"vence": (hoy(a) + dt.timedelta(days=a.dias)).isoformat(), "motivo": a.motivo,
         "creada": hoy(a).isoformat()}
    (carpeta / "revision-pendiente.json").write_text(json.dumps(p, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Revisión pendiente para el {p['vence']}: {a.motivo}")
    return 0


def leer_pendiente(carpeta):
    ruta = carpeta / "revision-pendiente.json"
    if not ruta.is_file():
        return None
    try:
        p = json.loads(ruta.read_text(encoding="utf-8"))
        dt.date.fromisoformat(p["vence"])
    except (json.JSONDecodeError, KeyError, TypeError, ValueError) as e:
        raise ErrorConfig(f"revision-pendiente.json está dañado ({e}); vuelve a programarla") from e
    return p


def cmd_si_toca(a, carpeta):
    try:
        p = leer_pendiente(carpeta)
        if not p or dt.date.fromisoformat(p["vence"]) > hoy(a):
            return 0
        res = ejecutar_todas(carpeta, cargar(carpeta), "revision-aplazada")
    except ErrorConfig as e:
        msg = (f"[Revisión aplazada de la instalación] No se pudo hacer: {e}. Díselo al usuario al empezar, antes "
               f"de cualquier otra cosa, y anótalo en instalacion-claudio.md.")
        print(msg)
        print(msg, file=sys.stderr)
        return 0
    rc = codigo(res)
    motivo = p.get("motivo", "")
    if rc == 1:
        p["ultimo_resultado"] = {"fecha": hoy(a).isoformat(), "fallas": [r for r in res if r["estado"] == "FALLA"]}
        p["intentos"] = p.get("intentos", 0) + 1
        (carpeta / "revision-pendiente.json").write_text(json.dumps(p, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"[Revisión aplazada de la instalación — {motivo}] FALLA en {sum(r['estado'] == 'FALLA' for r in res)} "
              f"de {len(res)} comprobaciones:\n{tabla([r for r in res if r['estado'] != 'OK'])}\n"
              "Díselo al usuario al empezar, antes de cualquier otra cosa: qué falla y qué propones (arreglarlo, o "
              "un retorno complementario si vino de una actualización). Anótalo en instalacion-claudio.md. La "
              "revisión sigue pendiente y se repetirá en cada sesión hasta que pase.")
    else:
        (carpeta / "revision-pendiente.json").unlink()
        avisos = [r for r in res if r["estado"] == "AVISO"]
        extra = f" Con {len(avisos)} aviso(s):\n{tabla(avisos)}\n" if avisos else " "
        print(f"[Revisión aplazada de la instalación — {motivo}] Pasa: {len(res)} comprobaciones sin FALLA.{extra}"
              "Díselo al usuario en una línea y anota en instalacion-claudio.md la fecha y el resultado.")
    return 0


def cmd_estado(a, carpeta):
    p = leer_pendiente(carpeta)
    print(f"Revisión pendiente: {p['vence']} — {p.get('motivo', '')}" if p else "Sin revisión pendiente")
    if p and p.get("ultimo_resultado"):
        print(f"  Último intento ({p['ultimo_resultado']['fecha']}): {len(p['ultimo_resultado']['fallas'])} FALLA")
    hist = carpeta / "historial.jsonl"
    if hist.is_file():
        ultima = hist.read_text(encoding="utf-8").strip().splitlines()[-1]
        h = json.loads(ultima)
        print(f"Última ejecución {h['fecha']} ({h['origen']}):\n{tabla(h['resultados'])}")
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--dir", default=str(Path(__file__).resolve().parent), help="carpeta de salud (<CONFIG>/salud)")
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("ejecutar")
    p.add_argument("--modulo")
    p.add_argument("--json", action="store_true")
    p = sp.add_parser("programar")
    p.add_argument("--dias", type=int, default=2)
    p.add_argument("--motivo", required=True)
    p.add_argument("--hoy", help=argparse.SUPPRESS)
    p = sp.add_parser("si-toca")
    p.add_argument("--hoy", help=argparse.SUPPRESS)
    sp.add_parser("estado")
    a = ap.parse_args(argv)
    carpeta = Path(a.dir).expanduser()
    if not carpeta.is_dir():
        print(f"Error: no existe la carpeta de salud {carpeta}", file=sys.stderr)
        return 2
    fn = {"ejecutar": cmd_ejecutar, "programar": cmd_programar, "si-toca": cmd_si_toca, "estado": cmd_estado}[a.cmd]
    try:
        return fn(a, carpeta)
    except ErrorConfig as e:
        print(f"Error: {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
