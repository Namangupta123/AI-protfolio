from __future__ import annotations

from io import BytesIO

from langchain_text_splitters import RecursiveCharacterTextSplitter
from pypdf import PdfReader

from database import publish_resume_version
from embeddings import embed

MAX_RESUME_BYTES = 5 * 1024 * 1024


def extract_pdf_text(file_bytes: bytes) -> str:
    reader = PdfReader(BytesIO(file_bytes))
    if reader.is_encrypted:
        raise ValueError("Password-protected PDFs are not supported.")
    if len(reader.pages) > 20:
        raise ValueError("The résumé PDF must contain 20 pages or fewer.")

    pages: list[str] = []
    for index, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if text:
            pages.append(f"# Résumé page {index}\n\n{text}")

    result = "\n\n".join(pages).strip()
    if len(result) < 200:
        raise ValueError(
            "The PDF contains too little extractable text. Upload a text-based PDF."
        )
    if len(result) > 200_000:
        raise ValueError("The résumé contains too much text to process safely.")
    return result


def create_resume_chunks(text: str) -> list[str]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=1200,
        chunk_overlap=180,
        separators=["\n\n", "\n", ". ", " ", ""],
    )
    chunks = [chunk.strip() for chunk in splitter.split_text(text) if chunk.strip()]
    if not chunks:
        raise ValueError("No usable résumé sections were found.")
    return chunks


def ingest_resume_pdf(filename: str, file_bytes: bytes) -> dict:
    text = extract_pdf_text(file_bytes)
    chunks = create_resume_chunks(text)

    # Finish every embedding before writing anything, preserving the active
    # version if the model or provider fails partway through.
    rows = [(chunk, embed(chunk)) for chunk in chunks]
    return publish_resume_version(filename, file_bytes, rows)
