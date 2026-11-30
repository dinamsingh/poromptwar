import type { GroundTruthResult } from "./ground-truth";
import type { ForensicSignal } from "./scam-rules";

/**
 * Deterministic verdict engine. A pure function: the same input signals
 * always produce the same verdict. It decides NOTHING and blocks NOTHING —
 * every verdict is advisory only; a human reviewer makes the decision.
 *
 * Input contract: pass only the signals that were actually computed for
 * this check. A field left null means "not part of this check", never "it
 * failed". In particular, pass `ocr` only when document text depended on
 * OCR, and `dns` only when a domain check was part of the verification;
 * the POST /api/verify scanner passes neither (it scans text, not a
 * document or a domain), so they stay neutral there.
 */
export type Verdict = "VERIFIED" | "MISMATCH" | "SUSPICIOUS" | "UNVERIFIABLE";

export type VerdictInput = {
  /** Fixed + variable arithmetic and words-vs-numbers consistency. */
  ctcMath?: {
    sumMatches: boolean | null;
    wordsMatch?: boolean | null;
  } | null;
  /** Advisory scam/forensic signals, with severities. */
  signals?: readonly ForensicSignal[] | null;
  /** Field-by-field compare against the issued record, if one was found. */
  groundTruth?: GroundTruthResult | null;
  /** Organization domain TXT check, when one was run. */
  dns?: { checked: boolean; markerFound: boolean } | null;
  /** OCR status, only when document text depended on OCR. */
  ocr?: { status: "configured" | "not-configured" | "used" | "failed" } | null;
  /** PDF forensics flags, when a document was analyzed. */
  forensics?: { hasActiveContent?: boolean; nearDuplicate?: boolean } | null;
};

export type VerdictResult = {
  verdict: Verdict;
  reasons: string[];
  advisoryOnly: true;
};

function push(reasons: string[], reason: string): void {
  if (!reasons.includes(reason)) reasons.push(reason);
}

export function determineVerdict(input: VerdictInput): VerdictResult {
  const reasons: string[] = [];
  const gt = input.groundTruth ?? null;
  const signals = input.signals ?? [];
  const highSignals = signals.filter((s) => s.severity === "high");
  const mediumSignals = signals.filter((s) => s.severity === "medium");
  const ctc = input.ctcMath ?? null;

  // 1. Hard contradictions: the record or the arithmetic disagrees.
  let mismatch = false;
  if (gt?.verdict === "mismatch") {
    mismatch = true;
    push(reasons, "The submitted details do not match the issued record.");
  }
  const comparedFalse =
    gt &&
    [gt.referenceMatch, gt.digestMatch, gt.roleMatch, gt.ctcMatch].some(
      (v) => v === false,
    );
  if (comparedFalse) {
    mismatch = true;
    if (gt.referenceMatch === false)
      push(reasons, "The reference was not found in the issuer's records.");
    if (gt.digestMatch === false)
      push(reasons, "The document digest differs from the issued record.");
    if (gt.roleMatch === false)
      push(reasons, "The role differs from the issued record.");
    if (gt.ctcMatch === false)
      push(reasons, "The CTC differs from the issued record.");
  }
  if (ctc?.sumMatches === false) {
    mismatch = true;
    push(reasons, "Fixed + variable pay does not add up to the stated CTC.");
  }
  if (ctc?.wordsMatch === false) {
    mismatch = true;
    push(reasons, "The amount written in words does not match the stated CTC.");
  }
  if (mismatch) {
    return { verdict: "MISMATCH", reasons, advisoryOnly: true };
  }

  // 2. Scam / tamper indicators: strong signals, never a match on their own.
  let suspicious = false;
  if (highSignals.length > 0) {
    suspicious = true;
    for (const s of highSignals) push(reasons, `Advisory signal: ${s.message}`);
  }
  if (mediumSignals.length >= 2) {
    suspicious = true;
    for (const s of mediumSignals)
      push(reasons, `Advisory signal: ${s.message}`);
  }
  if (input.forensics?.hasActiveContent) {
    suspicious = true;
    push(
      reasons,
      "The document contains active content markers (script or launch action).",
    );
  }
  if (input.forensics?.nearDuplicate) {
    suspicious = true;
    push(reasons, "The document text closely overlaps an earlier submission.");
  }
  if (suspicious) {
    return { verdict: "SUSPICIOUS", reasons, advisoryOnly: true };
  }

  // 3. Verified: the record matches, the arithmetic holds, and no
  // medium-or-higher signal, tamper flag, failed DNS check, or missing
  // OCR stands in the way. Low/info signals are noted, not blocking.
  const dnsBlocks =
    input.dns !== undefined && input.dns !== null && !input.dns.markerFound;
  const ocrBlocks =
    input.ocr !== undefined &&
    input.ocr !== null &&
    (input.ocr.status === "not-configured" || input.ocr.status === "failed");
  if (
    gt?.verdict === "match" &&
    mediumSignals.length === 0 &&
    !dnsBlocks &&
    !ocrBlocks
  ) {
    push(reasons, "Reference, role and CTC match the issued record.");
    if (ctc?.sumMatches === true)
      push(reasons, "Fixed + variable pay adds up to the stated CTC.");
    for (const s of signals.filter(
      (x) => x.severity === "low" || x.severity === "info",
    )) {
      push(reasons, `Advisory signal: ${s.message}`);
    }
    return { verdict: "VERIFIED", reasons, advisoryOnly: true };
  }

  // 4. Everything else is unverifiable: say what is missing.
  if (!gt) {
    push(reasons, "No issued record was checked (no reference was supplied).");
  } else if (gt.verdict === "no-baseline") {
    push(
      reasons,
      "No earlier offer from this company exists to compare against.",
    );
  } else if (gt.verdict === "partial") {
    push(
      reasons,
      "Only some fields could be compared against the issued record.",
    );
  }
  if (ctc?.sumMatches === null && gt?.verdict !== "match") {
    push(
      reasons,
      "Compensation arithmetic could not be checked (figures incomplete).",
    );
  }
  if (mediumSignals.length === 1) {
    push(reasons, `Advisory signal: ${mediumSignals[0].message}`);
  }
  for (const s of signals.filter(
    (x) => x.severity === "low" || x.severity === "info",
  )) {
    push(reasons, `Advisory signal: ${s.message}`);
  }
  if (input.dns !== undefined && input.dns !== null) {
    if (!input.dns.checked) {
      push(
        reasons,
        "The DNS lookup did not complete; domain control is unchecked.",
      );
    } else if (!input.dns.markerFound) {
      push(
        reasons,
        "The organization domain publishes no verification TXT marker.",
      );
    }
  }
  if (input.ocr !== undefined && input.ocr !== null) {
    if (input.ocr.status === "not-configured") {
      push(
        reasons,
        "OCR is not configured, so scanned document text could not be read.",
      );
    } else if (input.ocr.status === "failed") {
      push(reasons, "OCR failed, so scanned document text could not be read.");
    }
  }
  return { verdict: "UNVERIFIABLE", reasons, advisoryOnly: true };
}
