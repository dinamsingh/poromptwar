import { randomUUID, createHash } from "node:crypto";
import { fixtureBytes } from "./fixtures.generated";
import { analytics, candidateComparison } from "./analytics";
import type {
  Case,
  Field,
  Grant,
  IssuedOffer,
  Lifecycle,
  Notification,
  Organization,
  Role,
  State,
  SubjectType,
  Submission,
  Verification,
} from "./types";

export * from "./types";
export { analytics, computeMedian, candidateComparison } from "./analytics";

export const ORIGINAL_HASH = createHash("sha256")
  .update(fixtureBytes("issuer-original.pdf"))
  .digest("hex");
export const CHANGED_HASH = createHash("sha256")
  .update(fixtureBytes("candidate-copy.pdf"))
  .digest("hex");

export class Denied extends Error {}

function normalizeState(s: State): State {
  if (!Array.isArray(s.offers) || s.offers.length === 0) {
    s.offers = [s.offer];
  } else {
    const idx = s.offers.findIndex((o) => o.id === s.offer.id);
    if (idx === -1) s.offers.unshift(s.offer);
    else s.offers[idx] = s.offer;
  }
  if (!Array.isArray(s.notifications)) s.notifications = [];
  for (const org of s.organizations) {
    if (!org.domain) org.domain = `${org.id}.example`;
  }
  return s;
}

export function allOffers(s: State): IssuedOffer[] {
  normalizeState(s);
  return s.offers!;
}

function findOfferById(s: State, offerId: string): IssuedOffer | undefined {
  return allOffers(s).find((o) => o.id === offerId);
}

export function seed(options?: { emptyOffer?: boolean }): State {
  const defaultOffer: IssuedOffer = {
    id: randomUUID(),
    reference: "OT-DEMO-1042",
    candidateId: "asha",
    issuerId: "neem",
    role: "Software Engineer",
    ctc: 1200000,
    fixed: 1000000,
    variable: 200000,
    digest: ORIGINAL_HASH,
    validUntil: new Date(Date.now() + 90 * 86400000).toISOString(),
    lifecycle: "Offered",
  };
  return {
    id: randomUUID(),
    role: "candidate",
    requestCode: `ASHA-${randomUUID().slice(0, 8).toUpperCase()}`,
    organizations: [
      {
        id: "neem",
        name: "Neem Labs",
        domain: "neemlabs.example",
        approved: true,
        approvedBy: "demo-admin",
        evidenceNote: "Domain TXT & corporate registration verified.",
      },
      {
        id: "kite",
        name: "Kite Works",
        domain: "kiteworks.example",
        approved: true,
        approvedBy: "demo-admin",
        evidenceNote: "Recruiter organization verified.",
      },
      {
        id: "apex",
        name: "Apex Systems",
        domain: "apexsystems.example",
        approved: false,
        approvedBy: "",
        evidenceNote:
          "Pending review: corporate domain DNS & incorporation evidence attached.",
      },
    ],
    memberships: [
      { user: "issuer", org: "neem", approved: true },
      { user: "recruiter", org: "kite", approved: true },
      { user: "issuer", org: "apex", approved: false },
    ],
    offer: defaultOffer,
    offers: options?.emptyOffer ? [] : [defaultOffer],
    submissions: [],
    requests: [],
    grants: [],
    cases: [],
    notifications: [],
    audit: [],
    aiCalls: 0,
  };
}

export function requireRole(s: State, ...roles: Role[]) {
  if (!roles.includes(s.role))
    throw new Denied("You do not have permission for this action.");
}

export function audit(
  s: State,
  action: string,
  object: string,
  outcome = "Success",
) {
  s.audit.push({
    id: randomUUID(),
    actor: s.role,
    action,
    object,
    outcome,
    at: new Date().toISOString(),
  });
}

function notify(
  s: State,
  recipientRole: Role,
  title: string,
  body: string,
): Notification {
  normalizeState(s);
  const item: Notification = {
    id: randomUUID(),
    recipientRole,
    title,
    body,
    read: false,
    at: new Date().toISOString(),
  };
  s.notifications!.push(item);
  return item;
}

