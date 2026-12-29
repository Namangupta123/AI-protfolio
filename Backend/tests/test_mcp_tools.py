import json
import os
import sys
import tempfile
import unittest
from types import ModuleType
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_SERVICE_KEY", "test-key")
os.environ.setdefault("GROQ_API_KEY", "test-key")
os.environ.setdefault("KNOWLEDGE_BASE_FILE", "resume.md")
os.environ.setdefault("SYSTEM_PROMPT_FILE", "data/system_prompt.txt")

import mcp_tools


class MCPToolTests(unittest.IsolatedAsyncioTestCase):
    def test_only_published_projects_are_returned(self):
        data = {"projects": [
            {"slug": "public", "title": "Public", "summary": "Reviewed", "published": True},
            {"slug": "draft", "title": "Draft", "summary": "Private", "published": False},
        ]}
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "projects.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            with patch.object(mcp_tools, "PROJECTS_FILE", path):
                self.assertEqual([p["slug"] for p in mcp_tools.list_projects()["projects"]], ["public"])
                self.assertEqual(mcp_tools.get_project("public")["summary"], "Reviewed")
                with self.assertRaises(ValueError):
                    mcp_tools.get_project("draft")

    async def test_resume_search_uses_active_matcher(self):
        embeddings = ModuleType("embeddings")
        database = ModuleType("database")
        embeddings.embed = lambda question: [0.1] * 384
        from unittest.mock import Mock
        matcher = Mock(return_value=["Published résumé fact"])
        database.match_documents = matcher
        with patch.dict(sys.modules, {"embeddings": embeddings, "database": database}):
            result = await mcp_tools.search_resume("backend work")
        self.assertEqual(result["passages"], ["Published résumé fact"])
        matcher.assert_called_once()

    async def test_cal_slots_and_booking_use_only_configured_event(self):
        requests = []

        def respond(request):
            requests.append(request)
            if request.url.path == "/v2/slots":
                day = request.url.params["start"]
                return httpx.Response(200, json={"data": {day: [{"start": f"{day}T{hour:02d}:00:00Z"} for hour in range(8)]}})
            return httpx.Response(201, json={"data": {
                "uid": "booking-123", "status": "accepted", "start": "2030-01-01T09:00:00Z",
                "end": "2030-01-01T09:30:00Z", "hosts": [{"email": "private@example.com"}],
            }})

        real_client = httpx.AsyncClient

        def mock_client(*args, **kwargs):
            return real_client(transport=httpx.MockTransport(respond), **kwargs)

        start = (datetime.now(timezone.utc) + timedelta(days=3)).replace(microsecond=0)
        day = start.date()
        with (
            patch.object(mcp_tools, "CAL_API_KEY", "cal_test"),
            patch.object(mcp_tools, "CAL_EVENT_TYPE_ID", "123"),
            patch.object(mcp_tools, "PUBLIC_CAL_URL", "https://cal.com/naman/call"),
            patch.object(mcp_tools.httpx, "AsyncClient", side_effect=mock_client),
        ):
            slots = await mcp_tools.get_available_slots(day.isoformat(), (day + timedelta(days=1)).isoformat(), "Asia/Kolkata")
            one_day = await mcp_tools.get_available_slots(day.isoformat(), day.isoformat(), "Asia/Kolkata")
            await mcp_tools.get_available_slots(day.isoformat(), (day + timedelta(days=30)).isoformat(), "Asia/Kolkata")
            with self.assertRaises(ValueError):
                await mcp_tools.get_available_slots(day.isoformat(), (day + timedelta(days=31)).isoformat(), "Asia/Kolkata")
            with self.assertRaises(ValueError):
                await mcp_tools.book_call(start.isoformat(), "Ada", "ada@example.com", "Asia/Kolkata", False)
            booking = await mcp_tools.book_call(start.isoformat(), "Ada", "ada@example.com", "Asia/Kolkata", True)

        self.assertIn(day.isoformat(), slots["slots"])
        self.assertEqual(len(slots["slots"][day.isoformat()]), 5)
        self.assertTrue(slots["sampled"])
        self.assertEqual(slots["total_slots_by_day"][day.isoformat()], 8)
        self.assertEqual(len(one_day["slots"][day.isoformat()]), 8)
        self.assertFalse(one_day["sampled"])
        self.assertEqual(booking["uid"], "booking-123")
        self.assertNotIn("hosts", booking)
        self.assertEqual(len(requests), 4)
        self.assertEqual(requests[0].url.params["eventTypeId"], "123")
        self.assertEqual(requests[0].headers["authorization"], "Bearer cal_test")
        self.assertEqual(requests[1].url.params["end"], day.isoformat())
        self.assertEqual(requests[2].url.params["end"], (day + timedelta(days=30)).isoformat())
        self.assertEqual(json.loads(requests[3].content)["eventTypeId"], 123)
        self.assertEqual(requests[3].headers["cal-api-version"], mcp_tools.CAL_BOOKINGS_VERSION)


if __name__ == "__main__":
    unittest.main()
