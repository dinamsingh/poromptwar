import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { SubjectType } from "@/lib/types";
import { CaseCard } from "./CaseCard";
import { TransparencyPanel } from "./TransparencyPanel";
import { SubmissionReviewCard } from "./reviewer/SubmissionReviewCard";
import { OrgApprovalQueue } from "./reviewer/OrgApprovalQueue";
import type { ActFn, View } from "./view-types";

export function ReviewerPortal({
  data,
  busy,
  reasons,
  setReasons,
  act,
}: {
  data: View;
  busy: boolean;
  reasons: Record<string, string>;
  setReasons: (next: Record<string, string>) => void;
  act: ActFn;
}) {
  const [subjectType, setSubjectType] = useState<SubjectType>("candidate");
  const [subject, setSubject] = useState("asha");
  const [reportText, setReportText] = useState("");
  const [emlText, setEmlText] = useState("");

  const offers = data.offers?.length
    ? data.offers
    : data.offer
      ? [{ ...data.offer, issuerName: "Neem Labs" }]
      : [];

  return (
    <>
      <div className="reviewintro">
        <span className="pill green">
          <ShieldCheck size={13} aria-hidden="true" /> Assigned synthetic
          workspace
        </span>
        <p>
          Changed bytes are a review signal, never an automatic fraud verdict.
          The issuer master remains unchanged.
        </p>
      </div>

      {!data.submissions?.length ? (
        <section className="panel empty">
          No submissions yet. Switch to Candidate and upload both sample PDFs.
        </section>
      ) : (
        data.submissions.map((sub) => (
          <SubmissionReviewCard
            key={sub.id}
            sub={sub}
            matchedOffer={
              offers.find((o) => o.reference === sub.reference) || data.offer
            }
            aiConfigured={data.aiConfigured}
            alreadyReported={Boolean(
              data.cases?.some((c) => c.submissionId === sub.id),
            )}
            busy={busy}
            reason={reasons[sub.id] || ""}
            onReasonChange={(val) => setReasons({ ...reasons, [sub.id]: val })}
            act={act}
          />
        ))
      )}

      <OrgApprovalQueue
        organizations={data.organizations || []}
        busy={busy}
        act={act}
      />

      <section className="panel">
        <div className="section-heading">
          <h2>Open investigation (Candidate / Recruiter / Company)</h2>
          <span className="pill">Multi-subject governance</span>
        </div>
        <div className="consentform">
          <div>
            <label htmlFor="rev-subj-type">Subject type</label>
            <select
              id="rev-subj-type"
              value={subjectType}
              onChange={(e) => {
                const next = e.target.value as SubjectType;
                setSubjectType(next);
                setSubject(
                  next === "candidate"
                    ? "asha"
                    : next === "recruiter"
                      ? "recruiter"
                      : "neem",
                );
              }}
            >
              <option value="candidate">Candidate</option>
              <option value="recruiter">Recruiter</option>
              <option value="company">Company</option>
            </select>
          </div>
          <div>
            <label htmlFor="rev-subj-id">Target subject</label>
            <select
              id="rev-subj-id"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            >
              {subjectType === "candidate" ? (
                <option value="asha">Asha (candidate)</option>
              ) : subjectType === "recruiter" ? (
                <>
                  <option value="recruiter">Kite Works (recruiter)</option>
                  <option value="other-recruiter">Other recruiter</option>
                </>
              ) : (
                (data.organizations || []).map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.id})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>
        <label htmlFor="rev-report-evidence">Investigation evidence</label>
        <textarea
          id="rev-report-evidence"
          value={reportText}
          onChange={(e) => setReportText(e.target.value)}
          placeholder="Describe verified evidence of tampering or misleading terms (12+ characters)"
        />
        <div className="field-gap">
          <label htmlFor="rev-report-eml">
            Optional .eml email headers (SPF/DKIM/DMARC check)
          </label>
          <textarea
            id="rev-report-eml"
            value={emlText}
            onChange={(e) => setEmlText(e.target.value)}
            placeholder="Paste From / Return-Path / Authentication-Results headers (optional)"
          />
        </div>
        <div className="actions btn-gap">
          <button
            className="secondary"
            disabled={busy || reportText.trim().length < 12}
            onClick={async () => {
              const res = await act(
                {
                  action: "report",
                  id: null,
                  evidence: reportText,
                  subjectType,
                  subject,
                  ...(emlText.trim() ? { emlText } : {}),
                },
                "Investigation opened.",
              );
              if (res) {
                setReportText("");
                setEmlText("");
              }
            }}
          >
            Open subject investigation
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="section-heading">
          <h2>Decisions & appeals</h2>
          <span className="pill">Private review queue</span>
        </div>
        <p>
          Confirmation requires evidence and a reason. A successful appeal lifts
          the restricted entry while keeping the history.
        </p>
        {data.cases?.length ? (
          data.cases.map((c) => (
            <CaseCard
              key={c.id}
              c={c}
              role="reviewer"
              busy={busy}
              reasonText={reasons[c.id] || ""}
              onReasonChange={(val) => setReasons({ ...reasons, [c.id]: val })}
              act={act}
            />
          ))
        ) : (
          <div className="empty small">
            No investigations. Reports do not automatically restrict anyone.
          </div>
        )}
      </section>

      <TransparencyPanel
        analytics={data.analytics}
        heading="Admin transparency & cohort analytics"
        subtitle="Aggregate verified offers by company and role for placement coordinators and admins."
      />
    </>
  );
}
