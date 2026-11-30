import { useState } from "react";
import { Building2 } from "lucide-react";
import type { Organization } from "@/lib/types";
import type { ActFn } from "../view-types";

export function OrgVerificationForm({
  organizations,
  busy,
  act,
}: {
  organizations: Organization[];
  busy: boolean;
  act: ActFn;
}) {
  const [orgName, setOrgName] = useState("");
  const [orgDomain, setOrgDomain] = useState("");
  const [orgEvidence, setOrgEvidence] = useState("");
  const shortEvidence =
    orgEvidence.trim().length > 0 && orgEvidence.trim().length < 12;

  return (
    <section className="panel">
      <div className="section-heading">
        <h2>
          <Building2 size={18} aria-hidden="true" /> Organization verification
        </h2>
        <span className="pill">HR / Company onboarding</span>
      </div>
      <div className="orglist">
        {organizations.map((org) => (
          <div className="grantrow" key={org.id}>
            <div>
              <strong>
                {org.name} ({org.domain})
              </strong>
              <p>{org.evidenceNote || "Corporate identity check"}</p>
              {org.dnsCheckedAt ? (
                <p className="muted">
                  DNS TXT checked {new Date(org.dnsCheckedAt).toLocaleString()}:{" "}
                  {org.dnsError
                    ? `lookup failed (${org.dnsError})`
                    : org.dnsMarkerFound
                      ? "OfferTrust verification marker found"
                      : org.dnsTxtFound
                        ? "TXT records found, no OfferTrust marker"
                        : "no TXT records found"}
                </p>
              ) : (
                <p className="muted">
                  Publish <code>offertrust-verification</code> as a TXT record
                  on {org.domain ?? "your domain"} and check it below.
                </p>
              )}
            </div>
            <span className={`pill ${org.approved ? "green" : "amber"}`}>
              {org.approved
                ? "Approved"
                : org.rejected
                  ? "Rejected"
                  : "Pending review"}
            </span>
            {org.domain && (
              <button
                disabled={busy}
                onClick={() =>
                  void act(
                    { action: "checkDomain", orgId: org.id },
                    "DNS TXT checked.",
                  )
                }
              >
                Check DNS TXT
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="consentform btn-gap">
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
        aria-invalid={shortEvidence}
        aria-describedby="org-evidence-hint"
        value={orgEvidence}
        onChange={(e) => setOrgEvidence(e.target.value)}
        placeholder="Provide domain TXT proof and registration details (12+ characters)"
      />
      <span
        id="org-evidence-hint"
        className={shortEvidence ? "field-error" : "field-hint"}
      >
        {shortEvidence
          ? "Enter at least 12 characters of verification evidence."
          : "Pending review by a platform admin before issuance is allowed."}
      </span>
      <div className="actions btn-gap">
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
  );
}
