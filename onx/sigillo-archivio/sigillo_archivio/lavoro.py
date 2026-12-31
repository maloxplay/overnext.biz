"""Raccolta: report del giorno precedente, alba, tramonto, backfill. Idempotente."""

from __future__ import annotations

import time
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from .fetch import FetchErrore, scarica, url_completi, url_report_mese
from .parse_live import analizza_completi
from .parse_report import analizza_report_mese
from .sole import eventi_sole
from .store import ha_giorno, ha_sole, upsert_giorni, upsert_sole

ROMA = ZoneInfo("Europe/Rome")
INIZIO = date(2024, 5, 1)


def oggi_roma(adesso: datetime | None = None) -> date:
    return (adesso or datetime.now(ROMA)).astimezone(ROMA).date()


def log(msg: str) -> None:
    print(datetime.now(ROMA).strftime("%Y-%m-%d %H:%M:%S"), msg, flush=True)


def raccogli_mese(dati: Path, anno: int, mese: int, solo_giorno: date | None = None, salta_oggi: bool = True) -> int:
    html = scarica(url_report_mese(anno, mese))
    parsed = analizza_report_mese(html, anno, mese)
    if not parsed.get("ok"):
        raise FetchErrore(parsed.get("errore") or "report non letto")
    oggi = oggi_roma()
    giorni = []
    for g in parsed["giorni"]:
        d = date.fromisoformat(g["data"])
        if solo_giorno and d != solo_giorno:
            continue
        if salta_oggi and d >= oggi:
            continue  # il giorno in corso non è ancora un report chiuso
        giorni.append(g)
    n = upsert_giorni(dati, giorni)
    log(f"report {anno:04d}-{mese:02d}: {len(giorni)} giorni con numeri, {n} righe cambiate")
    return n


def raccogli_ieri(dati: Path, adesso: datetime | None = None) -> int:
    ieri = oggi_roma(adesso) - timedelta(days=1)
    return raccogli_mese(dati, ieri.year, ieri.month, solo_giorno=ieri, salta_oggi=True)


def backfill(dati: Path, dal: date = INIZIO, al: date | None = None) -> int:
    fine = al or (oggi_roma() - timedelta(days=1))
    cambiati = 0
    cursore = date(dal.year, dal.month, 1)
    while cursore <= fine:
        cambiati += raccogli_mese(dati, cursore.year, cursore.month, salta_oggi=True)
        if cursore.month == 12:
            cursore = date(cursore.year + 1, 1, 1)
        else:
            cursore = date(cursore.year, cursore.month + 1, 1)
        time.sleep(0.8)  # una pausa breve fra un mese e l'altro
    return cambiati


def _lettura_sole(tipo: str) -> dict:
    html = scarica(url_completi())
    parsed = analizza_completi(html)
    if not parsed.get("ok"):
        raise FetchErrore(parsed.get("errore") or "completi non letti")
    if not parsed.get("t"):
        raise FetchErrore("ora della stazione assente")
    riga = {"tipo": tipo, "t": parsed["t"], "fonte": parsed["fonte"]}
    lettura = parsed["lettura"]
    for k, v in lettura.items():
        if k == "sensori_esterni":
            continue
        riga[k] = v
    # se manca tutto tranne l'ora, non si scrive
    valori = [riga.get(k) for k in riga if k not in ("tipo", "t", "fonte")]
    if all(v is None for v in valori):
        raise FetchErrore("lettura senza numeri")
    return riga


def cattura_sole(dati: Path, tipo: str, tentativi: int = 8, pausa_s: int = 60) -> bool:
    """tipo = alba oppure tramonto. Riprova per qualche minuto. Non inventa valori."""
    oggi = oggi_roma().isoformat()
    if ha_sole(dati, oggi, tipo):
        log(f"{tipo} di {oggi} già in archivio")
        return False
    ultimo = None
    for i in range(tentativi):
        try:
            riga = _lettura_sole(tipo)
            giorno_lettura = riga["t"][:10]
            if giorno_lettura != oggi:
                raise FetchErrore(f"la pagina è del {giorno_lettura}, non di oggi")
            scritto = upsert_sole(dati, riga)
            log(f"{tipo} {riga['t']}: {'salvata' if scritto else 'invariata'}")
            return scritto
        except FetchErrore as e:
            ultimo = e
            log(f"{tipo} tentativo {i + 1}/{tentativi}: {e}")
            if i + 1 < tentativi:
                time.sleep(pausa_s)
    log(f"{tipo} non salvata: {ultimo}")
    return False


def serve_giorno_ieri(dati: Path) -> bool:
    ieri = (oggi_roma() - timedelta(days=1)).isoformat()
    return not ha_giorno(dati, ieri)
