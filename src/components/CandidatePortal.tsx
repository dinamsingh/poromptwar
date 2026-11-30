import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { CaseCard } from "./CaseCard";
import { FraudReportForm } from "./FraudReportForm";
import { TransparencyPanel } from "./TransparencyPanel";
import { OfferListCard } from "./candidate/OfferListCard";
import { DocumentUploadCard } from "./candidate/DocumentUploadCard";
import { ConsentManagerCard } from "./candidate/ConsentManagerCard";
import type { ActFn, View } from "./view-types";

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
  const activeGrantCount =
    data.grants?.filter((g) => !g.revoked && Date.parse(g.expires) > now)
      .length || 0;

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
            {String(activeGrantCount).padStart(2, "0")}
            <span className="metricnote">You control access</span>
          </strong>
        </div>
        <div>
          <span>YOUR PRIVACY</span>
          <strong className="privacy">
            <LockKeyhole size={22} aria-hidden="true" />
            Protected
            <span className="metricnote">Private by default</span>
          </strong>
        </div>
      </div>

      <div className="contentgrid">
        <OfferListCard offers={offers} busy={busy} act={act} />
        <DocumentUploadCard
          offers={offers}
          submissions={data.submissions}
          activeRef={activeRef}
          setSelectedRef={setSelectedRef}
          busy={busy}
          uploadFile={uploadFile}
          sample={sample}
        />
      </div>

      <ConsentManagerCard
        requestCode={data.requestCode}
        requests={data.requests}
        grants={data.grants}
        offers={offers}
        activeOfferId={activeOfferId}
        setSelectedOfferId={setSelectedOfferId}
        verifiedForConsent={verifiedForConsent}
        now={now}
        busy={busy}
        act={act}
      />

      <TransparencyPanel
        analytics={data.analytics}
        comparison={data.comparison}
        heading="Verified compensation comparison"
        subtitle="Compare your verified offers against anonymized company & role cohorts."
      />

      <FraudReportForm
        idPrefix="cand-report"
        title="Report misleading recruiter or company"
        badge="Evidence-backed"
        description="Submit private evidence against a recruiter or company. No restriction takes effect until a human reviewer confirms it."
        options={[
          {
            value: "recruiter",
            label: "Recruiter (Kite Works)",
            subject: "recruiter",
          },
          { value: "company", label: "Company (Neem Labs)", subject: "neem" },
        ]}
        defaultSubjectType="recruiter"
        evidenceLabel="Private evidence summary"
        placeholder="Describe the misleading offer claim or unauthorized pressure (12+ characters)"
        successMessage="Investigation opened for human review."
        busy={busy}
        act={act}
      />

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