export function markNotificationsRead(s: State) {
  normalizeState(s);
  let updated = 0;
  for (const n of s.notifications!) {
    if (n.recipientRole === s.role && !n.read) {
      n.read = true;
      updated++;
    }
  }
  return { updated };
}

export function isRestricted(
  s: State,
  subjectType: SubjectType,
  subject: string,
): boolean {
  return s.cases.some(
    (c) =>
      c.subjectType === subjectType &&
      c.subject === subject &&
      ["Confirmed", "Appealed", "Upheld"].includes(c.status),
  );
}

export function validIssuer(s: State, issuerId = s.offer.issuerId) {
  return (
    !isRestricted(s, "company", issuerId) &&
    s.organizations.some((o) => o.id === issuerId && o.approved) &&
    s.memberships.some(
      (m) => m.user === "issuer" && m.org === issuerId && m.approved,
    )
  );
}

export function current(s: State, offer: IssuedOffer = s.offer) {
  return (
    validIssuer(s, offer.issuerId) &&
    Date.parse(offer.validUntil) > Date.now() &&
    !["Declined", "Withdrawn"].includes(offer.lifecycle)
  );
}

export function offerVerification(
  s: State,
  offer: IssuedOffer = s.offer,
): Verification {
  if (Date.parse(offer.validUntil) <= Date.now()) return "Expired";
  const matching = s.submissions.filter(
    (x) =>
      x.candidateId === offer.candidateId && x.reference === offer.reference,
  );
  if (matching.some((x) => x.verification === "Verified")) return "Verified";
  if (
    matching.length > 0 &&
    matching.every((x) => x.verification === "Rejected")
  )
    return "Rejected";
  return "Pending Verification";
}

export function issueOffer(
  s: State,
  input: {
    issuerId?: string;
    reference: string;
    role: string;
    ctc: number;
    fixed: number;
    variable: number;
    validDays?: number;
    candidateId?: string;
  },
): IssuedOffer {
  normalizeState(s);
  requireRole(s, "issuer");
  const issuerId = input.issuerId || "neem";
  if (isRestricted(s, "company", issuerId)) {
    throw new Denied(
      "This company is currently restricted due to a confirmed fraud decision.",
    );
  }
  if (!validIssuer(s, issuerId)) {
    throw new Denied(
      "Organization must be verified and HR membership approved before issuing offers.",
    );
  }
  const reference = input.reference.trim().toUpperCase();
  if (reference.length < 4 || reference.length > 60) {
    throw new Error("Offer reference must be 4–60 characters.");
  }
  if (allOffers(s).some((o) => o.reference.toUpperCase() === reference)) {
    throw new Error("An official offer with this reference already exists.");
  }
  const roleTitle = input.role.trim();
  if (roleTitle.length < 2 || roleTitle.length > 80) {
    throw new Error("Role title must be 2–80 characters.");
  }
  if (
    !Number.isInteger(input.ctc) ||
    !Number.isInteger(input.fixed) ||
    !Number.isInteger(input.variable) ||
    input.ctc <= 0 ||
    input.fixed < 0 ||
    input.variable < 0 ||
    input.fixed + input.variable !== input.ctc
  ) {
    throw new Error(
      "Compensation must use whole INR amounts where fixed + variable equals CTC.",
    );
  }
  const validDays = input.validDays ?? 90;
  if (!Number.isInteger(validDays) || validDays < 1 || validDays > 365) {
    throw new Error("Offer validity must be between 1 and 365 days.");
  }
  const created: IssuedOffer = {
    id: randomUUID(),
    reference,
    candidateId: input.candidateId || "asha",
    issuerId,
    role: roleTitle,
    ctc: input.ctc,
    fixed: input.fixed,
    variable: input.variable,
    digest: ORIGINAL_HASH,
    validUntil: new Date(Date.now() + validDays * 86400000).toISOString(),
    lifecycle: "Offered",
  };
  s.offers!.push(created);
  const orgName =
    s.organizations.find((o) => o.id === issuerId)?.name || issuerId;
  audit(s, "Offer issued", `${reference} (${orgName})`);
  notify(
    s,
    "candidate",
    `New official offer ${reference}`,
    `${orgName} issued an offer for ${roleTitle}. Upload the original PDF to verify it.`,
  );
  return created;
}

