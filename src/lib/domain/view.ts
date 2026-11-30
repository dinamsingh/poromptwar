import { allOffers, normalizeState, offerVerification } from "./state";
import { AUDIT_GENESIS, verifyAuditChain } from "./audit";
import { restrictedForRole, visibleCasesForRole } from "./cases";
import { holdingStatus } from "./consent";
import { candidateComparison, scenarioAnalytics } from "../analytics";
import type { State } from "../types";

export function view(s: State) {
  normalizeState(s);
  const notifications = s.notifications!.filter(
    (n) => n.recipientRole === s.role,
  );
  const auditIntegrity = {
    valid: verifyAuditChain(s),
    count: s.audit.length,
    headHash: s.audit.at(-1)?.hash ?? AUDIT_GENESIS,
  };
  const base = {
    role: s.role,
    scenarioId: s.id,
    mode: "Fictional demo data",
    aiConfigured: Boolean(process.env.GROQ_API_KEY),
    notifications,
    unreadNotifications: notifications.filter((n) => !n.read).length,
    auditIntegrity,
  };

  if (["recruiter", "other-recruiter"].includes(s.role)) {
    return {
      ...base,
      requestStatus: s.requests.some((r) => r.recipient === s.role)
        ? "Request received"
        : "No request sent",
      restricted: restrictedForRole(s),
      holdingSummary: holdingStatus(s),
      cases: visibleCasesForRole(s),
    };
  }

  const offers = allOffers(s);
  const cohortGroups = scenarioAnalytics(
    offers,
    s.submissions,
    s.organizations,
  );
  if (s.role === "student") {
    return { ...base, analytics: cohortGroups };
  }

  const enrichedOffers = offers.map((o) => ({
    ...o,
    issuerName:
      s.organizations.find((org) => org.id === o.issuerId)?.name || o.issuerId,
    verification: offerVerification(s, o),
  }));

  return {
    ...base,
    requestCode: s.role === "candidate" ? s.requestCode : undefined,
    organizations: s.organizations,
    offer: {
      ...s.offer,
      verification: offerVerification(s, s.offer),
    },
    offers: enrichedOffers,
    submissions: s.submissions,
    requests: s.role === "candidate" ? s.requests : undefined,
    grants: s.role === "candidate" ? s.grants : undefined,
    cases: visibleCasesForRole(s),
    restricted: restrictedForRole(s),
    analytics:
      s.role === "candidate" || s.role === "reviewer"
        ? cohortGroups
        : undefined,
    comparison:
      s.role === "candidate"
        ? candidateComparison(
            offers,
            s.submissions,
            s.organizations,
            cohortGroups,
          )
        : undefined,
    audit: s.audit,
  };
}
