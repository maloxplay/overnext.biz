"""Alba e tramonto NOAA per la zona di atterraggio di Sigillo. Nessuna API esterna."""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

ROMA = ZoneInfo("Europe/Rome")
LAT = 43.3456
LON = 12.7255
QUOTA_M = 490
RAD = math.pi / 180
DEG = 180 / math.pi


def _rev(g: float) -> float:
    return ((g % 360) + 360) % 360


def _jd(dt_utc: datetime) -> float:
    return dt_utc.timestamp() / 86400000 * 1000 / 86400 + 2440587.5


def _jd_da_utc(dt: datetime) -> float:
    utc = dt.astimezone(timezone.utc)
    ms = utc.timestamp() * 1000
    return ms / 86400000 + 2440587.5


def _sole_noaa(jd: float) -> dict:
    T = (jd - 2451545) / 36525
    L0 = _rev(280.46646 + T * (36000.76983 + T * 0.0003032))
    M = _rev(357.52911 + T * (35999.05029 - 0.0001537 * T))
    e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T)
    Mr = M * RAD
    C = (
        math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T))
        + math.sin(2 * Mr) * (0.019993 - 0.000101 * T)
        + math.sin(3 * Mr) * 0.000289
    )
    omega = 125.04 - 1934.136 * T
    lam = L0 + C - 0.00569 - 0.00478 * math.sin(omega * RAD)
    secondi = 21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))
    eps0 = 23 + (26 + secondi / 60) / 60
    eps = eps0 + 0.00256 * math.cos(omega * RAD)
    dec = math.asin(math.sin(eps * RAD) * math.sin(lam * RAD)) * DEG
    y = math.tan((eps * RAD) / 2) ** 2
    L0r = L0 * RAD
    eq = 4 * DEG * (
        y * math.sin(2 * L0r)
        - 2 * e * math.sin(Mr)
        + 4 * e * y * math.sin(Mr) * math.cos(2 * L0r)
        - 0.5 * y * y * math.sin(4 * L0r)
        - 1.25 * e * e * math.sin(2 * Mr)
    )
    return {"dec": dec, "eqTime": eq}


def depressione_orizzonte(quota_m: float) -> float:
    if not quota_m or quota_m <= 0:
        return 0.0
    return (1.76 * math.sqrt(quota_m)) / 60


def eventi_sole(anno: int, mese: int, giorno: int, lat: float = LAT, lon: float = LON, quota_m: float = QUOTA_M) -> dict:
    dip = depressione_orizzonte(quota_m)
    zenith = 90.833 + dip
    mezzogiorno_utc = datetime(anno, mese, giorno, 12, 0, 0, tzinfo=timezone.utc)
    sole = _sole_noaa(_jd_da_utc(mezzogiorno_utc))
    lat_r = lat * RAD
    dec = sole["dec"] * RAD
    cos_h = math.cos(zenith * RAD) / (math.cos(lat_r) * math.cos(dec)) - math.tan(lat_r) * math.tan(dec)
    if cos_h < -1:
        return {"tipo": "sempre_sopra"}
    if cos_h > 1:
        return {"tipo": "sempre_sotto"}
    ha = math.acos(cos_h) * DEG
    noon = 720 - 4 * lon - sole["eqTime"]
    alba_min = noon - ha * 4
    tramonto_min = noon + ha * 4
    base = datetime(anno, mese, giorno, 0, 0, 0, tzinfo=timezone.utc)
    alba = base + timedelta(minutes=alba_min)
    tramonto = base + timedelta(minutes=tramonto_min)
    return {
        "tipo": "ok",
        "alba": alba.astimezone(ROMA),
        "tramonto": tramonto.astimezone(ROMA),
        "alba_utc": alba,
        "tramonto_utc": tramonto,
    }