export function requestOrg(
  s: State,
  name: string,
  domain: string,
  evidenceNote: string,
): Organization {
  normalizeState(s);
  requireRole(s, "issuer");
  const cleanName = name.trim();
  const cleanDomain = domain.trim().toLowerCase();
  const cleanNote = evidenceNote.trim();
  if (cleanName.length < 2 || cleanDomain.length < 4 || cleanNote.length < 12) {
    throw new Error(
      "Provide organization name, corporate domain, and 12+ character verification evidence.",
    );
  }
  if (
    s.organizations.some(
      (o) =>
        o.name.toLowerCase() === cleanName.toLowerCase() ||
        o.domain?.toLowerCase() === cleanDomain,
    )
  ) {
    throw new Error("An organization with this name or domain already exists.");
  }
  const id = `org-${randomUUID().slice(0, 6)}`;
  const org: Organization = {
    id,
    name: cleanName,
    domain: cleanDomain,
    approved: false,
    approvedBy: "",
    evidenceNote: cleanNote,
  };
  s.organizations.push(org);
  s.memberships.push({ user: "issuer", org: id, approved: false });
  audit(s, "Organization verification requested", cleanName, "Pending");
  notify(
    s,
    "reviewer",
    `Org verification pending: ${cleanName}`,
    `Review domain (${cleanDomain}) and corporate evidence before granting issuance rights.`,
  );
  return org;
}

export function reviewOrg(
  s: State,
  orgId: string,
  approve: boolean,
  reason: string,
): Organization {
  normalizeState(s);
  requireRole(s, "reviewer");
  const org = s.organizations.find((o) => o.id === orgId);
  if (!org) throw new Denied("Organization not found.");
  if (reason.trim().length < 12) {
    throw new Error(
      "Give an approval/rejection reason of at least 12 characters.",
    );
  }
  org.approved = approve;
  org.rejected = !approve;
  org.approvedBy = approve ? "reviewer" : "";
  org.reviewReason = reason.trim();
  for (const m of s.memberships) {
    if (m.org === orgId && m.user === "issuer") {
      m.approved = approve;
    }
  }
  audit(
    s,
    approve ? "Organization approved" : "Organization rejected",
    org.name,
    approve ? "Approved" : "Rejected",
  );
  notify(
    s,
    "issuer",
    `${org.name} ${approve ? "approved" : "rejected"}`,
    reason.trim(),
  );
  return org;
}

export function upload(
  s: State,
  digest: string,
  file: Submission["file"],
  reference: string,
  candidateId = "asha",
) {
  normalizeState(s);
  requireRole(s, "candidate");
  const prior = s.submissions.find(
    (x) =>
      x.candidateId === candidateId &&
      x.reference === reference &&
      x.digest === digest,
  );
  if (prior) return prior;

  const matchedOffer = allOffers(s).find(
    (o) => o.reference === reference && o.candidateId === candidateId,
  );
  const verified = Boolean(
    matchedOffer &&
    validIssuer(s, matchedOffer.issuerId) &&
    current(s, matchedOffer) &&
    matchedOffer.digest === digest &&
    !isRestricted(s, "candidate", candidateId),
  );
  const sub: Submission = {
    id: randomUUID(),
    candidateId,
    reference,
    digest,
    file,
    verification: verified ? "Verified" : "Pending Verification",
    reason: verified
      ? "Exact SHA-256 match to the approved issuer original, candidate and reference; offer is within validity. Compensation comes from the issuer record."
      : "No current authorized exact match. A different hash can be a re-saved genuine PDF. Human review is required; no fraud decision has been made.",
    created: new Date().toISOString(),
  };
  s.submissions.push(sub);
  audit(s, "Document submitted", sub.id, sub.verification);
  notify(
    s,
    "candidate",
    `Offer ${reference}: ${sub.verification}`,
    verified
      ? "Your PDF matched the approved issuer original bytes."
      : "Submitted PDF requires human review before verification.",
  );
  return sub;
}

