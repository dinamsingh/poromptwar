import type { Case, Role } from "@/lib/types";
import type { ActFn } from "./view-types";

export function CaseCard({
  c,
  role,
  busy,
  reasonText,
  onReasonChange,
  act,
}: {
  c: Case;
  role: Role;
  busy: boolean;
  reasonText: string;
  onReasonChange: (value: string) => void;
  act: ActFn;
}) {
  const canAppeal =
    c.status === "Confirmed" &&
    ((role === "candidate" &&
      c.subjectType === "candidate" &&
      c.subject === "asha") ||
      (["recruiter", "other-recruiter"].includes(role) &&
        c.subjectType === "recruiter" &&
        c.subject === role) ||
      (role === "issuer" && c.subjectType === "company"));

  const canReview =
    role === "reviewer" && ["Investigating", "Appealed"].includes(c.status);
  const shortReason =
    reasonText.trim().length > 0 && reasonText.trim().length < 12;

  return (
    <article className="case">
      <div className="spread">
        <strong>Investigation · {c.id.slice(0, 8)}</strong>
        <span className="pill amber">{c.status}</span>
      </div>
      <p>
        Subject: {c.subjectType} / {c.subject}
        {c.filedByRole ? ` · Reported by ${c.filedByRole}` : ""}
      </p>
      <p>{c.evidence}</p>
      {c.emlSummary && (
        <div className="forensic-badges">
          <span className="pill">
            From: {c.emlSummary.fromDomain || "unknown"}
          </span>
          <span className="pill">SPF: {c.emlSummary.spf}</span>
          <span className="pill">DKIM: {c.emlSummary.dkim}</span>
          <span className="pill">DMARC: {c.emlSummary.dmarc}</span>
          {c.emlSummary.anomalies.map((a, idx) => (
            <span className="pill amber" key={idx}>
              {a}
            </span>
          ))}
        </div>
      )}
      {c.reason && <blockquote>Decision reason: {c.reason}</blockquote>}
      {c.appeal && <p>Appeal: {c.appeal}</p>}
      <ol className="casehistory">
        {c.history.map((h, i) => (
          <li key={i}>
            {h.action} · {h.reason}
          </li>
        ))}
      </ol>
      {(canReview || canAppeal) && (
        <>
          <label htmlFor={`case-${c.id}`}>
            Reason / supporting explanation
          </label>
          <textarea
            id={`case-${c.id}`}
            aria-invalid={shortReason}
            aria-describedby={`case-hint-${c.id}`}
            value={reasonText}
            onChange={(e) => onReasonChange(e.target.value)}
            placeholder="Explain the evidence and your reason (12+ characters)"
          />
          <span
            id={`case-hint-${c.id}`}
            className={shortReason ? "field-error" : "field-hint"}
          >
            {shortReason
              ? "Enter at least 12 characters before submitting."
              : "Recorded permanently in the case decision history."}
          </span>
          <div className="actions">
            {canAppeal ? (
              <button
                disabled={busy}
                onClick={() =>
                  void act(
                    { action: "appeal", id: c.id, reason: reasonText },
                    "Appeal recorded. Restriction remains until review.",
                  )
                }
              >
                Submit appeal
              </button>
            ) : (
              (c.status === "Appealed"
                ? ["Overturned", "Upheld"]
                : ["Dismissed", "Confirmed"]
              ).map((decision) => (
                <button
                  className={decision === "Confirmed" ? "danger" : "secondary"}
                  disabled={busy}
                  key={decision}
                  onClick={() =>
                    void act(
                      {
                        action: "decide",
                        id: c.id,
                        decision,
                        reason: reasonText,
                      },
                      "Decision recorded with history.",
                    )
                  }
                >
                  {decision === "Overturned"
                    ? "Allow appeal & lift restriction"
                    : decision === "Confirmed"
                      ? "Confirm fraud"
                      : decision}
                </button>
              ))
            )}
          </div>
        </>
      )}
    </article>
  );
}
