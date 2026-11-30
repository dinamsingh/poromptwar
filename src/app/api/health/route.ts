import { NextResponse } from "next/server";
import { liveAuthConfigured } from "@/lib/live-config";

export function GET() {
  return NextResponse.json({
    status: "ok",
    mode: "synthetic-only",
    aiConfigured: Boolean(process.env.GROQ_API_KEY),
    signingConfigured: Boolean(process.env.OFFER_SIGNING_SECRET?.trim()),
    authConfigured: liveAuthConfigured(),
  });
}
