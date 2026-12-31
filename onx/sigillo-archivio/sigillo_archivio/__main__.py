"""Comandi: serve, ieri, backfill, alba, tramonto, pubblica."""

from __future__ import annotations

import argparse
import os
from datetime import date
from pathlib import Path

from .lavoro import backfill, cattura_sole, log, raccogli_ieri
from .publish import pubblica
from .scheduler import ciclo
from .store import aggiorna_indice


def percorsi(dati_arg: str | None = None, repo_arg: str | None = None) -> tuple[Path, Path]:
    dati = Path(dati_arg or os.environ.get("SIGILLO_DATA", "/data"))
    repo = Path(repo_arg or os.environ.get("SIGILLO_REPO", "/repo"))
    dati.mkdir(parents=True, exist_ok=True)
    return dati, repo


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Archivio giornaliero Sigillo per onX")
    p.add_argument("comando", choices=["serve", "ieri", "backfill", "alba", "tramonto", "pubblica", "indice"])
    p.add_argument("--dal", help="backfill da AAAA-MM-GG (default 2024-05-01)")
    p.add_argument("--al", help="backfill fino a AAAA-MM-GG (default ieri)")
    p.add_argument("--dati", help="cartella dati (default SIGILLO_DATA o /data)")
    p.add_argument("--repo", help="clone git (default SIGILLO_REPO o /repo)")
    args = p.parse_args(argv)
    dati, repo = percorsi(args.dati, args.repo)

    if args.comando == "serve":
        ciclo(dati, repo)
        return 0
    if args.comando == "ieri":
        raccogli_ieri(dati)
        aggiorna_indice(dati)
        return 0
    if args.comando == "backfill":
        dal = date.fromisoformat(args.dal) if args.dal else date(2024, 5, 1)
        al = date.fromisoformat(args.al) if args.al else None
        backfill(dati, dal, al)
        aggiorna_indice(dati)
        return 0
    if args.comando in ("alba", "tramonto"):
        cattura_sole(dati, args.comando)
        return 0
    if args.comando == "pubblica":
        log(pubblica(dati, repo))
        return 0
    if args.comando == "indice":
        aggiorna_indice(dati)
        return 0
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
