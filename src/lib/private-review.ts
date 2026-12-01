import type { SupabaseClient } from "@supabase/supabase-js";
import { Denied } from "./domain";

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
