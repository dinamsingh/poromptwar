import type { IssuedOffer, Organization } from "./types";

export type GroundTruthVerdict =
  "match" | "partial" | "mismatch" | "no-baseline";

export type GroundTruthResult = {
  orgFound: boolean;
  orgApproved: boolean;
  referenceMatch: boolean | null;
  digestMatch: boolean | null;
  roleMatch: boolean | null;
  ctcMatch: boolean | null;
  ctcBaseline: { min: number; max: number; count: number } | null;
  signals: string[];
  verdict: GroundTruthVerdict;
};

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function emptyResult(): GroundTruthResult {
  return {
    orgFound: false,
    orgApproved: false,
    referenceMatch: null,
    digestMatch: null,
    roleMatch: null,
    ctcMatch: null,
    ctcBaseline: null,
    signals: [],
    verdict: "no-baseline",
  };
}

/**
 * Compare an issued offer against its company record (the ground truth):
 * the org entry plus the other offers that org has issued. With no sibling
 * offers there is no CTC baseline, so the result says so instead of
 * inventing a match.
 */
export function compareOfferToGroundTruth(
  offer: IssuedOffer,
  org: Organization | undefined,
  siblingOffers: IssuedOffer[],
): GroundTruthResult {
  const result = emptyResult();
  result.orgFound = Boolean(org);
  result.orgApproved = org?.approved === true;
  const companyName = org?.name ?? offer.issuerId;
  if (!result.orgFound) {
    result.signals.push("Issuer organization record not found.");
  } else if (!result.orgApproved) {
    result.signals.push(`${companyName} is not an approved organization.`);
  } else {
    result.signals.push(`${companyName} is an approved organization.`);
  }
  const sameRole = siblingOffers.filter((o) => o.role === offer.role);
  if (sameRole.length > 0) {
    result.roleMatch = true;
    result.signals.push(
      `Role "${offer.role}" matches ${sameRole.length} earlier offer${sameRole.length > 1 ? "s" : ""} from ${companyName}.`,
    );
    result.ctcBaseline = {
      min: Math.min(...sameRole.map((o) => o.ctc)),
      max: Math.max(...sameRole.map((o) => o.ctc)),
      count: sameRole.length,
    };
    result.ctcMatch =
      offer.ctc >= result.ctcBaseline.min &&
      offer.ctc <= result.ctcBaseline.max;
    result.signals.push(
      result.ctcMatch
        ? `CTC ${inr(offer.ctc)} is within the company's ${offer.role} range (${inr(result.ctcBaseline.min)}–${inr(result.ctcBaseline.max)}).`
        : `CTC ${inr(offer.ctc)} is outside the company's ${offer.role} range (${inr(result.ctcBaseline.min)}–${inr(result.ctcBaseline.max)}).`,
    );
  } else {
    result.signals.push(
      `No earlier "${offer.role}" offer from ${companyName} to compare against — no CTC baseline yet.`,
    );
  }
  if (!result.orgFound || !result.orgApproved) result.verdict = "mismatch";
  else if (result.ctcMatch === false) result.verdict = "mismatch";
  else if (result.roleMatch && result.ctcMatch) result.verdict = "match";
  else if (result.ctcBaseline === null) result.verdict = "no-baseline";
  else result.verdict = "partial";
  return result;
}

export type SubmittedFigures = {
  reference: string;
  digest?: string | null;
  ctc?: number | null;
  role?: string | null;
};

/**
 * Compare a candidate-submitted copy (reference/digest plus extracted
 * figures) against the issued record for that reference. Every supplied
 * field is checked; a field that was not supplied is reported as not
 * compared, never as a match.
 */
export function compareSubmissionToGroundTruth(
  submitted: SubmittedFigures,
  issued: IssuedOffer | undefined,
  org: Organization | undefined,
): GroundTruthResult {
  const result = emptyResult();
  result.orgFound = Boolean(org);
  result.orgApproved = org?.approved === true;
  const companyName = org?.name ?? issued?.issuerId ?? "the company";
  if (!issued) {
    result.referenceMatch = false;
    result.signals.push(
      `Reference ${submitted.reference} was not found in ${companyName}'s issued records.`,
    );
    result.verdict = "mismatch";
    return result;
  }
  result.referenceMatch = true;
  result.signals.push(
    `Reference ${submitted.reference} matches an offer issued by ${companyName}.`,
  );
  if (!result.orgFound) {
    result.signals.push("Issuer organization record not found.");
  } else if (!result.orgApproved) {
    result.signals.push(`${companyName} is not an approved organization.`);
  }
  if (submitted.digest) {
    result.digestMatch =
      submitted.digest.toLowerCase() === issued.digest.toLowerCase();
    result.signals.push(
      result.digestMatch
        ? "Document digest matches the issued record."
        : "Document digest differs from the issued record.",
    );
  }
  if (submitted.role) {
    result.roleMatch = submitted.role === issued.role;
    result.signals.push(
      result.roleMatch
        ? `Role "${submitted.role}" matches the issued record.`
        : `Role "${submitted.role}" differs from the issued role "${issued.role}".`,
    );
  }
  if (submitted.ctc !== undefined && submitted.ctc !== null) {
    result.ctcMatch = submitted.ctc === issued.ctc;
    result.signals.push(
      result.ctcMatch
        ? `CTC ${inr(submitted.ctc)} matches the issued record.`
        : `CTC ${inr(submitted.ctc)} differs from the issued ${inr(issued.ctc)}.`,
    );
  }
  const compared = [
    result.digestMatch,
    result.roleMatch,
    result.ctcMatch,
  ].filter((v) => v !== null);
  if (!result.orgFound || !result.orgApproved) result.verdict = "mismatch";
  else if (compared.some((v) => v === false)) result.verdict = "mismatch";
  else if (
    compared.length > 0 &&
    compared.every((v) => v === true) &&
    result.roleMatch !== null &&
    result.ctcMatch !== null
  ) {
    result.verdict = "match";
  } else {
    result.verdict = "partial";
  }
  return result;
}
