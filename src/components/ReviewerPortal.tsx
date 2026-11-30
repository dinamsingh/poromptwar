import { useState } from "react";
import { Building2, ScanLine, ShieldCheck } from "lucide-react";
import type { SubjectType } from "@/lib/types";
import { CaseCard } from "./CaseCard";
import { TransparencyPanel } from "./TransparencyPanel";
import { money, type ActFn, type View } from "./view-types";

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
  const [orgReasons, setOrgReasons] = useState<Record<string, string>>({});

  const offers = data.offers?.length
    ? data.offers
    : data.offer
      ? [{ ...data.offer, issuerName: "Neem Labs" }]
      : [];

  return (
    <>
      <div className="reviewintro">
        <span className="pill green">
          <ShieldCheck size={13} /> Assigned synthetic workspace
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
        data.submissions.map((sub) => {
          const matchedOffer =
            offers.find((o) => o.reference === sub.reference) || data.offer;
          const issuerCtc = matchedOffer?.ctc || 0;
          return (
            <section className="panel reviewcard" key={sub.id}>
              <div className="section-heading">
                <div>
                  <h2>{sub.file}</h2>
                  <p>
                    {matchedOffer
                      ? `${"issuerName" in matchedOffer ? matchedOffer.issuerName : "Neem Labs"} · ${sub.reference} · Asha (demo)`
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
                  <strong>
                    {matchedOffer ? money(issuerCtc) : "No master"}
                  </strong>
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
                  value={reasons[sub.id] || ""}
                  onChange={(e) =>
                    setReasons({ ...reasons, [sub.id]: e.target.value })
                  }
                  placeholder="Record your assessment before approving or rejecting this submission."
                />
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
                          reason: reasons[sub.id] || "",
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
                          reason: reasons[sub.id] || "",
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
                  <ScanLine size={16} />
                  {data.aiConfigured
                    ? "Extract with live AI"
                    : "Extract text for manual review"}
                </button>
                <button
                  className="secondary"
                  disabled={
                    busy || data.cases?.some((c) => c.submissionId === sub.id)
                  }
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
        })
      )}

      <section className="panel">
        <div className="section-heading">
          <h2>
            <Building2 size={18} /> Organization verification queue
          </h2>
          <span className="pill">Admin approval</span>
        </div>
        <p className="muted">
          Only verified organizations can issue official offers. Record a reason
          when approving or rejecting.
        </p>
        {(data.organizations || []).map((org) => (
          <article className="orgcard" key={org.id}>
            <div className="spread">
              <strong>
                {org.name} ({org.domain})
              </strong>
              <span className={`pill ${org.approved ? "green" : "amber"}`}>
                {org.approved
                  ? "Approved"
                  : org.rejected
                    ? "Rejected"
                    : "Pending"}
              </span>
            </div>
            <p>{org.evidenceNote}</p>
            {org.reviewReason && (
              <blockquote>Admin note: {org.reviewReason}</blockquote>
            )}
            {!org.approved && (
              <>
                <label htmlFor={`org-reason-${org.id}`}>
                  Admin verification reason
                </label>
                <textarea
                  id={`org-reason-${org.id}`}
                  value={orgReasons[org.id] || ""}
                  onChange={(e) =>
                    setOrgReasons({ ...orgReasons, [org.id]: e.target.value })
                  }
                  placeholder="Verify domain TXT / corporate proof (12+ characters)"
                />
                <div className="actions">
                  <button
                    disabled={busy}
                    onClick={() =>
                      void act(
                        {
                          action: "reviewOrg",
                          orgId: org.id,
                          approve: true,
                          reason: orgReasons[org.id] || "",
                        },
                        `${org.name} approved for official issuance.`,
                      )
                    }
                  >
                    Approve organization
                  </button>
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={() =>
                      void act(
                        {
                          action: "reviewOrg",
                          orgId: org.id,
                          approve: false,
                          reason: orgReasons[org.id] || "",
                        },
                        `${org.name} rejected.`,
                      )
                    }
                  >
                    Reject
                  </button>
                </div>
              </>
            )}
          </article>
        ))}
      </section>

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
        <div className="actions" style={{ marginTop: 12 }}>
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
                },
                "Investigation opened.",
              );
              if (res) setReportText("");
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
