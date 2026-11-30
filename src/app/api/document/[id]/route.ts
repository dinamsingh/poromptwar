import { NextRequest, NextResponse } from "next/server";
import { read, mutate } from "@/lib/store";
import { audit } from "@/lib/domain";
import { requirePermission } from "@/lib/auth/permissions";
import { fixtureBytes } from "@/lib/fixtures.generated";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const headers = {
    "Cache-Control": "private, no-store, max-age=0",
    Vary: "Cookie",
    "X-Content-Type-Options": "nosniff",
  };
  try {
    const token = req.cookies.get("ot_demo")?.value;
    const s = token && (await read(token));
    if (!s) throw new Error("Denied");
    requirePermission(s, "document.read");
    const { id } = await context.params;
    const sub = s.submissions.find((x) => x.id === id);
    if (!sub) throw new Error("Denied");
    if (sub.file !== "issuer-original.pdf" && sub.file !== "candidate-copy.pdf")
      throw new Error("Denied");
    const bytes = fixtureBytes(sub.file);
    await mutate(token, (st) => audit(st, "Document downloaded", sub.id));
    return new NextResponse(bytes, {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="submitted-offer.pdf"',
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Document access denied." },
      { status: 403, headers },
    );
  }
}
