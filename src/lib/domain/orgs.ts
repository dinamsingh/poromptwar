import { randomUUID } from "node:crypto";
import { requirePermission } from "../auth/permissions";
import { Denied, normalizeState } from "./state";
import { audit } from "./audit";
import { notify } from "./notifications";
import type { DnsTxtCheck } from "../dns";
import type { Organization, State } from "../types";

export function requestOrg(
  s: State,
  name: string,
  domain: string,
  evidenceNote: string,
): Organization {
  normalizeState(s);
  requirePermission(s, "org.request");
  const cleanName = name.trim();
  const cleanDomain = domain.trim().toLowerCase();
  const cleanNote = evidenceNote.trim();
  if (cleanName.length < 2 || cleanDomain.length < 4 || cleanNote.length < 12) {
    throw new Error(
      "Provide organization name, corporate domain, and 12+ character verification evidence.",
    );
  }
  if (
    s.organizations.some(
      (o) =>
        o.name.toLowerCase() === cleanName.toLowerCase() ||
        o.domain?.toLowerCase() === cleanDomain,
    )
  ) {
    throw new Error("An organization with this name or domain already exists.");
  }
  const id = `org-${randomUUID().slice(0, 6)}`;
  const org: Organization = {
    id,
    name: cleanName,
    domain: cleanDomain,
    approved: false,
    approvedBy: "",
    evidenceNote: cleanNote,
  };
  s.organizations.push(org);
  s.memberships.push({ user: "issuer", org: id, approved: false });
  audit(s, "Organization verification requested", cleanName, "Pending");
  notify(
    s,
    "reviewer",
    `Org verification pending: ${cleanName}`,
    `Review domain (${cleanDomain}) and corporate evidence before granting issuance rights.`,
  );
  return org;
}

export function reviewOrg(
  s: State,
  orgId: string,
  approve: boolean,
  reason: string,
): Organization {
  normalizeState(s);
  requirePermission(s, "org.review");
  const org = s.organizations.find((o) => o.id === orgId);
  if (!org) throw new Denied("Organization not found.");
  if (reason.trim().length < 12) {
    throw new Error(
      "Give an approval/rejection reason of at least 12 characters.",
    );
  }
  org.approved = approve;
  org.rejected = !approve;
  org.approvedBy = approve ? "reviewer" : "";
  org.reviewReason = reason.trim();
  for (const m of s.memberships) {
    if (m.org === orgId && m.user === "issuer") {
      m.approved = approve;
    }
  }
  audit(
    s,
    approve ? "Organization approved" : "Organization rejected",
    org.name,
    approve ? "Approved" : "Rejected",
  );
  notify(
    s,
    "issuer",
    `${org.name} ${approve ? "approved" : "rejected"}`,
    reason.trim(),
  );
  return org;
}

export function recordDnsCheck(
  s: State,
  orgId: string,
  check: DnsTxtCheck,
): Organization {
  normalizeState(s);
  requirePermission(s, "org.dnsCheck");
  const org = s.organizations.find((o) => o.id === orgId);
  if (!org) throw new Denied("Organization not found.");
  org.dnsCheckedAt = check.checkedAt;
  org.dnsTxtFound = check.checked;
  org.dnsMarkerFound = check.markerFound;
  org.dnsError = check.error ?? undefined;
  audit(
    s,
    "Organization DNS checked",
    org.name,
    check.markerFound
      ? "Marker found"
      : check.checked
        ? "No marker"
        : "Lookup failed",
  );
  return org;
}
