import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DNS_MARKER,
  parseTxtRecords,
  verifyOrgDomain,
  type DnsFetch,
} from "../src/lib/dns";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function stubFetch(body: unknown, status = 200): DnsFetch {
  return async () => jsonResponse(body, status);
}

test("DNS TXT lookup finds the OfferTrust marker in a multi-segment record", async () => {
  const check = await verifyOrgDomain("neemlabs.example", {
    fetchImpl: stubFetch({
      Status: 0,
      Answer: [
        {
          name: "neemlabs.example",
          type: 16,
          TTL: 300,
          data: `"v=spf1 -all" "${DNS_MARKER}=org-123"`,
        },
      ],
    }),
  });
  assert.equal(check.domain, "neemlabs.example");
  assert.equal(check.checked, true);
  assert.equal(check.markerFound, true);
  assert.equal(check.txtRecords.length, 1);
  assert.ok(check.txtRecords[0].includes(DNS_MARKER));
  assert.equal(check.error, null);
});

test("DNS TXT lookup reports records without the marker", async () => {
  const check = await verifyOrgDomain("example.com", {
    fetchImpl: stubFetch({
      Status: 0,
      Answer: [
        { name: "example.com", type: 16, TTL: 300, data: `"v=spf1 -all"` },
      ],
    }),
  });
  assert.equal(check.checked, true);
  assert.equal(check.markerFound, false);
  assert.deepEqual(check.txtRecords, ["v=spf1 -all"]);
});

test("DNS NXDOMAIN reports a checked lookup with no records", async () => {
  const check = await verifyOrgDomain("does-not-exist.example", {
    fetchImpl: stubFetch({ Status: 3 }),
  });
  assert.equal(check.checked, true);
  assert.deepEqual(check.txtRecords, []);
  assert.equal(check.markerFound, false);
  assert.equal(check.error, null);
});

test("DNS resolver HTTP error reports an unchecked lookup", async () => {
  const check = await verifyOrgDomain("example.com", {
    fetchImpl: stubFetch({ error: "boom" }, 500),
  });
  assert.equal(check.checked, false);
  assert.equal(check.markerFound, false);
  assert.match(check.error ?? "", /500/);
});

test("DNS fetch rejection reports an unchecked lookup", async () => {
  const check = await verifyOrgDomain("example.com", {
    fetchImpl: async () => {
      throw new Error("network down");
    },
  });
  assert.equal(check.checked, false);
  assert.equal(check.error, "network down");
});

test("DNS lookup aborts after the timeout", async () => {
  const hanging: DnsFetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () =>
        reject(new DOMException("The operation timed out.", "TimeoutError")),
      );
    });
  const check = await verifyOrgDomain("example.com", {
    fetchImpl: hanging,
    timeoutMs: 20,
  });
  assert.equal(check.checked, false);
  assert.match(check.error ?? "", /timed out/i);
});

test("DNS lookup rejects invalid domains", async () => {
  await assert.rejects(verifyOrgDomain("not a domain"));
  await assert.rejects(verifyOrgDomain(""));
  await assert.rejects(verifyOrgDomain("singlelabel"));
});

test("TXT answer parsing joins quoted segments and skips non-TXT answers", () => {
  const records = parseTxtRecords({
    Status: 0,
    Answer: [
      { type: 16, data: `"hello " "world"` },
      { type: 1, data: "93.184.216.34" },
      { type: 16, data: `"${DNS_MARKER}=x"` },
    ],
  });
  assert.deepEqual(records, ["hello world", `${DNS_MARKER}=x`]);
  assert.deepEqual(parseTxtRecords({ Status: 3 }), []);
  assert.deepEqual(parseTxtRecords(null), []);
});
