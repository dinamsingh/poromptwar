import { useState } from "react";
import {
  ArrowRight,
  Check,
  Download,
  FileCheck2,
  LockKeyhole,
  ScanLine,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react";
import type { Field } from "@/lib/types";
import { CaseCard } from "./CaseCard";
import { TransparencyPanel } from "./TransparencyPanel";
import { money, type ActFn, type View } from "./view-types";

export function CandidatePortal({
  data,
  busy,
  now,
  reasons,
  setReasons,
  act,
  uploadFile,
  sample,
}: {
  data: View;
  busy: boolean;
  now: number;
  reasons: Record<string, string>;
  setReasons: (next: Record<string, string>) => void;
  act: ActFn;
  uploadFile: (file: File, reference: string) => Promise<void>;
  sample: (file: string, reference: string) => Promise<void>;
}) {
  const offers = data.offers?.length
    ? data.offers
    : data.offer
      ? [{ ...data.offer, issuerName: "Neem Labs" }]
      : [];
  const [selectedRef, setSelectedRef] = useState(
    offers[0]?.reference || "OT-DEMO-1042",
  );
  const [selectedOfferId, setSelectedOfferId] = useState(offers[0]?.id || "");
  const [recipient, setRecipient] = useState("recruiter");
  const [fields, setFields] = useState<Field[]>(["ctc"]);
  const [minutes, setMinutes] = useState(60);
  const [reportSubjectType, setReportSubjectType] = useState<
    "recruiter" | "company"
  >("recruiter");
  const [reportEvidence, setReportEvidence] = useState("");

  const activeRef = offers.some((o) => o.reference === selectedRef)
    ? selectedRef
    : offers[0]?.reference || "OT-DEMO-1042";
  const activeOfferId = offers.some((o) => o.id === selectedOfferId)
    ? selectedOfferId
    : offers[0]?.id || "";
  const activeOfferObj =
    offers.find((o) => o.id === activeOfferId) || offers[0];
  const verifiedForConsent = Boolean(
    activeOfferObj &&
    data.submissions?.some(
      (s) =>
        s.verification === "Verified" &&
        s.reference === activeOfferObj.reference,
    ),
  );
  const verifiedCount = offers.filter(
    (o) => o.verification === "Verified",
  ).length;

  return (
    <>
      <div className="metrics">
        <div>
          <span>VERIFIED OFFERS</span>
          <strong>
            {String(verifiedCount).padStart(2, "0")}
            <span className="metricnote">
              {verifiedCount > 0 ? "Issuer matched" : "Upload to verify"}
            </span>
          </strong>
        </div>
        <div>
          <span>ACTIVE CONSENTS</span>
          <strong>
            {String(
              data.grants?.filter(
                (g) => !g.revoked && Date.parse(g.expires) > now,
              ).length || 0,
            ).padStart(2, "0")}
            <span className="metricnote">You control access</span>
          </strong>
        </div>
        <div>
          <span>YOUR PRIVACY</span>
          <strong className="privacy">
            <LockKeyhole size={22} />
            Protected
            <span className="metricnote">Private by default</span>
          </strong>
        </div>
      </div>

      <div className="contentgrid">
        <section className="panel offerpanel">
          <div className="section-heading">
            <h2>Your offers</h2>
            <span className="muted">
              {String(offers.length).padStart(2, "0")} records
            </span>
          </div>
          {offers.map((offer) => {
            const isVerified = offer.verification === "Verified";
            return (
              <div className="offeritem" key={offer.id}>
                <div className="companyrow">
                  <span className="company-logo">
                    {offer.issuerName.slice(0, 1).toLowerCase()}
                    <span>↗</span>
                  </span>
                  <div>
                    <h3>
                      {offer.issuerName}{" "}
                      <span className="tinycheck">
                        <Check size={12} />
                      </span>
                    </h3>
                    <p>Approved fictional issuer</p>
                  </div>
                  <span className={`pill ${isVerified ? "green" : "amber"}`}>
                    {offer.verification}
                  </span>
                </div>
                <div className="jobrow">
                  <h3>{offer.role}</h3>
                  <span>Full-time · India</span>
                </div>
                <div className="salary">
                  <div>
                    <span>TOTAL ANNUAL CTC · ISSUER RECORD</span>
                    <strong>
                      {money(offer.ctc)}
                      <small> / year</small>
                    </strong>
                  </div>
                  <div className="salarybreak">
                    <span>
                      Fixed pay<strong>{money(offer.fixed)}</strong>
                    </span>
                    <span>
                      Variable pay<strong>{money(offer.variable)}</strong>
                    </span>
                  </div>
                </div>
                <div className="offermeta">
                  <span>
                    Offer reference<strong>{offer.reference}</strong>
                  </span>
                  <span>
                    Employment lifecycle<strong>{offer.lifecycle}</strong>
                  </span>
                </div>
                <div className="receiptfoot">
                  <ShieldCheck size={17} />
                  {isVerified
                    ? "Matched to the exact issuer-supplied bytes."
                    : "Issuer master is ready. Upload the original to create your verification receipt."}
                </div>
                {offer.lifecycle === "Offered" && (
                  <div className="actions">
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() =>
                        void act(
                          {
                            action: "lifecycle",
                            value: "Accepted",
                            offerId: offer.id,
                          },
                          "Offer accepted. Verification status is separate.",
                        )
                      }
                    >
                      Accept offer
                    </button>
                    <button
                      className="textbutton"
                      disabled={busy}
                      onClick={() =>
                        void act({
                          action: "lifecycle",
                          value: "Declined",
                          offerId: offer.id,
                        })
                      }
                    >
                      Decline
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <section className="panel uploadpanel">
          <span className="panelicon">
            <Upload size={20} />
          </span>
          <h2>Verify a document</h2>
          <p>
            Compare a submitted PDF with the official record saved by the
            approved issuer.
          </p>
          {offers.length > 1 && (
            <div style={{ marginBottom: 14 }}>
              <label htmlFor="upload-ref">Target offer reference</label>
              <select
                id="upload-ref"
                value={activeRef}
                onChange={(e) => setSelectedRef(e.target.value)}
              >
                {offers.map((o) => (
                  <option key={o.id} value={o.reference}>
                    {o.reference} · {o.role} ({o.issuerName})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="dropzone">
            <Upload size={24} />
            <label htmlFor="pdf">Choose a sample PDF to upload</label>
            <input
              id="pdf"
              type="file"
              accept="application/pdf,.pdf"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadFile(f, activeRef);
                e.target.value = "";
              }}
            />
            <small>PDF only · Up to 3 MiB · Bundled samples only</small>
          </div>
          <div className="samplebuttons">
            <button
              className="secondary"
              disabled={busy}
              onClick={() => void sample("issuer-original.pdf", activeRef)}
            >
              <FileCheck2 size={16} />
              Verify original
              <ArrowRight size={15} />
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => void sample("candidate-copy.pdf", activeRef)}
            >
              <ScanLine size={16} />
              Upload changed copy
              <ArrowRight size={15} />
            </button>
          </div>
          <div className="samplelinks">
            <a href="/samples/issuer-original.pdf" download>
              <Download size={12} /> Original
            </a>
            <a href="/samples/candidate-copy.pdf" download>
              <Download size={12} /> Changed copy
            </a>
          </div>
        </section>
      </div>

      {data.submissions && data.submissions.length > 0 && (
        <section className="panel receipts">
          <div className="section-heading">
            <h2>Verification receipts</h2>
            <span className="muted">Retries return the same receipt</span>
          </div>
          {data.submissions.map((sub) => (
            <div key={sub.id} className="submission">
              <div className="spread">
                <strong>
                  {sub.file} · {sub.reference}
                </strong>
                <span
                  className={`pill ${sub.verification === "Verified" ? "green" : "amber"}`}
                >
                  {sub.verification}
                </span>
              </div>
              <p>{sub.reason}</p>
              <code>
                Receipt {sub.id} · SHA-256 {sub.digest.slice(0, 18)}…
              </code>
              <a
                className="private-download"
                href={`/api/document/${sub.id}`}
                download
              >
                <Download size={12} />
                Download submitted PDF
              </a>
            </div>
          ))}
        </section>
      )}

      <section className="panel consentpanel">
        <div className="section-heading">
          <div>
            <h2>Share on your terms</h2>
            <p>
              Your request code:{" "}
              <strong className="requestcode">{data.requestCode}</strong>
            </p>
          </div>
          <LockKeyhole size={22} />
        </div>
        <p className="muted">
          Give this code to a recruiter. A request reveals no offer information
          before you approve it.
        </p>
        {!data.requests?.length ? (
          <div className="empty small">
            <Users size={23} />
            <strong>No requests yet</strong>
            <span>
              Switch to Recruiter, enter your code and request access.
            </span>
          </div>
        ) : (
          <>
            <div className="consentform">
              <div>
                <label htmlFor="recipient">Named recipient</label>
                <select
                  id="recipient"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                >
                  {data.requests.map((r) => (
                    <option value={r.recipient} key={r.id}>
                      {r.recipient === "recruiter"
                        ? "Kite Works recruiter"
                        : "Other recruiter"}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="expiry">Permission expires in</label>
                <select
                  id="expiry"
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                >
                  <option value={60}>1 hour</option>
                  <option value={1}>1 minute (expiry test)</option>
                  <option value={1440}>24 hours</option>
                </select>
              </div>
              {offers.length > 1 && (
                <div>
                  <label htmlFor="consent-offer">Offer to share</label>
                  <select
                    id="consent-offer"
                    value={activeOfferId}
                    onChange={(e) => setSelectedOfferId(e.target.value)}
                  >
                    {offers.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.reference} · {o.role}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <fieldset>
              <legend>Fields this recipient may see</legend>
              {(["existence", "ctc", "fixed", "variable"] as Field[]).map(
                (f) => (
                  <label className="checkbox" key={f}>
                    <input
                      type="checkbox"
                      checked={fields.includes(f)}
                      onChange={(e) =>
                        setFields(
                          e.target.checked
                            ? [...fields, f]
                            : fields.filter((x) => x !== f),
                        )
                      }
                    />
                    {
                      {
                        existence: "Current offer exists",
                        ctc: "Total annual CTC",
                        fixed: "Fixed pay",
                        variable: "Variable pay",
                      }[f]
                    }
                  </label>
                ),
              )}
            </fieldset>
            <p className="consentcopy">
              Only the selected fields go to this named recruiter for {minutes}{" "}
              minutes. The PDF is never included. Revocation stops future
              disclosures; it cannot erase information already seen.
            </p>
            <button
              disabled={busy || !verifiedForConsent || !fields.length}
              onClick={() =>
                void act(
                  {
                    action: "grant",
                    recipient,
                    fields,
                    minutes,
                    offerId: activeOfferId || undefined,
                  },
                  "Permission saved. Switch to Recruiter and read again.",
                )
              }
            >
              <Check size={16} />
              Grant selected access
            </button>
            {!verifiedForConsent && (
              <p className="muted">Verify the original first.</p>
            )}
          </>
        )}
        {data.grants?.map((g) => (
          <div className="grantrow" key={g.id}>
            <div>
              <strong>
                {g.recipient === "recruiter"
                  ? "Kite Works recruiter"
                  : "Other recruiter"}
              </strong>
              <p>
                {g.fields.join(", ")} · Expires{" "}
                {new Date(g.expires).toLocaleTimeString()}
              </p>
            </div>
            {g.revoked ? (
              <span className="pill">Revoked</span>
            ) : Date.parse(g.expires) < now ? (
              <span className="pill amber">Expired</span>
            ) : (
              <button
                className="danger"
                disabled={busy}
                onClick={() =>
                  void act(
                    { action: "revoke", id: g.id },
                    "Revoked. The next recruiter read requires consent.",
                  )
                }
              >
                Revoke access
              </button>
            )}
          </div>
        ))}
      </section>

      <TransparencyPanel
        analytics={data.analytics}
        comparison={data.comparison}
        heading="Verified compensation comparison"
        subtitle="Compare your verified offers against anonymized company & role cohorts."
      />

      <section className="panel">
        <div className="section-heading">
          <h2>Report misleading recruiter or company</h2>
          <span className="pill">Evidence-backed</span>
        </div>
        <p className="muted">
          Submit private evidence against a recruiter or company. No restriction
          takes effect until a human reviewer confirms it.
        </p>
        <div className="consentform">
          <div>
            <label htmlFor="cand-report-type">Subject type</label>
            <select
              id="cand-report-type"
              value={reportSubjectType}
              onChange={(e) =>
                setReportSubjectType(e.target.value as "recruiter" | "company")
              }
            >
              <option value="recruiter">Recruiter (Kite Works)</option>
              <option value="company">Company (Neem Labs)</option>
            </select>
          </div>
        </div>
        <label htmlFor="cand-report-evidence">Private evidence summary</label>
        <textarea
          id="cand-report-evidence"
          value={reportEvidence}
          onChange={(e) => setReportEvidence(e.target.value)}
          placeholder="Describe the misleading offer claim or unauthorized pressure (12+ characters)"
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
                  subject:
                    reportSubjectType === "recruiter" ? "recruiter" : "neem",
                },
                "Investigation opened for human review.",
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
              ? "A confirmed decision has an active restricted entry. You may appeal below."
              : "No active restriction."}
          </p>
          {data.cases?.map((c) => (
            <CaseCard
              key={c.id}
              c={c}
              role="candidate"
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
