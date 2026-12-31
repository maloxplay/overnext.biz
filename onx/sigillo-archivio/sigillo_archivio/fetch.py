"""Una richiesta HTTP alla pagina pubblica. Se Cloudflare mostra la sfida, non si scrive nulla."""

from __future__ import annotations

import urllib.error
import urllib.request

UA = "overnext-sigillo-archivio/1.0 (+https://www.overnext.biz; manuele@overnext.biz)"
BASE = "https://sigillometeo.it"


class FetchErrore(Exception):
    pass


def pagina_cloudflare(html: str) -> bool:
    t = html.lower()
    return (
        "just a moment" in t
        or "cf-challenge" in t
        or "challenges.cloudflare.com" in t
        or "enable javascript and cookies" in t
        or "sorry, you have been blocked" in t
    )


def scarica(url: str, timeout: int = 25) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": UA,
            "Accept": "text/html,application/xhtml+xml",
            "Accept-Language": "it-IT,it;q=0.9",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            raw = res.read()
            charset = res.headers.get_content_charset() or "utf-8"
    except urllib.error.HTTPError as e:
        raise FetchErrore(f"HTTP {e.code} per {url}") from e
    except urllib.error.URLError as e:
        raise FetchErrore(f"rete: {e.reason}") from e
    html = raw.decode(charset, errors="replace")
    if pagina_cloudflare(html) and "Osservatorio" not in html and "Report di" not in html:
        raise FetchErrore("cloudflare")
    return html


def url_report_mese(anno: int, mese: int) -> str:
    return f"{BASE}/report.php?tipo=mese&mese={anno:04d}-{mese:02d}"


def url_completi() -> str:
    return f"{BASE}/completi.php"
