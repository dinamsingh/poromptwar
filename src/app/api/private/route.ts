import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { liveAuthConfigured, allowedMutationOrigin } from "@/lib/live-config";
import { privateJson, readBoundedBody } from "@/lib/http";
import { sessionClient, serviceClient } from "@/lib/supabase/server";
import { analyzePdfDocument } from "@/lib/forensics";
import { compensationText, extractEvidenceCached } from "@/lib/evidence";
import { extractDocumentText } from "@/lib/ocr";
import {
  reviewPrivateSubmission,
  savePrivateSubmission,
  requirePrivateCandidate,
} from "@/lib/private-submission";
import { Denied } from "@/lib/domain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PDF_BODY = 3 * 1024 * 1024 + 10000;

const rpcAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("requestAccess"), code: z.string().uuid() }),
  z.object({
    action: z.literal("grantAccess"),
    offerId: z.string().uuid(),
    recipientId: z.string().uuid(),
    fields: z.array(z.enum(["existence", "ctc", "fixed", "variable"])).min(1),
    minutes: z.number().int().min(1).max(10080),
  }),
  z.object({ action: z.literal("revokeAccess"), grantId: z.string().uuid() }),
  z.object({ action: z.literal("readShared"), code: z.string().uuid() }),
  z.object({
    action: z.literal("reviewSubmission"),
    submissionId: z.string().uuid(),
    status: z.enum(["Verified", "Rejected"]),
    reason: z.string().min(12).max(500),
  }),
]);

async function authenticatedSession() {
  const db = await sessionClient();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user || !user.email_confirmed_at) return null;
  return { db, user };
}

/**
 * Private RLS-enforced workspace endpoint.
 * Remains closed (503) whenever live Supabase auth is not configured.
 */
