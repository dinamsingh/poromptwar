import { useState } from "react";
import { Check, LockKeyhole, Users } from "lucide-react";
import type { Field, Grant } from "@/lib/types";
import type { ActFn, EnrichedOffer } from "../view-types";

export function ConsentManagerCard({
  requestCode,
  requests,
  grants,
  offers,
  activeOfferId,
  setSelectedOfferId,
  verifiedForConsent,
  now,
  busy,
  act,
}: {
  requestCode?: string;
  requests?: { id: string; recipient: string; created: string }[];
  grants?: Grant[];
  offers: EnrichedOffer[];
  activeOfferId: string;
  setSelectedOfferId: (id: string) => void;
  verifiedForConsent: boolean;
  now: number;
  busy: boolean;
  act: ActFn;
}) {
  const [recipient, setRecipient] = useState("recruiter");
  const [fields, setFields] = useState<Field[]>(["ctc"]);
  const [minutes, setMinutes] = useState(60);

  return (
    <section className="panel consentpanel">
      <div className="section-heading">
        <div>
          <h2>Share on your terms</h2>
          <p>
            Your request code:{" "}
            <strong className="requestcode">{requestCode}</strong>
          </p>
        </div>
        <LockKeyhole size={22} aria-hidden="true" />
      </div>
      <p className="muted">
        Give this code to a recruiter. A request reveals no offer information
        before you approve it.
      </p>
      {!requests?.length ? (
        <div className="empty small">
          <Users size={23} aria-hidden="true" />
          <strong>No requests yet</strong>
          <span>Switch to Recruiter, enter your code and request access.</span>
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
                {requests.map((r) => (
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
          <fieldset aria-describedby="consent-copy">
            <legend>Fields this recipient may see</legend>
            {(["existence", "ctc", "fixed", "variable"] as Field[]).map((f) => (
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
            ))}
          </fieldset>
          <p id="consent-copy" className="consentcopy">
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
            <Check size={16} aria-hidden="true" />
            Grant selected access
          </button>
          {!verifiedForConsent && (
            <p className="muted">Verify the original first.</p>
          )}
        </>
      )}
      {grants?.map((g) => (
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
  );
}
