"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  FileCheck2,
  Leaf,
  LockKeyhole,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { AuditTimeline } from "./AuditTimeline";
import { CandidatePortal } from "./CandidatePortal";
import { IssuerPortal } from "./IssuerPortal";
import { LandingHero } from "./LandingHero";
import { NotificationCenter } from "./NotificationCenter";
import { RecruiterPortal } from "./RecruiterPortal";
import { ReviewerPortal } from "./ReviewerPortal";
import { TransparencyPanel } from "./TransparencyPanel";
import { ROLES, type View } from "./view-types";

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
  const accountRoleLabels: Record<string, string> = {
    candidate: "Candidate",
    recruiter: "Recruiter",
    issuer: "Issuer",
    reviewer: "Reviewer",
    coordinator: "Placement Coordinator",
  };
  const accountRoleLabel =
    accountRoleLabels[account?.profile?.role ?? "candidate"] ?? "Candidate";

  return (
    <div className="shell">
      <a className="skiplink" href="#main-content">
        Skip to main content
      </a>
      <aside className="sidebar">
        <Link className="brand" href="/">
          <span className="brandmark">
            <ShieldCheck size={22} />
          </span>
          OfferTrust<span className="branddot">.</span>
        </Link>
        <div className="workspace">
          <span className="workspaceicon">OT</span>
          <div>
            Demo workspace<small>Fictional organizations</small>
          </div>
          <span className="online" />
        </div>
        <div className="navlabel">WORKSPACE</div>
        <div className="navitem active">
          <FileCheck2 size={18} />
          Offer workspace
          <ChevronRight size={14} />
        </div>
        <div className="navitem">
          <LockKeyhole size={18} />
          Privacy by permission
        </div>
        <div className="navitem">
          <ScanLine size={18} />
          Evidence-led review
        </div>
        <Link className="navitem" href="/account">
          <User size={18} />
          Account
          <ChevronRight size={14} />
        </Link>
        <div className="sidebar-bottom">
          <div className="smallshield">
            <ShieldCheck size={24} />
          </div>
          <strong>Trust travels with you.</strong>
          <p>
            Your offer. Your permission.
            <br />
            Your next move.
          </p>
          <div className="sidebarfine">BUILT FOR PROMPTWARS 2026</div>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <span>
            Workspace <ChevronRight size={13} />{" "}
            <strong>
              {data ? ROLES.find((r) => r.id === role)?.label : "Overview"}
            </strong>
          </span>
          <div className="topright">
            <span className="fiction">
              <span />
              Fictional demo data
            </span>
            {account?.user ? (
              <Link
                className="accountpill"
                href="/account"
                aria-label={`Signed in as ${account.user.email}, role ${accountRoleLabel}`}
              >
                <User size={13} />
                <span className="accountemail">{account.user.email}</span>
                <span>· {accountRoleLabel}</span>
              </Link>
            ) : (
              <Link
                className="iconbutton accountlink"
                href="/account"
                aria-label="Account / Sign in"
              >
                <User size={15} />
                <span>Account / Sign in</span>
              </Link>
            )}
            {data && (
              <button
                className="iconbutton"
                disabled={busy}
                onClick={() =>
                  void act(
                    { action: "restart" },
                    "A new isolated scenario is ready.",
                  )
                }
                title="Restart demo"
              >
                <RefreshCw size={15} />
                <span>Restart demo</span>
              </button>
            )}
            <span className="avatar">{role === "candidate" ? "AS" : "OT"}</span>
          </div>
        </header>
        <main id="main-content">
          <div className="eyebrow">
            <span /> THE OFFER VERIFICATION WORKSPACE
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

          {boot ? (
            <div className="panel empty">Loading your workspace…</div>
          ) : !data ? (
            <LandingHero busy={busy} act={act} />
          ) : (
            <>
              <section className="rolebar" aria-label="Demo persona">
                <div className="rolebarlabel">
                  <Users size={16} /> EXPLORE AS
                </div>
                <div className="roletabs">
                  {ROLES.map((r) => (
                    <button
                      key={r.id}
                      disabled={busy}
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
                <Leaf size={16} />
                <span>
                  This workspace is yours alone. Demo personas act only on your
                  fictional records.
                </span>
                <span className="modebadge">SYNTHETIC ONLY</span>
              </div>

              {role === "candidate" && (
                <CandidatePortal
                  data={data}
                  busy={busy}
                  now={now}
                  reasons={reasons}
                  setReasons={setReasons}
                  act={act}
                  uploadFile={uploadFile}
                  sample={sample}
                />
              )}
              {role === "issuer" && (
                <IssuerPortal
                  data={data}
                  busy={busy}
                  reasons={reasons}
                  setReasons={setReasons}
                  act={act}
                />
              )}
              {["recruiter", "other-recruiter"].includes(role) && (
                <RecruiterPortal
                  data={data}
                  busy={busy}
                  code={code}
                  setCode={setCode}
                  result={result}
                  reasons={reasons}
                  setReasons={setReasons}
                  act={act}
                />
              )}
              {role === "reviewer" && (
                <ReviewerPortal
                  data={data}
                  busy={busy}
                  reasons={reasons}
                  setReasons={setReasons}
                  act={act}
                />
              )}
              {role === "student" && (
                <TransparencyPanel analytics={data.analytics} />
              )}

              <NotificationCenter
                notifications={data.notifications}
                unreadCount={data.unreadNotifications}
                busy={busy}
                act={act}
              />
              <AuditTimeline audit={data.audit} />
            </>
          )}

          {(busy || message || error) && (
            <div
              className={`toast ${error ? "error" : ""}`}
              role={error ? "alert" : "status"}
            >
              {busy ? (
                <RefreshCw size={17} className="spin" />
              ) : error ? (
                <AlertTriangle size={17} />
              ) : (
                <CheckCircle2 size={17} />
              )}
              <span>{busy ? "Saving securely…" : error || message}</span>
              {!busy && (
                <button
                  className="textbutton"
                  aria-label="Dismiss notification"
                  onClick={() => {
                    setMessage("");
                    setError("");
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          <footer>
            <span>
              <ShieldCheck size={14} /> OfferTrust · Proof before promise.
            </span>
            <span>
              Synthetic demo ·{" "}
              {data?.aiConfigured
                ? "Live AI configured"
                : "AI key absent · manual review available"}{" "}
              · Private product closed
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
