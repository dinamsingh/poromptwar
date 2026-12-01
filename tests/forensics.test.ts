import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import {
  analyzePdfDocument,
  buildTextShingles,
  checkDeterministicCtc,
  evaluateScamSignals,
  jaccardSimilarity,
  parseWrittenInrAmount,
  scanPdfStructure,
} from "../src/lib/forensics";
import { parseEmlHeaders } from "../src/lib/eml";
import {
  isHttpsRequest,
  privateJson,
  readBoundedBody,
  requireOrigin,
} from "../src/lib/http";
import {
  clearEvidenceCache,
  compensationText,
  extractEvidenceCached,
  localEvidence,
} from "../src/lib/evidence";
import {
  canonicalJson,
  signOfferRecord,
  verifyOfferSignature,
} from "../src/lib/crypto";
import { computeMedian, scenarioAnalytics } from "../src/lib/analytics";
import {
  ORIGINAL_HASH,
  decide,
  grant,
  holdingStatus,
  issueOffer,
  offerLetterDigest,
  publicVerifyOffer,
  report,
  requestAccess,
  revoke,
  seed,
  upload,
} from "../src/lib/domain";

test("PDF structure scanner detects active JS, incremental trailers, signatures, and design tools", () => {
  const suspicious = Buffer.from(
    "%PDF-1.7\n/Producer (Canva)\n/JavaScript (app.alert(1))\n/Prev 120\n%%EOF\n%%EOF",
    "latin1",
  );
  const res = scanPdfStructure(suspicious);
  assert.equal(res.hasActiveContent, true);
  assert.equal(res.designTool, "canva");
  assert.equal(res.eofMarkers, 2);
  assert.equal(res.prevMarkers, 1);
  assert.equal(res.hasDigitalSignature, false);

  const signed = Buffer.from("%PDF-1.7\n/Type /Sig /ByteRange [0 10]\n%%EOF");
  assert.equal(scanPdfStructure(signed).hasDigitalSignature, true);
});

test("PDF analyzer detects near-duplicate 4-gram text overlap across real fixtures", async () => {
  const original = readFileSync("fixtures/issuer-original.pdf");
  const changed = readFileSync("fixtures/candidate-copy.pdf");
  const first = await analyzePdfDocument(original);
  assert.equal(first.pageCount, 1);
  assert.equal(first.signals.length, 0);
  assert.ok(first.textShingles.length > 5);

  const second = await analyzePdfDocument(changed, [
    { id: "sub-orig-1", shingles: first.textShingles },
  ]);
  assert.ok(second.nearDuplicateOf !== null);
  assert.ok(second.nearDuplicateOf.similarity >= 0.72);
  assert.ok(second.signals.some((s) => s.code === "NEAR_DUPLICATE_TEMPLATE"));
  assert.equal(jaccardSimilarity([], first.textShingles), 0);
  assert.equal(buildTextShingles("short text").length, 1);
});

test("deterministic CTC math parses Indian Lakhs/Crores and checks sum", () => {
  assert.equal(parseWrittenInrAmount("Twelve Lakhs Only"), 1_200_000);
  assert.equal(parseWrittenInrAmount("18.5 Lakh per annum"), 1_850_000);
  assert.equal(parseWrittenInrAmount("1.2 Crore"), 12_000_000);
  assert.equal(parseWrittenInrAmount(""), null);

  const ok = checkDeterministicCtc({
    ctc: 1_200_000,
    fixed: 1_000_000,
    variable: 200_000,
    writtenCtc: "Twelve Lakhs Only",
  });
  assert.equal(ok.sumMatches, true);
  assert.equal(ok.wordsMatch, true);

  const bad = checkDeterministicCtc({
    ctc: 1_800_000,
    fixed: 1_000_000,
    variable: 200_000,
    writtenCtc: "Twelve Lakhs Only",
  });
  assert.equal(bad.sumMatches, false);
  assert.equal(bad.wordsMatch, false);
});

