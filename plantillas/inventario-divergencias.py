#!/usr/bin/env python3
"""Inventario de lo que una instalación tiene y el kit no (Fase 9, punto 2c).

  python3 inventario-divergencias.py --kit <carpeta del kit> [--interfaz <carpeta de la interfaz>]
         [--config <CONFIG>] [--patron etiqueta=glob ...] [--ajustes <ajustes.json>] [--json] [--salida archivo]

Compara lo instalado con el texto de una versión del kit (la recién descargada en `<CONFIG>/kit/<etiqueta>/`):
lo que no aparece en ningún archivo del kit (salvo `aportaciones/`, que son retornos de otros usuarios) es propio de
esta instalación y candidato a contarse en el retorno.
- Interfaz: rutas del backend (decoradores FastAPI/Flask, `app.get(...)` de Express) y rutas que pide el front
  (`fetch('/api/...')`); ids de controles del HTML y de los JS (con su etiqueta, título o texto); claves del archivo
  de ajustes (solo las claves, nunca los valores); archivos de código o de aspecto.
- Configuración del asistente: agentes, skills, hooks y comandos propios (globs de Claude Code por defecto; para
  otro programa, `--patron` con los términos de su adaptador).

Solo lee. No interpreta: lista. Qué hace cada cosa para el usuario lo cuenta quien redacta el retorno.
Las rutas de la salida son relativas a la carpeta inspeccionada; ninguna ruta absoluta ni valor de ajuste sale.
Falla visible si falta una carpeta o el kit no tiene `MANIFIESTO.md`."""
import argparse
import json
import re
import sys
from pathlib import Path

TEXTO = {".md", ".html", ".htm", ".js", ".mjs", ".ts", ".css", ".py", ".sh", ".ps1", ".json", ".txt", ".toml", ".yaml", ".yml"}
CODIGO = {".py", ".js", ".mjs", ".ts", ".html", ".htm", ".css", ".sh", ".ps1", ".svg", ".md"}
EXCLUIR_DIR = {"datos", "vendor", "third_party", "node_modules", "__pycache__", ".venv", "venv", ".git", "logs", "dist", "build", ".pytest_cache"}
EXCLUIR_PREFIJO = ("respaldo", "backup", "copia", ".")
PATRONES_CC = ["agentes=agents/*.md", "skills=skills/*/SKILL.md", "hooks=hooks/*", "comandos=commands/*.md"]

RE_RUTA_PY = re.compile(r"@(\w+)\.(get|post|put|delete|patch|websocket|api_route|route)\(\s*[\"']([^\"']+)")
RE_RUTA_ADD = re.compile(r"\.add_api_route\(\s*[\"']([^\"']+)")
RE_PREFIJO = re.compile(r"(\w+)\s*=\s*APIRouter\([^)]*prefix\s*=\s*[\"']([^\"']+)")
RE_RUTA_JS_BACK = re.compile(r"\b(?:app|router|servidor|server)\.(get|post|put|delete|patch|ws|all)\(\s*[\"'`](/[^\"'`]*)")
RE_RUTA_FRONT = re.compile(r"[\"'`](/(?:api|ws)\b[^\"'`\s?#]*)")
RE_PARAM = re.compile(r"\$\{[^}]*\}|\{[^}]*\}|<[^>]*>|:[A-Za-z_]\w*")
RE_ID_HTML = re.compile(r"<(\w+)([^>]*?)\sid=\"([A-Za-z][\w-]*)\"([^>]*)>(?:([^<]{0,60}))?")
RE_ID_JS = re.compile(r"(?:\bid\s*=\s*[\"'`]|\.id\s*=\s*[\"'`]|getElementById\(\s*[\"'`])([A-Za-z][\w-]*)[\"'`]")
RE_ID_KIT = re.compile(r"(?:#|\bid\s*=\s*\\?[\"'`]|\.id\s*=\s*[\"'`]|getElementById\(\s*[\"'`])([A-Za-z][\w-]*)")
RE_ATTR = re.compile(r"\b(title|aria-label|placeholder|data-ico)=\"([^\"]{1,80})\"")
RE_TOKEN = re.compile(r"[A-Za-z0-9_][A-Za-z0-9_.\-]*")
RE_RUTA_TEXTO = re.compile(r"(?<![\w.:])/[A-Za-z0-9_{}<>:$\-./*]+")


def normalizar(ruta: str) -> str:
    r = RE_PARAM.sub("{}", ruta.split("?")[0].split("#")[0]).rstrip("/")
    return r or "/"


