"""Numeri e celle come li scrive sigillometeo.it. Un trattino resta vuoto: non si inventa nulla."""

from __future__ import annotations

import re
from html import unescape

VUOTI = {"", "—", "–", "-", "n.d.", "n.d", "nd", "n/d"}


def testo_cella(html: str) -> str:
    t = re.sub(r"<br\s*/?>", " ", html, flags=re.I)
    t = re.sub(r"<[^>]+>", " ", t)
    t = unescape(t).replace("\xa0", " ")
    return re.sub(r"\s+", " ", t).strip()


def numero_it(valore) -> float | None:
    if valore is None:
        return None
    t = str(valore).replace("\xa0", " ").strip()
    if not t or t.lower() in VUOTI or re.search(r"offline", t, re.I):
        return None
    m = re.search(r"([+-])?\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?", t)
    if not m:
        return None
    segno = -1 if m.group(1) == "-" else 1
    n = segno * float(m.group(2).replace(".", "") + ("." + m.group(3) if m.group(3) else ""))
    return n if n == n else None


def ora_hhmm(valore) -> str | None:
    if valore is None:
        return None
    t = str(valore).strip()
    if not t or t in VUOTI:
        return None
    m = re.search(r"\b(\d{1,2}):(\d{2})\b", t)
    if not m:
        return None
    h, mi = int(m.group(1)), int(m.group(2))
    if h > 23 or mi > 59:
        return None
    return f"{h:02d}:{mi:02d}"


def direzione(valore) -> str | None:
    if valore is None:
        return None
    t = str(valore).strip()
    if not t or t in VUOTI:
        return None
    prima = t.split()[0].upper()
    bussola = {
        "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
        "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO",
    }
    inglese = {"SSW": "SSO", "SW": "SO", "WSW": "OSO", "W": "O", "WNW": "ONO", "NW": "NO", "NNW": "NNO"}
    if prima in bussola:
        return prima
    return inglese.get(prima)


def cella_csv(valore) -> str:
    if valore is None or valore == "":
        return ""
    if isinstance(valore, float):
        testo = str(int(valore)) if valore.is_integer() else f"{valore:.10g}"
    elif isinstance(valore, int):
        testo = str(valore)
    else:
        testo = str(valore)
    if any(c in testo for c in ',\"\n\r'):
        return '"' + testo.replace('"', '""') + '"'
    return testo
