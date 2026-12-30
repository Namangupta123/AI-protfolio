import asyncio
import json
import re
import secrets
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from starlette.datastructures import Headers
from starlette.types import ASGIApp, Receive, Scope, Send
from pydantic import BaseModel, Field
from groq import AsyncGroq
from config import ADMIN_API_SECRET, GROQ_API_KEY, FRONTEND_URL, get_system_prompt
from embeddings import embed
from database import get_active_resume_version, match_documents
from resume_ingestion import MAX_RESUME_BYTES, ingest_resume_pdf
from suggestions import generate_suggestions
from portfolio_context import get_public_project_context
from mcp_tools import register_mcp_tools


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Warm in the background so the process can bind $PORT before the model loads.
    # Render kills services that don't listen within the start timeout.
    async def _warm():
        try:
            await asyncio.to_thread(embed, "ok")
            print("[startup] embeddings ready")
        except Exception as exc:
            print(f"[startup] embedding warmup failed: {exc}")

    task = asyncio.create_task(_warm())
    yield
    task.cancel()


MCP_HOST = "mcp.namangupta.app"
MCP_URL = f"https://{MCP_HOST}"
MCP_SETUP = {
    "detail": "This is Naman Gupta’s MCP server. Run one of these commands in your terminal to connect.",
    "commands": {
        "Codex": f"codex mcp add naman-portfolio --url {MCP_URL}",
        "Claude Code": f"claude mcp add --transport http --scope user naman-portfolio {MCP_URL}",
    },
    "other_assistants": "If your assistant supports remote MCP over HTTP, add this URL in its MCP settings.",
    "url": MCP_URL,
}


class MCPSubdomainMiddleware:
    """Show connection details on ordinary visits and forward MCP traffic to /mcp."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and scope["path"] == "/":
            headers = Headers(scope=scope)
            host = headers.get("host", "").partition(":")[0].lower()
            if host == MCP_HOST:
                accept = headers.get("accept", "").lower()
                if scope["method"] in {"GET", "HEAD"} and "text/event-stream" not in accept:
                    response = JSONResponse(
                        MCP_SETUP,
                        status_code=405,
                        headers={"Allow": "POST", "Vary": "Accept"},
                    )
                    await response(scope, receive, send)
                    return
                scope = {**scope, "path": "/mcp", "raw_path": b"/mcp"}
        await self.app(scope, receive, send)


app = FastAPI(title="AI Resume RAG API", lifespan=lifespan)
mcp = app.mcp()
register_mcp_tools(mcp)
app.add_middleware(MCPSubdomainMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

groq_client = AsyncGroq(api_key=GROQ_API_KEY)

SUGGESTION_PAYLOAD_PATTERN = re.compile(
    r'(?:^|\n)\s*(?:```(?:json)?\s*)?\{\s*"suggestions"\s*:',
    re.IGNORECASE,
)
STREAM_FILTER_TAIL = 128


class ChatRequest(BaseModel):
    message: str


class SuggestRequest(BaseModel):
    question: str = Field(max_length=500)
    answer: str = Field(max_length=4000)
    asked: list[str] = Field(default_factory=list, max_length=30)


def require_admin(authorization: str | None) -> None:
    if not ADMIN_API_SECRET:
        raise HTTPException(status_code=503, detail="Admin uploads are not configured.")
    expected = f"Bearer {ADMIN_API_SECRET}"
    if not authorization or not secrets.compare_digest(authorization, expected):
        raise HTTPException(status_code=401, detail="Unauthorized.")


def build_prompt(context_chunks: list[str], user_message: str, project_context: str = "") -> str:
    context = "\n\n---\n\n".join(context_chunks)
    return f"""Use the following context from the résumé and reviewed public project facts to answer the question. Do not invent missing project details.

RÉSUMÉ CONTEXT:
{context}

REVIEWED PROJECT CONTEXT:
{project_context}

