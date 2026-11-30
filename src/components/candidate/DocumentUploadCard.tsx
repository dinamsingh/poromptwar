import {
  ArrowRight,
  Download,
  FileCheck2,
  ScanLine,
  Upload,
} from "lucide-react";
import type { Submission } from "@/lib/types";
import type { EnrichedOffer } from "../view-types";

export function DocumentUploadCard({
  offers,
  submissions,
  activeRef,
  setSelectedRef,
  busy,
  uploadFile,
  sample,
}: {
  offers: EnrichedOffer[];
  submissions?: Submission[];
  activeRef: string;
  setSelectedRef: (ref: string) => void;
  busy: boolean;
  uploadFile: (file: File, reference: string) => Promise<void>;
  sample: (file: string, reference: string) => Promise<void>;
}) {
  return (
    <>
      <section className="panel uploadpanel">
        <span className="panelicon">
          <Upload size={20} aria-hidden="true" />
        </span>
        <h2>Verify a document</h2>
        <p>
          Compare a submitted PDF with the official record saved by the approved
          issuer.
        </p>
        {offers.length > 1 && (
          <div className="field-bottom">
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
          <Upload size={24} aria-hidden="true" />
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
            <FileCheck2 size={16} aria-hidden="true" />
            Verify original
            <ArrowRight size={15} aria-hidden="true" />
          </button>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => void sample("candidate-copy.pdf", activeRef)}
          >
            <ScanLine size={16} aria-hidden="true" />
            Upload changed copy
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
        <div className="samplelinks">
          <a href="/samples/issuer-original.pdf" download>
            <Download size={12} aria-hidden="true" /> Original
          </a>
          <a href="/samples/candidate-copy.pdf" download>
            <Download size={12} aria-hidden="true" /> Changed copy
          </a>
        </div>
      </section>

      {submissions && submissions.length > 0 && (
        <section className="panel receipts">
          <div className="section-heading">
            <h2>Verification receipts</h2>
            <span className="muted">Retries return the same receipt</span>
          </div>
          {submissions.map((sub) => (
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
              {sub.forensics && (
                <div className="forensic-badges">
                  <span className="forensic-tag">
                    {sub.forensics.pageCount} page(s)
                  </span>
                  {sub.forensics.signals.map((sig, i) => (
                    <span
                      key={i}
                      className={`forensic-tag ${sig.severity === "high" || sig.severity === "medium" ? "warn" : ""}`}
                    >
                      {sig.code}
                    </span>
                  ))}
                </div>
              )}
              <a
                className="private-download"
                href={`/api/document/${sub.id}`}
                download
              >
                <Download size={12} aria-hidden="true" />
                Download submitted PDF
              </a>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
