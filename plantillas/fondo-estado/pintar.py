"""Dibujo del fondo de estado con Pillow: una base a 2x (reescalada con LANCZOS) y, encima, los
elementos animados de cada fotograma (pulsos, destellos, partículas por las aristas)."""
import hashlib
import json
import math
from datetime import datetime
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

S = 2  # supermuestreo de la base

FUENTES = Path("/usr/share/fonts/truetype")
REG = FUENTES / "ubuntu" / "Ubuntu-R.ttf"
NEG = FUENTES / "ubuntu" / "Ubuntu-B.ttf"
MED = FUENTES / "ubuntu" / "Ubuntu-M.ttf"
if not REG.exists():  # sin la familia Ubuntu, la de Noto (las dos vienen con Ubuntu)
    REG = MED = FUENTES / "noto" / "NotoSans-Regular.ttf"
    NEG = FUENTES / "noto" / "NotoSans-Bold.ttf"

TEXTO, TEXTO2, TEXTO3 = (230, 237, 247), (154, 167, 189), (102, 114, 138)
OK, AVISO, ERROR, APAGADO = (74, 222, 128), (251, 191, 36), (248, 113, 113), (100, 116, 139)
TIPOS = {"receta": ((56, 189, 248), "recetas"), "error": ((251, 113, 133), "errores"),
         "proyecto": ((163, 230, 53), "proyectos"), "nota": ((250, 204, 21), "notas"),
         "agente": ((192, 132, 252), "agentes"), "modulo": ((45, 212, 191), "módulos")}


def tipo_color(tipo):
    """Color y plural de un tipo de nota; los no previstos reciben un color estable derivado del nombre."""
    if tipo in TIPOS:
        return TIPOS[tipo]
    h = int(hashlib.md5(tipo.encode()).hexdigest()[:6], 16)
    return ((h >> 16 & 0x7F) + 128, (h >> 8 & 0x7F) + 128, (h & 0x7F) + 128), tipo
DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre",
         "octubre", "noviembre", "diciembre"]

_fuentes = {}


def F(tam, peso="reg"):
    clave = (tam, peso)
    if clave not in _fuentes:
        _fuentes[clave] = ImageFont.truetype(str({"reg": REG, "neg": NEG, "med": MED}[peso]), int(tam * S))
    return _fuentes[clave]


def hace(segundos):
    s = max(0, int(segundos))
    if s < 60:
        return "ahora"
    if s < 3600:
        return f"hace {s // 60} min"
    if s < 86400:
        return f"hace {s // 3600} h"
    d = s // 86400
    return "ayer" if d == 1 else f"hace {d} días"


def gib(b):
    return f"{b / 2**30:.0f}" if b >= 10 * 2**30 else f"{b / 2**30:.1f}"


