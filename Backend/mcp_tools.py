"""Public MCP tools for the portfolio. No admin or private storage access."""

import asyncio
import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import httpx

from config import CAL_API_KEY, CAL_EVENT_TYPE_ID, PUBLIC_CAL_URL, PUBLIC_RESUME_URL
from portfolio_context import PROJECTS_FILE


CAL_BASE_URL = "https://api.cal.com/v2"
CAL_SLOTS_VERSION = "2024-09-04"
CAL_BOOKINGS_VERSION = "2026-02-25"


def _published_projects() -> list[dict]:
    projects = json.loads(Path(PROJECTS_FILE).read_text(encoding="utf-8"))["projects"]
    return [project for project in projects if project.get("published") is True]


def _event_type_id() -> int:
    if not CAL_API_KEY or not CAL_EVENT_TYPE_ID:
        raise ValueError("Cal.com scheduling is not configured on this server.")
    try:
        event_type_id = int(CAL_EVENT_TYPE_ID)
    except ValueError as exc:
        raise ValueError("Cal.com event type ID is invalid.") from exc
    if event_type_id <= 0:
        raise ValueError("Cal.com event type ID is invalid.")
    return event_type_id


def _time_zone(value: str) -> None:
    try:
        ZoneInfo(value)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise ValueError("Use an IANA time zone, such as Asia/Kolkata.") from exc


async def search_resume(question: str) -> dict:
    """Find relevant passages in Naman's active résumé. Use the passages as evidence; do not infer missing facts."""
    from database import match_documents
    from embeddings import embed

    question = question.strip()
    if not question or len(question) > 500:
        raise ValueError("Question must contain 1 to 500 characters.")
    vector = await asyncio.to_thread(embed, question)
    passages = await asyncio.to_thread(match_documents, vector, 5)
    return {"passages": passages, "source": "active résumé", "found": bool(passages)}


def list_projects() -> dict:
    """List Naman's published projects with their slugs and reviewed summaries."""
    return {
        "projects": [
            {"slug": project["slug"], "title": project["title"], "summary": project["summary"]}
            for project in _published_projects()
        ]
    }


def get_project(slug: str) -> dict:
    """Get reviewed public facts for one published project by its slug."""
    for project in _published_projects():
        if project["slug"] == slug:
            public_fields = (
                "slug", "title", "summary", "problem", "role", "approach",
                "tradeoff", "outcome", "stack", "highlights", "architecture", "proof",
            )
            return {key: project[key] for key in public_fields if key in project}
    raise ValueError("Published project not found. Call list_projects for valid slugs.")


def get_resume_link() -> dict:
    """Return the public link to Naman's résumé PDF."""
    if not PUBLIC_RESUME_URL:
        raise ValueError("The public résumé link is not configured.")
    return {"url": PUBLIC_RESUME_URL}


def get_booking_link() -> dict:
    """Return Naman's public Cal.com booking page."""
    if not PUBLIC_CAL_URL:
        raise ValueError("The booking link is not configured.")
    return {"url": PUBLIC_CAL_URL}


async def get_available_slots(start_date: str, end_date: str, time_zone: str) -> dict:
    """Show call slots for inclusive YYYY-MM-DD dates (up to 31 days). Multi-day results sample five times per day; query one day for every slot. Use an IANA time zone."""
    event_type_id = _event_type_id()
    _time_zone(time_zone)
    try:
        start = date.fromisoformat(start_date)
        end = date.fromisoformat(end_date)
    except ValueError as exc:
        raise ValueError("Dates must use YYYY-MM-DD format.") from exc
    if end < start or end - start > timedelta(days=30):
        raise ValueError("End date must be on or after start date, within 31 days.")

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.get(
                f"{CAL_BASE_URL}/slots",
                params={
                    "eventTypeId": event_type_id,
                    "start": start.isoformat(),
                    "end": end.isoformat(),
                    "timeZone": time_zone,
                },
                headers={
                    "Authorization": f"Bearer {CAL_API_KEY}",
                    "cal-api-version": CAL_SLOTS_VERSION,
                },
            )
            response.raise_for_status()
    except httpx.HTTPError as exc:
        raise ValueError("Could not fetch Cal.com availability. Try the booking link.") from exc
    all_slots = response.json().get("data", {})
    sampled = start != end and any(len(day_slots) > 5 for day_slots in all_slots.values())
    slots = all_slots
    if start != end:
        slots = {
            day: (
                [day_slots[(index * (len(day_slots) - 1)) // 4] for index in range(5)]
                if len(day_slots) > 5 else day_slots
            )
            for day, day_slots in all_slots.items()
        }
    return {
        "time_zone": time_zone,
        "slots": slots,
        "total_slots_by_day": {day: len(day_slots) for day, day_slots in all_slots.items()},
        "sampled": sampled,
    }


async def book_call(start: str, name: str, email: str, time_zone: str, confirmed: bool) -> dict:
    """Book Naman's call event. Start is ISO 8601 UTC. Ask the visitor to confirm the exact time and attendee details before calling with confirmed=true."""
    event_type_id = _event_type_id()
    if not confirmed:
        raise ValueError("Ask the visitor to confirm the call details before booking.")
    _time_zone(time_zone)
    name = name.strip()
    email = email.strip()
    if not name or len(name) > 120 or not email or len(email) > 254 or "@" not in email:
        raise ValueError("A valid attendee name and email are required.")
    try:
        start_time = datetime.fromisoformat(start.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError("Start must be an ISO 8601 UTC date-time.") from exc
    if start_time.tzinfo is None or start_time.utcoffset() != timedelta(0):
        raise ValueError("Start must be an ISO 8601 UTC date-time.")
    if start_time <= datetime.now(timezone.utc):
        raise ValueError("The selected start time must be in the future.")

    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                f"{CAL_BASE_URL}/bookings",
                json={
                    "eventTypeId": event_type_id,
                    "start": start_time.isoformat().replace("+00:00", "Z"),
                    "attendee": {"name": name, "email": email, "timeZone": time_zone},
                },
                headers={
                    "Authorization": f"Bearer {CAL_API_KEY}",
                    "cal-api-version": CAL_BOOKINGS_VERSION,
                },
            )
            response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code in {400, 409, 422}:
            raise ValueError("Cal.com could not book that slot. Check the details and refresh availability.") from exc
        raise ValueError("Cal.com booking failed. Try the booking link.") from exc
    except httpx.HTTPError as exc:
        raise ValueError("Cal.com booking is unavailable. Try the booking link.") from exc

    booking = response.json().get("data", {})
    return {
        "uid": booking.get("uid"),
        "status": booking.get("status"),
        "start": booking.get("start"),
        "end": booking.get("end"),
        "booking_link": PUBLIC_CAL_URL,
    }


def register_mcp_tools(mcp) -> None:
    """Expose only the seven intentionally public functions."""
    for tool in (
        search_resume,
        list_projects,
        get_project,
        get_resume_link,
        get_booking_link,
        get_available_slots,
        book_call,
    ):
        mcp.tool(tool)
