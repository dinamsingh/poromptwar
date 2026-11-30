import { Denied } from "../domain/state";
import type { Role, State } from "../types";

/**
 * Formal RBAC permission matrix. Every mutation in the demo domain checks
 * one named permission here instead of an ad-hoc role list, so a new role
 * or a new action has exactly one place to change.
 *
 * Role notes (grounded in the code, not invented):
 * - The database role `coordinator` is the placement view. In the demo
 *   that view is the `student` role tab ("Placement" / group insights), so
 *   the matrix grants it read-only placement permissions.
 * - `other-recruiter` is an isolation-test persona, not a real role: it
 *   may request and read consent like a recruiter, but it has no document
 *   or issuer access.
 * - Read permissions (`audit.read`, `analytics.read`, `org.read`) are
 *   enforced by the existing view-layer gating in `src/lib/domain/view.ts`
 *   (which fields each role's view contains); mutation permissions are
 *   enforced by `requirePermission()` below. Both are listed here so the
 *   matrix is the single source of truth.
 */
export type Permission =
  | "offer.upload"
  | "offer.issue"
  | "offer.lifecycle"
  | "submission.review"
  | "submission.extract"
  | "consent.request"
  | "consent.grant"
  | "consent.revoke"
  | "consent.read"
  | "case.report"
  | "case.decide"
  | "case.appeal"
  | "org.request"
  | "org.review"
  | "org.dnsCheck"
  | "document.read"
  | "audit.read"
  | "analytics.read"
  | "org.read"
  | "verify.public";

export const PERMISSIONS: readonly Permission[] = [
  "offer.upload",
  "offer.issue",
  "offer.lifecycle",
  "submission.review",
  "submission.extract",
  "consent.request",
  "consent.grant",
  "consent.revoke",
  "consent.read",
  "case.report",
  "case.decide",
  "case.appeal",
  "org.request",
  "org.review",
  "org.dnsCheck",
  "document.read",
  "audit.read",
  "analytics.read",
  "org.read",
  "verify.public",
];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  candidate: [
    "offer.upload",
    "offer.lifecycle",
    "consent.grant",
    "consent.revoke",
    "case.report",
    "case.appeal",
    "document.read",
    "audit.read",
    "analytics.read",
    "org.read",
    "verify.public",
  ],
  recruiter: [
    "consent.request",
    "consent.read",
    "case.report",
    "case.appeal",
    "verify.public",
  ],
  "other-recruiter": [
    "consent.request",
    "consent.read",
    "case.report",
    "case.appeal",
    "verify.public",
  ],
  issuer: [
    "offer.issue",
    "offer.lifecycle",
    "submission.review",
    "submission.extract",
    "case.report",
    "case.appeal",
    "org.request",
    "org.dnsCheck",
    "document.read",
    "audit.read",
    "org.read",
    "verify.public",
  ],
  reviewer: [
    "submission.review",
    "submission.extract",
    "case.report",
    "case.decide",
    "org.review",
    "org.dnsCheck",
    "document.read",
    "audit.read",
    "analytics.read",
    "org.read",
    "verify.public",
  ],
  // Placement-coordinator view: read-only cohort analytics, nothing else.
  student: ["analytics.read", "verify.public"],
};

/** Permissions granted to a role. Returns a copy; the matrix is read-only. */
export function rolePermissions(role: Role): Permission[] {
  return [...(ROLE_PERMISSIONS[role] ?? [])];
}

/** True when the role holds the permission. Unknown roles hold nothing. */
export function can(role: Role, permission: Permission): boolean {
  return (ROLE_PERMISSIONS[role] ?? []).includes(permission);
}

/**
 * Mutation gate: throws Denied with the same message `requireRole` used,
 * so existing error surfaces (403 via the demo route) do not change.
 */
export function requirePermission(s: State, permission: Permission): void {
  if (!can(s.role, permission)) {
    throw new Denied("You do not have permission for this action.");
  }
}
