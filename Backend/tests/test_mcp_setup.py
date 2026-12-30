import os
import sys
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_SERVICE_KEY", "test-key")
os.environ.setdefault("GROQ_API_KEY", "test-key")

import main


class MCPSetupTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app, base_url="https://mcp.namangupta.app")
        self.addCleanup(self.client.close)

    def test_root_method_error_includes_setup_commands(self):
        url = "https://mcp.namangupta.app"
        for accept in ("text/html, */*;q=0.8", "application/json", "*/*"):
            with self.subTest(accept=accept):
                response = self.client.get("/", headers={"Accept": accept})
                self.assertEqual(response.status_code, 405)
                self.assertEqual(response.headers["allow"], "POST")
                self.assertIn("Accept", response.headers["vary"])
                setup = response.json()
                self.assertEqual(setup["url"], url)
                self.assertEqual(setup["commands"]["Codex"], f"codex mcp add naman-portfolio --url {url}")
                self.assertEqual(
                    setup["commands"]["Claude Code"],
                    f"claude mcp add --transport http --scope user naman-portfolio {url}",
                )

    def test_health_checks_keep_their_json_response(self):
        headers = {"Accept": "text/html, */*;q=0.8"}
        self.assertEqual(self.client.get("https://testserver/", headers=headers).json(), {"status": "ok"})
        self.assertEqual(self.client.get("/health", headers=headers).json(), {"status": "ok"})

    def test_mcp_stream_request_keeps_the_existing_transport_behavior(self):
        headers = {"Accept": "text/event-stream, text/html"}
        root = self.client.get("/", headers=headers)
        endpoint = self.client.get("/mcp", headers=headers)
        self.assertEqual(root.status_code, endpoint.status_code)
        self.assertEqual(root.content, endpoint.content)
