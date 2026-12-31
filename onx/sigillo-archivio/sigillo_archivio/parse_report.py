"""Legge il report mensile di sigillometeo.it: una riga per giorno civile."""

from __future__ import annotations

import re
from datetime import date

from .fetch import pagina_cloudflare
from .numeri import direzione, numero_it, ora_hhmm, testo_cella

MESI = {
    "gennaio": 1, "febbraio": 2, "marzo": 3, "aprile": 4, "maggio": 5, "giugno": 6,
    "luglio": 7, "agosto": 8, "settembre": 9, "ottobre": 10, "novembre": 11, "dicembre": 12,
}

CAMPI_GIORNO = [
    "data",
    "t_media_c",
    "t_max_c",
    "ora_max",
    "t_min_c",
    "ora_min",
    "umidita_pct",
    "radiazione_wm2",
    "pioggia_mm",
    "vento_kmh",
    "raffica_kmh",
    "dir_dominante",
    "et_mm",
    "fonte",
]


def _tabelle(html: str) -> list[list[list[str]]]:
    out = []
    for body in re.findall(r"<table\b[^>]*>([\s\S]*?)</table>", html, flags=re.I):
        righe = []
        for tr in re.findall(r"<tr\b[^>]*>([\s\S]*?)</tr>", body, flags=re.I):
            celle = [testo_cella(c) for c in re.findall(r"<t[hd]\b[^>]*>([\s\S]*?)</t[hd]>", tr, flags=re.I)]
            if any(celle):
                righe.append(celle)
        if righe:
            out.append(righe)
    return out


def mese_dal_titolo(html: str) -> tuple[int, int] | None:
    m = re.search(r"Report di\s+([A-Za-zàèéìòù]+)\s+(\d{4})", html, re.I)
    if not m:
        return None
    mese = MESI.get(m.group(1).lower())
    if not mese:
        return None
    return int(m.group(2)), mese


def _riga_giorno(celle: list[str], anno: int, mese: int, fonte: str) -> dict | None:
    if not celle:
        return None
    if not re.fullmatch(r"\d{1,2}", celle[0].strip()):
        return None
    giorno = int(celle[0])
    try:
        data = date(anno, mese, giorno)
    except ValueError:
        return None
    # colonne attese: Giorno, T media, T max, Ora max, T min, Ora min, Umidità, Radiazione, Pioggia, Vento, Raffica, Dir, ET
    def c(i):
        return celle[i] if i < len(celle) else ""

    riga = {
        "data": data.isoformat(),
        "t_media_c": numero_it(c(1)),
        "t_max_c": numero_it(c(2)),
        "ora_max": ora_hhmm(c(3)),
        "t_min_c": numero_it(c(4)),
        "ora_min": ora_hhmm(c(5)),
        "umidita_pct": numero_it(c(6)),
        "radiazione_wm2": numero_it(c(7)),
        "pioggia_mm": numero_it(c(8)),
        "vento_kmh": numero_it(c(9)),
        "raffica_kmh": numero_it(c(10)),
        "dir_dominante": direzione(c(11)),
        "et_mm": numero_it(c(12)),
        "fonte": fonte,
    }
    valori = [riga[k] for k in CAMPI_GIORNO if k not in ("data", "fonte")]
    if all(v is None for v in valori):
        return None  # giorno pubblicato senza numeri: non si scrive una riga vuota inventata
    return riga


def analizza_report_mese(html: str, anno: int | None = None, mese: int | None = None, fonte: str | None = None) -> dict:
    if pagina_cloudflare(html) and "Report di" not in html:
        return {"ok": False, "errore": "cloudflare", "giorni": []}
    titolo = mese_dal_titolo(html)
    if titolo:
        anno_t, mese_t = titolo
        if anno is None:
            anno = anno_t
        if mese is None:
            mese = mese_t
        if (anno, mese) != (anno_t, mese_t):
            return {"ok": False, "errore": "mese_diverso", "giorni": [], "titolo": titolo}
    if anno is None or mese is None:
        return {"ok": False, "errore": "mese_sconosciuto", "giorni": []}
    fonte = fonte or f"https://sigillometeo.it/report.php?tipo=mese&mese={anno:04d}-{mese:02d}"
    giorni = []
    visti = set()
    for tab in _tabelle(html):
        testa = " ".join(tab[0]).lower()
        if "giorno" not in testa or "t media" not in testa:
            continue
        for celle in tab[1:]:
            if celle and celle[0].strip().lower() == "mese":
                continue
            riga = _riga_giorno(celle, anno, mese, fonte)
            if riga and riga["data"] not in visti:
                giorni.append(riga)
                visti.add(riga["data"])
        break
    if not giorni and "Report di" not in html:
        return {"ok": False, "errore": "pagina_non_riconosciuta", "giorni": []}
    giorni.sort(key=lambda r: r["data"])
    return {"ok": True, "anno": anno, "mese": mese, "fonte": fonte, "giorni": giorni}
