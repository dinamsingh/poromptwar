import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Denied } from "./domain";

const BUCKET = "offer-documents";

export type MatchedOffer = {
  id: string;
  original_sha256: string;
  verification: string;
  valid_until: string;
  lifecycle: string;
  issuer_id: string;
};

/**
 * Pure verification decision for an authenticated upload: Verified only on
 * an exact SHA-256 match to a current, verified issued offer for the same
 * reference. Anything else is Pending Verification for human review.
 */
export function resolveSubmissionVerification(
  matched: MatchedOffer | null,
  digest: string,
): { verification: "Verified" | "Pending Verification"; reason: string } {
  if (
    matched &&
    matched.original_sha256.toLowerCase() === digest.toLowerCase() &&
    matched.verification === "Verified" &&
    Date.parse(matched.valid_until) > Date.now() &&
    !["Declined", "Withdrawn"].includes(matched.lifecycle)
  ) {
    return {
      verification: "Verified",
      reason:
        "Exact SHA-256 match to the approved issuer original for this reference; offer is within validity. Compensation comes from the issuer record.",
    };
  }
  return {
    verification: "Pending Verification",
    reason:
      "No current authorized exact match. Human review is required; no fraud decision has been made.",
  };
}

async function findMatchedOffer(
  session: SupabaseClient,
  userId: string,
  reference: string,
): Promise<MatchedOffer | null> {
  const { data } = await session
    .from("issued_offers")
    .select("id,original_sha256,verification,valid_until,lifecycle,issuer_id")
    .eq("candidate_id", userId)
    .in("reference", [reference, reference.toUpperCase()])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as MatchedOffer | null) ?? null;
}

/**
 * Persist an authenticated upload: store the PDF bytes in the private
 * bucket, create the submission row (the review queue), and audit it.
 * Re-uploading the same document returns the existing submission instead
 * of creating a duplicate. The service client is used because the bucket
 * and the write paths are server-only by policy; ownership
 * (candidate_id = the signed-in user) is enforced here in code.
 */
export async function savePrivateSubmission(
  session: SupabaseClient,
  service: SupabaseClient,
  input: {
    userId: string;
    reference: string;
    digest: string;
    bytes: Buffer;
    evidence: unknown;
  },
): Promise<{
  submissionId: string;
  verification: string;
  storagePath: string;
  offerId: string | null;
}> {
  const matched = await findMatchedOffer(
    session,
    input.userId,
    input.reference,
  );
  const { data: existing } = await service
    .from("submitted_documents")
    .select("id,verification,private_path,offer_id")
    .eq("candidate_id", input.userId)
    .eq("reference", input.reference)
    .eq("digest", input.digest)
    .maybeSingle();
  if (existing) {
    return {
      submissionId: existing.id as string,
      verification: existing.verification as string,
      storagePath: existing.private_path as string,
      offerId: (existing.offer_id as string | null) ?? null,
    };
  }
  const storagePath = `private/${input.userId}/${randomUUID()}.pdf`;
  const { error: uploadError } = await service.storage
    .from(BUCKET)
    .upload(storagePath, input.bytes, {
      contentType: "application/pdf",
      upsert: false,
    });
  if (uploadError) throw new Error("Document could not be saved.");
  const decision = resolveSubmissionVerification(matched, input.digest);
  const { data: row, error: insertError } = await service
    .from("submitted_documents")
    .insert({
      candidate_id: input.userId,
      offer_id: matched?.id ?? null,
      reference: input.reference,
      digest: input.digest,
      private_path: storagePath,
      verification: decision.verification,
      reason: decision.reason,
      evidence: input.evidence ?? null,
    })
    .select("id")
    .single();
  if (insertError || !row) throw new Error("Submission could not be recorded.");
  try {
    await service.from("audit_events").insert({
      actor_id: input.userId,
      candidate_id: input.userId,
      action: "Document submitted",
      object_id: row.id,
      outcome: decision.verification,
    });
  } catch {
    // Audit is best-effort; the submission itself is already recorded.
  }
  return {
    submissionId: row.id as string,
    verification: decision.verification,
    storagePath,
    offerId: matched?.id ?? null,
  };
}

async function callerMayReview(
  session: SupabaseClient,
  service: SupabaseClient,
  userId: string,
  offerId: string | null,
): Promise<boolean> {
  const { data: profile } = await session
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();
  if (profile?.role === "reviewer") return true;
  const { data: admin } = await session
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (admin) return true;
  if (profile?.role !== "issuer" || !offerId) return false;
  const { data: offer } = await service
    .from("issued_offers")
    .select("issuer_id")
    .eq("id", offerId)
    .single();
  if (!offer) return false;
  const { data: membership } = await session
    .from("memberships")
    .select("organization_id")
    .eq("user_id", userId)
    .eq("organization_id", offer.issuer_id)
    .eq("role", "issuer")
    .eq("approved", true)
    .maybeSingle();
  return Boolean(membership);
}

/**
 * Decide a queued private submission. Reviewers and admins may review any
 * submission; an issuer may review only submissions linked to an offer of
 * an organization they belong to. A submission with no linked issued offer
 * can only be Rejected, never Verified.
 */
export async function reviewPrivateSubmission(
  session: SupabaseClient,
  service: SupabaseClient,
  input: {
    userId: string;
    submissionId: string;
    status: "Verified" | "Rejected";
    reason: string;
  },
): Promise<{ submissionId: string; verification: string }> {
  if (input.reason.trim().length < 12)
    throw new Error("A review reason of at least 12 characters is required.");
  const { data: sub } = await service
    .from("submitted_documents")
    .select("id,offer_id")
    .eq("id", input.submissionId)
    .single();
  if (!sub) throw new Denied("Submission not found.");
  const offerId = (sub.offer_id as string | null) ?? null;
  if (!(await callerMayReview(session, service, input.userId, offerId)))
    throw new Denied("Submission is not assigned to this reviewer.");
  if (input.status === "Verified") {
    if (!offerId)
      throw new Denied("An unlinked submission cannot be verified.");
    const { data: offer } = await service
      .from("issued_offers")
      .select("verification,valid_until,lifecycle")
      .eq("id", offerId)
      .single();
    if (
      !offer ||
      offer.verification !== "Verified" ||
      Date.parse(offer.valid_until as string) <= Date.now() ||
      ["Declined", "Withdrawn"].includes(offer.lifecycle as string)
    )
      throw new Denied(
        "An inactive issuer or expired offer cannot be verified.",
      );
  }
  const { error } = await service
    .from("submitted_documents")
    .update({
      verification: input.status,
      reason: `Human review: ${input.reason.trim()}`,
    })
    .eq("id", input.submissionId);
  if (error) throw new Error("Review could not be recorded.");
  try {
    await service.from("audit_events").insert({
      actor_id: input.userId,
      candidate_id: null,
      action: `Submission ${input.status}`,
      object_id: input.submissionId,
      outcome: input.status,
    });
  } catch {
    // Audit is best-effort; the decision itself is already recorded.
  }
  return { submissionId: input.submissionId, verification: input.status };
}
