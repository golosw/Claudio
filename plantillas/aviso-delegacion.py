#!/usr/bin/env python3
"""Aviso de delegación. Dos eventos del programa:
- UserPromptSubmit: pone a cero la cuenta (cada petición empieza de nuevo).
- PostToolUse (Read|Grep|Glob|Bash|Agent|Task): suma lo que el HILO PRINCIPAL se ha leído. Al pasar un límite
  sin haber delegado, añade un aviso al contexto, una sola vez por petición. No bloquea nada.
Lo que lee un subagente (la entrada trae `agent_id`) no cuenta. Lanzar un subagente pone la cuenta a cero.
Límites: DELEGACION_MAX_CARACTERES (40000, unos 10K tokens) y DELEGACION_MAX_LECTURAS (12)."""
import fcntl
import json
import os
import re
import sys
import time
from pathlib import Path

MAX_CAR = int(os.environ.get("DELEGACION_MAX_CARACTERES", "40000"))
MAX_LEC = int(os.environ.get("DELEGACION_MAX_LECTURAS", "12"))
CARPETA = Path(os.environ.get("DELEGACION_ESTADO")
               or Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache") / "aviso-delegacion")
CERO = {"caracteres": 0, "lecturas": 0, "avisado": False}


def tamano(r):
    """Caracteres de texto de un resultado; las imágenes en base64 no son texto y no cuentan."""
    if isinstance(r, str):
        return len(r)
    if isinstance(r, dict):
        return 0 if r.get("type") in ("image", "base64") else sum(tamano(v) for v in r.values())
    if isinstance(r, list):
        return sum(tamano(v) for v in r)
    return 0


def main():
    d = json.load(sys.stdin)
    if d.get("agent_id"):
        return
    sid = re.sub(r"[^\w-]", "_", d["session_id"])
    evento, herramienta = d.get("hook_event_name"), d.get("tool_name")
    CARPETA.mkdir(parents=True, exist_ok=True)
    with open(CARPETA / f"{sid}.json", "a+") as f:  # con candado: puede haber herramientas en paralelo
        fcntl.flock(f, fcntl.LOCK_EX)
        f.seek(0)
        crudo = f.read()
        e = json.loads(crudo) if crudo else dict(CERO)
        aviso = None
        if evento == "UserPromptSubmit":
            e = dict(CERO)
            for viejo in CARPETA.glob("*.json"):
                if time.time() - viejo.stat().st_mtime > 7 * 86400:
                    viejo.unlink(missing_ok=True)
        elif herramienta in ("Agent", "Task"):
            e = dict(CERO)
        else:
            e["caracteres"] += tamano(d.get("tool_response"))
            e["lecturas"] += 1
            if not e["avisado"] and (e["caracteres"] > MAX_CAR or e["lecturas"] >= MAX_LEC):
                e["avisado"] = True
                aviso = (f"Aviso de delegación: el hilo principal lleva {e['lecturas']} lecturas u órdenes "
                         f"(~{e['caracteres'] // 4000}K tokens) en esta petición sin usar subagentes, y todo eso se "
                         "relee en cada turno. Si queda barrido, pásalo a `explorador`; si queda un cambio cerrado, a "
                         "`implementador`; si quedan pruebas, a `verificador`. Si falta solo 1-2 pasos, termina aquí.")
        f.seek(0)
        f.truncate()
        json.dump(e, f)
    if aviso:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": aviso}},
                         ensure_ascii=False))


if __name__ == "__main__":
    main()
