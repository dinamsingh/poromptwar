import { ScanLine } from "lucide-react";
import type { Submission } from "@/lib/types";
import { money, type ActFn, type EnrichedOffer } from "../view-types";

export function SubmissionReviewCard({
  sub,
  matchedOffer,
  aiConfigured,
  alreadyReported,
  busy,
  reason,
  onReasonChange,
  act,
}: {
  sub: Submission;
  matchedOffer?: EnrichedOffer | { ctc: number; issuerName?: string };
  aiConfigured: boolean;
  alreadyReported: boolean;
  busy: boolean;
  reason: string;
  onReasonChange: (value: string) => void;
  act: ActFn;
}) {
  const issuerCtc = matchedOffer?.ctc || 0;
  const shortReason = reason.trim().length > 0 && reason.trim().length < 12;

  return (
    <section className="panel reviewcard" key={sub.id}>
      <div className="section-heading">
        <div>
          <h2>{sub.file}</h2>
          <p>
            {matchedOffer
              ? `${matchedOffer.issuerName || "Neem Labs"} · ${sub.reference} · Asha (demo)`
              : `Unknown reference ${sub.reference} · No matching issuer master`}
          </p>
        </div>
        <span
          className={`pill ${sub.verification === "Verified" ? "green" : "amber"}`}
        >
          {sub.verification}
        </span>
      </div>
      <div className="comparison">
        <div>
          <span>ISSUER RECORD · VERIFIED SOURCE</span>
          <strong>{matchedOffer ? money(issuerCtc) : "No master"}</strong>
          <small>INR / year · original bytes retained</small>
        </div>
        <div>
          <span>SUBMITTED DOCUMENT · PROPOSED VALUE</span>
          <strong>
            {sub.evidence?.ctc != null
              ? money(sub.evidence.ctc)
              : "Awaiting extraction"}
          </strong>
          <small>
            {sub.evidence?.source ||
              "Extract the actual PDF compensation lines"}
          </small>
        </div>
        <div className="difference">
          <span>CALCULATED DIFFERENCE</span>
          <strong>
            {sub.evidence?.ctc != null && matchedOffer
              ? money(sub.evidence.ctc - issuerCtc)
              : "—"}
          </strong>
          <small>Computed in code; no automatic sanction</small>
        </div>
      </div>
      {sub.forensics && sub.forensics.signals.length > 0 && (
        <div className="forensic-badges">
          {sub.forensics.signals.map((sig, i) => (
            <span
              key={i}
              className={`pill ${sig.severity === "high" || sig.severity === "medium" ? "amber" : ""}`}
            >
              {sig.code}: {sig.message}
            </span>
          ))}
        </div>
      )}
      {sub.evidence && (
        <div className="evidence">
          <span className="pill">{sub.evidence.source}</span>
          {sub.evidence.quotes.map((q, i) => (
            <blockquote key={i}>“{q}”</blockquote>
          ))}
          <p>{sub.evidence.note}</p>
        </div>
      )}
      <div className="manualdecision">
        <label htmlFor={`review-${sub.id}`}>Human review reason</label>
        <textarea
          id={`review-${sub.id}`}
          aria-invalid={shortReason}
          aria-describedby={`review-hint-${sub.id}`}
          value={reason}
          onChange={(e) => onReasonChange(e.target.value)}
          placeholder="Record your assessment before approving or rejecting this submission."
        />
        <span
          id={`review-hint-${sub.id}`}
          className={shortReason ? "field-error" : "field-hint"}
        >
          {shortReason
            ? "Provide at least 12 characters explaining the decision."
            : "Required for human verification or rejection."}
        </span>
        <div className="actions">
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              void act(
                {
                  action: "review",
                  id: sub.id,
                  status: "Rejected",
                  reason,
                },
                "Submission rejected. Issuer master and prior receipts are preserved.",
              )
            }
          >
            Reject submission
          </button>
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              void act(
                {
                  action: "review",
                  id: sub.id,
                  status: "Verified",
                  reason,
                },
                "Human verification recorded; compensation still comes from issuer master.",
              )
            }
          >
            Verify after human review
          </button>
        </div>
      </div>
      <div className="actions">
        <button
          disabled={busy}
          onClick={() =>
            void act(
              { action: "extract", id: sub.id },
              "Evidence saved. Review the provenance and exact quotes.",
            )
          }
        >
          <ScanLine size={16} aria-hidden="true" />
          {aiConfigured
            ? "Extract with live AI"
            : "Extract text for manual review"}
        </button>
        <button
          className="secondary"
          disabled={busy || alreadyReported}
          onClick={() =>
            void act(
              {
                action: "report",
                id: sub.id,
                evidence:
                  "Private evidence: compare the submitted compensation lines against the bound issuer master PDF. A discrepancy requires investigation.",
                subjectType: "candidate",
                subject: "asha",
              },
              "Investigation opened. No restriction is activated.",
            )
          }
        >
          Open investigation
        </button>
      </div>
    </section>
  );
}