export async function GET() {
  if (!liveAuthConfigured()) {
    return privateJson(
      {
        error: "Private product requires configured Supabase authentication.",
      },
      503,
    );
  }
  const auth = await authenticatedSession();
  if (!auth) return privateJson({ error: "Authentication required." }, 401);

  const [profile, offers, submissions, grants, audit] = await Promise.all([
    auth.db
      .from("profiles")
      .select("id,display_name,request_code,role")
      .eq("id", auth.user.id)
      .single(),
    auth.db
      .from("issued_offers")
      .select(
        "id,reference,role,ctc,fixed,variable,valid_until,verification,lifecycle",
      )
      .limit(25),
    auth.db
      .from("submitted_documents")
      .select("id,reference,digest,verification,reason,created_at,evidence")
      .order("created_at", { ascending: false })
      .limit(25),
    auth.db
      .from("consent_grants")
      .select("id,offer_id,recruiter_id,fields,expires_at,revoked_at")
      .limit(25),
    auth.db
      .from("audit_events")
      .select("id,action,outcome,created_at")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return privateJson({
    user: { id: auth.user.id, email: auth.user.email },
    profile: profile.data ?? null,
    offers: offers.data ?? [],
    submissions: submissions.data ?? [],
    grants: grants.data ?? [],
    audit: audit.data ?? [],
  });
}

export async function POST(req: NextRequest) {
  if (!liveAuthConfigured()) {
    return privateJson(
      {
        error: "Private product requires configured Supabase authentication.",
      },
      503,
    );
  }
  if (!allowedMutationOrigin(req.headers.get("origin"))) {
    return privateJson({ error: "Request origin rejected." }, 403);
  }
  const auth = await authenticatedSession();
  if (!auth) return privateJson({ error: "Authentication required." }, 401);

  try {
    const multipart = req.headers
      .get("content-type")
      ?.includes("multipart/form-data");
    if (multipart) await requirePrivateCandidate(auth.db, auth.user.id);
    const raw = await readBoundedBody(req, MAX_PDF_BODY);
    if (!raw) return privateJson({ error: "PDF exceeds 3 MiB limit." }, 413);

    if (multipart) {
      const form = await new Response(new Uint8Array(raw), {
        headers: { "content-type": req.headers.get("content-type")! },
      }).formData();
      const file = form.get("file");
      const reference = z.string().min(2).max(80).parse(form.get("reference"));
      if (
        !(file instanceof File) ||
        !file.name.toLowerCase().endsWith(".pdf") ||
        file.type !== "application/pdf" ||
        file.size === 0 ||
        file.size > 3 * 1024 * 1024
      ) {
        return privateJson({ error: "Valid PDF up to 3 MiB required." }, 400);
      }
      const bytes = Buffer.from(await file.arrayBuffer());
      if (bytes.subarray(0, 5).toString() !== "%PDF-") {
        return privateJson({ error: "Invalid PDF signature." }, 400);
      }
      const digest = createHash("sha256").update(bytes).digest("hex");
      let text: string;
      try {
        text = await compensationText(bytes);
      } catch (e) {
        if (
          e instanceof Error &&
          e.message.startsWith("No selectable compensation text")
        ) {
          const ocr = await extractDocumentText(bytes);
          if (!ocr.text) throw e;
          text = ocr.text;
        } else throw e;
      }
      const [forensics, evidence] = await Promise.all([
        analyzePdfDocument(bytes),
        extractEvidenceCached(text, digest),
      ]);
      // Persist the document and create the submission (review queue).
      // A successful analysis that is not saved would silently drop the
      // upload, so a storage failure is a 503, not a partial success.
      let receipt;
      try {
        receipt = await savePrivateSubmission(auth.db, serviceClient(), {
          userId: auth.user.id,
          reference,
          digest,
          bytes,
          evidence,
        });
      } catch (e) {
        return privateJson(
          {
            error:
              e instanceof Error ? e.message : "Document could not be saved.",
          },
          503,
        );
      }
      return privateJson({
        reference,
        digest,
        storagePath: receipt.storagePath,
        submissionId: receipt.submissionId,
        verification: receipt.verification,
        forensics: {
          pageCount: forensics.pageCount,
          signals: forensics.signals,
        },
        evidence,
      });
    }

    const body = rpcAction.parse(JSON.parse(raw.toString("utf8")));
    if (body.action === "requestAccess") {
      const { data, error } = await auth.db.rpc("request_access", {
        code: body.code,
      });
      if (error) return privateJson({ error: "Access request denied." }, 403);
      return privateJson(data);
    }
    if (body.action === "grantAccess") {
      const expiry = new Date(Date.now() + body.minutes * 60_000).toISOString();
      const { data, error } = await auth.db.rpc("grant_access", {
        offer: body.offerId,
        recipient: body.recipientId,
        allowed_fields: body.fields,
        expiry,
      });
      if (error) return privateJson({ error: "Consent grant denied." }, 403);
      return privateJson({ grantId: data });
    }
    if (body.action === "revokeAccess") {
      const { error } = await auth.db.rpc("revoke_access", {
        grant_id: body.grantId,
      });
      if (error) return privateJson({ error: "Revocation denied." }, 403);
      return privateJson({ status: "Revoked" });
    }
    if (body.action === "reviewSubmission") {
      const result = await reviewPrivateSubmission(auth.db, serviceClient(), {
        userId: auth.user.id,
        submissionId: body.submissionId,
        status: body.status,
        reason: body.reason,
      });
      return privateJson(result);
    }
    const { data, error } = await auth.db.rpc("read_shared_offer", {
      candidate_code: body.code,
    });
    if (error) return privateJson({ error: "Read denied." }, 403);
    return privateJson(data);
  } catch (e) {
    if (e instanceof Denied) return privateJson({ error: e.message }, 403);
    if (e instanceof z.ZodError || e instanceof SyntaxError) {
      return privateJson({ error: "Invalid private request payload." }, 400);
    }
    return privateJson(
      { error: e instanceof Error ? e.message : "Private request failed." },
      400,
    );
  }
}
