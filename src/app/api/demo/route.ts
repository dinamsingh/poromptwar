import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { fixtureBytes } from "@/lib/fixtures.generated";
import { createScenario, read, mutate, limit } from "@/lib/store";
import {
  isHttpsRequest,
  privateJson,
  readBoundedBody,
  requireOrigin,
} from "@/lib/http";
import { demoActionSchema } from "@/lib/demo-actions";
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
  audit,
  reviewSubmission,
  issueOffer,
  requestOrg,
  reviewOrg,
  recordDnsCheck,
  markNotificationsRead,
  ORIGINAL_HASH,
  CHANGED_HASH,
  type Role,
} from "@/lib/domain";
import { compensationText, extractEvidenceCached } from "@/lib/evidence";
import { extractDocumentText } from "@/lib/ocr";
import { verifyOrgDomain } from "@/lib/dns";
import { analyzePdfDocument } from "@/lib/forensics";
import { requirePermission } from "@/lib/auth/permissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cookie = "ot_demo";
const MAX_PDF_BODY = 3 * 1024 * 1024 + 10000;

async function token(req: NextRequest) {
  const t = req.cookies.get(cookie)?.value;
  if (!t || !(await read(t))) throw new Denied("Start a demo first.");
  return t;
}

function errorResponse(e: unknown) {
  if (e instanceof Denied) return privateJson({ error: e.message }, 403);
  if (e instanceof z.ZodError)
    return privateJson(
      { error: "Check the supplied fields and try again." },
      400,
    );
  const msg = e instanceof Error ? e.message : "Request failed";
  return privateJson({ error: msg }, msg.startsWith("Rate limit") ? 429 : 400);
}

export async function GET(req: NextRequest) {
  try {
    const s = (await read(await token(req)))!;
    return privateJson(view(s));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireOrigin(req);
    const raw = await readBoundedBody(req, MAX_PDF_BODY);
    if (!raw)
      return privateJson({ error: "PDF must be 3 MiB or smaller." }, 413);

    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const t = await token(req);
      await limit("upload:" + t, 30, 3600);
      const s = (await read(t))!;
      requirePermission(s, "offer.upload");
      const form = await new Response(new Uint8Array(raw), {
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
          "Public demo accepts only the two bundled fictional PDFs. Use authenticated /api/private for custom uploads.",
        );
      try {
        await compensationText(bytes);
      } catch (e) {
        if (
          e instanceof Error &&
          e.message.startsWith("No selectable compensation text")
        ) {
          const ocr = await extractDocumentText(bytes);
          if (!ocr.text) throw e;
        } else throw e;
      }
      const priorDocs = s.submissions
        .filter((x) => x.forensics?.textShingles?.length)
        .map((x) => ({ id: x.id, shingles: x.forensics!.textShingles }));
      const forensics = await analyzePdfDocument(bytes, priorDocs);
      const ref = z.string().min(1).max(80).parse(form.get("reference"));
      const receipt = await mutate(t, (st) =>
        upload(
          st,
          hash,
          hash === ORIGINAL_HASH ? "issuer-original.pdf" : "candidate-copy.pdf",
          ref,
          "asha",
          forensics,
        ),
      );
      return privateJson({ receipt });
    }

    const body = demoActionSchema.parse(JSON.parse(raw.toString("utf8")));
    if (body.action === "start" || body.action === "restart") {
      if (body.action === "restart") {
        const old = await token(req);
        await limit("restart:" + old, 10, 3600);
      }
      await limit("demo-global", 500, 3600);
      const existing = req.cookies.get(cookie)?.value;
      const t =
        body.action === "start" && existing && (await read(existing))
          ? existing
          : await createScenario();
      const res = privateJson(view((await read(t))!));
      res.cookies.set(cookie, t, {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttpsRequest(req),
        path: "/",
        maxAge: 7 * 86400,
      });
      return res;
    }

    const t = await token(req);
    await limit("operations:" + t, 500, 3600);
    if (body.action === "checkDomain") {
      await limit("check-domain:" + t, 30, 3600);
      const before = (await read(t))!;
      const org = before.organizations.find((o) => o.id === body.orgId);
      if (!org || !org.domain) throw new Denied("Organization not found.");
      const check = await verifyOrgDomain(org.domain);
      const result = await mutate(t, (s) =>
        recordDnsCheck(s, body.orgId, check),
      );
      return privateJson(result);
    }
    if (body.action === "extract") {
      const before = (await read(t))!;
      requirePermission(before, "submission.extract");
      if (!before.submissions.some((x) => x.id === body.id))
        throw new Denied("Submission not found.");
      await limit(
        "ai-global:" + new Date().toISOString().slice(0, 10),
        Number(process.env.AI_GLOBAL_DAILY_LIMIT || 100),
        86400,
      );
      const subMeta = await mutate(t, (s) => {
        requirePermission(s, "submission.extract");
        const sub = s.submissions.find((x) => x.id === body.id);
        if (!sub) throw new Denied("Submission not found.");
        if (s.aiCalls >= 6)
          throw new Error(
            "Demo extraction quota reached. Continue with manual review.",
          );
        s.aiCalls++;
        return {
          file: sub.file as "issuer-original.pdf" | "candidate-copy.pdf",
          digest: sub.digest,
        };
      });
      let text: string;
      try {
        text = await compensationText(fixtureBytes(subMeta.file));
      } catch (e) {
        if (
          e instanceof Error &&
          e.message.startsWith("No selectable compensation text")
        ) {
          const ocr = await extractDocumentText(fixtureBytes(subMeta.file));
          if (!ocr.text) throw e;
          text = ocr.text;
        } else throw e;
      }
      const evidence = await extractEvidenceCached(text, subMeta.digest);
      await mutate(t, (s) => {
        const sub = s.submissions.find((x) => x.id === body.id);
        if (sub) {
          sub.evidence = evidence;
          audit(s, "Evidence extraction", sub.id, evidence.source);
        }
      });
      return privateJson({ evidence });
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
            body.emlText,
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
    return privateJson(result);
  } catch (e) {
    return errorResponse(e);
  }
}
