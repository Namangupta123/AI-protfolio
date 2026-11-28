import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  isAdminConfigured,
  verifyAdminSession,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authenticated = verifyAdminSession(
    request.cookies.get(ADMIN_COOKIE_NAME)?.value
  );
  return NextResponse.json(
    { authenticated, configured: isAdminConfigured() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
