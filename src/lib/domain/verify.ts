import { verifyOfferSignature } from "../crypto";
import {
  compareOfferToGroundTruth,
  type GroundTruthResult,
} from "../ground-truth";
import { AUDIT_GENESIS, verifyAuditChain } from "./audit";
import {
  allOffers,
  current,
  isRestricted,
  normalizeState,
  offerVerification,
  validIssuer,
} from "./state";
import type { State } from "../types";

export type PublicVerifyResult = {
  found: boolean;
  verified: boolean;
  verificationStatus:
    | "Verified"
    | "Pending Verification"
    | "Rejected"
    | "Expired"
    | "Restricted"
    | "Not Found";
  reference: string | null;
  companyName: string | null;
  companyApproved: boolean;
  companyRestricted: boolean;
  role: string | null;
  lifecycle: string | null;
  validUntil: string | null;
  signatureValid: boolean;
  auditChainValid: boolean;
  auditHeadHash: string;
  groundTruth: GroundTruthResult | null;
};

/**
 * Zero-PII public lookup by offer reference or SHA-256 document digest.
 * Never returns candidate identity, email, compensation, or PDF bytes.
 */
export function publicVerifyOffer(
  s: State,
  query: { reference?: string; digest?: string },
): PublicVerifyResult {
  normalizeState(s);
  const auditChainValid = verifyAuditChain(s);
  const auditHeadHash = s.audit.at(-1)?.hash ?? AUDIT_GENESIS;
  const ref = query.reference?.trim().toUpperCase();
  const dig = query.digest?.trim().toLowerCase();

  const offer = allOffers(s).find(
    (o) =>
      (ref && o.reference.toUpperCase() === ref) || (dig && o.digest === dig),
  );
  if (!offer) {
    return {
      found: false,
      verified: false,
      verificationStatus: "Not Found",
      reference: ref ?? null,
      companyName: null,
      companyApproved: false,
      companyRestricted: false,
      role: null,
      lifecycle: null,
      validUntil: null,
      signatureValid: false,
      auditChainValid,
      auditHeadHash,
      groundTruth: null,
    };
  }

  const org = s.organizations.find((o) => o.id === offer.issuerId);
  const companyRestricted = isRestricted(s, "company", offer.issuerId);
  const companyApproved = validIssuer(s, offer.issuerId);
  const signatureValid = verifyOfferSignature(offer);
  const rawStatus = offerVerification(s, offer);
  const verificationStatus = companyRestricted ? "Restricted" : rawStatus;
  const verified =
    !companyRestricted &&
    companyApproved &&
    signatureValid &&
    rawStatus === "Verified" &&
    current(s, offer);

  return {
    found: true,
    verified,
    verificationStatus,
    reference: offer.reference,
    companyName: org?.name ?? offer.issuerId,
    companyApproved,
    companyRestricted,
    role: offer.role,
    lifecycle: offer.lifecycle,
    validUntil: offer.validUntil,
    signatureValid,
    auditChainValid,
    auditHeadHash,
    groundTruth: compareOfferToGroundTruth(
      offer,
      org,
      allOffers(s).filter(
        (o) => o.issuerId === offer.issuerId && o.id !== offer.id,
      ),
    ),
  };
}
