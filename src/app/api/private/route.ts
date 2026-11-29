import { NextResponse } from "next/server";
// No synthetic role or demo cookie can authorize a live organization.
function closed() {
  return NextResponse.json(
    {
      error:
        "Private product is not enabled in this synthetic-only release. Supabase deployment and independent RLS verification are required.",
    },
    { status: 503, headers: { "Cache-Control": "private, no-store" } },
  );
}
export const GET = closed;
export const POST = closed;
