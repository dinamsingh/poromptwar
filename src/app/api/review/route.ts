import { NextRequest } from "next/server";
import { demoState } from "@/lib/demo-session";
import { view } from "@/lib/domain";
import { requirePermission } from "@/lib/auth/permissions";
import { privateJson } from "@/lib/http";
import { Denied } from "@/lib/domain/state";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/review — the review queue for the current demo persona.
 * Only roles holding `submission.review` (reviewer, issuer) may read it;
 * everyone else gets 403 from the permission matrix, exactly as the
 * `review` mutation is gated. The payload is the role-gated view the
 * dashboard's reviewer tab already renders — submissions, enriched offers,
 * organizations, cases and cohort analytics — so the page and the tab can
 * never disagree about what is under review.
 */
export async function GET(req: NextRequest) {
  try {
    const s = await demoState(req);
    requirePermission(s, "submission.review");
    return privateJson(view(s));
  } catch (e) {
    if (e instanceof Denied) return privateJson({ error: e.message }, 403);
    return privateJson({ error: "Review queue could not be loaded." }, 400);
  }
}