test("scam signals flag fee requests, urgency, free webmail, and outliers while ignoring negations", () => {
  const clean = evaluateScamSignals({
    text: "We never charge fees or security deposits to candidates.",
    ctc: 1_200_000,
    cohortMedian: 1_200_000,
    senderEmail: "hr@neemlabs.example",
  });
  assert.equal(clean.length, 0);

  const risky = evaluateScamSignals({
    text: "Pay Rs 5000 registration fee and must accept within 24 hours.",
    ctc: 5_000_000,
    cohortMedian: 1_200_000,
    senderEmail: "recruiter.desk@gmail.com",
  });
  const codes = new Set(risky.map((s) => s.code));
  assert.ok(codes.has("UPFRONT_FEE_DEMAND"));
  assert.ok(codes.has("URGENCY_PRESSURE"));
  assert.ok(codes.has("FREE_WEBMAIL_SENDER"));
  assert.ok(codes.has("UNREALISTIC_COMPENSATION"));
  assert.ok(risky.every((s) => s.advisoryOnly === true));
});

test("EML parser extracts SPF/DKIM/DMARC and domain spoofing anomalies", () => {
  const raw = [
    "From: HR <offers@neemlabs.example>",
    "Return-Path: <bounce@evil-mailer.gmail.com>",
    "Reply-To: <pay@gmail.com>",
    "Authentication-Results: mx.example; spf=fail; dkim=fail; dmarc=fail",
    "",
    "Body ignored",
  ].join("\r\n");
  const parsed = parseEmlHeaders(raw);
  assert.equal(parsed.fromDomain, "neemlabs.example");
  assert.equal(parsed.spf, "FAIL");
  assert.equal(parsed.dkim, "FAIL");
  assert.equal(parsed.dmarc, "FAIL");
  assert.ok(parsed.anomalies.length >= 4);

  assert.throws(() => parseEmlHeaders("   "));
  assert.throws(() => parseEmlHeaders("X-Empty: 1\r\n\r\nhello"));
});

test("HMAC offer signature verifies untampered records and detects modifications", () => {
  const s = seed();
  assert.equal(verifyOfferSignature(s.offer), true);
  const tampered = { ...s.offer, ctc: 9_900_000 };
  assert.equal(verifyOfferSignature(tampered), false);
  const unsigned = signOfferRecord(s.offer);
  assert.match(unsigned.signature, /^[a-f0-9]{64}$/);
  assert.equal(verifyOfferSignature({ ...s.offer, signature: "bad" }), false);
});

test("extractEvidenceCached caches only successful Live AI responses", async () => {
  clearEvidenceCache();
  const text = await compensationText(
    readFileSync("fixtures/issuer-original.pdf"),
  );
  const line = (re: RegExp) => text.split("\n").find((s) => re.test(s))!;
  const ctcQuote = line(/^Total cost/);
  const fixedQuote = line(/^Fixed pay/);
  const variableQuote = line(/^Variable pay/);

  let calls = 0;
  const savedKey = process.env.GROQ_API_KEY;
  const savedFetch = globalThis.fetch;
  process.env.GROQ_API_KEY = "gsk_cache_test";
  globalThis.fetch = (async () => {
    calls++;
    return {
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                ctc: {
                  amount: 1200000,
                  currency: "INR",
                  period: "year",
                  quote: ctcQuote,
                },
                fixed: {
                  amount: 1000000,
                  currency: "INR",
                  period: "year",
                  quote: fixedQuote,
                },
                variable: {
                  amount: 200000,
                  currency: "INR",
                  period: "year",
                  quote: variableQuote,
                },
              }),
            },
          },
        ],
      }),
    };
  }) as unknown as typeof fetch;

  try {
    const first = await extractEvidenceCached(text, "digest-a");
    const second = await extractEvidenceCached(text, "digest-a");
    assert.equal(first.source, "Live AI");
    assert.equal(second.source, "Live AI");
    assert.equal(calls, 1);
    assert.ok(second.note.includes("Cached"));
  } finally {
    clearEvidenceCache();
    globalThis.fetch = savedFetch;
    if (savedKey !== undefined) process.env.GROQ_API_KEY = savedKey;
    else delete process.env.GROQ_API_KEY;
  }
});