def leer(p: Path) -> str:
    try:
        return p.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        return p.read_text(encoding="utf-8", errors="replace")


def recorrer(base: Path, extensiones: set[str]):
    for p in sorted(base.rglob("*")):
        rel = p.relative_to(base).parts
        if any(d in EXCLUIR_DIR or d.startswith(EXCLUIR_PREFIJO) for d in rel[:-1]):
            continue
        if p.is_file() and p.suffix.lower() in extensiones and ".min." not in p.name:
            yield p


class Kit:
    """Lo que el kit menciona en cualquiera de sus archivos de texto."""

    def __init__(self, base: Path):
        manifiesto = base / "MANIFIESTO.md"
        if not manifiesto.is_file():
            sys.exit(f"--kit: {base} no tiene MANIFIESTO.md (¿es la carpeta raíz del kit descargado?)")
        self.version = leer(manifiesto).splitlines()[0].lstrip("# ").split("—")[-1].strip()
        self.tokens, self.ids, self.rutas, self.prefijos = set(), set(), set(), set()
        for p in recorrer(base, TEXTO):
            if p.relative_to(base).parts[0] == "aportaciones":
                continue  # lo que cuentan los retornos de usuarios no es algo que el kit ya traiga
            t = leer(p)
            self.tokens.update(RE_TOKEN.findall(t))
            self.ids.update(RE_ID_KIT.findall(t))
            for r in RE_RUTA_TEXTO.findall(t):
                r = r.rstrip(".,;:)`")
                if r.endswith("/*"):
                    self.prefijos.add(normalizar(r[:-2]))
                self.rutas.add(normalizar(r))

    def conoce_ruta(self, ruta: str) -> bool:
        return ruta in self.rutas or any(ruta == p or ruta.startswith(p + "/") for p in self.prefijos)

    def conoce(self, nombre: str) -> bool:
        return nombre in self.tokens or Path(nombre).stem in self.tokens


def inventario_interfaz(kit: Kit, base: Path, ajustes: Path | None) -> dict:
    rutas, controles, archivos = {}, {}, []
    for p in recorrer(base, CODIGO):
        rel = str(p.relative_to(base))
        t = leer(p)
        if p.suffix == ".py":
            prefijos = dict(RE_PREFIJO.findall(t))
            for obj, metodo, ruta in RE_RUTA_PY.findall(t):
                rutas.setdefault(normalizar(prefijos.get(obj, "") + ruta), set()).add(f"{metodo.upper()} · {rel}")
            for ruta in RE_RUTA_ADD.findall(t):
                rutas.setdefault(normalizar(ruta), set()).add(f"? · {rel}")
        if p.suffix in (".js", ".mjs", ".ts"):
            for metodo, ruta in RE_RUTA_JS_BACK.findall(t):
                rutas.setdefault(normalizar(ruta), set()).add(f"{metodo.upper()} · {rel}")
            for ruta in RE_RUTA_FRONT.findall(t):
                rutas.setdefault(normalizar(ruta), set()).add(f"front · {rel}")
            for i in RE_ID_JS.findall(t):
                controles.setdefault(i, {"elemento": "(creado en JS)", "pista": "", "archivo": rel})
        if p.suffix in (".html", ".htm"):
            for etiqueta, antes, i, despues, texto in RE_ID_HTML.findall(t):
                attrs = dict(RE_ATTR.findall(antes + despues))
                pista = attrs.get("title") or attrs.get("aria-label") or attrs.get("placeholder") \
                    or (texto or "").strip() or attrs.get("data-ico", "")
                controles[i] = {"elemento": etiqueta.lower(), "pista": pista[:60], "archivo": rel}
        if not kit.conoce(p.name):
            archivos.append(rel)
    claves = []
    if ajustes is not None:
        datos = json.loads(leer(ajustes))
        if not isinstance(datos, dict):
            sys.exit(f"--ajustes: {ajustes.name} no es un objeto JSON")
        claves = sorted(k for k in datos if not kit.conoce(k))
    return {
        "rutas": [{"ruta": r, "donde": sorted(d)} for r, d in sorted(rutas.items())
                  if r.startswith(("/api", "/ws")) and not kit.conoce_ruta(r)],
        "controles": [{"id": i, **c} for i, c in sorted(controles.items()) if i not in kit.ids and not kit.conoce(i)],
        "ajustes": claves,
        "archivos": archivos,
    }


def descripcion(p: Path) -> str:
    m = re.search(r"^description:\s*(.+)$", leer(p), re.M) if p.suffix == ".md" else None
    return (m.group(1).strip().strip("\"'")[:100] if m else "")