export function requestAccess(s: State, code: string) {
  normalizeState(s);
  requireRole(s, "recruiter", "other-recruiter");
  if (isRestricted(s, "recruiter", s.role)) {
    throw new Denied(
      "Your recruiter account is currently restricted due to a confirmed fraud decision.",
    );
  }
  if (
    code === s.requestCode &&
    !s.requests.some((r) => r.recipient === s.role)
  ) {
    s.requests.push({
      id: randomUUID(),
      recipient: s.role,
      created: new Date().toISOString(),
    });
    audit(s, "Access requested", s.role);
    notify(
      s,
      "candidate",
      "New recruiter access request",
      `${s.role === "recruiter" ? "Kite Works recruiter" : "Other recruiter"} requested consent using your code.`,
    );
  }
  return { status: "Request received. Consent required." };
}

export function grant(
  s: State,
  recipient: string,
  fields: Field[],
  minutes: number,
  offerId?: string,
) {
  normalizeState(s);
  requireRole(s, "candidate");
  if (isRestricted(s, "candidate", "asha")) {
    throw new Denied(
      "Account is currently restricted; appeal the confirmed decision to restore sharing.",
    );
  }
  const targetOffer = offerId ? findOfferById(s, offerId) : s.offer;
  if (
    !targetOffer ||
    !s.requests.some((r) => r.recipient === recipient) ||
    !s.submissions.some(
      (x) =>
        x.verification === "Verified" &&
        x.candidateId === targetOffer.candidateId &&
        x.reference === targetOffer.reference,
    ) ||
    !current(s, targetOffer)
  )
    throw new Denied("A request and current verified offer are required.");
  if (
    !fields.length ||
    fields.some(
      (f) => !["existence", "ctc", "fixed", "variable"].includes(f),
    ) ||
    minutes < 1 ||
    minutes > 10080
  )
    throw new Error("Choose valid fields and an expiry up to seven days.");
  s.grants
    .filter((g) => g.recipient === recipient && g.offerId === targetOffer.id)
    .forEach((g) => (g.revoked = true));
  const g: Grant = {
    id: randomUUID(),
    candidateId: targetOffer.candidateId,
    offerId: targetOffer.id,
    recipient,
    fields: [...new Set(fields)],
    expires: new Date(Date.now() + minutes * 60000).toISOString(),
    revoked: false,
  };
  s.grants.push(g);
  audit(
    s,
    `Consent granted: ${g.fields.join(", ")} to ${recipient} (${targetOffer.reference})`,
    g.id,
  );
  if (recipient === "recruiter" || recipient === "other-recruiter") {
    notify(
      s,
      recipient,
      `Consent granted for ${targetOffer.reference}`,
      `Candidate approved ${g.fields.join(", ")} access.`,
    );
  }
  return g;
}

export function disclosure(s: State, offerId?: string) {
  normalizeState(s);
  requireRole(s, "recruiter", "other-recruiter");
  if (isRestricted(s, "recruiter", s.role)) {
    throw new Denied(
      "Your recruiter account is currently restricted due to a confirmed fraud decision.",
    );
  }
  const activeGrants = s.grants.filter(
    (g) =>
      g.recipient === s.role &&
      g.candidateId === "asha" &&
      !g.revoked &&
      Date.parse(g.expires) > Date.now() &&
      (!offerId || g.offerId === offerId),
  );
  const g = activeGrants.at(-1);
  if (!g) return { status: "Consent required" };
  const targetOffer = findOfferById(s, g.offerId);
  if (!targetOffer || !current(s, targetOffer))
    return { status: "No current offer" };
  const result: Record<string, unknown> = { status: "Consent active" };
  for (const f of g.fields) {
    if (f === "existence") result.currentOffer = true;
    else
      result[f] = { amount: targetOffer[f], currency: "INR", period: "year" };
  }
  audit(s, `Disclosed ${g.fields.join(", ")} to ${s.role}`, g.id);
  return result;
}