test("publicVerifyOffer exposes zero PII/salary and holdingStatus tracks active consent", () => {
  const s = seed();
  upload(s, ORIGINAL_HASH, "issuer-original.pdf", s.offer.reference);
  const res = publicVerifyOffer(s, { reference: "OT-DEMO-1042" });
  assert.equal(res.found, true);
  assert.equal(res.verified, true);
  assert.equal(res.signatureValid, true);
  assert.equal(res.auditChainValid, true);
  assert.equal(JSON.stringify(res).includes("1200000"), false);
  assert.equal(JSON.stringify(res).includes("asha"), false);

  const missing = publicVerifyOffer(s, { reference: "OT-NOPE-9999" });
  assert.equal(missing.found, false);
  assert.equal(missing.verificationStatus, "Not Found");

  s.role = "recruiter";
  assert.deepEqual(holdingStatus(s), {
    status: "Consent required",
    holdsActiveOffer: null,
    verifiedCount: null,
  });
  requestAccess(s, s.requestCode);
  s.role = "candidate";
  const g = grant(s, "recruiter", ["existence"], 60);
  s.role = "recruiter";
  assert.deepEqual(holdingStatus(s), {
    status: "Consent active",
    holdsActiveOffer: true,
    verifiedCount: 1,
  });
  s.role = "candidate";
  revoke(s, g.id);
  s.role = "recruiter";
  assert.equal(holdingStatus(s).status, "Consent required");

  // Confirmed company restriction reflects in public verification
  const compReport = report(
    s,
    null,
    "Company verified fraud pattern confirmed in writing.",
    "company",
    "neem",
  );
  s.role = "reviewer";
  decide(
    s,
    compReport.id,
    "Confirmed",
    "Confirmed company restriction with supporting evidence.",
  );
  const restrictedRes = publicVerifyOffer(s, { digest: ORIGINAL_HASH });
  assert.equal(restrictedRes.companyRestricted, true);
  assert.equal(restrictedRes.verified, false);
  assert.equal(restrictedRes.verificationStatus, "Restricted");
});

test("HTTP helpers enforce byte bounds, origin allowlist, HTTPS detection, and private headers", async () => {
  const res = privateJson({ ok: true }, 201);
  assert.equal(res.status, 201);
  assert.match(res.headers.get("cache-control") || "", /no-store/);

  const okReq = new NextRequest("https://offertrust.example/api/demo", {
    method: "POST",
    headers: { origin: "http://localhost:3000", "x-forwarded-proto": "https" },
    body: JSON.stringify({ hello: "world" }),
  });
  assert.equal(isHttpsRequest(okReq), true);
  requireOrigin(okReq);
  const buf = await readBoundedBody(okReq, 1024);
  assert.ok(buf && buf.toString("utf8").includes("hello"));

  const bigReq = new NextRequest("http://localhost:3000/api/demo", {
    method: "POST",
    body: "x".repeat(200),
  });
  assert.equal(await readBoundedBody(bigReq, 50), null);
  assert.throws(() =>
    requireOrigin(
      new NextRequest("http://localhost:3000/api/demo", {
        method: "POST",
        headers: { origin: "https://evil.invalid" },
      }),
    ),
  );
});

