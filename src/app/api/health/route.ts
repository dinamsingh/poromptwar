import { NextResponse } from "next/server";
export function GET() {
  return NextResponse.json({
    status: "ok",
    mode: "synthetic-only",
    aiConfigured: Boolean(process.env.GROQ_API_KEY),
  });
}