export function revoke(s: State, id: string) {
  normalizeState(s);
  requireRole(s, "candidate");
  const g = s.grants.find((g) => g.id === id && g.candidateId === "asha");
  if (!g) throw new Denied("Grant not found.");
  if (!g.revoked) {
    g.revoked = true;
    audit(s, "Consent revoked", g.id);
    if (g.recipient === "recruiter" || g.recipient === "other-recruiter") {
      notify(
        s,
        g.recipient,
        "Consent revoked",
        "Candidate withdrew your access to their verified offer details.",
      );
    }
  }
  return { status: "Revoked" };
}

function subjectRoleForCase(c: Case): Role {
  if (c.subjectType === "candidate") return "candidate";
  if (c.subjectType === "recruiter") {
    return c.subject === "other-recruiter" ? "other-recruiter" : "recruiter";
  }
  return "issuer";
}

export function report(
  s: State,
  submissionId: string | null,
  evidence: string,
  subjectType: SubjectType = "candidate",
  subject = "asha",
) {
  normalizeState(s);
  requireRole(
    s,
    "candidate",
    "recruiter",
    "other-recruiter",
    "issuer",
    "reviewer",
  );
  if (evidence.trim().length < 12)
    throw new Error("Describe private evidence in at least 12 characters.");
  if (submissionId) {
    const sub = s.submissions.find((x) => x.id === submissionId);
    if (!sub) throw new Denied("Evidence not found in this scenario.");
    if (["recruiter", "other-recruiter"].includes(s.role))
      throw new Denied("Recruiters cannot access candidate documents.");
  }
  const c: Case = {
    id: randomUUID(),
    subject,
    subjectType,
    submissionId: submissionId || "",
    evidence: evidence.trim(),
    status: "Investigating",
    reason: "",
    appeal: "",
    history: [],
  };
  s.cases.push(c);
  audit(s, "Investigation opened", `${subjectType}:${subject}`);
  notify(
    s,
    "reviewer",
    `New investigation (${subjectType})`,
    `Report filed against ${subject}. Review evidence before any restriction.`,
  );
  return c;
}

export function decide(s: State, id: string, decision: string, reason: string) {
  normalizeState(s);
  requireRole(s, "reviewer");
  const c = s.cases.find((c) => c.id === id);
  if (!c) throw new Denied("Case not found.");
  if (reason.trim().length < 12)
    throw new Error("Give a decision reason of at least 12 characters.");
  const allowed =
    c.status === "Appealed"
      ? ["Overturned", "Upheld"]
      : c.status === "Investigating"
        ? ["Dismissed", "Confirmed"]
        : [];
  if (!allowed.includes(decision)) throw new Error("Invalid case transition.");
  c.status = decision as Case["status"];
  c.reason = reason.trim();
  c.history.push({
    action: decision,
    reason: reason.trim(),
    at: new Date().toISOString(),
  });
  audit(s, `Case ${decision}`, id);
  notify(
    s,
    subjectRoleForCase(c),
    `Case ${decision} (${c.subjectType})`,
    reason.trim(),
  );
  return c;
}

export function appeal(s: State, id: string, reason: string) {
  normalizeState(s);
  requireRole(s, "candidate", "recruiter", "other-recruiter", "issuer");
  const c = s.cases.find((item) => item.id === id);
  const authorized =
    c &&
    ((c.subjectType === "candidate" &&
      s.role === "candidate" &&
      c.subject === "asha") ||
      (c.subjectType === "recruiter" &&
        ["recruiter", "other-recruiter"].includes(s.role) &&
        c.subject === s.role) ||
      (c.subjectType === "company" &&
        s.role === "issuer" &&
        s.organizations.some((o) => o.id === c.subject)));
  if (!c || !authorized || c.status !== "Confirmed")
    throw new Denied("No appealable decision for you.");
  if (reason.trim().length < 12)
    throw new Error("Give an appeal reason of at least 12 characters.");
  c.appeal = reason.trim();
  c.status = "Appealed";
  c.history.push({
    action: "Appealed",
    reason: reason.trim(),
    at: new Date().toISOString(),
  });
  audit(s, "Appeal filed", id);
  notify(
    s,
    "reviewer",
    `Appeal filed (${c.subjectType}: ${c.subject})`,
    reason.trim(),
  );
  return c;
}

