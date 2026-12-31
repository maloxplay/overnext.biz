"""Legge i dati completi della stazione. Tiene solo i numeri presenti."""

from __future__ import annotations

import re
from datetime import datetime
from zoneinfo import ZoneInfo

from .fetch import pagina_cloudflare
from .numeri import direzione, numero_it, testo_cella

ROMA = ZoneInfo("Europe/Rome")

CAMPI_SOLE = [
    "tipo",
    "t",
    "temperatura_c",
    "punto_rugiada_c",
    "umidita_pct",
    "pressione_stazione_hpa",
    "pressione_slm_hpa",
    "pressione_tendenza_3h_hpa",
    "vento_kmh",
    "vento_direzione",
    "vento_media_10min_kmh",
    "raffica_max_giorno_kmh",
    "pioggia_giorno_mm",
    "pioggia_intensita_mmh",
    "radiazione_wm2",
    "evapotraspirazione_giorno_mm",
    "wind_chill_c",
    "indice_calore_c",
    "consolle_temperatura_min_c",
    "consolle_temperatura_max_c",
    "fonte",
]


def _tabelle(html: str) -> list[dict]:
    pulito = re.sub(r"<script[\s\S]*?</script>", " ", html, flags=re.I)
    pulito = re.sub(r"<style[\s\S]*?</style>", " ", pulito, flags=re.I)
    out = []
    for m in re.finditer(r"<table\b[^>]*>([\s\S]*?)</table>", pulito, flags=re.I):
        body = m.group(1)
        prima = pulito[max(0, m.start() - 900) : m.start()]
        teste = list(re.finditer(r"<(div|h[1-6])[^>]*class=\"[^\"]*card-header[^\"]*\"[^>]*>([\s\S]*?)</\1>", prima, flags=re.I))
        titolo = testo_cella(teste[-1].group(2)) if teste else ""
        righe = []
        for tr in re.findall(r"<tr\b[^>]*>([\s\S]*?)</tr>", body, flags=re.I):
            celle = [testo_cella(c) for c in re.findall(r"<t[hd]\b[^>]*>([\s\S]*?)</t[hd]>", tr, flags=re.I)]
            if any(celle):
                righe.append(celle)
        out.append({"titolo": titolo, "righe": righe})
    piano = testo_cella(pulito)
    return out, piano


def _sezione(titolo: str) -> str:
    c = titolo.lower()
    if "temperatura" in c:
        return "temperatura"
    if "vento" in c:
        return "vento"
    if "pioggia" in c or "precip" in c:
        return "pioggia"
    if "sole" in c or "evapo" in c or "radiazione" in c:
        return "sole"
    if "umid" in c or "pression" in c:
        return "aria"
    return ""


def _colonna_oggi(righe: list[list[str]]) -> int:
    head = righe[0] if righe else []
    for i, c in enumerate(head):
        if re.search(r"\boggi\b", c, re.I):
            return i
    return 1


def _iso_roma(orologio: dict | None) -> str | None:
    if not orologio:
        return None
    try:
        dt = datetime(
            orologio["anno"], orologio["mese"], orologio["giorno"],
            orologio["ora"], orologio["minuto"], tzinfo=ROMA,
        )
    except ValueError:
        return None
    return dt.isoformat(timespec="seconds")


def analizza_completi(html: str) -> dict:
    if pagina_cloudflare(html) and "pressione" not in html.lower():
        return {"ok": False, "errore": "cloudflare"}
    tabs, piano = _tabelle(html)
    out: dict = {}
    quando = re.search(r"(\d{1,2}):(\d{2})\s+del\s+(\d{1,2})/(\d{1,2})/(\d{4})", piano)
    orologio = None
    if quando:
        orologio = {
            "ora": int(quando.group(1)),
            "minuto": int(quando.group(2)),
            "giorno": int(quando.group(3)),
            "mese": int(quando.group(4)),
            "anno": int(quando.group(5)),
        }

    def metti(chiave, valore):
        if valore is None or valore == "":
            return
        out[chiave] = valore

    for tab in tabs:
        sezione = _sezione(tab["titolo"])
        col = _colonna_oggi(tab["righe"])
        for riga in tab["righe"]:
            et = (riga[0] if riga else "").lower()
            if not et or et == "oggi":
                continue
            if not sezione:
                sezione = _sezione(et)
            cella = riga[col] if col < len(riga) else (riga[1] if len(riga) > 1 else "")
            n = numero_it(cella)
            if sezione == "temperatura" or "temperatura" in tab["titolo"].lower():
                if et.startswith("attuale"):
                    metti("temperatura_c", n)
                elif et.startswith("massima"):
                    metti("consolle_temperatura_max_c", n)
                elif et.startswith("minima"):
                    metti("consolle_temperatura_min_c", n)
                elif "rugiada" in et:
                    metti("punto_rugiada_c", n)
                elif "calore" in et:
                    metti("indice_calore_c", n)
                elif "wind" in et or "chill" in et:
                    metti("wind_chill_c", n)
            if "umidità attuale" in et or "umidita attuale" in et:
                metti("umidita_pct", n)
            if "pressione alla stazione" in et:
                metti("pressione_stazione_hpa", n)
            if "livello del mare" in et:
                metti("pressione_slm_hpa", n)
            if et.startswith("velocità attuale") or et.startswith("velocita attuale"):
                metti("vento_kmh", n)
            if et.startswith("direzione"):
                d = direzione(cella)
                if d:
                    out["vento_direzione"] = d
            if "10 minuti" in et or "10 min" in et:
                metti("vento_media_10min_kmh", n)
            if "raffica" in et:
                metti("raffica_max_giorno_kmh", n)
            if et.startswith("intensità attuale") or et.startswith("intensita attuale"):
                metti("pioggia_intensita_mmh", n)
            if (sezione == "pioggia" or "pioggia" in tab["titolo"].lower()) and et.startswith("totale"):
                metti("pioggia_giorno_mm", n)
            if "radiazione attuale" in et:
                metti("radiazione_wm2", n)
            if "evapotraspirazione" in et:
                metti("evapotraspirazione_giorno_mm", n)

    trend = re.search(
        r"pressione nelle ultime 3 ore[^0-9+-]{0,40}([+-]?\s*\d+(?:[.,]\d+)?)\s*hPa",
        piano,
        re.I,
    )
    if trend:
        metti("pressione_tendenza_3h_hpa", numero_it(trend.group(1)))

    if re.search(r"sensori esterni non ricevuti", piano, re.I):
        for k in list(out):
            if not k.startswith("pressione"):
                del out[k]
        out["sensori_esterni"] = False

    ha_pressione = out.get("pressione_stazione_hpa") is not None or out.get("pressione_slm_hpa") is not None
    ha_altro = any(k != "sensori_esterni" for k in out)
    if not ha_pressione and not ha_altro:
        return {"ok": False, "errore": "cloudflare" if pagina_cloudflare(html) else "pagina_non_riconosciuta"}
    return {
        "ok": True,
        "lettura": out,
        "t": _iso_roma(orologio),
        "sensori_esterni": out.get("sensori_esterni", True) is not False,
        "fonte": "https://sigillometeo.it/completi.php",
    }
