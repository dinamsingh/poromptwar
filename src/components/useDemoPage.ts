"use client";

import { useCallback, useEffect, useState } from "react";
import type { Role } from "@/lib/types";
import type { ActFn } from "./view-types";

export type DemoAccount = {
  user?: { email: string } | null;
  profile?: { role?: string };
} | null;

const accountRoleLabels: Record<string, string> = {
  candidate: "Candidate",
  recruiter: "Recruiter",
  issuer: "Issuer",
  reviewer: "Reviewer",
  coordinator: "Placement Coordinator",
};

/**
 * Shared data + action plumbing for the demo-scoped pages (/review,
 * /transparency, /notifications). Each page fetches its own API route for
 * data and posts mutations to the existing `/api/demo` action endpoint,
 * so the pages and the dashboard tab can never disagree about state.
 * A 403 that says "Start a demo first" means no scenario exists yet;
 * any other 403 is surfaced as an error (e.g. the review permission gate).
 */
export function useDemoPage<T>(endpoint: string) {
  const [data, setData] = useState<T | null>(null);
  const [boot, setBoot] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [started, setStarted] = useState(true);
  const [account, setAccount] = useState<DemoAccount>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch(endpoint, { cache: "no-store" });
      if (r.status === 403) {
        const d = (await r.json().catch(() => ({}))) as { error?: string };
        if (String(d.error || "").includes("Start a demo")) setStarted(false);
        else setError(String(d.error || "Not allowed."));
        return;
      }
      if (!r.ok) {
        setError("Could not load this page. Please retry.");
        return;
      }
      setStarted(true);
      setError("");
      setData((await r.json()) as T);
    } finally {
      setBoot(false);
    }
  }, [endpoint]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) setAccount(d as DemoAccount);
      })
      .catch(() => undefined);
  }, []);

  const act: ActFn = useCallback(
    async (body, success) => {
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
        await refresh();
        if (success) setMessage(success);
        return d;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Please retry.");
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const startDemo = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start" }),
      });
      if (!r.ok) throw new Error("Could not start the demo.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  const switchRole = useCallback(
    (role: Role) => void act({ action: "role", role }),
    [act],
  );

  const accountRoleLabel =
    accountRoleLabels[account?.profile?.role ?? "candidate"] ?? "Candidate";

  return {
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
  };
}