# ======================================================================= disposición del grafo
def disposicion(nodos, aristas, cache):
    """Fruchterman-Reingold con numpy. Las posiciones se guardan para que el grafo no salte entre
    repintados: si no hay nodos nuevos se reutilizan tal cual; si los hay, se recolocan cerca de sus vecinos."""
    ids = [n["id"] for n in nodos]
    previas = json.loads(cache.read_text()) if cache.exists() else {}
    if ids and set(ids) == set(previas):
        return {i: tuple(previas[i]) for i in ids}
    idx = {i: k for k, i in enumerate(ids)}
    n = len(ids)
    rng = np.random.default_rng(int(hashlib.md5("".join(sorted(ids)).encode()).hexdigest()[:8], 16))
    pos = rng.uniform(-1, 1, (n, 2))
    vecinos = {i: [] for i in ids}
    for a, b in aristas:
        vecinos[a].append(b)
        vecinos[b].append(a)
    conocidos = 0
    for i in ids:
        if i in previas:
            pos[idx[i]] = previas[i]
            conocidos += 1
    for i in ids:
        if i not in previas:
            cerca = [previas[v] for v in vecinos[i] if v in previas]
            if cerca:
                pos[idx[i]] = np.mean(cerca, axis=0) + rng.normal(0, 0.05, 2)
    E = np.array([(idx[a], idx[b]) for a, b in aristas], dtype=int).reshape(-1, 2)
    k = 1.6 / math.sqrt(max(n, 1))
    pasos, temp = (60, 0.03) if conocidos > n * 0.8 else (400, 0.25)
    for it in range(pasos):
        delta = pos[:, None, :] - pos[None, :, :]
        dist = np.linalg.norm(delta, axis=2) + 1e-6
        fuerza = (delta / dist[..., None]) * (k * k / dist)[..., None]
        disp = fuerza.sum(axis=1)
        if len(E):
            d = pos[E[:, 0]] - pos[E[:, 1]]
            dl = np.linalg.norm(d, axis=1, keepdims=True) + 1e-6
            f = d / dl * (dl * dl / k)
            np.add.at(disp, E[:, 0], -f)
            np.add.at(disp, E[:, 1], f)
        disp -= pos * 0.9 * k  # gravedad: mantiene juntas las islas sueltas
        largo = np.linalg.norm(disp, axis=1, keepdims=True) + 1e-9
        t = temp * (1 - it / pasos) + 0.002
        pos += disp / largo * np.minimum(largo, t)
    # normaliza a [-1, 1] ignorando los extremos
    c = np.median(pos, axis=0)
    pos -= c
    # compresión radial: abre el núcleo enlazado y acerca las notas sueltas, que si no se van al borde
    r = np.linalg.norm(pos, axis=1, keepdims=True) + 1e-9
    pos = pos / r * (r / r.max()) ** 0.5
    salida = {i: (float(pos[idx[i], 0]), float(pos[idx[i], 1])) for i in ids}
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(salida))
    return salida


# ======================================================================= utilidades de dibujo
def degradado(w, h):
    """Se calcula a 1/4 de tamaño en float32 y se amplía: a 2x en float64 se iban 400 MB de RAM."""
    w4, h4 = w // 4, h // 4
    y = np.linspace(0, 1, h4, dtype=np.float32)[:, None]
    x = np.linspace(0, 1, w4, dtype=np.float32)[None, :]
    arriba, abajo = np.array([10, 15, 30]), np.array([7, 11, 22])
    base = arriba * (1 - y[..., None]) + abajo * y[..., None]
    # resplandor suave detrás del grafo
    d = np.sqrt(((x - 0.58) / 0.45) ** 2 + ((y - 0.5) / 0.6) ** 2)
    base = base + np.clip(1 - d, 0, 1)[..., None] ** 2 * np.array([14, 22, 48])
    img = np.broadcast_to(base, (h4, w4, 3)).astype(np.uint8)
    return Image.fromarray(img, "RGB").resize((w, h), Image.BICUBIC).convert("RGBA")


def ajustar(texto, fuente, ancho):
    if fuente.getlength(texto) <= ancho:
        return texto
    while texto and fuente.getlength(texto + "…") > ancho:
        texto = texto[:-1]
    return texto.rstrip() + "…"


def resplandor(radio, color):
    tam = radio * 4
    im = Image.new("RGBA", (tam, tam), color + (0,))
    m = Image.new("L", (tam, tam), 0)
    ImageDraw.Draw(m).ellipse((tam / 2 - radio, tam / 2 - radio, tam / 2 + radio, tam / 2 + radio), fill=255)
    im.putalpha(m.filter(ImageFilter.GaussianBlur(radio * 0.55)))
    return im


