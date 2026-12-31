"""Commit e push solo dei file dati. Token o chiave letti dall'ambiente, mai dal repository."""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

from .store import copia_verso

PERCORSI = [
    "data/sigillo/archivio.json",
    "data/sigillo/giornalieri",
    "data/sigillo/alba-tramonto",
]


def _run(cmd: list[str], cwd: Path, env: dict | None = None) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, cwd=cwd, env=env, check=False, capture_output=True, text=True)


def _git_env() -> dict:
    env = os.environ.copy()
    token = env.get("SIGILLO_GIT_TOKEN", "").strip()
    chiave = env.get("SIGILLO_GIT_SSH_KEY", "").strip()
    if chiave:
        env["GIT_SSH_COMMAND"] = f"ssh -i {chiave} -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
    if token:
        env["SIGILLO_GIT_TOKEN"] = token
    return env


def _remote_con_token(url: str) -> str:
    token = os.environ.get("SIGILLO_GIT_TOKEN", "").strip()
    if not token or not url.startswith("https://"):
        return url
    # https://github.com/owner/repo.git -> https://x-access-token:TOKEN@github.com/owner/repo.git
    senza = url[len("https://") :]
    if "@" in senza.split("/", 1)[0]:
        return url
    return "https://x-access-token:" + token + "@" + senza


def assicura_repo(repo: Path) -> None:
    url = os.environ.get("SIGILLO_GIT_REMOTE", "https://github.com/maloxplay/overnext.biz.git")
    branch = os.environ.get("SIGILLO_GIT_BRANCH", "main")
    env = _git_env()
    if not (repo / ".git").exists():
        repo.parent.mkdir(parents=True, exist_ok=True)
        r = _run(["git", "clone", "--branch", branch, "--single-branch", _remote_con_token(url), str(repo)], repo.parent, env)
        if r.returncode != 0:
            raise RuntimeError(r.stderr.strip() or r.stdout.strip() or "clone fallito")
        return
    _run(["git", "remote", "set-url", "origin", _remote_con_token(url)], repo, env)
    r = _run(["git", "fetch", "origin", branch], repo, env)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip() or "fetch fallito")
    _run(["git", "checkout", branch], repo, env)
    r = _run(["git", "pull", "--rebase", "origin", branch], repo, env)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip() or "pull --rebase fallito")


def pubblica(dati: Path, repo: Path) -> str:
    if os.environ.get("SIGILLO_PUBLISH", "1").strip() in ("0", "false", "no"):
        return "publish spento"
    assicura_repo(repo)
    dest = repo / "data" / "sigillo"
    copia_verso(dati, dest)
    env = _git_env()
    _run(["git", "add", "--"] + PERCORSI, repo, env)
    stato = _run(["git", "status", "--porcelain", "--"] + PERCORSI, repo, env)
    if not stato.stdout.strip():
        return "niente da pubblicare"
    nome = os.environ.get("SIGILLO_GIT_NAME", "sigillo-archivio onX")
    email = os.environ.get("SIGILLO_GIT_EMAIL", "manuele@overnext.biz")
    _run(["git", "config", "user.name", nome], repo, env)
    _run(["git", "config", "user.email", email], repo, env)
    msg = os.environ.get("SIGILLO_GIT_MESSAGE", "Archivio Sigillo: report giornalieri e alba/tramonto")
    c = _run(["git", "commit", "-m", msg], repo, env)
    if c.returncode != 0:
        raise RuntimeError(c.stderr.strip() or c.stdout.strip() or "commit fallito")
    branch = os.environ.get("SIGILLO_GIT_BRANCH", "main")
    p = _run(["git", "pull", "--rebase", "origin", branch], repo, env)
    if p.returncode != 0:
        raise RuntimeError(p.stderr.strip() or "rebase prima del push fallito")
    u = _run(["git", "push", "origin", branch], repo, env)
    if u.returncode != 0:
        raise RuntimeError(u.stderr.strip() or "push fallito")
    return "pubblicato"
