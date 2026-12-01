import { NextRequest } from "next/server";
import { demoState } from "@/lib/demo-session";
import { allOffers } from "@/lib/domain/state";
import { candidateComparison, scenarioAnalytics } from "@/lib/analytics";
import { privateJson } from "@/lib/http";
import { Denied } from "@/lib/domain/state";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/transparency — public cohort analytics for the demo scenario.
 * No role gate: the aggregates are k-anonymity suppressed by construction
 * (groups below five distinct candidates never publish), so the same
 * numbers are safe for every persona. The candidate comparison is only
 * included for the candidate role, matching the dashboard view.
 */
export async function GET(req: NextRequest) {
  try {
    const s = await demoState(req);
    const offers = allOffers(s);
    const groups = scenarioAnalytics(offers, s.submissions, s.organizations);
    return privateJson({
      role: s.role,
      analytics: groups,
      comparison:
        s.role === "candidate"
          ? candidateComparison(offers, s.submissions, s.organizations, groups)
          : undefined,
    });
  } catch (e) {
    if (e instanceof Denied) return privateJson({ error: e.message }, 403);
    return privateJson(
      { error: "Transparency data could not be loaded." },
      400,
    );
  }
}