test("configured OFFER_SIGNING_SECRET and scenarioAnalytics suppress small dynamic cohorts", () => {
  const saved = process.env.OFFER_SIGNING_SECRET;
  process.env.OFFER_SIGNING_SECRET = "0123456789abcdef0123456789abcdef";
  try {
    const s = seed();
    const signed = signOfferRecord(s.offer);
    assert.equal(signed.keyMode, "configured");
    assert.equal(
      verifyOfferSignature({ ...s.offer, signature: signed.signature }),
      true,
    );
    upload(s, ORIGINAL_HASH, "issuer-original.pdf", s.offer.reference);
    const groups = scenarioAnalytics(
      [s.offer, { ...s.offer, id: "o2", reference: "OT-X2", role: "Designer" }],
      s.submissions,
      s.organizations,
    );
    assert.equal(groups.length, 1);
    assert.equal(groups[0].company, "Neem Labs");
  } finally {
    if (saved !== undefined) process.env.OFFER_SIGNING_SECRET = saved;
    else delete process.env.OFFER_SIGNING_SECRET;
  }
});

test("scenarioAnalytics: one candidate's five offers count as one contributor, never five", () => {
  const s = seed();
  s.role = "issuer";
  for (let i = 1; i <= 5; i++) {
    const issued = issueOffer(s, {
      issuerId: "neem",
      reference: `OT-NEEM-D${i}`,
      role: "Designer",
      ctc: 900000 + i * 10000,
      fixed: 800000 + i * 10000,
      variable: 100000,
    });
    s.role = "candidate";
    upload(
      s,
      offerLetterDigest(issued, "Neem Labs"),
      "issuer-original.pdf",
      issued.reference,
      "asha",
    );
    s.role = "issuer";
  }
  const groups = scenarioAnalytics(s.offers!, s.submissions, s.organizations);
  // Five verified offers from the same person must not publish a
  // "Neem Labs · Designer" aggregate; the baseline group (5 distinct
  // synthetic candidates) is unaffected.
  assert.equal(
    groups.some((g) => g.company === "Neem Labs" && g.role === "Designer"),
    false,
  );
  assert.equal(groups.length, 1);
  assert.equal(groups[0].role, "Software Engineer");
  assert.equal(groups[0].sampleSize, 5);
});

function buildMinimalPdf(opts: {
  stream: string;
  producer?: string;
  extraRaw?: string;
  doubleEof?: boolean;
}): Buffer {
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n",
    `6 0 obj\n<< /Length ${Buffer.byteLength(opts.stream, "latin1")} >>\nstream\n${opts.stream}\nendstream\nendobj\n`,
    `7 0 obj\n<< /Producer (${opts.producer ?? "OfferTrust Generator"}) >>\nendobj\n`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  if (opts.extraRaw) pdf += opts.extraRaw;
  if (opts.doubleEof) pdf += "%%EOF\n";
  return Buffer.from(pdf, "latin1");
}

test("PDF forensics triggers active script, design tool, incremental EOF, mixed font, baseline drift, and stronger match", async () => {
  const crafted = buildMinimalPdf({
    producer: "Canva",
    extraRaw: "% /JavaScript (app.alert(1)) /Prev 0\n",
    doubleEof: true,
    stream: [
      "BT",
      "/F1 12 Tf 1 0 0 1 72 700 Tm (Total 10) Tj",
      "/F2 12 Tf 1 0 0 1 130 701.5 Tm (50000) Tj",
      "/F1 12 Tf 1 0 0 1 72 670 Tm (Pay Rs 2500 registration fee and must accept within 24 hours.) Tj",
      "ET",
    ].join("\n"),
  });
  const doc = await analyzePdfDocument(crafted, [
    { id: "unrelated", shingles: ["deadbeef00000000"] },
    {
      id: "partial",
      shingles: buildTextShingles(
        "Total 10 50000 Pay Rs 2500 registration fee",
      ),
    },
    {
      id: "stronger",
      shingles: buildTextShingles(
        "Total 10 50000 Pay Rs 2500 registration fee and must accept within 24 hours",
      ),
    },
  ]);
  const codes = new Set(doc.signals.map((s) => s.code));
  assert.ok(codes.has("ACTIVE_PDF_SCRIPT"));
  assert.ok(codes.has("DESIGN_TOOL_PRODUCER"));
  assert.ok(codes.has("INCREMENTAL_PDF_UPDATES"));
  assert.ok(codes.has("MIXED_FONT_NUMERIC_LINE"));
  assert.ok(codes.has("BASELINE_DRIFT"));
  assert.ok(codes.has("NEAR_DUPLICATE_TEMPLATE"));
  assert.equal(doc.nearDuplicateOf?.id, "stronger");
  assert.deepEqual(buildTextShingles(""), []);
  assert.equal(jaccardSimilarity(["a"], ["b"]), 0);
});

