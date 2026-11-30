import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import type { IssuedOffer } from "./types";

let ephemeralDemoKey: Buffer | null = null;

function signingSecret(): { key: Buffer; configured: boolean } {
  const raw = process.env.OFFER_SIGNING_SECRET?.trim();
  if (raw && raw.length >= 32) {
    return { key: Buffer.from(raw, "utf8"), configured: true };
  }
  if (!ephemeralDemoKey) {
    ephemeralDemoKey = randomBytes(32);
  }
  return { key: ephemeralDemoKey, configured: false };
}

/** Deterministic canonical JSON serialization with recursively sorted object keys. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const pairs = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`);
  return `{${pairs.join(",")}}`;
}

/** Compute SHA-256 hex digest of bytes or UTF-8 string. */
export function sha256Hex(input: Buffer | Uint8Array | string): string {
  return createHash("sha256").update(input).digest("hex");
}

/** Build canonical signed payload for an official offer record (excludes mutable lifecycle). */
export function offerAttestationPayload(
  offer: Pick<
    IssuedOffer,
    | "reference"
    | "candidateId"
    | "issuerId"
    | "role"
    | "ctc"
    | "fixed"
    | "variable"
    | "digest"
    | "validUntil"
  >,
): string {
  return canonicalJson({
    reference: offer.reference,
    candidateId: offer.candidateId,
    issuerId: offer.issuerId,
    role: offer.role,
    ctc: offer.ctc,
    fixed: offer.fixed,
    variable: offer.variable,
    digest: offer.digest,
    validUntil: offer.validUntil,
  });
}

/** Sign an official offer attestation with HMAC-SHA256. */
export function signOfferRecord(
  offer: Parameters<typeof offerAttestationPayload>[0],
): { signature: string; keyMode: "configured" | "ephemeral-demo" } {
  const { key, configured } = signingSecret();
  const sig = createHmac("sha256", key)
    .update(offerAttestationPayload(offer))
    .digest("hex");
  return {
    signature: sig,
    keyMode: configured ? "configured" : "ephemeral-demo",
  };
}

/** Verify an offer's HMAC-SHA256 signature in constant time. */
export function verifyOfferSignature(
  offer: Parameters<typeof offerAttestationPayload>[0] & {
    signature?: string;
  },
): boolean {
  if (!offer.signature || !/^[a-f0-9]{64}$/i.test(offer.signature)) {
    return false;
  }
  const { key } = signingSecret();
  const expected = createHmac("sha256", key)
    .update(offerAttestationPayload(offer))
    .digest();
  const provided = Buffer.from(offer.signature, "hex");
  return (
    provided.length === expected.length && timingSafeEqual(provided, expected)
  );
}
