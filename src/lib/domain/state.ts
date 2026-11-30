import { randomUUID, createHash } from "node:crypto";
import { fixtureBytes } from "../fixtures.generated";
import { signOfferRecord } from "../crypto";
import { AUDIT_GENESIS, auditHash } from "./audit";
import type {
  IssuedOffer,
  Role,
  State,
  SubjectType,
  Verification,
} from "../types";

export const ORIGINAL_HASH = createHash("sha256")
  .update(fixtureBytes("issuer-original.pdf"))
  .digest("hex");
export const CHANGED_HASH = createHash("sha256")
  .update(fixtureBytes("candidate-copy.pdf"))
  .digest("hex");

export class Denied extends Error {}

export function normalizeState(s: State): State {
  if (!Array.isArray(s.offers) || s.offers.length === 0) {
    s.offers = [s.offer];
  } else {
    const idx = s.offers.findIndex((o) => o.id === s.offer.id);
    if (idx === -1) s.offers.unshift(s.offer);
    else s.offers[idx] = s.offer;
  }
  if (!Array.isArray(s.notifications)) s.notifications = [];
  if (!Array.isArray(s.audit)) s.audit = [];
  // Re-chain audit entries written before hash-chaining existed, so stored
  // legacy logs still verify instead of failing on missing hash fields.
  let prevHash = AUDIT_GENESIS;
  for (const e of s.audit) {
    if (!e.hash) {
      e.prevHash = prevHash;
      e.hash = auditHash(prevHash, {
        actor: e.actor,
        action: e.action,
        object: e.object,
        outcome: e.outcome,
        at: e.at,
      });
    }
    prevHash = e.hash;
  }
  for (const org of s.organizations) {
    if (!org.domain) org.domain = `${org.id}.example`;
  }
  for (const o of s.offers!) {
    if (!o.signature) {
      o.signature = signOfferRecord(o).signature;
      o.signedAt = o.signedAt || new Date().toISOString();
    }
  }
  return s;
}

export function allOffers(s: State): IssuedOffer[] {
  normalizeState(s);
  return s.offers!;
}

export function findOfferById(
  s: State,
  offerId: string,
): IssuedOffer | undefined {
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
  defaultOffer.signature = signOfferRecord(defaultOffer).signature;
  defaultOffer.signedAt = new Date().toISOString();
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
