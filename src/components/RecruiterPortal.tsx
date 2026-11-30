import { useState } from "react";
import {
  ArrowRight,
  LockKeyhole,
  RefreshCw,
  ShieldAlert,
  Users,
} from "lucide-react";
import { CaseCard } from "./CaseCard";
import { lpa, money, type ActFn, type View } from "./view-types";

export function RecruiterPortal({
  data,
  busy,
  code,
  setCode,
  result,
  reasons,
  setReasons,
  act,
}: {
  data: View;
  busy: boolean;
  code: string;
  setCode: (next: string) => void;
  result: Record<string, unknown> | null;
  reasons: Record<string, string>;
  setReasons: (next: Record<string, string>) => void;
  act: ActFn;
}) {
  const [reportSubjectType, setReportSubjectType] = useState<
    "candidate" | "company"
  >("candidate");
  const [reportEvidence, setReportEvidence] = useState("");

  return (
    <>
      {data.restricted && (
        <section className="panel" role="alert">
          <div className="spread">
            <strong>
              <ShieldAlert size={16} /> Recruiter account restricted
            </strong>
            <span className="pill amber">Restricted</span>
          </div>
          <p>
            A confirmed fraud case currently blocks access requests and offer
            reads for this recruiter. You may appeal below.
          </p>
        </section>
      )}

      <div className="contentgrid">
        <section className="panel">
          <span className="panelicon">
            <Users size={20} />
          </span>
          <h2>Request candidate permission</h2>
          <p>
            Use the code Asha gives you. The response does not confirm whether
            an offer exists.
          </p>
          <label htmlFor="request-code">Candidate-provided request code</label>
          <input
            id="request-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="ASHA-XXXXXXXX"
          />
          <button
            disabled={busy || !code}
            onClick={() =>
              void act(
                { action: "request", code },
                "Request received. Consent required.",
              )
            }
            style={{ marginTop: 16 }}
          >
            Request access <ArrowRight size={15} />
          </button>
          <p className="muted">{data.requestStatus}</p>
        </section>

        <section className="panel">
          <div className="section-heading">
            <h2>Recruiter disclosure</h2>
            <LockKeyhole size={20} />
          </div>
          <p>
            Every read checks the named recipient, permitted fields and current
            expiry.
          </p>
          <button
            disabled={busy}
            onClick={() => void act({ action: "disclosure" })}
          >
            <RefreshCw size={15} />
            Read / refresh offer
          </button>
          {result ? (
            <div className="disclosure">
              <span
                className={`pill ${result.status === "Consent active" ? "green" : "amber"}`}
              >
                {String(result.status)}
              </span>
              {result.ctc != null && (
                <div className="bigmoney">
                  ₹{lpa((result.ctc as { amount: number }).amount)}
                </div>
              )}
              {result.currentOffer === true && <p>Current offer exists</p>}
              {["fixed", "variable"].map((f) =>
                result[f] ? (
                  <p key={f}>
                    {f}: {money((result[f] as { amount: number }).amount)} /
                    year
                  </p>
                ) : null,
              )}
              <h3>Actual server response</h3>
              <pre>{JSON.stringify(result, null, 2)}</pre>
            </div>
          ) : (
            <div className="empty small">
              <LockKeyhole size={27} />
              <span>Consent required</span>
            </div>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="section-heading">
          <h2>Report suspected fraud</h2>
          <span className="pill">No PDF leakage</span>
        </div>
        <p className="muted">
          Recruiters can report a candidate or company using interaction
          evidence without accessing private candidate PDFs.
        </p>
        <div className="consentform">
          <div>
            <label htmlFor="rec-report-type">Subject type</label>
            <select
              id="rec-report-type"
              value={reportSubjectType}
              onChange={(e) =>
                setReportSubjectType(e.target.value as "candidate" | "company")
              }
            >
              <option value="candidate">Candidate (asha)</option>
              <option value="company">Company (neem)</option>
            </select>
          </div>
        </div>
        <label htmlFor="rec-report-evidence">Interaction evidence</label>
        <textarea
          id="rec-report-evidence"
          value={reportEvidence}
          onChange={(e) => setReportEvidence(e.target.value)}
          placeholder="Describe conflicting verbal/written salary claims (12+ characters)"
        />
        <div className="actions" style={{ marginTop: 12 }}>
          <button
            className="secondary"
            disabled={busy || reportEvidence.trim().length < 12}
            onClick={async () => {
              const res = await act(
                {
                  action: "report",
                  id: null,
                  evidence: reportEvidence,
                  subjectType: reportSubjectType,
                  subject: reportSubjectType === "candidate" ? "asha" : "neem",
                },
                "Fraud report submitted for reviewer investigation.",
              );
              if (res) setReportEvidence("");
            }}
          >
            Submit fraud report
          </button>
        </div>
      </section>

      {Boolean(data.cases?.length) && (
        <section className="panel">
          <h2>Decisions concerning you</h2>
          <p>
            {data.restricted
              ? "Your recruiter account is currently restricted. Appeal below with supporting context."
              : "Historical moderation decisions."}
          </p>
          {data.cases?.map((c) => (
            <CaseCard
              key={c.id}
              c={c}
              role={data.role}
              busy={busy}
              reasonText={reasons[c.id] || ""}
              onReasonChange={(val) => setReasons({ ...reasons, [c.id]: val })}
              act={act}
            />
          ))}
        </section>
      )}
    </>
  );
}
