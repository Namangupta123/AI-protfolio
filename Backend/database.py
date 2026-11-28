from __future__ import annotations

from pathlib import Path
from uuid import uuid4

from supabase import Client, create_client

from config import RESUME_STORAGE_BUCKET, SUPABASE_SERVICE_KEY, SUPABASE_URL

_client: Client | None = None


def get_supabase() -> Client:
    global _client
    if _client is None:
        _client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
    return _client


def _safe_filename(filename: str) -> str:
    stem = Path(filename).stem
    cleaned = "".join(
        character if character.isalnum() or character in {"-", "_"} else "-"
        for character in stem
    ).strip("-")
    return f"{cleaned or 'resume'}.pdf"


def _ensure_resume_bucket() -> None:
    client = get_supabase()
    buckets = client.storage.list_buckets()
    if any(getattr(bucket, "id", None) == RESUME_STORAGE_BUCKET for bucket in buckets):
        return

    client.storage.create_bucket(
        RESUME_STORAGE_BUCKET,
        options={
            "public": False,
            "allowed_mime_types": ["application/pdf"],
            "file_size_limit": 5 * 1024 * 1024,
        },
    )


def _insert_version_rows(
    version_id: str,
    filename: str,
    storage_path: str | None,
    rows: list[tuple[str, list[float]]],
) -> None:
    client = get_supabase()
    client.table("resume_versions").insert(
        {
            "id": version_id,
            "original_filename": filename,
            "storage_path": storage_path,
            "status": "processing",
            "chunk_count": len(rows),
        }
    ).execute()

    documents = [
        {
            "resume_version_id": version_id,
            "content": content,
            "embedding": embedding,
        }
        for content, embedding in rows
    ]
    for start in range(0, len(documents), 50):
        client.table("documents").insert(documents[start : start + 50]).execute()

    # This RPC validates the chunk count and switches the live version in one
    # Postgres transaction. Until it succeeds, the previous RAG data stays live.
    client.rpc(
        "activate_resume_version", {"target_version_id": version_id}
    ).execute()


def _cleanup_failed_version(version_id: str, storage_path: str | None) -> None:
    client = get_supabase()
    try:
        client.table("documents").delete().eq(
            "resume_version_id", version_id
        ).execute()
        client.table("resume_versions").delete().eq("id", version_id).execute()
    except Exception:
        pass

    if storage_path:
        try:
            client.storage.from_(RESUME_STORAGE_BUCKET).remove([storage_path])
        except Exception:
            pass


def publish_resume_version(
    filename: str,
    file_bytes: bytes,
    rows: list[tuple[str, list[float]]],
) -> dict:
    """Store a PDF and publish its embeddings without disturbing the live version."""
    client = get_supabase()
    version_id = str(uuid4())
    storage_path = f"versions/{version_id}/{_safe_filename(filename)}"

    try:
        _ensure_resume_bucket()
        client.storage.from_(RESUME_STORAGE_BUCKET).upload(
            path=storage_path,
            file=file_bytes,
            file_options={
                "content-type": "application/pdf",
                "cache-control": "3600",
                "upsert": "false",
            },
        )
        _insert_version_rows(version_id, filename, storage_path, rows)
        return get_active_resume_version() or {
            "id": version_id,
            "original_filename": filename,
            "chunk_count": len(rows),
            "status": "active",
        }
    except Exception:
        _cleanup_failed_version(version_id, storage_path)
        raise


def publish_text_version(
    filename: str, rows: list[tuple[str, list[float]]]
) -> dict:
    """Publish local Markdown ingestion using the same safe version switch."""
    version_id = str(uuid4())
    try:
        _insert_version_rows(version_id, filename, None, rows)
        return get_active_resume_version() or {"id": version_id}
    except Exception:
        _cleanup_failed_version(version_id, None)
        raise


def get_active_resume_version() -> dict | None:
    result = (
        get_supabase()
        .table("resume_versions")
        .select("id,original_filename,status,chunk_count,created_at,activated_at")
        .eq("is_active", True)
        .limit(1)
        .execute()
    )
    return result.data[0] if result.data else None


def match_documents(query_embedding: list[float], top_k: int = 5) -> list[str]:
    result = get_supabase().rpc(
        "match_documents",
        {
            "query_embedding": query_embedding,
            "match_count": top_k,
        },
    ).execute()
    return [row["content"] for row in result.data]