class Lienzo:
    """Coordenadas en píxeles finales; dibuja a S×."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = degradado(w * S, h * S)
        self.capa = Image.new("RGBA", self.im.size, (0, 0, 0, 0))
        self.dc = ImageDraw.Draw(self.capa)
        self.d = ImageDraw.Draw(self.im)

    def volcar(self):
        self.im.alpha_composite(self.capa)
        self.capa = Image.new("RGBA", self.im.size, (0, 0, 0, 0))
        self.dc = ImageDraw.Draw(self.capa)

    def texto(self, x, y, t, tam, color=TEXTO, peso="reg", ancla="la", ancho=None):
        f = F(tam, peso)
        if ancho:
            t = ajustar(t, f, ancho * S)
        self.d.text((x * S, y * S), t, font=f, fill=color, anchor=ancla)
        return f.getlength(t) / S

    def tarjeta(self, x0, y0, x1, y1, titulo, resumen=""):
        self.dc.rounded_rectangle((x0 * S, y0 * S, x1 * S, y1 * S), radius=14 * S,
                                  fill=(255, 255, 255, 9), outline=(255, 255, 255, 24), width=S)
        self.volcar()
        self.texto(x0 + 16, y0 + 14, titulo.upper(), 11.5, TEXTO3, "med")
        if resumen:
            self.texto(x1 - 16, y0 + 14, resumen, 12, TEXTO2, ancla="ra")
        return y0 + 38

    def luz(self, x, y, estado):
        r = 4.5
        caja = ((x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S)
        if estado == "desconocido":
            self.d.ellipse(caja, outline=OK, width=2 * S)
        else:
            self.d.ellipse(caja, fill={"disponible": OK, "trabajando": AVISO, "espera": TEXTO2,
                                       "error": ERROR}.get(estado, APAGADO))

    def barra(self, x, y, ancho, frac, color):
        alto = 6
        self.dc.rounded_rectangle((x * S, y * S, (x + ancho) * S, (y + alto) * S), radius=3 * S, fill=(255, 255, 255, 18))
        if frac > 0:
            # Coordenadas enteras: Pillow 10.2 lanza ValueError en rounded_rectangle si el ancho no es
            # entero y queda justo por encima del diámetro (p. ej. 6,5–7 px con radio 3).
            fin = round((x + max(alto, ancho * min(frac, 1))) * S)
            self.dc.rounded_rectangle((round(x * S), round(y * S), fin, round((y + alto) * S)),
                                      radius=3 * S, fill=color + (255,))
        self.volcar()


# ======================================================================= secciones
def cabecera(lz, x0, x1, y, d, nombre):
    sis = d["sistema"]
    ahora = datetime.fromtimestamp(d["ahora"])
    lz.texto(x0, y, nombre, 34, TEXTO, "neg")
    lz.texto(x0 + 2, y + 46, "estado del sistema", 14, TEXTO2)
    if "error" not in sis:
        dias, resto = divmod(int(sis["uptime_s"]), 86400)
        lz.texto(x0 + 2, y + 66, f"{sis['host']} · encendido {f'{dias} d ' if dias else ''}{resto // 3600} h {resto % 3600 // 60} min", 12, TEXTO3)
    lz.texto(x1, y - 2, ahora.strftime("%H:%M"), 40, TEXTO, "med", ancla="ra")
    lz.texto(x1, y + 48, f"{DIAS[ahora.weekday()]} {ahora.day} de {MESES[ahora.month - 1]}", 13, TEXTO2, ancla="ra")
    return y + 96


def filas_agentes(d):
    """(nivel, luz, nombre, estado) para la tarjeta de agentes, con el recuento de la cabecera."""
    filas, trab, disp = [], 0, 0
    a, ses = d["agentes"], d["sesiones"]
    filas.append((0, None, "ESTE EQUIPO", ""))
    if "omitida" in a:
        filas.append((1, "apagado", "Interfaz y red de agentes", "fuente desactivada"))
    elif "error" in a:
        filas.append((1, "error", "Interfaz", "no responde"))
    else:
        yo, convs = a["yo"], a["yo"].get("conversaciones", [])
        if yo["ocupado"]:
            trab += 1
        else:
            disp += 1
        filas.append((1, "trabajando" if yo["ocupado"] else "disponible", f"{yo['nombre']} · interfaz",
                      (f"trabajando · {len(convs)} conv." if convs else "atendiendo a otro agente") if yo["ocupado"] else "disponible"))
        for c in convs:
            filas.append((2, "trabajando" if c.get("estado") == "trabajando" else "espera", c.get("titulo") or "Conversación", c.get("estado", "")))
    if "omitida" in ses:
        filas.append((1, "apagado", "Sesiones de Claude Code", "fuente desactivada"))
    elif "error" in ses:
        filas.append((1, "error", "Sesiones de Claude Code", "no se pudieron leer"))
    else:
        for s in ses["sesiones"]:
            if s["trabajando"]:
                trab += 1
            nombre = ("Claude -p · " if s["no_interactiva"] else "Claude Code · ") + s["nombre"]
            filas.append((1, "trabajando" if s["trabajando"] else "espera", nombre,
                          "trabajando" if s["trabajando"] else ("en espera" + (f" · {hace(s['hace_s'])}" if s["hace_s"] is not None else ""))))
    if "error" not in a and "omitida" not in a:
        subs = a["subagentes"]
        for s in (x for x in subs if x.get("en_uso")):
            trab += 1
            filas.append((2, "trabajando", s["nombre"], "trabajando" + (f" ×{s['en_uso']}" if s["en_uso"] > 1 else "")))
        libres = [x for x in subs if not x.get("en_uso")]
        if libres:
            filas.append((2, "disponible", f"{len(libres)} subagentes libres", ", ".join(x["nombre"] for x in libres)))
        filas.append((0, None, "RED LOCAL", ""))
        orden = lambda x: (x["estado"] != "activo", x["ocupado"] is not True, x["nombre"].lower())
        for ag in sorted(a["red"], key=orden):
            if ag["estado"] == "activo":
                if ag["ocupado"] is True:
                    luz, txt = "trabajando", "trabajando"
                    trab += 1
                else:
                    luz, txt = ("disponible", "disponible") if ag["ocupado"] is False else ("desconocido", "disponible · actividad desconocida")
                    disp += 1
            elif ag["estado"] == "conflicto":
                luz, txt = "error", "conflicto de identidad"
            else:
                luz, txt = "apagado", "no disponible"
            filas.append((1, luz, ag["nombre"], txt))
        if not a["red"]:
            filas.append((1, "apagado", "Ningún agente conocido", ""))
    return filas, trab, disp


def tarjeta_agentes(lz, x0, x1, y, d, anim, max_filas=12):
    filas, trab, disp = filas_agentes(d)
    filas = filas[:max_filas]
    alto = 38 + sum(22 if n == 0 else 25 for n, *_ in filas) + 8
    yy = lz.tarjeta(x0, y, x1, y + alto, "Agentes", f"{trab} trabajando · {disp} disponible{'s' if disp != 1 else ''}")
    for nivel, luz, nombre, estado in filas:
        if nivel == 0:
            lz.texto(x0 + 16, yy + 4, nombre, 10.5, TEXTO3, "med")
            yy += 22
            continue
        sangria = x0 + 16 + (nivel - 1) * 18
        lz.luz(sangria + 5, yy + 9, luz)
        if luz == "trabajando":
            anim.append(("pulso", sangria + 5, yy + 9, AVISO))
        ancho_estado = F(12).getlength(estado) / S if nivel == 1 else min(F(11.5).getlength(estado) / S, 170)
        lz.texto(sangria + 18, yy + 1, nombre, 14 if nivel == 1 else 13, TEXTO if nivel == 1 else TEXTO2,
                 ancho=x1 - 16 - ancho_estado - 12 - (sangria + 18))
        lz.texto(x1 - 16, yy + 2, estado, 12 if nivel == 1 else 11.5, TEXTO2 if nivel == 1 else TEXTO3, ancla="ra",
                 ancho=None if nivel == 1 else 170)
        yy += 25
    return y + alto


def tarjeta_proyectos(lz, x0, x1, y, y_max, d):
    p = d["proyectos"]
    if "error" in p or "omitida" in p:
        yy = lz.tarjeta(x0, y, x1, y + 70, "Proyectos recientes")
        lz.texto(x0 + 16, yy, p.get("error") or p["omitida"], 12, ERROR if "error" in p else TEXTO3, ancho=x1 - x0 - 32)
        return y + 70
    caben = max(1, int((y_max - y - 38 - 8) // 42))
    lista = p["proyectos"][:caben]
    alto = 38 + 42 * len(lista) + 4
    yy = lz.tarjeta(x0, y, x1, y + alto, "Proyectos recientes", f"{p['total']} proyectos")
    for pr in lista:
        edad = d["ahora"] - pr["mtime"]
        col = OK if edad < 3600 else (AVISO if edad < 86400 else APAGADO)
        lz.d.rounded_rectangle(((x0 + 16) * S, (yy + 3) * S, (x0 + 19) * S, (yy + 35) * S), radius=S, fill=col)
        cuando = hace(edad)
        w = lz.texto(x1 - 16, yy + 2, cuando, 12, TEXTO2, ancla="ra")
        lz.texto(x0 + 28, yy, pr["nombre"], 14.5, TEXTO, "med", ancho=x1 - x0 - 60 - w)
        lz.texto(x0 + 28, yy + 20, pr["descripcion"] or "sin DESCRIPCION.md", 11.5, TEXTO3, ancho=x1 - x0 - 44)
        yy += 42
    return y + alto


def tarjeta_sistema(lz, x0, x1, y1, d):
    s = d["sistema"]
    if "error" in s:
        y0 = y1 - 70
        yy = lz.tarjeta(x0, y0, x1, y1, "Sistema")
        lz.texto(x0 + 16, yy, s["error"], 12, ERROR, ancho=x1 - x0 - 32)
        return y0
    filas = [("CPU", s["cpu"] / 100, f"{s['cpu']:.0f} % · {s['nucleos']} núcleos"),
             ("RAM", s["ram_usada"] / s["ram_total"], f"{gib(s['ram_usada'])} / {gib(s['ram_total'])} GB")]
    g = s.get("gpu")
    if g and "error" not in g:
        filas.append(("GPU", g["util"] / 100, f"{g['util']:.0f} % · {g['temp']:.0f} °C"))
        filas.append(("VRAM", g["vram_usada"] / g["vram_total"], f"{g['vram_usada'] / 1024:.1f} / {g['vram_total'] / 1024:.0f} GB"))
    for dk in s["discos"]:
        if "error" in dk:
            filas.append((dk["nombre"][:7], None, dk["error"]))
        else:
            filas.append((dk["nombre"][:7], dk["usado"] / dk["total"], f"{gib(dk['usado'])} / {gib(dk['total'])} GB"))
    alto = 38 + 23 * len(filas) + 30
    y0 = y1 - alto
    yy = lz.tarjeta(x0, y0, x1, y1, "Sistema", (g.get("nombre", "") if g and "error" not in g else ""))
    for nombre, frac, txt in filas:
        lz.texto(x0 + 16, yy, nombre, 12.5, TEXTO2, "med")
        if frac is None:
            lz.texto(x0 + 76, yy, txt, 12, ERROR)
        else:
            col = OK if frac < 0.7 else (AVISO if frac < 0.9 else ERROR)
            lz.barra(x0 + 76, yy + 6, x1 - x0 - 76 - 150, frac, col)
            lz.texto(x1 - 16, yy, txt, 12, TEXTO2, ancla="ra")
        yy += 23
    xx = x0 + 16
    lz.texto(xx, yy + 6, f"carga {s['carga']:.2f}".replace(".", ","), 12, TEXTO3)
    xx += 100
    for sv in s["servicios"]:
        lz.luz(xx + 5, yy + 13, "disponible" if sv["estado"] == "active" else "error")
        xx += 14 + lz.texto(xx + 14, yy + 6, f"{sv['nombre']} {'' if sv['estado'] == 'active' else sv['estado']}".strip(), 12, TEXTO3) + 16
    if g and "error" in g:
        lz.texto(xx, yy + 6, "GPU: " + g["error"], 12, ERROR, ancho=x1 - xx - 16)
    return y0


def zona_grafo(lz, x0, y0, x1, y1, d, cache, anim):
    gr = d["grafo"]
    lz.texto(x0, y0, "MEMORIA", 11.5, TEXTO3, "med")
    if "error" in gr or "omitida" in gr:
        lz.texto(x0, y0 + 22, gr.get("error") or gr["omitida"], 13, ERROR if "error" in gr else TEXTO3, ancho=x1 - x0)
        return
    nodos, aristas = gr["nodos"], gr["aristas"]
    lz.texto(x0 + 74, y0, f"{len(nodos)} notas · {len(aristas)} enlaces", 12, TEXTO2)
    pos = disposicion(nodos, aristas, cache)
    cx, cy = (x0 + x1) / 2, (y0 + 30 + y1 - 40) / 2
    rx, ry = (x1 - x0) / 2 - 30, (y1 - y0 - 70) / 2 - 20
    P = {i: (cx + px * rx, cy + py * ry) for i, (px, py) in pos.items()}
    grado = {n["id"]: 0 for n in nodos}
    for a, b in aristas:
        grado[a] += 1
        grado[b] += 1
    por_id = {n["id"]: n for n in nodos}
    destacados = sorted(nodos, key=lambda n: -n["t"])[:9]
    ids_dest = {n["id"] for n in destacados}
    # aristas
    for a, b in aristas:
        viva = a in ids_dest or b in ids_dest
        (xa, ya), (xb, yb) = P[a], P[b]
        lz.dc.line((xa * S, ya * S, xb * S, yb * S), fill=(150, 180, 255, 70 if viva else 30), width=int(1.2 * S))
    lz.volcar()
    # nodos
    radio = lambda i: 2.6 + 1.25 * math.sqrt(grado[i])
    for n in sorted(nodos, key=lambda n: grado[n["id"]]):
        x, y = P[n["id"]]
        r = radio(n["id"])
        col = tipo_color(n["tipo"])[0]
        lz.d.ellipse(((x - r - 1) * S, (y - r - 1) * S, (x + r + 1) * S, (y + r + 1) * S), fill=(8, 12, 24))
        lz.d.ellipse(((x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S), fill=col if n["id"] in ids_dest else tuple(int(c * 0.78) for c in col))
    # etiquetas: primero las notas recientes, luego los nodos más enlazados; sin solaparse
    ocupado = []
    def etiqueta(n, tam, color, extra=""):
        x, y = P[n["id"]]
        r = radio(n["id"])
        t = ajustar(n["titulo"], F(tam), 260 * S)
        w = F(tam).getlength(t + extra) / S
        for lado in (1, -1):
            bx = x + r + 6 if lado == 1 else x - r - 6 - w
            caja = (bx - 2, y - tam * 0.75, bx + w + 2, y + tam * 0.75)
            if caja[0] < x0 or caja[2] > x1 + 20:
                continue
            if all(caja[2] < o[0] or caja[0] > o[2] or caja[3] < o[1] or caja[1] > o[3] for o in ocupado):
                ocupado.append(caja)
                lz.texto(bx, y, t, tam, color, ancla="lm")
                if extra:
                    lz.texto(bx + F(tam).getlength(t) / S, y, extra, tam - 1.5, TEXTO3, ancla="lm")
                return
    for n in destacados:
        ocupado.append((P[n["id"]][0] - 6, P[n["id"]][1] - 6, P[n["id"]][0] + 6, P[n["id"]][1] + 6))
    for n in destacados:
        etiqueta(n, 12.5, TEXTO, f"  {hace(d['ahora'] - n['t'])}")
    for n in sorted(nodos, key=lambda n: -grado[n["id"]])[:14]:
        if n["id"] not in ids_dest:
            etiqueta(n, 11, TEXTO3)
    # leyenda
    cuenta = {}
    for n in nodos:
        cuenta[n["tipo"]] = cuenta.get(n["tipo"], 0) + 1
    xx = x0
    for tipo in [t for t in TIPOS if t in cuenta] + sorted(t for t in cuenta if t not in TIPOS):
        col, plural = tipo_color(tipo)
        lz.d.ellipse(((xx) * S, (y1 - 13) * S, (xx + 9) * S, (y1 - 4) * S), fill=col)
        xx += 15 + lz.texto(xx + 15, y1 - 16, f"{cuenta[tipo]} {plural}", 12, TEXTO2) + 18
    lz.texto(xx + 4, y1 - 16, "· brillan las 9 notas tocadas más recientemente", 11.5, TEXTO3)
    # animación: las recientes laten y por sus aristas viajan destellos
    for k, n in enumerate(destacados):
        x, y = P[n["id"]]
        anim.append(("latido", x, y, tipo_color(n["tipo"])[0], radio(n["id"]), k))
    viajes = [(a, b) for a, b in aristas if a in ids_dest or b in ids_dest][:48]
    for k, (a, b) in enumerate(viajes):
        if b in ids_dest and a not in ids_dest:
            a, b = b, a  # el destello sale de la nota reciente
        anim.append(("viaje", P[a], P[b], tipo_color(por_id[a]["tipo"])[0], k))


# ======================================================================= composición
def base(d, cfg, cache):
    w, h = cfg["ancho"], cfg["alto"]
    lz = Lienzo(w, h)
    anim = []
    x0, x1 = cfg["margen_izquierdo"], cfg["margen_izquierdo"] + 500
    y = cabecera(lz, x0, x1, 50, d, cfg["asistente"])
    y = tarjeta_agentes(lz, x0, x1, y, d, anim) + 14
    y_sis = tarjeta_sistema(lz, x0, x1, h - 18, d)
    tarjeta_proyectos(lz, x0, x1, y, y_sis - 14, d)
    zona_grafo(lz, x1 + 50, 52, w - cfg["reserva_derecha"], h - 22, d, cache, anim)
    lz.volcar()
    return lz.im.resize((w, h), Image.LANCZOS), anim


class Animador:
    def __init__(self):
        self._sprites = {}

    def sprite(self, radio, color, nivel):
        clave = (radio, color, nivel)
        if clave not in self._sprites:
            sp = resplandor(radio, color)
            a = sp.getchannel("A").point(lambda v: int(v * nivel / 10))
            sp.putalpha(a)
            self._sprites[clave] = sp
        return self._sprites[clave]

    def poner(self, im, x, y, radio, color, intensidad):
        nivel = max(0, min(10, round(intensidad * 10)))
        if nivel == 0:
            return
        sp = self.sprite(radio, color, nivel)
        im.alpha_composite(sp, (int(x - sp.width / 2), int(y - sp.height / 2)))

    def fotograma(self, base_im, anim, fase):
        im = base_im.copy()
        tau = 2 * math.pi
        for e in anim:
            if e[0] == "latido":
                _, x, y, col, r, k = e
                v = 0.5 + 0.5 * math.sin(tau * fase + k * 0.7)
                self.poner(im, x, y, int(r * 2.2 + 6), col, 0.25 + 0.55 * v)
            elif e[0] == "pulso":
                _, x, y, col = e
                v = 0.5 + 0.5 * math.sin(tau * fase)
                self.poner(im, x, y, 9, col, 0.2 + 0.8 * v)
            elif e[0] == "viaje":
                _, (xa, ya), (xb, yb), col, k = e
                t = (fase + k * 0.137) % 1
                self.poner(im, xa + (xb - xa) * t, ya + (yb - ya) * t, 5, col, math.sin(math.pi * t))
                self.poner(im, xa + (xb - xa) * t, ya + (yb - ya) * t, 2, (255, 255, 255), math.sin(math.pi * t))
        return im.convert("RGB")
