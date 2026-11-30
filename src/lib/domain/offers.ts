import { randomUUID, createHash } from "node:crypto";
import { signOfferRecord } from "../crypto";
import { requirePermission } from "../auth/permissions";
import type { ForensicSummary } from "../forensics";
import {
  Denied,
  allOffers,
  current,
  findOfferById,
  isRestricted,
  normalizeState,
  validIssuer,
} from "./state";
import { audit } from "./audit";
import { notify } from "./notifications";
import type {
  IssuedOffer,
  Lifecycle,
  State,
  Submission,
  Verification,
} from "../types";

export type OfferLetterFields = Pick<
  IssuedOffer,
  | "reference"
  | "candidateId"
  | "issuerId"
  | "role"
  | "ctc"
  | "fixed"
  | "variable"
  | "validUntil"
>;

/**
 * Canonical text of the offer letter an issued record binds to. Built only
 * from the offer's own fields, so any holder of the record can re-derive
 * the exact letter — and its digest — without extra storage.
 */
export function offerLetterText(
  offer: OfferLetterFields,
  orgName: string,
): string {
  const validDate = new Date(offer.validUntil).toISOString().slice(0, 10);
  return [
    `Offer letter — ${orgName}`,
    `Reference: ${offer.reference}`,
    `Candidate: ${offer.candidateId}`,
    `Role: ${offer.role}`,
    `CTC: INR ${offer.ctc} per year (fixed INR ${offer.fixed}, variable INR ${offer.variable})`,
    `Valid until: ${validDate}`,
  ].join("\n");
}

/**
 * SHA-256 of the canonical offer-letter text. Every newly issued offer is
 * bound to its own letter digest; the bundled fixture hash is never reused
 * for a new offer. When the issuer already has the real letter PDF, pass
 * that file's SHA-256 as `digest` instead.
 */
export function offerLetterDigest(
  offer: OfferLetterFields,
  orgName: string,
): string {
  return createHash("sha256")
    .update(offerLetterText(offer, orgName), "utf8")
    .digest("hex");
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
    digest?: string;
  },
): IssuedOffer {
  normalizeState(s);
  requirePermission(s, "offer.issue");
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
  if (input.digest && !/^[a-f0-9]{64}$/i.test(input.digest)) {
    throw new Error(
      "A supplied letter digest must be a 64-character SHA-256 hex string.",
    );
  }
  const validUntil = new Date(Date.now() + validDays * 86400000).toISOString();
  const orgName =
    s.organizations.find((o) => o.id === issuerId)?.name || issuerId;
  const letterFields = {
    reference,
    candidateId: input.candidateId || "asha",
    issuerId,
    role: roleTitle,
    ctc: input.ctc,
    fixed: input.fixed,
    variable: input.variable,
    validUntil,
  };
  const created: IssuedOffer = {
    id: randomUUID(),
    reference,
    candidateId: input.candidateId || "asha",
    issuerId,
    role: roleTitle,
    ctc: input.ctc,
    fixed: input.fixed,
    variable: input.variable,
    // Never the fixture hash: a new offer binds to its own letter digest
    // (or to the real letter PDF's SHA-256 when the issuer supplies it).
    digest:
      input.digest?.toLowerCase() ?? offerLetterDigest(letterFields, orgName),
    validUntil,
    lifecycle: "Offered",
  };
  created.signature = signOfferRecord(created).signature;
  created.signedAt = new Date().toISOString();
  s.offers!.push(created);
  audit(s, "Offer issued", `${reference} (${orgName})`);
  notify(
    s,
    "candidate",
    `New official offer ${reference}`,
    `${orgName} issued an offer for ${roleTitle}. Upload the original PDF to verify it.`,
  );
  return created;
}

export function upload(
  s: State,
  digest: string,
  file: string,
  reference: string,
  candidateId = "asha",
  forensics?: ForensicSummary,
) {
  normalizeState(s);
  requirePermission(s, "offer.upload");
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
    forensics,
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

export function lifecycle(s: State, next: Lifecycle, offerId?: string) {
  normalizeState(s);
  requirePermission(s, "offer.lifecycle");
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
  requirePermission(s, "submission.review");
  const sub = s.submissions.find((x) => x.id === id);
  const offer =
    sub &&
    allOffers(s).find(
      (o) => o.candidateId === sub.candidateId && o.reference === sub.reference,
    );
  if (!sub || !offer)
    throw new Denied("Submission is not assigned to this issuer.");
  // An issuer may review only submissions for offers of an organization they
  // belong to with an approved membership. Reviewers are unrestricted.
  if (s.role === "issuer") {
    const ownsOrg = s.memberships.some(
      (m) => m.user === "issuer" && m.org === offer.issuerId && m.approved,
    );
    if (!ownsOrg)
      throw new Denied("Submission is not assigned to this issuer.");
  }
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
