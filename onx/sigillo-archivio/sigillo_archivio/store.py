"""CSV mensili sul disco dati. Un giorno o un evento già presente si aggiorna solo se i numeri veri cambiano."""

from __future__ import annotations

import csv
import json
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from .numeri import cella_csv
from .parse_live import CAMPI_SOLE
from .parse_report import CAMPI_GIORNO

ROMA = ZoneInfo("Europe/Rome")


def radice_dati(base: Path) -> Path:
    base.mkdir(parents=True, exist_ok=True)
    return base


def _mese_da_data(iso: str) -> tuple[str, str]:
    return iso[:4], iso[5:7]


def percorso_giornaliero(base: Path, iso: str) -> Path:
    anno, mese = _mese_da_data(iso)
    return base / "giornalieri" / anno / f"{mese}.csv"


def percorso_sole(base: Path, iso: str) -> Path:
    anno, mese = _mese_da_data(iso)
    return base / "alba-tramonto" / anno / f"{mese}.csv"


def _leggi_csv(percorso: Path) -> list[dict]:
    if not percorso.exists():
        return []
    with percorso.open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _scrivi_csv(percorso: Path, campi: list[str], righe: list[dict]) -> bool:
    percorso.parent.mkdir(parents=True, exist_ok=True)
    linee = [",".join(campi)]
    for r in righe:
        linee.append(",".join(cella_csv(r.get(c)) for c in campi))
    testo = "\n".join(linee) + "\n"
    prima = percorso.read_text(encoding="utf-8") if percorso.exists() else ""
    if prima == testo:
        return False
    percorso.write_text(testo, encoding="utf-8")
    return True


def _canon(v):
    if v is None or v == "":
        return None
    if isinstance(v, bool):
        return v
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip()
    try:
        return float(s)
    except ValueError:
        return s


def _norm(riga: dict, campi: list[str]) -> dict:
    return {c: _canon(riga.get(c)) for c in campi}


def upsert_giorni(base: Path, giorni: list[dict]) -> int:
    """Inserisce o aggiorna i giorni. Ritorna quante righe sono cambiate."""
    per_file: dict[Path, list[dict]] = {}
    cambiati = 0
    for g in giorni:
        p = percorso_giornaliero(base, g["data"])
        per_file.setdefault(p, _leggi_csv(p))
        esistenti = per_file[p]
        nuova = {k: g.get(k) for k in CAMPI_GIORNO}
        trovato = False
        for i, vecchia in enumerate(esistenti):
            if vecchia.get("data") == nuova["data"]:
                trovato = True
                if _norm(vecchia, CAMPI_GIORNO) != _norm({k: "" if nuova[k] is None else nuova[k] for k in CAMPI_GIORNO}, CAMPI_GIORNO):
                    esistenti[i] = nuova
                    cambiati += 1
                break
        if not trovato:
            esistenti.append(nuova)
            cambiati += 1
        esistenti.sort(key=lambda r: r.get("data") or "")
    for p, righe in per_file.items():
        _scrivi_csv(p, CAMPI_GIORNO, righe)
    if cambiati:
        aggiorna_indice(base)
    return cambiati


def upsert_sole(base: Path, riga: dict) -> bool:
    p = percorso_sole(base, riga["t"][:10] if riga.get("t") else riga.get("data", ""))
    # t è ISO; il mese si prende dalla data civile di Roma già in t
    giorno = (riga.get("t") or "")[:10]
    if not giorno:
        return False
    p = percorso_sole(base, giorno)
    esistenti = _leggi_csv(p)
    nuova = {k: riga.get(k) for k in CAMPI_SOLE}
    chiave = (nuova.get("tipo"), giorno)
    for i, vecchia in enumerate(esistenti):
        vg = (vecchia.get("t") or "")[:10]
        if (vecchia.get("tipo"), vg) == chiave:
            if _norm(vecchia, CAMPI_SOLE) == _norm({k: "" if nuova[k] is None else nuova[k] for k in CAMPI_SOLE}, CAMPI_SOLE):
                return False
            esistenti[i] = nuova
            esistenti.sort(key=lambda r: (r.get("t") or "", r.get("tipo") or ""))
            _scrivi_csv(p, CAMPI_SOLE, esistenti)
            aggiorna_indice(base)
            return True
    esistenti.append(nuova)
    esistenti.sort(key=lambda r: (r.get("t") or "", r.get("tipo") or ""))
    _scrivi_csv(p, CAMPI_SOLE, esistenti)
    aggiorna_indice(base)
    return True


