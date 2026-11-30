import { useState } from "react";
import { FilePlus2 } from "lucide-react";
import type { Organization } from "@/lib/types";
import { money, type ActFn } from "../view-types";

export function IssueOfferForm({
  approvedOrgs,
  restricted,
  busy,
  act,
}: {
  approvedOrgs: Organization[];
  restricted?: boolean;
  busy: boolean;
  act: ActFn;
}) {
  const [issuerId, setIssuerId] = useState(approvedOrgs[0]?.id || "neem");
  const [reference, setReference] = useState("OT-DEMO-2099");
  const [roleTitle, setRoleTitle] = useState("Backend Engineer");
  const [fixed, setFixed] = useState(1300000);
  const [variable, setVariable] = useState(200000);
  const [validDays, setValidDays] = useState(90);
  const ctc = fixed + variable;

  return (
    <section className="panel">
      <span className="panelicon">
        <FilePlus2 size={20} aria-hidden="true" />
      </span>
      <h2>Issue official offer</h2>
      <p>
        Create a unique server-persisted, cryptographically signed offer bound
        to approved issuer bytes so the candidate can verify it.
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
      <p className="muted field-gap">
        Total Annual CTC: <strong>{money(ctc)}</strong> · Signed attestation +
        master PDF SHA-256.
      </p>
      <button
        disabled={busy || restricted}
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
            "Official offer issued and signed.",
          )
        }
      >
        <FilePlus2 size={16} aria-hidden="true" />
        Issue official offer
      </button>
    </section>
  );
}
