import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { fixtureBytes } from "@/lib/fixtures.generated";
import { z } from "zod";
import { createScenario, read, mutate, limit } from "@/lib/store";
import { allowedMutationOrigin } from "@/lib/live-config";
import {
  Denied,
  view,
  upload,
  requestAccess,
  grant,
  revoke,
  disclosure,
  report,
  decide,
  appeal,
  lifecycle,
  requireRole,
  audit,
  reviewSubmission,
  issueOffer,
  requestOrg,
  reviewOrg,
  markNotificationsRead,
  ORIGINAL_HASH,
  CHANGED_HASH,
  type Role,
} from "@/lib/domain";
import { compensationText, extractEvidence } from "@/lib/evidence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cookie = "ot_demo";
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      Vary: "Cookie",
    },
  });

async function token(req: NextRequest) {
  const t = req.cookies.get(cookie)?.value;
  if (!t || !(await read(t))) throw new Denied("Start a demo first.");
  return t;
}

function csrf(req: NextRequest) {
  if (!allowedMutationOrigin(req.headers.get("origin")))
    throw new Denied("Request origin rejected.");
}

const action = z.discriminatedUnion("action", [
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
  z.object({ action: z.literal("readNotifications") }),
]);

function error(e: unknown) {
  if (e instanceof Denied) return json({ error: e.message }, 403);
  if (e instanceof z.ZodError)
    return json({ error: "Check the supplied fields and try again." }, 400);
  const msg = e instanceof Error ? e.message : "Request failed";
  return json({ error: msg }, msg.startsWith("Rate limit") ? 429 : 400);
}

export async function GET(req: NextRequest) {
  try {
    const s = (await read(await token(req)))!;
    return json(view(s));
  } catch (e) {
    return error(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    csrf(req);
    if (
      Number(req.headers.get("content-length") || 0) >
      3 * 1024 * 1024 + 10000
    )
      return json({ error: "PDF must be 3 MiB or smaller." }, 413);
    const reader = req.body?.getReader();
    let total = 0;
    const chunks: Uint8Array[] = [];
    if (reader) {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        total += part.value.length;
        if (total > 3 * 1024 * 1024 + 10000) {
          await reader.cancel();
          return json({ error: "Request exceeds the 3 MiB PDF limit." }, 413);
        }
        chunks.push(part.value);
      }
    }
    const raw = Buffer.concat(chunks);
    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const t = await token(req);
      await limit("upload:" + t, 30, 3600);
      const s = (await read(t))!;
      requireRole(s, "candidate");
      const form = await new Response(raw, {
        headers: { "content-type": req.headers.get("content-type")! },
      }).formData();
      const file = form.get("file");
      if (
        !(file instanceof File) ||
        !file.name.toLowerCase().endsWith(".pdf") ||
        file.type !== "application/pdf"
      )
        throw new Error(
          "Choose an application/pdf file with a .pdf extension.",
        );
      if (file.size > 3 * 1024 * 1024 || file.size === 0)
        throw new Error("PDF must be nonempty and 3 MiB or smaller.");
      const bytes = Buffer.from(await file.arrayBuffer());
      if (bytes.subarray(0, 5).toString() !== "%PDF-")
        throw new Error("Invalid PDF signature.");
      const hash = createHash("sha256").update(bytes).digest("hex");
      if (![ORIGINAL_HASH, CHANGED_HASH].includes(hash))
        throw new Denied(
          "Public demo accepts only the two bundled fictional PDFs. Private uploads are closed.",
        );
      await compensationText(bytes);
      const ref = z.string().min(1).max(80).parse(form.get("reference"));
      const receipt = await mutate(t, (s) =>
        upload(
          s,
          hash,
          hash === ORIGINAL_HASH ? "issuer-original.pdf" : "candidate-copy.pdf",
          ref,
        ),
      );
      return json({ receipt });
    }
    const body = action.parse(JSON.parse(raw.toString("utf8")));
    if (body.action === "start" || body.action === "restart") {
      if (body.action === "restart") {
        const old = await token(req);
        await limit("restart:" + old, 10, 3600);
      }
      // Global database-backed cap avoids trusting spoofable forwarded IP headers.
      await limit("demo-global", 500, 3600);
      const existing = req.cookies.get(cookie)?.value;
      const t =
        body.action === "start" && existing && (await read(existing))
          ? existing
          : await createScenario();
      const res = json(view((await read(t))!));
      res.cookies.set(cookie, t, {
        httpOnly: true,
        sameSite: "lax",
        secure: req.headers.get("origin")?.startsWith("https:") || false,
        path: "/",
        maxAge: 7 * 86400,
      });
      return res;
    }
    const t = await token(req);
    await limit("operations:" + t, 500, 3600);
    if (body.action === "extract") {
      const before = (await read(t))!;
      requireRole(before, "reviewer", "issuer");
      if (!before.submissions.some((x) => x.id === body.id))
        throw new Denied("Submission not found.");
      await limit(
        "ai-global:" + new Date().toISOString().slice(0, 10),
        Number(process.env.AI_GLOBAL_DAILY_LIMIT || 100),
        86400,
      );
      const file = await mutate(t, (s) => {
        requireRole(s, "reviewer", "issuer");
        const sub = s.submissions.find((x) => x.id === body.id);
        if (!sub) throw new Denied("Submission not found.");
        if (s.aiCalls >= 6)
          throw new Error(
            "Demo extraction quota reached. Continue with manual review.",
          );
        s.aiCalls++;
        return sub.file;
      });
      const text = await compensationText(fixtureBytes(file));
      const evidence = await extractEvidence(text);
      await mutate(t, (s) => {
        const sub = s.submissions.find((x) => x.id === body.id);
        if (sub) {
          sub.evidence = evidence;
          audit(s, "Evidence extraction", sub.id, evidence.source);
        }
      });
      return json({ evidence });
    }
    if (body.action === "request") await limit("request:" + t, 30, 3600);
    const result = await mutate(t, (s) => {
      switch (body.action) {
        case "review":
          return reviewSubmission(s, body.id, body.status, body.reason);
        case "role":
          s.role = body.role as Role;
          return { role: s.role };
        case "request":
          return requestAccess(s, body.code);
        case "grant":
          return grant(
            s,
            body.recipient,
            body.fields,
            body.minutes,
            body.offerId,
          );
        case "revoke":
          return revoke(s, body.id);
        case "disclosure":
          return disclosure(s, body.offerId);
        case "report":
          return report(
            s,
            body.id ?? null,
            body.evidence,
            body.subjectType,
            body.subject,
          );
        case "decide":
          return decide(s, body.id, body.decision, body.reason);
        case "appeal":
          return appeal(s, body.id, body.reason);
        case "lifecycle":
          lifecycle(s, body.value, body.offerId);
          return { status: "Updated" };
        case "issueOffer":
          return issueOffer(s, body);
        case "requestOrg":
          return requestOrg(s, body.name, body.domain, body.evidenceNote);
        case "reviewOrg":
          return reviewOrg(s, body.orgId, body.approve, body.reason);
        case "readNotifications":
          return markNotificationsRead(s);
      }
    });
    return json(result);
  } catch (e) {
    return error(e);
  }
}
