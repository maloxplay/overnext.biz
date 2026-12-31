import unittest
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from sigillo_archivio.parse_live import analizza_completi
from sigillo_archivio.parse_report import analizza_report_mese
from sigillo_archivio.sole import eventi_sole
from sigillo_archivio.store import ha_giorno, upsert_giorni

FIX = Path(__file__).parent / "fixtures"
ROMA = ZoneInfo("Europe/Rome")


class TestReport(unittest.TestCase):
    def test_dicembre_2026_reale(self):
        html = (FIX / "report-2026-12.html").read_text(encoding="utf-8")
        r = analizza_report_mese(html, 2026, 12)
        self.assertTrue(r["ok"])
        per = {g["data"]: g for g in r["giorni"]}
        self.assertIn("2026-12-01", per)
        self.assertEqual(per["2026-12-01"]["t_media_c"], 3.3)
        self.assertEqual(per["2026-12-01"]["t_max_c"], 5.7)
        self.assertEqual(per["2026-12-01"]["ora_max"], "14:30")
        self.assertEqual(per["2026-12-01"]["dir_dominante"], "NNE")
        self.assertEqual(per["2026-12-12"]["t_min_c"], -1.3)
        self.assertEqual(per["2026-12-12"]["pioggia_mm"], 0.0)
        # 20 dicembre: la stazione non ha pubblicato numeri, la riga non si inventa
        self.assertNotIn("2026-12-20", per)
        self.assertEqual(per["2026-12-21"]["pioggia_mm"], 32.6)
        self.assertTrue(per["2026-12-01"]["fonte"].startswith("https://sigillometeo.it/report.php"))

    def test_maggio_2024_solo_giorni_con_dati(self):
        html = (FIX / "report-2024-05.html").read_text(encoding="utf-8")
        r = analizza_report_mese(html, 2024, 5)
        self.assertTrue(r["ok"])
        date = [g["data"] for g in r["giorni"]]
        self.assertEqual(date, ["2024-05-30", "2024-05-31"])
        self.assertEqual(r["giorni"][0]["t_media_c"], 17.3)

    def test_novembre_2026_pioggia(self):
        html = (FIX / "report-2026-11.html").read_text(encoding="utf-8")
        r = analizza_report_mese(html, 2026, 11)
        self.assertEqual(len(r["giorni"]), 30)
        self.assertEqual(r["giorni"][0]["pioggia_mm"], 85.6)

    def test_cloudflare_non_passa(self):
        r = analizza_report_mese("<html><title>Just a moment...</title></html>", 2026, 12)
        self.assertFalse(r["ok"])
        self.assertEqual(r["errore"], "cloudflare")


class TestLive(unittest.TestCase):
    def test_completi_31_dicembre_ha_temperatura(self):
        html = (FIX / "completi-2026-12-31.html").read_text(encoding="utf-8")
        r = analizza_completi(html)
        self.assertTrue(r["ok"])
        self.assertEqual(r["t"], "2026-12-31T14:21:00+01:00")
        self.assertEqual(r["lettura"]["temperatura_c"], 12.2)
        self.assertEqual(r["lettura"]["punto_rugiada_c"], 8.3)
        self.assertEqual(r["lettura"]["umidita_pct"], 77)
        self.assertEqual(r["lettura"]["pioggia_giorno_mm"], 0)
        self.assertEqual(r["lettura"]["pressione_stazione_hpa"], 951.8)


class TestSole(unittest.TestCase):
    def test_alba_tramonto_31_dicembre_landing_zone(self):
        s = eventi_sole(2026, 12, 31)
        self.assertEqual(s["tipo"], "ok")
        alba = s["alba"].astimezone(ROMA)
        tramonto = s["tramonto"].astimezone(ROMA)
        # formule NOAA, stesse della pagina del sito; la stazione pubblica 07:41/16:42 con altre coordinate
        self.assertEqual(alba.strftime("%H:%M"), "07:37")
        self.assertEqual(tramonto.strftime("%H:%M"), "16:46")
        self.assertLess(alba, tramonto)


class TestStore(unittest.TestCase):
    def test_upsert_idempotente(self):
        import tempfile
        html = (FIX / "report-2024-05.html").read_text(encoding="utf-8")
        giorni = analizza_report_mese(html, 2024, 5)["giorni"]
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            n1 = upsert_giorni(base, giorni)
            n2 = upsert_giorni(base, giorni)
            self.assertEqual(n1, 2)
            self.assertEqual(n2, 0)
            self.assertTrue(ha_giorno(base, "2024-05-30"))
            testo = (base / "giornalieri" / "2024" / "05.csv").read_text(encoding="utf-8")
            self.assertIn("sigillometeo.it", testo)
            self.assertNotIn("2024-05-29", testo)


if __name__ == "__main__":
    unittest.main()
