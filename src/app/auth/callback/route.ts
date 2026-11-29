import { NextRequest, NextResponse } from "next/server";
import { sessionClient } from "@/lib/supabase/server";
import { liveAuthConfigured } from "@/lib/live-config";
export async function GET(req: NextRequest) {
  if (!liveAuthConfigured())
    return NextResponse.json(
      { error: "Authentication is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  // Fixed operator-configured destination. No user-provided next/redirect parameter.
  const destination = new URL("/account", process.env.AUTH_SITE_URL!);
  destination.searchParams.set("auth", "failed");
  const code = req.nextUrl.searchParams.get("code");
  if (code && code.length <= 2048) {
    try {
      const db = await sessionClient();
      const { error } = await db.auth.exchangeCodeForSession(code);
      if (!error) destination.searchParams.delete("auth");
    } catch {
      /* Do not log auth codes. */
    }
  }
  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
