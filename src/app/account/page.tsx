"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
type Account = {
  enabled?: boolean;
  user?: { id: string; email: string } | null;
  profile?: { display_name: string; request_code: string; role?: string };
  error?: string;
};
const roleLabels: Record<string, string> = {
  candidate: "Candidate",
  recruiter: "Recruiter",
  issuer: "Issuer",
  reviewer: "Reviewer",
  coordinator: "Coordinator",
};
export default function AccountPage() {
  const [account, setAccount] = useState<Account | null>(null),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState(""),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" })
      .then((r) => r.json())
      .then(setAccount)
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
      const next = await fetch("/api/auth", { cache: "no-store" });
      setAccount(await next.json());
    } catch (e) {
      setFailed(true);
      setNote(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main style={{ maxWidth: 560, margin: "40px auto", padding: 24 }}>
      <Link href="/">← Back to fictional demo</Link>
      <section className="panel" style={{ marginTop: 24 }}>
        <div className="eyebrow">OFFERTRUST PRIVATE ACCOUNT</div>
        <h1>Your account</h1>
        {!account ? (
          <p>Checking your session…</p>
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
            {account.profile?.role === "candidate" || !account.profile?.role ? (
              <p>
                New accounts start as Candidate. Recruiter, Issuer, Reviewer and
                Placement Coordinator roles are assigned by a platform admin and
                are never self-selected.
              </p>
            ) : (
              <p>
                Roles are assigned by a platform admin and are never
                self-selected.
              </p>
            )}
            {account.profile && (
              <p>
                Your private request code:{" "}
                <code>{account.profile.request_code}</code>
              </p>
            )}
            <p>
              Private document intake is still closed while production workflows
              are being completed. Do not upload genuine documents to the public
              demo.
            </p>
            <button disabled={busy} onClick={() => submit("signout")}>
              Sign out
            </button>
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
              <label htmlFor="password" style={{ marginTop: 18 }}>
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
              <p style={{ fontSize: 12 }}>
                New accounts need email confirmation and a password of at least
                12 characters. Registration may be invite-only.
              </p>
            </form>
          </>
        )}
        {note && <p role={failed ? "alert" : "status"}>{note}</p>}
      </section>
    </main>
  );
}
