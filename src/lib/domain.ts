import { randomUUID, createHash } from "node:crypto";
import { fixtureBytes } from "./fixtures.generated";
export type Role =
  | "candidate"
  | "issuer"
  | "recruiter"
  | "other-recruiter"
  | "reviewer"
  | "student";
export type Verification =
  "Pending Verification" | "Verified" | "Rejected" | "Expired";
export type Lifecycle =
  "Offered" | "Accepted" | "Declined" | "Withdrawn" | "Joined";
export type Field = "existence" | "ctc" | "fixed" | "variable";
export type Evidence = {
  source: "Live AI" | "Local text • manual review";
  ctc: number | null;
  fixed: number | null;
  variable: number | null;
  quotes: string[];
  note: string;
};
export type Submission = {
  id: string;
  candidateId: string;
  reference: string;
  digest: string;
  file: "issuer-original.pdf" | "candidate-copy.pdf";
  verification: Verification;
  reason: string;
  created: string;
  evidence?: Evidence;
};
export type Grant = {
  id: string;
  candidateId: string;
  offerId: string;
  recipient: string;
  fields: Field[];
  expires: string;
  revoked: boolean;
};
export type Case = {
  id: string;
  subject: string;
  subjectType: "candidate" | "recruiter" | "company";
  submissionId: string;
  evidence: string;
  status:
    | "Investigating"
    | "Dismissed"
    | "Confirmed"
    | "Appealed"
    | "Overturned"
    | "Upheld";
  reason: string;
  appeal: string;
  history: { action: string; reason: string; at: string }[];
};
export type State = {
  id: string;
  role: Role;
  requestCode: string;
  organizations: {
    id: string;
    name: string;
    approved: boolean;
    approvedBy: string;
  }[];
  memberships: { user: string; org: string; approved: boolean }[];
  offer: {
    id: string;
    reference: string;
    candidateId: string;
    issuerId: string;
    role: string;
    ctc: number;
    fixed: number;
    variable: number;
    digest: string;
    validUntil: string;
    lifecycle: Lifecycle;
  };
  submissions: Submission[];
  requests: { id: string; recipient: string; created: string }[];
  grants: Grant[];
  cases: Case[];
  audit: {
    id: string;
    actor: string;
    action: string;
    object: string;
    outcome: string;
    at: string;
  }[];
  aiCalls: number;
};
export const ORIGINAL_HASH = createHash("sha256")
  .update(fixtureBytes("issuer-original.pdf"))
  .digest("hex");
export const CHANGED_HASH = createHash("sha256")
  .update(fixtureBytes("candidate-copy.pdf"))
  .digest("hex");
