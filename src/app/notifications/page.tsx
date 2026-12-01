"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { NotificationCenter } from "@/components/NotificationCenter";
import { useDemoPage } from "@/components/useDemoPage";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { ROLES } from "@/components/view-types";
import type { Notification, Role } from "@/lib/types";

type NotificationsData = {
  role: Role;
  notifications: Notification[];
  unreadNotifications: number;
};

/**
 * /notifications — the current persona's notifications as a real page.
 * Data comes from GET /api/notifications, which filters by recipient role,
 * so one persona never sees another's notifications. The persona switcher
 * below is the same demo role switch the workspace uses; marking read
 * reuses the existing `readNotifications` demo action.
 */
export default function NotificationsPage() {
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
  } = useDemoPage<NotificationsData>("/api/notifications");

  return (
    <WorkspaceShell
      role={data?.role || "candidate"}
      hasData={Boolean(data)}
      busy={busy}
      account={account}
      accountRoleLabel={accountRoleLabel}
      act={act}
      activeNav="notifications"
    >
      <main id="main-content" tabIndex={-1}>
        <div className="eyebrow">
          <span aria-hidden="true" /> NOTIFICATIONS
        </div>
        <div className="page-heading">
          <div>
            <h1>What changed, for this role only.</h1>
            <p>
              Verification updates, consent requests, and moderation decisions
              addressed to the current persona.
            </p>
          </div>
          <span className="edition">OFFERTRUST / 04</span>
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
          <div className="panel empty">Loading notifications…</div>
        ) : !started ? (
          <section className="panel empty">
            <p>No demo scenario yet. Start one to receive notifications.</p>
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
            <section className="rolebar" aria-label="Demo persona">
              <div className="rolebarlabel">VIEW AS</div>
              <div className="roletabs">
                {ROLES.map((r) => (
                  <button
                    key={r.id}
                    disabled={busy}
                    aria-pressed={data.role === r.id}
                    className={data.role === r.id ? "selected" : ""}
                    onClick={() => switchRole(r.id)}
                  >
                    <span>{r.label}</span>
                    <small>{r.person}</small>
                  </button>
                ))}
              </div>
            </section>
            <NotificationCenter
              notifications={data.notifications}
              unreadCount={data.unreadNotifications}
              busy={busy}
              act={act}
            />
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
