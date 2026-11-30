import { Check, ShieldCheck } from "lucide-react";
import { money, type ActFn, type EnrichedOffer } from "../view-types";

export function OfferListCard({
  offers,
  busy,
  act,
}: {
  offers: EnrichedOffer[];
  busy: boolean;
  act: ActFn;
}) {
  return (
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
              <ShieldCheck size={17} aria-hidden="true" />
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
  );
}
