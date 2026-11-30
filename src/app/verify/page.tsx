"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { ScanVerdict } from "@/components/ScanVerdict";

type VerifyResponse = {
  found?: boolean;
  verified?: boolean;
  verificationStatus?: string;
  reference?: string | null;
  companyName?: string | null;
  companyApproved?: boolean;
  companyRestricted?: boolean;
  role?: string | null;
  lifecycle?: string | null;
  validUntil?: string | null;
  signatureValid?: boolean;
  auditChainValid?: boolean;
  auditHeadHash?: string;
  groundTruth?: { verdict: string; signals: string[] } | null;
  error?: string;
};

type ScanResponse = {
  ctcMath?: {
    sum: number | null;
    sumMatches: boolean | null;
    parsedWords: number | null;
    wordsMatch: boolean | null;
  };
  signals?: { code: string; severity: string; message: string }[];
  groundTruth?: { verdict: string; signals: string[] } | null;
  verdict?: string;
  verdictReasons?: string[];
  error?: string;
};

export default function VerifyPage() {
  const [query, setQuery] = useState("OT-DEMO-1042");
  const [busy, setBusy] = useState(false);
  const [lookup, setLookup] = useState<VerifyResponse | null>(null);
  const [scanText, setScanText] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [ctc, setCtc] = useState("");
  const [scanReference, setScanReference] = useState("");
  const [scanResult, setScanResult] = useState<ScanResponse | null>(null);

  async function runLookup() {
    setBusy(true);
    try {
      const clean = query.trim();
      const param = /^[a-f0-9]{64}$/i.test(clean)
        ? `digest=${encodeURIComponent(clean)}`
        : `reference=${encodeURIComponent(clean)}`;
      const r = await fetch(`/api/verify?${param}`, { cache: "no-store" });
      setLookup(await r.json());
    } finally {
      setBusy(false);
    }
  }

  async function runScan() {
    setBusy(true);
    try {
      const num = Number(ctc);
      const r = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: scanText,
          ...(senderEmail.trim() ? { senderEmail: senderEmail.trim() } : {}),
          ...(Number.isInteger(num) && num > 0 ? { ctc: num } : {}),
          ...(scanReference.trim() ? { reference: scanReference.trim() } : {}),
        }),
      });
      setScanResult(await r.json());
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main-content" className="verify-shell" tabIndex={-1}>
      <a className="skiplink" href="#verify-heading">
        Skip to verification form
      </a>
      <nav aria-label="Verification navigation" className="spread">
        <Link href="/">← Back to workspace</Link>
        <Link href="/account">Account / Sign in</Link>
      </nav>

      <section className="panel account-panel">
        <div className="eyebrow">PUBLIC ZERO-PII VERIFICATION</div>
        <h1 id="verify-heading">Verify an offer reference or digest</h1>
        <p>
          Checks issuer authenticity, cryptographic signature and audit ledger
          without exposing candidate identity or compensation.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runLookup();
          }}
        >
          <label htmlFor="verify-query">
            Offer reference or 64-character SHA-256 digest
          </label>
          <input
            id="verify-query"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="OT-DEMO-1042"
            required
          />
          <div className="actions btn-gap">
            <button type="submit" disabled={busy || !query.trim()}>
              <Search size={15} aria-hidden="true" />
              Verify offer record
            </button>
          </div>
        </form>

        {lookup && (
          <div className="holding-box" role="status" aria-live="polite">
            {lookup.error ? (
              <p className="field-error">{lookup.error}</p>
            ) : (
              <>
                <div className="spread">
                  <strong>{lookup.reference || "Offer lookup"}</strong>
                  <span
                    className={`pill ${lookup.verified ? "green" : "amber"}`}
                  >
                    {lookup.verificationStatus}
                  </span>
                </div>
                <p>
                  {lookup.found
                    ? `${lookup.companyName} · ${lookup.role} · Lifecycle: ${lookup.lifecycle}`
                    : "No matching offer record found."}
                </p>
                <div className="forensic-badges">
                  <span
                    className={`pill ${lookup.signatureValid ? "green" : ""}`}
                  >
                    <ShieldCheck size={12} aria-hidden="true" />
                    Signature {lookup.signatureValid ? "Valid" : "Unavailable"}
                  </span>
                  <span
                    className={`pill ${lookup.auditChainValid ? "green" : "amber"}`}
                  >
                    Audit ledger{" "}
                    {lookup.auditChainValid ? "Verified" : "Unverified"}
                  </span>
                </div>
                {lookup.groundTruth && (
                  <div>
                    <p>
                      <strong>Company ground-truth:</strong>{" "}
                      {lookup.groundTruth.verdict}
                    </p>
                    <ul className="forensic-list">
                      {lookup.groundTruth.signals.map((sig, i) => (
                        <li key={i}>{sig}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      <section className="panel account-panel">
        <div className="section-heading">
          <h2>Offer text risk &amp; CTC pre-scanner</h2>
          <span className="pill">Zero storage</span>
        </div>
        <p className="muted">
          Screen offer wording for upfront fee demands, urgency pressure, free
          webmail senders or compensation outliers without saving your document.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runScan();
          }}
        >
          <label htmlFor="scan-text">Offer text snippet</label>
          <textarea
            id="scan-text"
            value={scanText}
            onChange={(e) => setScanText(e.target.value)}
            placeholder="Paste compensation or recruiter terms (10+ characters)"
            required
          />
          <div className="consentform field-gap">
            <div>
              <label htmlFor="scan-email">
                Sender email (optional domain check)
              </label>
              <input
                id="scan-email"
                type="email"
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="hr@neemlabs.example"
              />
            </div>
            <div>
              <label htmlFor="scan-ctc">Stated annual INR CTC (optional)</label>
              <input
                id="scan-ctc"
                type="number"
                value={ctc}
                onChange={(e) => setCtc(e.target.value)}
                placeholder="1200000"
              />
            </div>
            <div>
              <label htmlFor="scan-reference">
                Offer reference (optional, for company ground-truth)
              </label>
              <input
                id="scan-reference"
                value={scanReference}
                onChange={(e) => setScanReference(e.target.value)}
                placeholder="OT-DEMO-1042"
              />
            </div>
          </div>
          <div className="actions btn-gap">
            <button
              type="submit"
              className="secondary"
              disabled={busy || scanText.trim().length < 10}
            >
              <ShieldAlert size={15} aria-hidden="true" />
              Run advisory risk scan
            </button>
          </div>
        </form>
        {scanResult && (
          <div className="holding-box" role="status" aria-live="polite">
            {scanResult.error ? (
              <p className="field-error">{scanResult.error}</p>
            ) : (
              <>
                <ScanVerdict
                  verdict={scanResult.verdict}
                  verdictReasons={scanResult.verdictReasons}
                />
                {!scanResult.signals?.length ? (
                  <p>No advisory scam signals detected in the supplied text.</p>
                ) : (
                  <ul className="forensic-list">
                    {scanResult.signals.map((sig, i) => (
                      <li key={i}>
                        <strong>{sig.code}</strong> ({sig.severity}):{" "}
                        {sig.message}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            {scanResult.groundTruth && (
              <div>
                <p>
                  <strong>Company ground-truth:</strong>{" "}
                  {scanResult.groundTruth.verdict}
                </p>
                <ul className="forensic-list">
                  {scanResult.groundTruth.signals.map((sig, i) => (
                    <li key={i}>{sig}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