def ha_sole(base: Path, giorno: str, tipo: str) -> bool:
    p = percorso_sole(base, giorno)
    for r in _leggi_csv(p):
        if r.get("tipo") == tipo and (r.get("t") or "").startswith(giorno):
            return True
    return False


def ha_giorno(base: Path, giorno: str) -> bool:
    p = percorso_giornaliero(base, giorno)
    return any(r.get("data") == giorno for r in _leggi_csv(p))


def elenco_mesi(cartella: Path) -> list[str]:
    if not cartella.exists():
        return []
    mesi = []
    for anno in sorted(p.name for p in cartella.iterdir() if p.is_dir() and p.name.isdigit()):
        for f in sorted((cartella / anno).glob("*.csv")):
            if f.stem.isdigit():
                mesi.append(f"{anno}/{f.stem}")
    return mesi


def aggiorna_indice(base: Path) -> None:
    giorni = []
    for mese in elenco_mesi(base / "giornalieri"):
        anno, mm = mese.split("/")
        for r in _leggi_csv(base / "giornalieri" / anno / f"{mm}.csv"):
            if r.get("data"):
                giorni.append(r["data"])
    giorni.sort()
    indice = {
        "schema": 2,
        "fonte": "https://sigillometeo.it/",
        "aggiornato": datetime.now(ROMA).isoformat(timespec="seconds"),
        "giornalieri": {
            "mesi": elenco_mesi(base / "giornalieri"),
            "dal": giorni[0] if giorni else None,
            "al": giorni[-1] if giorni else None,
            "n": len(giorni),
        },
        "alba_tramonto": {
            "mesi": elenco_mesi(base / "alba-tramonto"),
        },
    }
    percorso = base / "archivio.json"
    testo = json.dumps(indice, ensure_ascii=False, indent=2) + "\n"
    if not percorso.exists() or percorso.read_text(encoding="utf-8") != testo:
        # non riscrivere solo per il timestamp se il resto è uguale
        if percorso.exists():
            try:
                vecchio = json.loads(percorso.read_text(encoding="utf-8"))
                a = dict(vecchio)
                b = dict(indice)
                a.pop("aggiornato", None)
                b.pop("aggiornato", None)
                if a == b:
                    return
            except json.JSONDecodeError:
                pass
        percorso.write_text(testo, encoding="utf-8")


def copia_verso(base: Path, destinazione: Path) -> list[Path]:
    """Copia i CSV e archivio.json nella cartella del repository."""
    scritti = []
    destinazione.mkdir(parents=True, exist_ok=True)
    for rel in ["archivio.json"]:
        src = base / rel
        if src.exists():
            dst = destinazione / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            testo = src.read_text(encoding="utf-8")
            if not dst.exists() or dst.read_text(encoding="utf-8") != testo:
                dst.write_text(testo, encoding="utf-8")
                scritti.append(dst)
    for sotto in ("giornalieri", "alba-tramonto"):
        src_dir = base / sotto
        if not src_dir.exists():
            continue
        for src in src_dir.rglob("*.csv"):
            rel = src.relative_to(base)
            dst = destinazione / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            testo = src.read_text(encoding="utf-8")
            if not dst.exists() or dst.read_text(encoding="utf-8") != testo:
                dst.write_text(testo, encoding="utf-8")
                scritti.append(dst)
    return scritti
