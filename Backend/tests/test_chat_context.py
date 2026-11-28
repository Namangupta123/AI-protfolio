import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_SERVICE_KEY", "test-key")
os.environ.setdefault("GROQ_API_KEY", "test-key")
os.environ.setdefault("KNOWLEDGE_BASE_FILE", "resume.md")
os.environ.setdefault("SYSTEM_PROMPT_FILE", "data/system_prompt.txt")

import main


class ChatContextTests(unittest.IsolatedAsyncioTestCase):
    async def test_reviewed_project_context_works_without_resume_matches(self):
        captured = {}

        async def fake_stream(prompt, system_prompt):
            captured["prompt"] = prompt
            yield '0:"answer"\n'

        with (
            patch.object(main, "embed", return_value=[0.0] * 384),
            patch.object(main, "match_documents", return_value=[]),
            patch.object(main, "get_public_project_context", return_value="Project: Gramify\nOutcome: reviewed"),
            patch.object(main, "get_system_prompt", return_value="test prompt"),
            patch.object(main, "stream_groq", fake_stream),
        ):
            chunks = [chunk async for chunk in main.rag_stream("Tell me about Gramify")]

        self.assertEqual(chunks, ['0:"answer"\n'])
        self.assertIn("Outcome: reviewed", captured["prompt"])

    async def test_resume_and_project_context_are_both_included(self):
        captured = {}

        async def fake_stream(prompt, system_prompt):
            captured["prompt"] = prompt
            yield '0:"answer"\n'

        with (
            patch.object(main, "embed", return_value=[0.0] * 384),
            patch.object(main, "match_documents", return_value=["Résumé fact"]),
            patch.object(main, "get_public_project_context", return_value="Project: ChefGPT"),
            patch.object(main, "get_system_prompt", return_value="test prompt"),
            patch.object(main, "stream_groq", fake_stream),
        ):
            [chunk async for chunk in main.rag_stream("What has Naman built?")]

        self.assertIn("Résumé fact", captured["prompt"])
        self.assertIn("Project: ChefGPT", captured["prompt"])


if __name__ == "__main__":
    unittest.main()
