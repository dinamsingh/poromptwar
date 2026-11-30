import { NextRequest } from "next/server";
import { z } from "zod";
import { read } from "@/lib/store";
import { publicVerifyOffer, seed } from "@/lib/domain";
import { allOffers } from "@/lib/domain/state";
import { compareSubmissionToGroundTruth } from "@/lib/ground-truth";
import { privateJson, readBoundedBody } from "@/lib/http";
import { checkDeterministicCtc, evaluateScamSignals } from "@/lib/forensics";
import { determineVerdict } from "@/lib/verdict";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const scanSchema = z
  .object({
    text: z.string().min(10).max(20000),
    ctc: z.number().int().positive().max(100_000_000).optional(),
    fixed: z.number().int().nonnegative().max(100_000_000).optional(),
    variable: z.number().int().nonnegative().max(100_000_000).optional(),
    writtenCtc: z.string().max(200).optional(),
    senderEmail: z.string().max(160).optional(),
    reference: z.string().max(80).optional(),
    role: z.string().max(120).optional(),
  })
  .strict();

/**
 * Public zero-PII verification lookup by ?reference=... or ?digest=<64-hex>.
 * Reads the visitor's active demo scenario if present, otherwise checks the public synthetic baseline.
 */
export async function GET(req: NextRequest) {
  const ref = req.nextUrl.searchParams.get("reference") || undefined;
  const dig = req.nextUrl.searchParams.get("digest") || undefined;
  if (!ref && !dig) {
    return privateJson(
      { error: "Provide ?reference=OT-... or ?digest=<sha256>." },
      400,
    );
  }
  if (dig && !/^[a-f0-9]{64}$/i.test(dig)) {
    return privateJson(
      { error: "Digest must be a 64-character SHA-256 hex string." },
      400,
    );
  }
  const cookie = req.cookies.get("ot_demo")?.value;
  const state = (cookie && (await read(cookie))) || seed();
  const result = publicVerifyOffer(state, { reference: ref, digest: dig });
  return privateJson(result, result.found ? 200 : 404);
}

/** Deterministic zero-storage offer text risk & CTC arithmetic check. */
export async function POST(req: NextRequest) {
  try {
    const raw = await readBoundedBody(req, 32 * 1024);
    if (!raw)
      return privateJson({ error: "Payload exceeds 32 KiB limit." }, 413);
    const body = scanSchema.parse(JSON.parse(raw.toString("utf8")));
    const ctcMath = checkDeterministicCtc({
      ctc: body.ctc ?? null,
      fixed: body.fixed ?? null,
      variable: body.variable ?? null,
      writtenCtc: body.writtenCtc ?? null,
    });
    const signals = evaluateScamSignals({
      text: body.text,
      ctc: body.ctc ?? null,
      cohortMedian: 1_200_000,
      senderEmail: body.senderEmail ?? null,
    });
    let groundTruth = null;
    if (body.reference) {
      const cookie = req.cookies.get("ot_demo")?.value;
      const state = (cookie && (await read(cookie))) || seed();
      const ref = body.reference.trim().toUpperCase();
      const offer = allOffers(state).find(
        (o) => o.reference.toUpperCase() === ref,
      );
      const org = offer
        ? state.organizations.find((o) => o.id === offer.issuerId)
        : undefined;
      groundTruth = compareSubmissionToGroundTruth(
        {
          reference: body.reference,
          digest: null,
          ctc: body.ctc ?? null,
          role: body.role ?? null,
        },
        offer,
        org,
      );
    }
    const verdict = determineVerdict({
      ctcMath,
      signals,
      groundTruth,
    });
    return privateJson({
      ctcMath,
      signals,
      groundTruth,
      verdict: verdict.verdict,
      verdictReasons: verdict.reasons,
      advisoryOnly: true,
    });
  } catch (e) {
    if (e instanceof z.ZodError || e instanceof SyntaxError) {
      return privateJson(
        { error: "Provide valid offer text and optional INR figures." },
        400,
      );
    }
    return privateJson({ error: "Scan failed." }, 400);
  }
}
