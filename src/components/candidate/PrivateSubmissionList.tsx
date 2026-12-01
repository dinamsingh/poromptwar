import type { Evidence } from "@/lib/types";

export type PrivateSubmission = {
  id: string;
  reference: string;
  verification: string;
  reason?: string;
  evidence?: Evidence | null;
};

const inr = (value: number | null) =>
  value === null
    ? "Unknown"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }).format(value);

export function PrivateSubmissionList({
  submissions,
}: {
  submissions: PrivateSubmission[];
}) {
  return (
    <section aria-label="Saved private submissions">
      <h3>Saved submissions</h3>
      {!submissions.length && (
        <p>No saved submissions are visible to this account.</p>
      )}
      {submissions.map((sub) => {
        const evidence = sub.evidence;
        const complete =
          evidence &&
          [evidence.ctc, evidence.fixed, evidence.variable].every(
            (n) => typeof n === "number",
          );
        const difference = complete
          ? evidence.ctc! - evidence.fixed! - evidence.variable!
          : null;
        return (
          <article className="holding-box" key={sub.id}>
            <h4>
              {sub.reference} · {sub.verification}
            </h4>
            <p className="small-note">
              Receipt: <code>{sub.id}</code>
            </p>
            {sub.reason && <p>{sub.reason}</p>}
            {evidence && (
              <>
                <p>Extraction: {evidence.source}. Annual INR figures:</p>
                <dl>
                  <dt>Stated CTC</dt>
                  <dd>{inr(evidence.ctc)}</dd>
                  <dt>Fixed pay</dt>
                  <dd>{inr(evidence.fixed)}</dd>
                  <dt>Recurring variable pay</dt>
                  <dd>{inr(evidence.variable)}</dd>
                </dl>
                <p>
                  {difference === null
                    ? "Arithmetic unchecked: some supported figures are missing."
                    : difference === 0
                      ? "Fixed + recurring variable pay equals the stated CTC."
                      : `CTC minus fixed and recurring variable pay: ${inr(difference)}. Ask the issuer to explain other components; this alone is not proof of fraud.`}
                </p>
                <p>{evidence.note}</p>
                <details>
                  <summary>Source quotes for review</summary>
                  {evidence.quotes.map((quote, i) => (
                    <blockquote key={i}>{quote}</blockquote>
                  ))}
                </details>
                <p className="small-note">
                  Extraction is advisory. A model response does not verify the
                  issuer or change this submission status.
                </p>
              </>
            )}
          </article>
        );
      })}
    </section>
  );
}
