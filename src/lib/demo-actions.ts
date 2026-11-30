import { z } from "zod";

export const demoActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("review"),
    id: z.string().uuid(),
    status: z.enum(["Verified", "Rejected", "Expired", "Pending Verification"]),
    reason: z.string().min(12).max(2000),
  }),
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("restart") }),
  z.object({
    action: z.literal("role"),
    role: z.enum([
      "candidate",
      "issuer",
      "recruiter",
      "other-recruiter",
      "reviewer",
      "student",
    ]),
  }),
  z.object({ action: z.literal("request"), code: z.string().max(80) }),
  z.object({
    action: z.literal("grant"),
    recipient: z.enum(["recruiter", "other-recruiter"]),
    fields: z.array(z.enum(["existence", "ctc", "fixed", "variable"])).min(1),
    minutes: z.number().int().min(1).max(10080),
    offerId: z.string().uuid().optional(),
  }),
  z.object({ action: z.literal("revoke"), id: z.string().uuid() }),
  z.object({
    action: z.literal("disclosure"),
    offerId: z.string().uuid().optional(),
  }),
  z.object({ action: z.literal("extract"), id: z.string().uuid() }),
  z.object({
    action: z.literal("report"),
    id: z.string().uuid().nullable().optional(),
    evidence: z.string().min(12).max(2000),
    subjectType: z.enum(["candidate", "recruiter", "company"]),
    subject: z.string().min(2).max(40),
    emlText: z.string().max(50000).optional(),
  }),
  z.object({
    action: z.literal("decide"),
    id: z.string().uuid(),
    decision: z.enum(["Confirmed", "Dismissed", "Overturned", "Upheld"]),
    reason: z.string().min(12).max(2000),
  }),
  z.object({
    action: z.literal("appeal"),
    id: z.string().uuid(),
    reason: z.string().min(12).max(2000),
  }),
  z.object({
    action: z.literal("lifecycle"),
    value: z.enum(["Offered", "Accepted", "Declined", "Withdrawn", "Joined"]),
    offerId: z.string().uuid().optional(),
  }),
  z.object({
    action: z.literal("issueOffer"),
    issuerId: z.string().min(2).max(40).optional(),
    reference: z.string().min(4).max(60),
    role: z.string().min(2).max(80),
    ctc: z.number().int().positive(),
    fixed: z.number().int().nonnegative(),
    variable: z.number().int().nonnegative(),
    validDays: z.number().int().min(1).max(365).optional(),
  }),
  z.object({
    action: z.literal("requestOrg"),
    name: z.string().min(2).max(80),
    domain: z.string().min(4).max(80),
    evidenceNote: z.string().min(12).max(500),
  }),
  z.object({
    action: z.literal("reviewOrg"),
    orgId: z.string().min(2).max(40),
    approve: z.boolean(),
    reason: z.string().min(12).max(500),
  }),
  z.object({
    action: z.literal("checkDomain"),
    orgId: z.string().min(1).max(80),
  }),
  z.object({ action: z.literal("readNotifications") }),
]);
