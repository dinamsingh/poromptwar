"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { ReviewerPortal } from "@/components/ReviewerPortal";
import { useDemoPage } from "@/components/useDemoPage";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import type { View } from "@/components/view-types";

/**
 * /review — the human review queue as a real page.
 * Data comes from GET /api/review, which enforces `submission.review`
 * (reviewer, issuer); other personas see the gate message and can switch
 * to the Reviewer persona. Review, extract, report, decide and appeal
 * actions reuse the dashboard's reviewer tab verbatim — the same
 * components, the same permission-gated demo actions.
 */
export default function ReviewPage() {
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
    switchRole,
  } = useDemoPage<View>("/api/review");
  const [reasons, setReasons] = useState<Record<string, string>>({});

  return (
    <WorkspaceShell
      role={data?.role || "reviewer"}
      hasData={Boolean(data)}
      busy={busy}
      account={account}
      accountRoleLabel={accountRoleLabel}
      act={act}
      activeNav="review"
    >
      <main id="main-content" tabIndex={-1}>
        <div className="eyebrow">
          <span aria-hidden="true" /> REVIEW QUEUE
        </div>
        <div className="page-heading">
          <div>
            <h1>Evidence first. Human decisions.</h1>
            <p>
              Submissions awaiting human review, organization approvals, and
              open investigations — with reasons required for every decision.
            </p>
          </div>
          <span className="edition">OFFERTRUST / 02</span>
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
          <div className="panel empty">Loading the review queue…</div>
        ) : !started ? (
          <section className="panel empty">
            <p>No demo scenario yet. Start one to open the review queue.</p>
            <div className="actions">
              <button disabled={busy} onClick={() => void startDemo()}>
                Start demo
              </button>
            </div>
          </section>
        ) : error ? (
          <section className="panel empty">
            <p role="alert">{error}</p>
            <p className="muted">
              The review queue is for the Reviewer persona (issuers see their
              own organization&apos;s submissions). Switch persona to continue.
            </p>
            <div className="actions btn-gap">
              <button
                className="secondary"
                disabled={busy}
                onClick={() => switchRole("reviewer")}
              >
                Switch to Reviewer
              </button>
              <Link className="secondary" href="/">
                Back to workspace
              </Link>
            </div>
          </section>
        ) : data ? (
          <ReviewerPortal
            data={data}
            busy={busy}
            reasons={reasons}
            setReasons={setReasons}
            act={act}
          />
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
