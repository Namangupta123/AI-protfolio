import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, verifyAdminSession } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const BACKEND_URL = process.env.BACKEND_URL?.replace(/\/$/, "");
const ADMIN_API_SECRET =
  process.env.ADMIN_API_SECRET ??
  (process.env.NODE_ENV === "development" ? "local-admin-api-secret" : "");
const MAX_RESUME_BYTES = 5 * 1024 * 1024;

function authenticated(request: NextRequest): boolean {
  return verifyAdminSession(request.cookies.get(ADMIN_COOKIE_NAME)?.value);
}

function configurationError(): NextResponse | null {
  if (BACKEND_URL && ADMIN_API_SECRET) return null;
  return NextResponse.json(
    { error: "Admin upload service is not configured." },
    { status: 503 }
  );
}

async function upstreamError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown };
    if (typeof body.detail === "string") return body.detail;
  } catch {
    // Use the safe fallback below.
  }
  return "The résumé service returned an error.";
}

export async function GET(request: NextRequest) {
  if (!authenticated(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const error = configurationError();
  if (error) return error;

  try {
    const upstream = await fetch(`${BACKEND_URL}/admin/resume`, {
      headers: { Authorization: `Bearer ${ADMIN_API_SECRET}` },
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    });
    if (!upstream.ok) {
      return NextResponse.json(
        { error: await upstreamError(upstream) },
        { status: upstream.status }
      );
    }
    return NextResponse.json(await upstream.json(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Could not connect to the résumé service." },
      { status: 503 }
    );
  }
}

export async function POST(request: NextRequest) {
  if (!authenticated(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const error = configurationError();
  if (error) return error;

  let file: File;
  try {
    const form = await request.formData();
    const value = form.get("file");
    if (!(value instanceof File)) throw new Error("missing file");
    file = value;
  } catch {
    return NextResponse.json({ error: "Select a PDF résumé." }, { status: 400 });
  }

  if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) {
    return NextResponse.json({ error: "Upload a PDF résumé." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_RESUME_BYTES) {
    return NextResponse.json(
      { error: "The PDF must be between 1 byte and 5 MB." },
      { status: 413 }
    );
  }

  const upstreamForm = new FormData();
  upstreamForm.set("file", file, file.name);

  try {
    const upstream = await fetch(`${BACKEND_URL}/admin/resume`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ADMIN_API_SECRET}` },
      body: upstreamForm,
      signal: AbortSignal.timeout(280_000),
    });
    if (!upstream.ok) {
      return NextResponse.json(
        { error: await upstreamError(upstream) },
        { status: upstream.status }
      );
    }
    return NextResponse.json(await upstream.json(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "The upload timed out or the backend is unavailable. The previous résumé is still active.",
      },
      { status: 503 }
    );
  }
}
