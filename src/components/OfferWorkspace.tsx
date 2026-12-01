"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Leaf, ShieldCheck, Users } from "lucide-react";
import { AuditTimeline } from "./AuditTimeline";
import { LandingHero } from "./LandingHero";
import { NotificationCenter } from "./NotificationCenter";
import { RolePortals } from "./RolePortals";
import { WorkspaceShell } from "./WorkspaceShell";
import { WorkspaceToast } from "./WorkspaceToast";
import { ROLES, type View } from "./view-types";

const accountRoleLabels: Record<string, string> = {
  candidate: "Candidate",
  recruiter: "Recruiter",
  issuer: "Issuer",
  reviewer: "Reviewer",
  coordinator: "Placement Coordinator",
};

export function OfferWorkspace() {
  const [data, setData] = useState<View | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [boot, setBoot] = useState(true);
  const [now, setNow] = useState(0);
  const [account, setAccount] = useState<{
    user?: { email: string } | null;
    profile?: { role?: string };
  } | null>(null);

  async function refresh() {
    const r = await fetch("/api/demo", { cache: "no-store" });
    if (r.ok) {
      const d = (await r.json()) as View;
      setData(d);
      if (d.requestCode) setCode(d.requestCode);
    }
  }

  useEffect(() => {
    fetch("/api/demo", { cache: "no-store" })
      .then(async (r) => {
        if (r.ok) {
          const d = (await r.json()) as View;
          setData(d);
          if (d.requestCode) setCode(d.requestCode);
        }
      })
      .finally(() => setBoot(false));
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) setAccount(d);
      })
      .catch(() => undefined);
  }, []);

  async function act(
    body: Record<string, unknown>,
    success?: string,
  ): Promise<Record<string, unknown> | undefined> {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = (await r.json()) as Record<string, unknown>;
      if (!r.ok) throw new Error(String(d.error || "Request failed."));
      if (body.action === "disclosure") setResult(d);
      else if (["role", "restart", "revoke"].includes(String(body.action)))
        setResult(null);
      await refresh();
      if (success) setMessage(success);
      return d;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please retry.");
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  async function uploadFile(file: File, reference: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("reference", reference);
      const r = await fetch("/api/demo", { method: "POST", body: form });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      await refresh();
      setMessage(
        `Receipt ${d.receipt.id.slice(0, 8)} · ${d.receipt.verification}`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function sample(file: string, reference: string) {
    setBusy(true);
    try {
      const r = await fetch(`/samples/${file}`);
      await uploadFile(
        new File([await r.blob()], file, { type: "application/pdf" }),
        reference,
      );
    } catch {
      setError("Sample could not load. Retry the download.");
      setBusy(false);
    }
  }

  const role = data?.role || "candidate";
  const accountRoleLabel =
    accountRoleLabels[account?.profile?.role ?? "candidate"] ?? "Candidate";

  return (
    <WorkspaceShell
      role={role}
      hasData={Boolean(data)}
      busy={busy}
      account={account}
      accountRoleLabel={accountRoleLabel}
      act={act}
    >
      <main id="main-content" tabIndex={-1}>
        <div className="eyebrow">
          <span aria-hidden="true" /> THE OFFER VERIFICATION WORKSPACE
        </div>
        <div className="page-heading">
          <div>
            <h1>
              {!data
                ? "A better offer starts with trust."
                : role === "candidate"
                  ? "Your next move, verified."
                  : role === "recruiter" || role === "other-recruiter"
                    ? "Permission before information."
                    : role === "reviewer"
                      ? "Evidence first. Human decisions."
                      : role === "student"
                        ? "A clearer view of opportunity."
                        : "Issue with confidence."}
            </h1>
            <p>
              {!data
                ? "Verify the source. Share on your terms. Move forward with confidence."
                : role === "candidate"
                  ? "Keep your offers in one place. Choose exactly who gets to see what."
                  : "One fictional scenario. Real verification, permission checks and audit history."}
            </p>
          </div>
          <span className="edition">OFFERTRUST / 01</span>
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
          <div className="panel empty">Loading your workspace…</div>
        ) : !data ? (
          <LandingHero busy={busy} act={act} />
        ) : (
          <>
            <section className="rolebar" aria-label="Demo persona">
              <div className="rolebarlabel">
                <Users size={16} aria-hidden="true" /> EXPLORE AS
              </div>
              <div className="roletabs">
                {ROLES.map((r) => (
                  <button
                    key={r.id}
                    disabled={busy}
                    aria-pressed={role === r.id}
                    className={role === r.id ? "selected" : ""}
                    onClick={() => void act({ action: "role", role: r.id })}
                  >
                    <span>{r.label}</span>
                    <small>{r.person}</small>
                  </button>
                ))}
              </div>
            </section>
            <div className="demobanner">
              <Leaf size={16} aria-hidden="true" />
              <span>
                This workspace is yours alone. Demo personas act only on your
                fictional records.
              </span>
              <span className="modebadge">SYNTHETIC ONLY</span>
            </div>

            <RolePortals
              data={data}
              busy={busy}
              now={now}
              code={code}
              setCode={setCode}
              result={result}
              reasons={reasons}
              setReasons={setReasons}
              act={act}
              uploadFile={uploadFile}
              sample={sample}
            />
            <NotificationCenter
              notifications={data.notifications}
              unreadCount={data.unreadNotifications}
              busy={busy}
              act={act}
            />
            <AuditTimeline audit={data.audit} integrity={data.auditIntegrity} />
          </>
        )}

        <WorkspaceToast
          busy={busy}
          message={message}
          error={error}
          onDismiss={() => {
            setMessage("");
            setError("");
          }}
        />

        <footer>
          <span>
            <ShieldCheck size={14} aria-hidden="true" /> OfferTrust · Proof
            before promise.
          </span>
          <span>
            Synthetic demo ·{" "}
            {data?.aiConfigured
              ? "Live AI configured"
              : "AI key absent · manual review available"}{" "}
            · <Link href="/verify">Public verify</Link> ·{" "}
            <Link href="/review">Review queue</Link> ·{" "}
            <Link href="/transparency">Transparency</Link> ·{" "}
            <Link href="/notifications">Notifications</Link>
          </span>
        </footer>
      </main>
    </WorkspaceShell>
  );
}
