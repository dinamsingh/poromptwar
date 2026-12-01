"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { TransparencyPanel } from "@/components/TransparencyPanel";
import { useDemoPage } from "@/components/useDemoPage";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import type { CandidateComparison, CohortMetric, Role } from "@/lib/types";

type TransparencyData = {
  role: Role;
  analytics: CohortMetric[];
  comparison?: CandidateComparison[];
};

/**
 * /transparency — placement cohort analytics as a real page.
 * Data comes from GET /api/transparency. The aggregates are k-anonymity
 * suppressed by construction (groups below five distinct candidates never
 * publish), so the same numbers are safe for every persona; the
 * candidate's own comparison is only included for the candidate role.
 */
export default function TransparencyPage() {
  const {
    data,
    boot,
    busy,
    message,
    error,
    started,
    account,
    accountRoleLabel,
    act,
    startDemo,
  } = useDemoPage<TransparencyData>("/api/transparency");

  return (
    <WorkspaceShell
      role={data?.role || "student"}
      hasData={Boolean(data)}
      busy={busy}
      account={account}
      accountRoleLabel={accountRoleLabel}
      act={act}
      activeNav="transparency"
    >
      <main id="main-content" tabIndex={-1}>
        <div className="eyebrow">
          <span aria-hidden="true" /> TRANSPARENCY
        </div>
        <div className="page-heading">
          <div>
            <h1>A clearer view of opportunity.</h1>
            <p>
              Verified offers by company and role, compared against anonymized
              placement cohorts. No individual records are exposed here.
            </p>
          </div>
          <span className="edition">OFFERTRUST / 03</span>
        </div>
        <div
          className="sr-only"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {busy ? "Saving securely." : message}
        </div>
        {boot ? (
          <div className="panel empty">Loading cohort analytics…</div>
        ) : !started ? (
          <section className="panel empty">
            <p>No demo scenario yet. Start one to see the cohorts.</p>
            <div className="actions">
              <button disabled={busy} onClick={() => void startDemo()}>
                Start demo
              </button>
            </div>
          </section>
        ) : error ? (
          <section className="panel empty">
            <p role="alert">{error}</p>
          </section>
        ) : data ? (
          <>
            <TransparencyPanel
              analytics={data.analytics}
              comparison={data.comparison}
              heading="Placement snapshot"
              subtitle="Predefined fictional cohort · Verified offers only · Annual INR"
            />
            <section className="panel">
              <div className="section-heading">
                <h2>How the numbers stay anonymous</h2>
                <span className="pill">k-anonymity · k = 5</span>
              </div>
              <p>
                A company/role group publishes only when at least five distinct
                candidates contributed verified offers to it. One candidate with
                five offers still counts as one contributor — a single person
                can never become a published aggregate. Groups below the
                threshold are suppressed on the server, not hidden in the
                browser.
              </p>
              <p className="muted">
                This is a demo threshold on synthetic data, not a general
                privacy guarantee — and it is not a measured real labor-market
                dataset.
              </p>
            </section>
          </>
        ) : null}
        <footer>
          <span>
            <ShieldCheck size={14} aria-hidden="true" /> OfferTrust · Proof
            before promise.
          </span>
          <span>
            Synthetic demo · <Link href="/verify">Public verify</Link>
          </span>
        </footer>
      </main>
    </WorkspaceShell>
  );
}
