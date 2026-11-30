import { useState } from "react";
import { Building2 } from "lucide-react";
import type { Organization } from "@/lib/types";
import type { ActFn } from "../view-types";

export function OrgApprovalQueue({
  organizations,
  busy,
  act,
}: {
  organizations: Organization[];
  busy: boolean;
  act: ActFn;
}) {
  const [orgReasons, setOrgReasons] = useState<Record<string, string>>({});

  return (
    <section className="panel">
      <div className="section-heading">
        <h2>
          <Building2 size={18} aria-hidden="true" /> Organization verification
          queue
        </h2>
        <span className="pill">Admin approval</span>
      </div>
      <p className="muted">
        Only verified organizations can issue official offers. Record a reason
        when approving or rejecting.
      </p>
      {organizations.map((org) => (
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
              Publish <code>offertrust-verification</code> as a TXT record on{" "}
              {org.domain ?? "the org domain"} and check it below.
            </p>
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
                {org.domain && (
                  <button
                    className="secondary"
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
  );
}
