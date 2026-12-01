"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  PrivateSubmissionList,
  type PrivateSubmission,
} from "@/components/candidate/PrivateSubmissionList";

type Account = {
  enabled?: boolean;
  user?: { id: string; email: string } | null;
  profile?: { display_name: string; request_code: string; role?: string };
  error?: string;
};

type PrivateWorkspace = {
  offers?: {
    id: string;
    reference: string;
    role: string;
    verification: string;
    lifecycle: string;
  }[];
  submissions?: PrivateSubmission[];
  error?: string;
  audit?: { id: string; action: string; outcome: string }[];
};

const roleLabels: Record<string, string> = {
  candidate: "Candidate",
  recruiter: "Recruiter",
  issuer: "Issuer",
  reviewer: "Reviewer",
  coordinator: "Coordinator",
};

export default function AccountPage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [workspace, setWorkspace] = useState<PrivateWorkspace | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pdfRef, setPdfRef] = useState("OT-PRIVATE-1001");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);

  async function loadAccount() {
    try {
      const r = await fetch("/api/auth", { cache: "no-store" });
      const data = (await r.json()) as Account;
      setAccount(data);
      if (data.user) {
        const priv = await fetch("/api/private", { cache: "no-store" });
        setWorkspace(
          priv.ok
            ? await priv.json()
            : { error: "Private workspace could not be loaded. Please retry." },
        );
      } else {
        setWorkspace(null);
      }
    } catch {
      setAccount({ error: "Authentication service unavailable." });
    }
  }

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" })
      .then((r) => r.json() as Promise<Account>)
      .then(async (data) => {
        setAccount(data);
        if (data.user) {
          const priv = await fetch("/api/private", { cache: "no-store" });
          setWorkspace(
            priv.ok
              ? await priv.json()
              : {
                  error: "Private workspace could not be loaded. Please retry.",
                },
          );
        }
      })
      .catch(() =>
        setAccount({ error: "Authentication service unavailable." }),
      );
  }, []);

  async function submit(action: "signin" | "signup" | "signout") {
    setBusy(true);
    setNote("");
    setFailed(false);
    try {
      const r = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "signout" ? { action } : { action, email, password },
        ),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setPassword("");
      setNote(data.status);
      await loadAccount();
    } catch (e) {
      setFailed(true);
      setNote(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadPrivatePdf(file: File) {
    setBusy(true);
    setNote("");
    setFailed(false);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("reference", pdfRef);
      const r = await fetch("/api/private", { method: "POST", body: form });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Private upload failed.");
      setNote(
        `Saved ${data.reference} · ${data.verification} · receipt ${data.submissionId} · ${data.evidence?.source ?? "Manual review"}`,
      );
      await loadAccount();
    } catch (e) {
      setFailed(true);
      setNote(e instanceof Error ? e.message : "Private upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main-content" className="account-shell" tabIndex={-1}>
      <nav aria-label="Account navigation" className="spread">
        <Link href="/">← Back to fictional demo</Link>
        <Link href="/verify">Public verify →</Link>
      </nav>
      <section className="panel account-panel">
        <div className="eyebrow">OFFERTRUST PRIVATE ACCOUNT</div>
        <h1>Your account</h1>
        {!account ? (
          <p role="status">Checking your session…</p>
        ) : account.enabled === false ? (
          <p>
            Private accounts are not enabled on this deployment. The fictional
            demo remains available.
          </p>
        ) : account.error ? (
          <p role="alert">{account.error}</p>
        ) : account.user ? (
          <>
            <p>Signed in as {account.user.email}.</p>
            <p>
              Account role:{" "}
              {roleLabels[account.profile?.role ?? "candidate"] ?? "Candidate"}.
            </p>
            <p>
              Roles are assigned by a platform admin from database records and
              are never self-selected.
            </p>
            {account.profile && (
              <p>
                Your private request code:{" "}
                <code>{account.profile.request_code}</code>
              </p>
            )}
            <div className="holding-box">
              <h2>Private RLS Workspace</h2>
              {workspace?.error && <p role="alert">{workspace.error}</p>}
              <p className="small-note muted">
                Offers: {workspace?.offers?.length ?? 0} · Submissions:{" "}
                {workspace?.submissions?.length ?? 0} · Audit events:{" "}
                {workspace?.audit?.length ?? 0}
              </p>
              {account.profile?.role === "candidate" && (
                <>
                  <label htmlFor="private-ref">Offer reference</label>
                  <input
                    id="private-ref"
                    value={pdfRef}
                    onChange={(e) => setPdfRef(e.target.value)}
                  />
                  <label htmlFor="private-pdf" className="field-gap">
                    Submit private offer PDF (up to 3 MiB)
                  </label>
                  <input
                    id="private-pdf"
                    type="file"
                    accept="application/pdf,.pdf"
                    disabled={busy}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadPrivatePdf(f);
                      e.target.value = "";
                    }}
                  />
                </>
              )}
            </div>
            {workspace && !workspace.error && (
              <PrivateSubmissionList
                submissions={workspace.submissions ?? []}
              />
            )}
            <div className="actions btn-gap">
              <button disabled={busy} onClick={() => submit("signout")}>
                Sign out
              </button>
            </div>
          </>
        ) : (
          <>
            <p>
              Sign in with a real account, or create one. New accounts start as
              Candidate; Recruiter, Issuer, Reviewer and Placement Coordinator
              roles are assigned by a platform admin and are never
              self-selected.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit("signin");
              }}
            >
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <label htmlFor="password" className="field-gap-lg">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <div className="actions">
                <button type="submit" disabled={busy}>
                  Sign in
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy || !email || password.length < 12}
                  onClick={() => submit("signup")}
                >
                  Create candidate account
                </button>
              </div>
              <p className="small-note">
                New accounts need email confirmation and a password of at least
                12 characters. Registration may be invite-only.
              </p>
            </form>
          </>
        )}
        <p role={failed ? "alert" : "status"} aria-live="polite">
          {note}
        </p>
      </section>
    </main>
  );
}
