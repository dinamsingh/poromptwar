import { randomUUID } from "node:crypto";
import { requirePermission } from "../auth/permissions";
import {
  Denied,
  current,
  findOfferById,
  isRestricted,
  normalizeState,
} from "./state";
import { audit } from "./audit";
import { notify } from "./notifications";
import type { Field, Grant, State } from "../types";

export function requestAccess(s: State, code: string) {
  normalizeState(s);
  requirePermission(s, "consent.request");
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
  requirePermission(s, "consent.grant");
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
  requirePermission(s, "consent.read");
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

/**
 * Check whether the candidate holds an active verified offer, strictly gated
 * on an active consent grant for this recruiter. Never exposes unconsented offers.
 */
export function holdingStatus(s: State): {
  status: "Consent required" | "Consent active" | "No current offer";
  holdsActiveOffer: boolean | null;
  verifiedCount: number | null;
} {
  normalizeState(s);
  requirePermission(s, "consent.read");
  if (isRestricted(s, "recruiter", s.role)) {
    return {
      status: "Consent required",
      holdsActiveOffer: null,
      verifiedCount: null,
    };
  }
  const activeGrants = s.grants.filter(
    (g) =>
      g.recipient === s.role &&
      g.candidateId === "asha" &&
      !g.revoked &&
      Date.parse(g.expires) > Date.now(),
  );
  if (!activeGrants.length) {
    return {
      status: "Consent required",
      holdsActiveOffer: null,
      verifiedCount: null,
    };
  }
  const liveOffers = activeGrants.filter((g) => {
    const o = findOfferById(s, g.offerId);
    return Boolean(o && current(s, o));
  });
  if (!liveOffers.length) {
    return {
      status: "No current offer",
      holdsActiveOffer: false,
      verifiedCount: 0,
    };
  }
  return {
    status: "Consent active",
    holdsActiveOffer: true,
    verifiedCount: new Set(liveOffers.map((g) => g.offerId)).size,
  };
}

export function revoke(s: State, id: string) {
  normalizeState(s);
  requirePermission(s, "consent.revoke");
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
