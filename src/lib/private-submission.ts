import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Denied } from "./domain";

const BUCKET = "offer-documents";

export async function requirePrivateCandidate(
  session: SupabaseClient,
  userId: string,
) {
  const { data, error } = await session
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();
  if (error || data?.role !== "candidate")
    throw new Denied("Only a candidate account may submit an offer document.");
}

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
  await requirePrivateCandidate(session, input.userId);
  input = {
    ...input,
    reference: input.reference.trim().toUpperCase(),
    digest: input.digest.toLowerCase(),
  };
  if (
    !/^[a-f0-9]{64}$/.test(input.digest) ||
    createHash("sha256").update(input.bytes).digest("hex") !== input.digest
  )
    throw new Error("Document digest does not match its bytes.");
  const matched = await findMatchedOffer(
    session,
    input.userId,
    input.reference,
  );
  const findExisting = () =>
    service
      .from("submitted_documents")
      .select("id,verification,private_path,offer_id")
      .eq("candidate_id", input.userId)
      .eq("reference", input.reference)
      .eq("digest", input.digest)
      .maybeSingle();
  const { data: existing, error: lookupError } = await findExisting();
  if (lookupError) throw new Error("Submission lookup is unavailable.");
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
  if (insertError || !row) {
    // The unique(candidate_id, reference, digest) constraint chooses a winner
    // across workers. Remove only this request's newly-created losing object.
    const { data: winner, error: winnerError } = await findExisting();
    const discardOwnObject = async () => {
      try {
        const { error } = await service.storage
          .from(BUCKET)
          .remove([storagePath]);
        if (error)
          console.warn("Unused private document cleanup needs operator retry.");
      } catch {
        console.warn("Unused private document cleanup needs operator retry.");
      }
    };
    if (!winnerError && winner) {
      if (winner.private_path !== storagePath) await discardOwnObject();
      return {
        submissionId: winner.id as string,
        verification: winner.verification as string,
        storagePath: winner.private_path as string,
        offerId: (winner.offer_id as string | null) ?? null,
      };
    }
    // A network timeout may have committed; retain bytes rather than delete a
    // potentially referenced object. Known constraint failures did not commit.
    if (!winnerError && insertError?.code?.startsWith("23"))
      await discardOwnObject();
    throw new Error(
      "Submission could not be recorded. Retry the same file safely.",
    );
  }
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

export { reviewPrivateSubmission } from "./private-review";
