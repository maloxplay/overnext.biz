"""Orologio interno, ora di Roma. Alba e tramonto al minuto vero; report a 00:30 con ritenti."""

from __future__ import annotations

import os
import time
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from .fetch import FetchErrore
from .lavoro import cattura_sole, log, raccogli_ieri, serve_giorno_ieri
from .publish import pubblica
from .sole import eventi_sole

ROMA = ZoneInfo("Europe/Rome")


def _adesso() -> datetime:
    return datetime.now(ROMA)


def _vicino(adesso: datetime, evento: datetime, finestra_min: int = 8) -> bool:
    delta = (adesso - evento).total_seconds()
    return 0 <= delta <= finestra_min * 60


def ciclo(dati: Path, repo: Path) -> None:
    ultimo_giorno_pub = None
    ultimo_tentativo_report = None
    alba_fatta = None
    tramonto_fatto = None
    log("scheduler avviato, ora di Roma")
    while True:
        adesso = _adesso()
        oggi = adesso.date()
        sole = eventi_sole(oggi.year, oggi.month, oggi.day)
        try:
            if sole.get("tipo") == "ok":
                if alba_fatta != oggi and _vicino(adesso, sole["alba"]):
                    cattura_sole(dati, "alba")
                    alba_fatta = oggi
                if tramonto_fatto != oggi and _vicino(adesso, sole["tramonto"]):
                    cattura_sole(dati, "tramonto")
                    tramonto_fatto = oggi

            # report del giorno precedente: 00:30, poi ritenti alle 01:30, 06:30, 12:30
            minuti = adesso.hour * 60 + adesso.minute
            finestre = {30, 90, 6 * 60 + 30, 12 * 60 + 30}
            if minuti in finestre and ultimo_tentativo_report != (oggi, minuti):
                ultimo_tentativo_report = (oggi, minuti)
                try:
                    raccogli_ieri(dati, adesso)
                except FetchErrore as e:
                    log(f"report di ieri non letto: {e}")
                if ultimo_giorno_pub != oggi:
                    try:
                        esito = pubblica(dati, repo)
                        log(esito)
                        if esito in ("pubblicato", "niente da pubblicare", "publish spento"):
                            ultimo_giorno_pub = oggi
                    except Exception as e:
                        log(f"pubblicazione fallita: {e}")
            elif serve_giorno_ieri(dati) and adesso.hour >= 1 and ultimo_tentativo_report != (oggi, "recupero"):
                # se il servizio è partito dopo le 00:30 e ieri manca ancora
                ultimo_tentativo_report = (oggi, "recupero")
                try:
                    raccogli_ieri(dati, adesso)
                    log(pubblica(dati, repo))
                    ultimo_giorno_pub = oggi
                except Exception as e:
                    log(f"recupero report fallito: {e}")
        except Exception as e:
            log(f"ciclo: {e}")
        time.sleep(int(os.environ.get("SIGILLO_TICK_S", "20")))
