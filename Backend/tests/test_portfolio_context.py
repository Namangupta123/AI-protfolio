import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import portfolio_context


class PortfolioContextTests(unittest.TestCase):
    def test_only_reviewed_projects_enter_chat_context(self):
        projects = {
            "projects": [
                {
                    "title": "ChefGPT",
                    "published": False,
                    "summary": "Draft claim that must stay private",
                },
                {
                    "title": "Gramify",
                    "published": True,
                    "summary": "Reviewed summary",
                    "problem": "Reviewed problem",
                    "role": "Reviewed role",
                    "approach": "Reviewed approach",
                    "tradeoff": "Reviewed trade-off",
                    "outcome": "Reviewed outcome",
                    "architecture": {
                        "intro": "Reviewed flow",
                        "steps": [{"title": "Input", "detail": "Reviewed step"}],
                    },
                    "stack": ["Python"],
                },
            ]
        }
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "projects.json"
            path.write_text(json.dumps(projects), encoding="utf-8")
            with patch.object(portfolio_context, "PROJECTS_FILE", path):
                context = portfolio_context.get_public_project_context()

        self.assertIn("Project: Gramify", context)
        self.assertIn("Outcome: Reviewed outcome", context)
        self.assertIn("Architecture step 1: Input — Reviewed step", context)
        self.assertIn("Technology: Python", context)
        self.assertNotIn("ChefGPT", context)
        self.assertNotIn("Draft claim", context)


if __name__ == "__main__":
    unittest.main()