def inventario_config(kit: Kit, base: Path, patrones: list[str]) -> list[dict]:
    out = []
    for pat in patrones:
        if "=" not in pat:
            sys.exit(f"--patron: «{pat}» no es etiqueta=glob")
        etiqueta, glob = pat.split("=", 1)
        for p in sorted(base.glob(glob)):
            if not p.is_file() or any(s.startswith(EXCLUIR_PREFIJO) for s in p.relative_to(base).parts):
                continue
            nombre = p.parent.name if p.name == "SKILL.md" else p.stem
            if not kit.conoce(nombre):
                out.append({"tipo": etiqueta, "nombre": nombre, "archivo": str(p.relative_to(base)),
                            "descripcion": descripcion(p)})
    return out


def celda(s: str) -> str:
    return str(s).replace("|", "\\|").replace("\n", " ")


def markdown(r: dict) -> str:
    L = [f"# Inventario de divergencias", "",
         f"Kit de referencia: {r['kit']}. Lo listado no aparece en ningún archivo de esa versión del kit.",
         f"Orden: `{r['orden']}`", "",
         "Resumen: " + ", ".join(f"{len(v)} {k}" for k, v in r["resultado"].items()), ""]
    res = r["resultado"]

    def tabla(titulo, cab, filas):
        L.extend([f"## {titulo}", ""])
        if not filas:
            L.extend(["Ninguno.", ""])
            return
        L.append("| " + " | ".join(cab) + " |")
        L.append("|" + "---|" * len(cab))
        L.extend("| " + " | ".join(celda(c) for c in f) + " |" for f in filas)
        L.append("")
    if "rutas" in res:
        tabla("Rutas de API", ["Ruta", "Dónde (método · archivo)"],
              [(f"`{x['ruta']}`", "; ".join(x["donde"])) for x in res["rutas"]])
        tabla("Controles de la interfaz", ["id", "Elemento", "Pista (título, etiqueta o texto)", "Archivo"],
              [(f"`{x['id']}`", x["elemento"], x["pista"], x["archivo"]) for x in res["controles"]])
        tabla("Claves de ajustes (sin valores)", ["Clave"], [(f"`{k}`",) for k in res["ajustes"]])
        tabla("Archivos de la interfaz", ["Archivo"], [(f"`{a}`",) for a in res["archivos"]])
    if "config" in res:
        tabla("Agentes, skills, hooks y comandos", ["Tipo", "Nombre", "Archivo", "Descripción"],
              [(x["tipo"], x["nombre"], x["archivo"], x["descripcion"]) for x in res["config"]])
    return "\n".join(L)


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--kit", required=True, type=Path)
    ap.add_argument("--interfaz", type=Path)
    ap.add_argument("--ajustes", type=Path, help="por defecto, <interfaz>/datos/ajustes.json si existe")
    ap.add_argument("--config", type=Path)
    ap.add_argument("--patron", action="append", help="etiqueta=glob relativo a --config (repetible)")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--salida", type=Path)
    a = ap.parse_args()
    if not (a.interfaz or a.config):
        ap.error("hace falta --interfaz, --config o los dos")
    for nombre in ("kit", "interfaz", "config"):
        v = getattr(a, nombre)
        if v is not None and not v.is_dir():
            sys.exit(f"--{nombre}: {v} no es una carpeta")
    kit = Kit(a.kit)
    resultado = {}
    if a.interfaz:
        ajustes = a.ajustes or (a.interfaz / "datos" / "ajustes.json")
        if a.ajustes and not a.ajustes.is_file():
            sys.exit(f"--ajustes: {a.ajustes} no existe")
        resultado.update(inventario_interfaz(kit, a.interfaz, ajustes if ajustes.is_file() else None))
    if a.config:
        resultado["config"] = inventario_config(kit, a.config, a.patron or PATRONES_CC)
    orden = "inventario-divergencias.py --kit <kit>" + (" --interfaz <interfaz>" if a.interfaz else "") \
        + (" --config <CONFIG>" if a.config else "") + "".join(f" --patron {p}" for p in (a.patron or []))
    informe = {"kit": kit.version, "orden": orden, "resultado": resultado}
    texto = json.dumps(informe, ensure_ascii=False, indent=1) if a.json else markdown(informe)
    if a.salida:
        a.salida.write_text(texto + "\n", encoding="utf-8")
        print(f"escrito: {a.salida.name} ({', '.join(f'{len(v)} {k}' for k, v in resultado.items())})")
    else:
        print(texto)


if __name__ == "__main__":
    main()
