import {
  ArrowRight,
  LockKeyhole,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { CaseCard } from "./CaseCard";
import { FraudReportForm } from "./FraudReportForm";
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
  const holding = data.holdingSummary;

  return (
    <>
      {data.restricted && (
        <section className="panel" role="alert">
          <div className="spread">
            <strong>
              <ShieldAlert size={16} aria-hidden="true" /> Recruiter account
              restricted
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
            <Users size={20} aria-hidden="true" />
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
            className="btn-gap"
            disabled={busy || !code}
            onClick={() =>
              void act(
                { action: "request", code },
                "Request received. Consent required.",
              )
            }
          >
            Request access <ArrowRight size={15} aria-hidden="true" />
          </button>
          <p className="muted">{data.requestStatus}</p>

          {holding && (
            <div className="holding-box">
              <div className="spread">
                <strong>
                  <ShieldCheck size={14} aria-hidden="true" /> Multi-offer
                  holding check
                </strong>
                <span
                  className={`pill ${holding.holdsActiveOffer ? "green" : "amber"}`}
                >
                  {holding.status}
                </span>
              </div>
              <p className="small-note muted">
                {holding.holdsActiveOffer
                  ? `Candidate consented: holds ${holding.verifiedCount} active verified offer(s).`
                  : holding.status === "No current offer"
                    ? "Authorized check: no active verified offer."
                    : "Consent required before confirming whether candidate holds another offer."}
              </p>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="section-heading">
            <h2>Recruiter disclosure</h2>
            <LockKeyhole size={20} aria-hidden="true" />
          </div>
          <p>
            Every read checks the named recipient, permitted fields and current
            expiry.
          </p>
          <button
            disabled={busy}
            onClick={() => void act({ action: "disclosure" })}
          >
            <RefreshCw size={15} aria-hidden="true" />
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
              <LockKeyhole size={27} aria-hidden="true" />
              <span>Consent required</span>
            </div>
          )}
        </section>
      </div>

      <FraudReportForm
        idPrefix="rec-report"
        title="Report suspected fraud"
        badge="No PDF leakage"
        description="Recruiters can report a candidate or company using interaction evidence without accessing private candidate PDFs."
        options={[
          { value: "candidate", label: "Candidate (asha)", subject: "asha" },
          { value: "company", label: "Company (neem)", subject: "neem" },
        ]}
        defaultSubjectType="candidate"
        placeholder="Describe conflicting verbal/written salary claims (12+ characters)"
        successMessage="Fraud report submitted for reviewer investigation."
        busy={busy}
        act={act}
      />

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
