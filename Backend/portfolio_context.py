"""Public, reviewed project facts included alongside résumé retrieval."""

import json
from pathlib import Path


PROJECTS_FILE = Path(__file__).parent / "data" / "projects.json"


def get_public_project_context() -> str:
    data = json.loads(PROJECTS_FILE.read_text(encoding="utf-8"))
    sections: list[str] = []
    for project in data["projects"]:
        if not project["published"]:
            continue
        fields = [
            ("Summary", project["summary"]),
            ("Problem", project["problem"]),
            ("Naman's role", project["role"]),
            ("Approach", project["approach"]),
            ("Trade-off", project["tradeoff"]),
            ("Outcome", project["outcome"]),
        ]
        lines = [f"Project: {project['title']}"]
        lines.extend(f"{label}: {value}" for label, value in fields if value.strip())
        stack = project.get("stack", [])
        if stack:
            lines.append(f"Technology: {', '.join(stack)}")
        highlights = project.get("highlights", [])
        if highlights:
            lines.append(f"Engineering highlights: {' '.join(highlights)}")
        architecture = project.get("architecture", {})
        if architecture.get("intro"):
            lines.append(f"High-level architecture: {architecture['intro']}")
        for index, step in enumerate(architecture.get("steps", []), start=1):
            lines.append(f"Architecture step {index}: {step['title']} — {step['detail']}")
        usage = project.get("usage")
        if usage:
            lines.append(f"{usage['label']}: {usage['code']}")
        proof = project.get("proof", [])
        if proof:
            lines.append("Verified links: " + "; ".join(f"{item['label']}: {item['url']}" for item in proof))
        sections.append("\n".join(lines))
    return "\n\n---\n\n".join(sections)