test("EML, scam rules, crypto, HTTP, compensationText, cache LRU, and cohort edge branches", async () => {
  // EML edge cases: Subject-only + folded headers + received-spf + clean corporate domains + oversized error
  const cleanEml = parseEmlHeaders(
    [
      "Subject: Official Offer",
      "From: hr@neemlabs.example",
      "Return-Path: <bounce@neemlabs.example>",
      "Reply-To: offers@neemlabs.example",
      "Received-SPF: softfail",
      "Authentication-Results: mx; dkim=pass; dmarc=permerror",
      "X-Folded: first line",
      "  second line",
      "no-colon-ignored",
    ].join("\r\n"),
  );
  assert.equal(cleanEml.spf, "SOFTFAIL");
  assert.equal(cleanEml.dkim, "PASS");
  assert.equal(cleanEml.dmarc, "FAIL");
  assert.ok(cleanEml.anomalies.includes("SPF_SOFTFAIL"));
  assert.ok(cleanEml.anomalies.includes("DMARC_FAIL"));

  const passEml = parseEmlHeaders(
    "From: InvalidHeader\r\nReturn-Path: <@bad>\r\nAuthentication-Results: mx; spf=pass; dkim=softfail; dmarc=none",
  );
  assert.equal(passEml.fromDomain, null);
  assert.equal(passEml.dkim, "FAIL");
  assert.equal(passEml.dmarc, "NONE");
  assert.throws(() =>
    parseEmlHeaders("From: a@b.com\n\n" + "a".repeat(2 * 1024 * 1024 + 10)),
  );

  // Scam rules & written INR parser edge cases
  assert.equal(
    parseWrittenInrAmount("Twenty Two Lakhs Five Hundred"),
    2_200_500,
  );
  assert.equal(parseWrittenInrAmount("Hundred"), 100);
  assert.equal(parseWrittenInrAmount("Lakh"), 100_000);
  assert.equal(parseWrittenInrAmount("no digits"), null);
  const partialCtc = checkDeterministicCtc({
    ctc: null,
    fixed: null,
    variable: 1000,
  });
  assert.equal(partialCtc.sum, null);
  assert.equal(partialCtc.sumMatches, null);
  assert.equal(partialCtc.wordsMatch, null);
  assert.equal(
    evaluateScamSignals({
      text: "Standard offer",
      ctc: 1_200_000,
      cohortMedian: 0,
      senderEmail: "notanemail",
    }).length,
    0,
  );

  // Crypto canonicalJson & short secret fallback
  assert.equal(
    canonicalJson([1, { b: undefined, a: 2 }, null]),
    '[1,{"a":2},null]',
  );
  const savedSecret = process.env.OFFER_SIGNING_SECRET;
  process.env.OFFER_SIGNING_SECRET = "too-short";
  const s = seed();
  assert.equal(signOfferRecord(s.offer).keyMode, "ephemeral-demo");
  if (savedSecret !== undefined) process.env.OFFER_SIGNING_SECRET = savedSecret;
  else delete process.env.OFFER_SIGNING_SECRET;

  // HTTP helper edge cases
  assert.equal(privateJson({ ok: true }).status, 200);
  assert.equal(
    isHttpsRequest(new NextRequest("http://localhost:3000/api/demo")),
    false,
  );
  assert.equal(
    isHttpsRequest(
      new NextRequest("http://localhost:3000/api/demo", {
        headers: { origin: "https://offertrust.example" },
      }),
    ),
    true,
  );
  assert.equal(
    await readBoundedBody(
      new NextRequest("http://localhost:3000/api/demo", {
        method: "POST",
        headers: { "content-length": "999999" },
        body: "tiny",
      }),
      64,
    ),
    null,
  );
  const emptyBody = await readBoundedBody(
    new NextRequest("http://localhost:3000/api/demo"),
    64,
  );
  assert.equal(emptyBody?.length, 0);

  // compensationText fallback branch + empty PDF error + localEvidence Rs/currency parsing
  const fallbackPdf = buildMinimalPdf({
    stream: [
      "BT",
      "/F1 12 Tf 1 0 0 1 72 700 Tm (Candidate email asha@neemlabs.example ignored) Tj",
      "/F1 12 Tf 1 0 0 1 72 680 Tm (Package includes base salary Rs 950,000 per annum) Tj",
      "ET",
    ].join("\n"),
  });
  const extractedText = await compensationText(fallbackPdf);
  assert.ok(extractedText.includes("950,000"));
  assert.equal(extractedText.includes("asha@neemlabs.example"), false);
  assert.equal(
    localEvidence(
      "Cost to company INR 950,000 per annum\nPerformance bonus Rs 50,000 per annum",
    ).variable,
    50_000,
  );
  await assert.rejects(() =>
    compensationText(
      buildMinimalPdf({ stream: "BT /F1 12 Tf 72 700 Td (Hello) Tj ET" }),
    ),
  );

  // Cache miss / non-Live-AI uncached + LRU > 256 eviction
  clearEvidenceCache();
  const savedKey = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  const local = await extractEvidenceCached(
    "Total cost INR 1,200,000",
    "no-key",
  );
  assert.equal(local.source, "Local text • manual review");

  const savedFetch = globalThis.fetch;
  process.env.GROQ_API_KEY = "gsk_lru_test";
  globalThis.fetch = (async () => ({
    ok: true,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              ctc: {
                amount: 1200000,
                currency: "INR",
                period: "year",
                quote: "Total cost INR 1,200,000 per annum",
              },
              fixed: {
                amount: null,
                currency: null,
                period: null,
                quote: null,
              },
              variable: {
                amount: null,
                currency: null,
                period: null,
                quote: null,
              },
            }),
          },
        },
      ],
    }),
  })) as unknown as typeof fetch;
  try {
    for (let i = 0; i < 258; i++) {
      const res = await extractEvidenceCached(
        "Total cost INR 1,200,000 per annum",
        `lru-${i}`,
      );
      assert.equal(res.source, "Live AI");
    }
  } finally {
    clearEvidenceCache();
    globalThis.fetch = savedFetch;
    if (savedKey !== undefined) process.env.GROQ_API_KEY = savedKey;
    else delete process.env.GROQ_API_KEY;
  }

  // Analytics edge branches: empty median & >=5 dynamic scenario cohort + unknown org fallback
  assert.equal(computeMedian([]), 0);
  const dynamicOffers = Array.from({ length: 5 }, (_, idx) => ({
    ...s.offer,
    id: `dyn-${idx}`,
    reference: `OT-DYN-${idx}`,
    candidateId: `cand-${idx}`,
    issuerId: "unknown-org",
    role: "Platform Engineer",
    ctc: 1_500_000 + idx * 100_000,
  }));
  const dynamicSubs = dynamicOffers.map((o, idx) => ({
    ...s.submissions[0],
    id: `sub-dyn-${idx}`,
    candidateId: o.candidateId,
    reference: o.reference,
    verification: "Verified" as const,
  }));
  const dynGroups = scenarioAnalytics(
    dynamicOffers,
    dynamicSubs,
    s.organizations,
  );
  assert.ok(
    dynGroups.some((g) => g.company === "unknown-org" && g.sampleSize === 5),
  );
});
