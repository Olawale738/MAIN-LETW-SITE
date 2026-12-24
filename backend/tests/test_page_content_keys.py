"""Every page the dashboard can edit must be one the server agrees to save."""

import re
import unittest
from pathlib import Path

from routers.ministry_content import ALLOWED_KEYS

API_TS = Path(__file__).resolve().parents[2] / "frontend" / "src" / "lib" / "api.ts"


class PageContentKeys(unittest.TestCase):
    def test_server_accepts_every_page_the_dashboard_edits(self):
        line = re.search(r"type MinistryContentKey = ([^;]+);", API_TS.read_text(encoding="utf-8")).group(1)
        self.assertEqual(set(re.findall(r"'([^']+)'", line)) - ALLOWED_KEYS, set())


if __name__ == "__main__":
    unittest.main()