export function lifecycle(s: State, next: Lifecycle, offerId?: string) {
  normalizeState(s);
  const target = offerId ? findOfferById(s, offerId) : s.offer;
  if (!target) throw new Denied("Offer not found.");
  const allowed: Record<string, Lifecycle[]> =
    s.role === "candidate"
      ? { Offered: ["Accepted", "Declined"] }
      : s.role === "issuer"
        ? { Offered: ["Withdrawn"], Accepted: ["Withdrawn", "Joined"] }
        : {};
  if (!allowed[target.lifecycle]?.includes(next))
    throw new Denied("This lifecycle transition is not permitted.");
  target.lifecycle = next;
  audit(s, `Lifecycle: ${next}`, target.reference);
  notify(
    s,
    s.role === "candidate" ? "issuer" : "candidate",
    `Offer ${target.reference}: ${next}`,
    `${s.role} updated employment status to ${next}.`,
  );
}

export function reviewSubmission(
  s: State,
  id: string,
  status: Verification,
  reason: string,
) {
  normalizeState(s);
  requireRole(s, "reviewer", "issuer");
  const sub = s.submissions.find((x) => x.id === id);
  const offer =
    sub &&
    allOffers(s).find(
      (o) => o.candidateId === sub.candidateId && o.reference === sub.reference,
    );
  if (!sub || !offer)
    throw new Denied("Submission is not assigned to this issuer.");
  if (reason.trim().length < 12)
    throw new Error("A review reason of at least 12 characters is required.");
  if (
    status === "Verified" &&
    (!validIssuer(s, offer.issuerId) || !current(s, offer))
  )
    throw new Denied("An inactive issuer or expired offer cannot be verified.");
  sub.verification = status;
  sub.reason = `Human review: ${reason.trim()}`;
  audit(s, `Submission ${status}`, id);
  notify(s, "candidate", `Submission ${sub.reference}: ${status}`, sub.reason);
  return sub;
}

function visibleCasesForRole(s: State): Case[] {
  if (s.role === "reviewer") return s.cases;
  if (s.role === "candidate")
    return s.cases.filter(
      (c) => c.subjectType === "candidate" && c.subject === "asha",
    );
  if (s.role === "recruiter" || s.role === "other-recruiter")
    return s.cases.filter(
      (c) => c.subjectType === "recruiter" && c.subject === s.role,
    );
  if (s.role === "issuer")
    return s.cases.filter((c) => c.subjectType === "company");
  return [];
}

function restrictedForRole(s: State): boolean {
  if (s.role === "candidate") return isRestricted(s, "candidate", "asha");
  if (s.role === "recruiter" || s.role === "other-recruiter")
    return isRestricted(s, "recruiter", s.role);
  if (s.role === "issuer") return isRestricted(s, "company", "neem");
  return false;
}

export function view(s: State) {
  normalizeState(s);
  const notifications = s.notifications!.filter(
    (n) => n.recipientRole === s.role,
  );
  const base = {
    role: s.role,
    scenarioId: s.id,
    mode: "Fictional demo data",
    aiConfigured: Boolean(process.env.GROQ_API_KEY),
    notifications,
    unreadNotifications: notifications.filter((n) => !n.read).length,
  };

  if (["recruiter", "other-recruiter"].includes(s.role)) {
    return {
      ...base,
      requestStatus: s.requests.some((r) => r.recipient === s.role)
        ? "Request received"
        : "No request sent",
      restricted: restrictedForRole(s),
      cases: visibleCasesForRole(s),
    };
  }

  const cohortGroups = analytics();
  if (s.role === "student") {
    return { ...base, analytics: cohortGroups };
  }

  const offers = allOffers(s);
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