export function seed(): State {
  return {
    id: randomUUID(),
    role: "candidate",
    requestCode: `ASHA-${randomUUID().slice(0, 8).toUpperCase()}`,
    organizations: [
      {
        id: "neem",
        name: "Neem Labs",
        approved: true,
        approvedBy: "demo-admin",
      },
      {
        id: "kite",
        name: "Kite Works",
        approved: true,
        approvedBy: "demo-admin",
      },
    ],
    memberships: [
      { user: "issuer", org: "neem", approved: true },
      { user: "recruiter", org: "kite", approved: true },
    ],
    offer: {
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
    },
    submissions: [],
    requests: [],
    grants: [],
    cases: [],
    audit: [],
    aiCalls: 0,
  };
}
export class Denied extends Error {}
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
export function current(s: State) {
  return (
    validIssuer(s) &&
    Date.parse(s.offer.validUntil) > Date.now() &&
    !["Declined", "Withdrawn"].includes(s.offer.lifecycle)
  );
}
export function validIssuer(s: State) {
  return (
    s.organizations.some((o) => o.id === s.offer.issuerId && o.approved) &&
    s.memberships.some(
      (m) => m.user === "issuer" && m.org === s.offer.issuerId && m.approved,
    )
  );
}
export function upload(
  s: State,
  digest: string,
  file: Submission["file"],
  reference: string,
  candidateId = "asha",
) {
  requireRole(s, "candidate");
  const prior = s.submissions.find(
    (x) =>
      x.candidateId === candidateId &&
      x.reference === reference &&
      x.digest === digest,
  );
  if (prior) return prior;
  const verified =
    s.offer.reference === reference &&
    s.offer.candidateId === candidateId &&
    validIssuer(s) &&
    current(s) &&
    s.offer.digest === digest;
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
  return sub;
}
export function requestAccess(s: State, code: string) {
  requireRole(s, "recruiter", "other-recruiter");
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
  }
  return { status: "Request received. Consent required." };
}
export function grant(
  s: State,
  recipient: string,
  fields: Field[],
  minutes: number,
) {
  requireRole(s, "candidate");
  if (
    !s.requests.some((r) => r.recipient === recipient) ||
    !s.submissions.some((x) => x.verification === "Verified") ||
    !current(s)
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
    .filter((g) => g.recipient === recipient)
    .forEach((g) => (g.revoked = true));
  const g: Grant = {
    id: randomUUID(),
    candidateId: "asha",
    offerId: s.offer.id,
    recipient,
    fields: [...new Set(fields)],
    expires: new Date(Date.now() + minutes * 60000).toISOString(),
    revoked: false,
  };
  s.grants.push(g);
  audit(s, `Consent granted: ${g.fields.join(", ")} to ${recipient}`, g.id);
  return g;
}
export function disclosure(s: State) {
  requireRole(s, "recruiter", "other-recruiter");
  const g = s.grants.find(
    (g) =>
      g.recipient === s.role &&
      g.offerId === s.offer.id &&
      g.candidateId === "asha" &&
      !g.revoked &&
      Date.parse(g.expires) > Date.now(),
  );
  if (!g) return { status: "Consent required" };
  if (!current(s)) return { status: "No current offer" };
  const result: Record<string, unknown> = { status: "Consent active" };
  for (const f of g.fields) {
    if (f === "existence") result.currentOffer = true;
    else result[f] = { amount: s.offer[f], currency: "INR", period: "year" };
  }
  audit(s, `Disclosed ${g.fields.join(", ")} to ${s.role}`, g.id);
  return result;
}
export function revoke(s: State, id: string) {
  requireRole(s, "candidate");
  const g = s.grants.find((g) => g.id === id && g.candidateId === "asha");
  if (!g) throw new Denied("Grant not found.");
  if (!g.revoked) {
    g.revoked = true;
    audit(s, "Consent revoked", g.id);
  }
  return { status: "Revoked" };
}
export function report(
  s: State,
  submissionId: string,
  evidence: string,
  subjectType: Case["subjectType"] = "candidate",
  subject = "asha",
) {
  requireRole(s, "candidate", "recruiter", "issuer", "reviewer");
  if (evidence.trim().length < 12)
    throw new Error("Describe private evidence in at least 12 characters.");
  const sub = s.submissions.find((x) => x.id === submissionId);
  if (!sub) throw new Denied("Evidence not found in this scenario.");
  if (s.role === "recruiter")
    throw new Denied("Recruiters cannot access candidate documents.");
  const c: Case = {
    id: randomUUID(),
    subject,
    subjectType,
    submissionId,
    evidence,
    status: "Investigating",
    reason: "",
    appeal: "",
    history: [],
  };
  s.cases.push(c);
  audit(s, "Investigation opened", c.id);
  return c;
}
export function decide(s: State, id: string, decision: string, reason: string) {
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
  c.reason = reason;
  c.history.push({ action: decision, reason, at: new Date().toISOString() });
  audit(s, `Case ${decision}`, id);
  return c;
}
export function appeal(s: State, id: string, reason: string) {
  requireRole(s, "candidate");
  const c = s.cases.find(
    (c) => c.id === id && c.subject === "asha" && c.subjectType === "candidate",
  );
  if (!c || c.status !== "Confirmed")
    throw new Denied("No appealable decision for you.");
  if (reason.trim().length < 12)
    throw new Error("Give an appeal reason of at least 12 characters.");
  c.appeal = reason;
  c.status = "Appealed";
  c.history.push({ action: "Appealed", reason, at: new Date().toISOString() });
  audit(s, "Appeal filed", id);
  return c;
}
export function lifecycle(s: State, next: Lifecycle) {
  const allowed: Record<string, Lifecycle[]> =
    s.role === "candidate"
      ? { Offered: ["Accepted", "Declined"] }
      : s.role === "issuer"
        ? { Offered: ["Withdrawn"], Accepted: ["Withdrawn", "Joined"] }
        : {};
  if (!allowed[s.offer.lifecycle]?.includes(next))
    throw new Denied("This lifecycle transition is not permitted.");
  s.offer.lifecycle = next;
  audit(s, `Lifecycle: ${next}`, s.offer.id);
}
export function view(s: State) {
  const base = {
    role: s.role,
    scenarioId: s.id,
    mode: "Fictional demo data",
    aiConfigured: Boolean(
      process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY,
    ),
  };
  if (["recruiter", "other-recruiter"].includes(s.role))
    return {
      ...base,
      requestStatus: s.requests.some((r) => r.recipient === s.role)
        ? "Request received"
        : "No request sent",
    };
  if (s.role === "student") return { ...base, analytics: analytics() };
  const verified = s.submissions.find((x) => x.verification === "Verified");
  return {
    ...base,
    requestCode: s.role === "candidate" ? s.requestCode : undefined,
    offer: {
      ...s.offer,
      verification: !current(s)
        ? "Expired"
        : verified
          ? "Verified"
          : "Pending Verification",
    },
    submissions: s.submissions,
    requests: s.role === "candidate" ? s.requests : undefined,
    grants: s.role === "candidate" ? s.grants : undefined,
    cases: s.cases.filter(
      (c) =>
        s.role === "reviewer" ||
        s.role === "issuer" ||
        (c.subject === "asha" && c.subjectType === "candidate"),
    ),
    restricted: s.cases.some(
      (c) =>
        c.subject === "asha" &&
        ["Confirmed", "Appealed", "Upheld"].includes(c.status),
    ),
    audit: s.audit,
  };
}
const cohort = [
  {
    candidate: "s1",
    company: "Neem Labs",
    role: "Software Engineer",
    ctc: 1000000,
    verified: true,
  },
  {
    candidate: "s2",
    company: "Neem Labs",
    role: "Software Engineer",
    ctc: 1100000,
    verified: true,
  },
  {
    candidate: "s3",
    company: "Neem Labs",
    role: "Software Engineer",
    ctc: 1200000,
    verified: true,
  },
  {
    candidate: "s4",
    company: "Neem Labs",
    role: "Software Engineer",
    ctc: 1400000,
    verified: true,
  },
  {
    candidate: "s5",
    company: "Neem Labs",
    role: "Software Engineer",
    ctc: 1600000,
    verified: true,
  },
  {
    candidate: "s6",
    company: "Kite Works",
    role: "Designer",
    ctc: 900000,
    verified: true,
  },
];
export function analytics() {
  const groups = new Map<string, typeof cohort>();
  for (const row of cohort.filter((r) => r.verified)) {
    const k = row.company + row.role;
    groups.set(k, [...(groups.get(k) || []), row]);
  }
  return [...groups.values()]
    .filter((rows) => new Set(rows.map((r) => r.candidate)).size >= 5)
    .map((rows) => {
      const amounts = rows.map((r) => r.ctc).sort((a, b) => a - b);
      return {
        company: rows[0].company,
        role: rows[0].role,
        sampleSize: rows.length,
        median: amounts[Math.floor(amounts.length / 2)],
        min: amounts[0],
        max: amounts.at(-1),
        currency: "INR",
        period: "year",
      };
    });
}

export function reviewSubmission(
  s: State,
  id: string,
  status: Verification,
  reason: string,
) {
  requireRole(s, "reviewer", "issuer");
  const sub = s.submissions.find((x) => x.id === id);
  if (
    !sub ||
    sub.candidateId !== s.offer.candidateId ||
    sub.reference !== s.offer.reference
  )
    throw new Denied("Submission is not assigned to this issuer.");
  if (reason.trim().length < 12)
    throw new Error("A review reason of at least 12 characters is required.");
  if (status === "Verified" && (!validIssuer(s) || !current(s)))
    throw new Denied("An inactive issuer or expired offer cannot be verified.");
  sub.verification = status;
  sub.reason = `Human review: ${reason}`;
  audit(s, `Submission ${status}`, id);
  return sub;
}