QUESTION:
{user_message}"""


async def stream_groq(prompt: str, system_prompt: str):
    stream = await groq_client.chat.completions.create(
        model="openai/gpt-oss-120b",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt},
        ],
        stream=True,
        temperature=0.4,
        max_tokens=2048,
        # Follow-up suggestions come from /suggestions, never from /chat.
        stop=["```json", '"suggestions"'],
    )

    pending = ""
    async for chunk in stream:
        delta = chunk.choices[0].delta.content
        if not delta:
            continue

        pending += delta
        payload = SUGGESTION_PAYLOAD_PATTERN.search(pending)
        if payload:
            clean = pending[: payload.start()].rstrip()
            if clean:
                yield f"0:{json.dumps(clean)}\n"
            return

        # Retain a small rolling tail so a payload marker split across model
        # chunks can be detected without delaying the rest of a long answer.
        if len(pending) > STREAM_FILTER_TAIL:
            safe = pending[:-STREAM_FILTER_TAIL]
            pending = pending[-STREAM_FILTER_TAIL:]
            if safe:
                yield f"0:{json.dumps(safe)}\n"

    # If a provider stops exactly before the key, discard the leftover opening
    # fence/object rather than exposing a dangling ```json or `{` in the UI.
    pending = re.sub(
        r'(?:\n\s*)+(?:```(?:json)?\s*)?\{?\s*$',
        "",
        pending,
        flags=re.IGNORECASE,
    ).rstrip()
    if pending:
        yield f"0:{json.dumps(pending)}\n"


async def rag_stream(user_message: str):
    """Embed + retrieve inside the generator so HTTP headers go out immediately."""
    print(f"[RAG] Incoming query ({len(user_message)} characters)")

    query_embedding = await asyncio.to_thread(embed, user_message)
    print(f"[RAG] Embedding generated (dim={len(query_embedding)})")

    context_chunks = await asyncio.to_thread(match_documents, query_embedding, 8)

    print(f"[RAG] Retrieved {len(context_chunks)} chunk(s) from Supabase:")
    project_context = get_public_project_context()
    if not context_chunks and not project_context:
        print("  [WARNING] No chunks returned — check Supabase RPC threshold or that ingest.py was run.")
        yield f"0:{json.dumps('No relevant context found in knowledge base.')}\n"
        return

    system_prompt = get_system_prompt()
    prompt = build_prompt(context_chunks, user_message, project_context)

    print(f"[RAG] Reviewed project context: {'present' if project_context else 'none'}")

    async for chunk in stream_groq(prompt, system_prompt):
        yield chunk


@app.post("/chat")
async def chat(request: ChatRequest):
    if not request.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    return StreamingResponse(
        rag_stream(request.message),
        media_type="text/plain",
        headers={
            "X-Vercel-AI-Data-Stream": "v1",
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/suggestions")
async def suggestions(request: SuggestRequest):
    if not request.question.strip() or not request.answer.strip():
        return {"suggestions": []}

    asked = [q for q in request.asked if q.strip()]
    result = await generate_suggestions(groq_client, request.question, request.answer, asked)
    return {"suggestions": result}


@app.get("/admin/resume")
async def admin_resume_status(authorization: str | None = Header(default=None)):
    require_admin(authorization)
    return {"resume": await asyncio.to_thread(get_active_resume_version)}


@app.post("/admin/resume")
async def admin_resume_upload(
    file: UploadFile = File(...),
    authorization: str | None = Header(default=None),
):
    require_admin(authorization)
    filename = file.filename or "resume.pdf"
    if file.content_type != "application/pdf" or not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Upload a PDF résumé.")

    file_bytes = await file.read(MAX_RESUME_BYTES + 1)
    if not file_bytes:
        raise HTTPException(status_code=400, detail="The uploaded PDF is empty.")
    if len(file_bytes) > MAX_RESUME_BYTES:
        raise HTTPException(status_code=413, detail="The PDF must be 5 MB or smaller.")

    try:
        version = await asyncio.to_thread(ingest_resume_pdf, filename, file_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        print(f"[admin] resume ingestion failed: {exc}")
        raise HTTPException(
            status_code=500,
            detail="Résumé ingestion failed. The previous version is still active.",
        ) from exc

    return {"status": "published", "resume": version}


@app.get("/")
async def root():
    return {"status": "ok"}


@app.get("/health")
async def health():
    return {"status": "ok"}
