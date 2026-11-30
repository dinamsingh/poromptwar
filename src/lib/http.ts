import { NextRequest, NextResponse } from "next/server";
import { allowedMutationOrigin } from "./live-config";
import { Denied } from "./domain/state";

/** Return a private, uncacheable JSON response bound to Cookie variations. */
export function privateJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      Vary: "Cookie",
    },
  });
}

/** Reject cross-origin mutations against the configured exact origin allowlist. */
export function requireOrigin(req: NextRequest): void {
  if (!allowedMutationOrigin(req.headers.get("origin"))) {
    throw new Denied("Request origin rejected.");
  }
}

/** Determine whether the incoming request arrived over HTTPS (directly or via proxy). */
export function isHttpsRequest(req: NextRequest): boolean {
  return (
    req.nextUrl.protocol === "https:" ||
    req.headers.get("x-forwarded-proto") === "https" ||
    Boolean(req.headers.get("origin")?.startsWith("https:"))
  );
}

/**
 * Read a request stream up to `maxBytes` even when Content-Length is missing or spoofed.
 * Returns null if the stream exceeds the byte budget.
 */
export async function readBoundedBody(
  req: NextRequest,
  maxBytes: number,
): Promise<Buffer | null> {
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > maxBytes) return null;
  const reader = req.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  let total = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    total += part.value.length;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(part.value);
  }
  return Buffer.concat(chunks);
}
