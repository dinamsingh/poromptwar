import { useState } from "react";
import {
  Building2,
  Check,
  FilePlus2,
  LockKeyhole,
  ShieldAlert,
} from "lucide-react";
import { CaseCard } from "./CaseCard";
import { money, type ActFn, type View } from "./view-types";

export function IssuerPortal({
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
  const offers = data.offers?.length
    ? data.offers
    : data.offer
      ? [{ ...data.offer, issuerName: "Neem Labs" }]
      : [];
  const approvedOrgs = (data.organizations || []).filter((o) => o.approved);

  const [issuerId, setIssuerId] = useState(approvedOrgs[0]?.id || "neem");
  const [reference, setReference] = useState("OT-DEMO-2099");
  const [roleTitle, setRoleTitle] = useState("Backend Engineer");
  const [fixed, setFixed] = useState(1300000);
  const [variable, setVariable] = useState(200000);
  const [validDays, setValidDays] = useState(90);

  const [orgName, setOrgName] = useState("");
  const [orgDomain, setOrgDomain] = useState("");
  const [orgEvidence, setOrgEvidence] = useState("");

  const ctc = fixed + variable;

  return (
    <>
      {data.restricted && (
        <section className="panel" role="alert">
          <div className="spread">
            <strong>
              <ShieldAlert size={16} /> Company issuance restricted
            </strong>
            <span className="pill amber">Restricted</span>
          </div>
          <p>
            A confirmed fraud decision currently restricts new offer issuance
            for Neem Labs. Submit an appeal below with supporting evidence.
          </p>
        </section>
      )}

      <div className="metrics">
        <div>
          <span>ISSUED OFFERS</span>
          <strong>
            {String(offers.length).padStart(2, "0")}
            <span className="metricnote">Server-bound records</span>
          </strong>
        </div>
        <div>
          <span>VERIFIED ORGS</span>
          <strong>
            {String(approvedOrgs.length).padStart(2, "0")}
            <span className="metricnote">Admin approved</span>
          </strong>
        </div>
        <div>
          <span>ISSUER TRUST</span>
          <strong className="privacy">
            <LockKeyhole size={22} />
            {data.restricted ? "Restricted" : "Active"}
            <span className="metricnote">SHA-256 bound</span>
          </strong>
        </div>
      </div>

      <div className="contentgrid">
        <section className="panel offerpanel">
          <div className="section-heading">
            <h2>Issued offers</h2>
            <span className="muted">
              {String(offers.length).padStart(2, "0")} records
            </span>
          </div>
          {offers.map((offer) => (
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
                  <p>Official issuer record · {offer.reference}</p>
                </div>
                <span
                  className={`pill ${offer.verification === "Verified" ? "green" : "amber"}`}
                >
                  {offer.verification}
                </span>
              </div>
              <div className="jobrow">
                <h3>{offer.role}</h3>
                <span>Candidate: Asha (demo)</span>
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
              <div className="actions">
                {["Offered", "Accepted"].includes(offer.lifecycle) && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      void act({
                        action: "lifecycle",
                        value: "Withdrawn",
                        offerId: offer.id,
                      })
                    }
                  >
                    Withdraw offer
                  </button>
                )}
                {offer.lifecycle === "Accepted" && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      void act({
                        action: "lifecycle",
                        value: "Joined",
                        offerId: offer.id,
                      })
                    }
                  >
                    Mark joined
                  </button>
                )}
              </div>
            </div>
          ))}
        </section>

        <section className="panel">
          <span className="panelicon">
            <FilePlus2 size={20} />
          </span>
          <h2>Issue official offer</h2>
          <p>
            Create a unique server-persisted offer bound to approved issuer
            bytes so the candidate can verify it.
          </p>
          <div className="consentform">
            <div>
              <label htmlFor="issue-org">Approved issuer org</label>
              <select
                id="issue-org"
                value={issuerId}
                onChange={(e) => setIssuerId(e.target.value)}
              >
                {approvedOrgs.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="issue-ref">Unique offer reference</label>
              <input
                id="issue-ref"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="OT-DEMO-2099"
              />
            </div>
            <div>
              <label htmlFor="issue-role">Role title</label>
              <input
                id="issue-role"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="Backend Engineer"
              />
            </div>
            <div>
              <label htmlFor="issue-fixed">Fixed annual pay (INR)</label>
              <input
                id="issue-fixed"
                type="number"
                value={fixed}
                onChange={(e) => setFixed(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <label htmlFor="issue-var">Variable annual pay (INR)</label>
              <input
                id="issue-var"
                type="number"
                value={variable}
                onChange={(e) => setVariable(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <label htmlFor="issue-days">Validity (days)</label>
              <input
                id="issue-days"
                type="number"
                value={validDays}
                onChange={(e) => setValidDays(Number(e.target.value) || 90)}
              />
            </div>
          </div>
          <p className="muted" style={{ marginTop: 12 }}>
            Total Annual CTC: <strong>{money(ctc)}</strong> · Binds official
            master PDF SHA-256.
          </p>
          <button
            disabled={busy || data.restricted}
            onClick={() =>
              void act(
                {
                  action: "issueOffer",
                  issuerId,
                  reference,
                  role: roleTitle,
                  ctc,
                  fixed,
                  variable,
                  validDays,
                },
                "Official offer issued and bound to master digest.",
              )
            }
          >
            <FilePlus2 size={16} />
            Issue official offer
          </button>
        </section>
      </div>

      <section className="panel">
        <div className="section-heading">
          <h2>
            <Building2 size={18} /> Organization verification
          </h2>
          <span className="pill">HR / Company onboarding</span>
        </div>
        <div className="orglist">
          {(data.organizations || []).map((org) => (
            <div className="grantrow" key={org.id}>
              <div>
                <strong>
                  {org.name} ({org.domain})
                </strong>
                <p>{org.evidenceNote || "Corporate identity check"}</p>
              </div>
              <span className={`pill ${org.approved ? "green" : "amber"}`}>
                {org.approved
                  ? "Approved"
                  : org.rejected
                    ? "Rejected"
                    : "Pending review"}
              </span>
            </div>
          ))}
        </div>
        <div className="consentform" style={{ marginTop: 16 }}>
          <div>
            <label htmlFor="org-name">Organization name</label>
            <input
              id="org-name"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="Acme Tech Pvt Ltd"
            />
          </div>
          <div>
            <label htmlFor="org-domain">Corporate domain</label>
            <input
              id="org-domain"
              value={orgDomain}
              onChange={(e) => setOrgDomain(e.target.value)}
              placeholder="acmetech.example"
            />
          </div>
        </div>
        <label htmlFor="org-evidence">
          Verification evidence (DNS TXT / incorporation note)
        </label>
        <textarea
          id="org-evidence"
          value={orgEvidence}
          onChange={(e) => setOrgEvidence(e.target.value)}
          placeholder="Provide domain TXT proof and registration details (12+ characters)"
        />
        <div className="actions" style={{ marginTop: 12 }}>
          <button
            className="secondary"
            disabled={busy || orgEvidence.trim().length < 12}
            onClick={async () => {
              const res = await act(
                {
                  action: "requestOrg",
                  name: orgName,
                  domain: orgDomain,
                  evidenceNote: orgEvidence,
                },
                "Organization verification request submitted for admin review.",
              );
              if (res) {
                setOrgName("");
                setOrgDomain("");
                setOrgEvidence("");
              }
            }}
          >
            Request organization verification
          </button>
        </div>
      </section>

      {Boolean(data.cases?.length) && (
        <section className="panel">
          <h2>Company decisions & appeals</h2>
          <p>
            {data.restricted
              ? "A confirmed fraud case currently restricts your company. File an appeal below."
              : "Historical company moderation decisions."}
          </p>
          {data.cases?.map((c) => (
            <CaseCard
              key={c.id}
              c={c}
              role="issuer"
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
