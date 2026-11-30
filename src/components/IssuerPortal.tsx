import { Check, LockKeyhole, ShieldAlert } from "lucide-react";
import { CaseCard } from "./CaseCard";
import { IssueOfferForm } from "./issuer/IssueOfferForm";
import { OrgVerificationForm } from "./issuer/OrgVerificationForm";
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

  return (
    <>
      {data.restricted && (
        <section className="panel" role="alert">
          <div className="spread">
            <strong>
              <ShieldAlert size={16} aria-hidden="true" /> Company issuance
              restricted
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
            <LockKeyhole size={22} aria-hidden="true" />
            {data.restricted ? "Restricted" : "Active"}
            <span className="metricnote">Signed + SHA-256 bound</span>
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
                <span className="company-logo" aria-hidden="true">
                  {offer.issuerName.slice(0, 1).toLowerCase()}
                  <span>↗</span>
                </span>
                <div>
                  <h3>
                    {offer.issuerName}{" "}
                    <span className="tinycheck" aria-hidden="true">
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

        <IssueOfferForm
          approvedOrgs={approvedOrgs}
          restricted={data.restricted}
          busy={busy}
          act={act}
        />
      </div>

      <OrgVerificationForm
        organizations={data.organizations || []}
        busy={busy}
        act={act}
      />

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
