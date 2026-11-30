import { randomUUID } from "node:crypto";
import { parseEmlHeaders, type EmlSummary } from "../eml";
import { Denied, isRestricted, normalizeState, requireRole } from "./state";
import { audit } from "./audit";
import { notify } from "./notifications";
import type { Case, Role, State, SubjectType } from "../types";

function subjectRoleForCase(c: Case): Role {
  if (c.subjectType === "candidate") return "candidate";
  if (c.subjectType === "recruiter") {
    return c.subject === "other-recruiter" ? "other-recruiter" : "recruiter";
  }
  return "issuer";
}

export function report(
  s: State,
  submissionId: string | null,
  evidence: string,
  subjectType: SubjectType = "candidate",
  subject = "asha",
  emlText?: string,
) {
  normalizeState(s);
  requireRole(
    s,
    "candidate",
    "recruiter",
    "other-recruiter",
    "issuer",
    "reviewer",
  );
  if (evidence.trim().length < 12)
    throw new Error("Describe private evidence in at least 12 characters.");
  if (submissionId) {
    const sub = s.submissions.find((x) => x.id === submissionId);
    if (!sub) throw new Denied("Evidence not found in this scenario.");
    if (["recruiter", "other-recruiter"].includes(s.role))
      throw new Denied("Recruiters cannot access candidate documents.");
  }
  let emlSummary: EmlSummary | undefined;
  if (emlText && emlText.trim()) {
    emlSummary = parseEmlHeaders(emlText);
  }
  const c: Case = {
    id: randomUUID(),
    subject,
    subjectType,
    submissionId: submissionId || "",
    evidence: evidence.trim(),
    filedByRole: s.role,
    emlSummary,
    status: "Investigating",
    reason: "",
    appeal: "",
    history: [],
  };
  s.cases.push(c);
  audit(s, "Investigation opened", `${subjectType}:${subject}`);
  notify(
    s,
    "reviewer",
    `New investigation (${subjectType})`,
    `Report filed against ${subject}. Review evidence before any restriction.`,
  );
  return c;
}

export function decide(s: State, id: string, decision: string, reason: string) {
  normalizeState(s);
  requireRole(s, "reviewer");
  const c = s.cases.find((c) => c.id === id);
  if (!c) throw new Denied("Case not found.");
  if (reason.trim().length < 12)
    throw new Error("Give a decision reason of at least 12 characters.");
  const allowed =
    c.status === "Appealed"
      ? ["Overturned", "Upheld"]
      : c.status === "Investigating"
        ? ["Dismissed", "Confirmed"]
        : [];
  if (!allowed.includes(decision)) throw new Error("Invalid case transition.");
  c.status = decision as Case["status"];
  c.reason = reason.trim();
  c.history.push({
    action: decision,
    reason: reason.trim(),
    at: new Date().toISOString(),
  });
  audit(s, `Case ${decision}`, id);
  notify(
    s,
    subjectRoleForCase(c),
    `Case ${decision} (${c.subjectType})`,
    reason.trim(),
  );
  return c;
}

export function appeal(s: State, id: string, reason: string) {
  normalizeState(s);
  requireRole(s, "candidate", "recruiter", "other-recruiter", "issuer");
  const c = s.cases.find((item) => item.id === id);
  const authorized =
    c &&
    ((c.subjectType === "candidate" &&
      s.role === "candidate" &&
      c.subject === "asha") ||
      (c.subjectType === "recruiter" &&
        ["recruiter", "other-recruiter"].includes(s.role) &&
        c.subject === s.role) ||
      (c.subjectType === "company" &&
        s.role === "issuer" &&
        s.organizations.some((o) => o.id === c.subject)));
  if (!c || !authorized || c.status !== "Confirmed")
    throw new Denied("No appealable decision for you.");
  if (reason.trim().length < 12)
    throw new Error("Give an appeal reason of at least 12 characters.");
  c.appeal = reason.trim();
  c.status = "Appealed";
  c.history.push({
    action: "Appealed",
    reason: reason.trim(),
    at: new Date().toISOString(),
  });
  audit(s, "Appeal filed", id);
  notify(
    s,
    "reviewer",
    `Appeal filed (${c.subjectType}: ${c.subject})`,
    reason.trim(),
  );
  return c;
}

export function visibleCasesForRole(s: State): Case[] {
  if (s.role === "reviewer") return s.cases;
  if (s.role === "candidate")
    return s.cases.filter(
      (c) => c.subjectType === "candidate" && c.subject === "asha",
    );
  if (s.role === "recruiter" || s.role === "other-recruiter")
    return s.cases.filter(
      (c) => c.subjectType === "recruiter" && c.subject === s.role,
    );
  if (s.role === "issuer")
    return s.cases.filter((c) => c.subjectType === "company");
  return [];
}

export function restrictedForRole(s: State): boolean {
  if (s.role === "candidate") return isRestricted(s, "candidate", "asha");
  if (s.role === "recruiter" || s.role === "other-recruiter")
    return isRestricted(s, "recruiter", s.role);
  if (s.role === "issuer") return isRestricted(s, "company", "neem");
  return false;
}
