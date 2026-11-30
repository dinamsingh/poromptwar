import { randomUUID, createHash } from "node:crypto";
import type { State } from "../types";

/** Genesis prev-hash for the first audit entry of a scenario. */
export const AUDIT_GENESIS = "GENESIS";

/** Tamper-evident hash for one audit entry, chained on the previous hash. */
export function auditHash(
  prevHash: string,
  entry: {
    actor: string;
    action: string;
    object: string;
    outcome: string;
    at: string;
  },
): string {
  return createHash("sha256")
    .update(
      [
        prevHash,
        entry.actor,
        entry.action,
        entry.object,
        entry.outcome,
        entry.at,
      ].join("|"),
    )
    .digest("hex");
}

export function audit(
  s: State,
  action: string,
  object: string,
  outcome = "Success",
) {
  const prevHash =
    s.audit.length > 0 ? s.audit[s.audit.length - 1].hash : AUDIT_GENESIS;
  const at = new Date().toISOString();
  const entry = {
    id: randomUUID(),
    actor: s.role,
    action,
    object,
    outcome,
    at,
  };
  s.audit.push({ ...entry, prevHash, hash: auditHash(prevHash, entry) });
}

/**
 * Verify the hash chain of a scenario's audit log. Returns false when any
 * entry's prev-hash link is broken or its content no longer matches its hash.
 * Entries written before hash-chaining are re-chained on load by
 * normalizeState, so a stored legacy log still verifies.
 */
export function verifyAuditChain(s: State): boolean {
  let prev = AUDIT_GENESIS;
  for (const e of s.audit) {
    if (!e.hash || e.prevHash !== prev) return false;
    if (
      auditHash(prev, {
        actor: e.actor,
        action: e.action,
        object: e.object,
        outcome: e.outcome,
        at: e.at,
      }) !== e.hash
    )
      return false;
    prev = e.hash;
  }
  return true;
}
