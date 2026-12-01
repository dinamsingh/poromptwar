import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const base = process.env.TEST_URL || "http://localhost:3000";

class Client {
  cookie = "";
  async action(body: object) {
    const r = await fetch(base + "/api/demo", {
      method: "POST",
      headers: {
        Origin: base,
        "Content-Type": "application/json",
        Cookie: this.cookie,
      },
      body: JSON.stringify(body),
    });
    const c = r.headers.get("set-cookie");
    if (c) this.cookie = c.split(";")[0];
    return { status: r.status, body: await r.json() };
  }
  async get(path: string) {
    const r = await fetch(base + path, { headers: { Cookie: this.cookie } });
    return { status: r.status, body: await r.json() };
  }
  async upload(file = "issuer-original.pdf") {
    const form = new FormData();
    form.set("reference", "OT-DEMO-1042");
    form.set(
      "file",
      new File([readFileSync("fixtures/" + file)], file, {
        type: "application/pdf",
      }),
    );
    const r = await fetch(base + "/api/demo", {
      method: "POST",
      headers: { Origin: base, Cookie: this.cookie },
      body: form,
    });
    return { status: r.status, body: await r.json() };
  }
}

test("review queue route gates by permission and shows submissions", async () => {
  const c = new Client();
  assert.equal((await c.get("/api/review")).status, 403);
  await c.action({ action: "start" });
  // Candidate holds no `submission.review`: the queue is closed to them.
  assert.equal((await c.get("/api/review")).status, 403);
  await c.upload();
  await c.action({ action: "role", role: "reviewer" });
  const q = await c.get("/api/review");
  assert.equal(q.status, 200);
  assert.equal(q.body.role, "reviewer");
  assert.equal(q.body.submissions.length, 1);
  assert.equal(q.body.submissions[0].reference, "OT-DEMO-1042");
  assert.ok(Array.isArray(q.body.offers));
  assert.ok(Array.isArray(q.body.organizations));
  assert.ok(Array.isArray(q.body.cases));
  // Issuer holds `submission.review` too.
  await c.action({ action: "role", role: "issuer" });
  assert.equal((await c.get("/api/review")).status, 200);
  // Recruiter does not.
  await c.action({ action: "role", role: "recruiter" });
  assert.equal((await c.get("/api/review")).status, 403);
});

test("transparency route publishes suppressed cohorts and candidate comparison", async () => {
  const c = new Client();
  assert.equal((await c.get("/api/transparency")).status, 403);
  await c.action({ action: "start" });
  // Any persona may read the public aggregates.
  const t = await c.get("/api/transparency");
  assert.equal(t.status, 200);
  assert.ok(Array.isArray(t.body.analytics));
  assert.ok(t.body.analytics.length >= 1);
  for (const g of t.body.analytics) {
    assert.ok(g.sampleSize >= 5, "no group below five contributors publishes");
    assert.ok(!("candidate" in g), "no candidate identity in the aggregate");
  }
  // The candidate also gets their own comparison; the reviewer does not.
  assert.ok(Array.isArray(t.body.comparison));
  await c.action({ action: "role", role: "reviewer" });
  const r = await c.get("/api/transparency");
  assert.equal(r.status, 200);
  assert.equal(r.body.comparison, undefined);
});

test("notifications route is role-scoped and mark-read works through it", async () => {
  const c = new Client();
  assert.equal((await c.get("/api/notifications")).status, 403);
  await c.action({ action: "start" });
  const n = await c.get("/api/notifications");
  assert.equal(n.status, 200);
  assert.equal(n.body.role, "candidate");
  assert.ok(Array.isArray(n.body.notifications));
  for (const item of n.body.notifications) {
    assert.equal(item.recipientRole, "candidate");
  }
  // Issue an offer as issuer so the candidate receives a notification,
  // then confirm the candidate page sees it and can clear it.
  await c.action({ action: "role", role: "issuer" });
  const issued = await c.action({
    action: "issueOffer",
    issuerId: "neem",
    reference: "OT-NOTIF-4001",
    role: "Software Engineer",
    ctc: 1200000,
    fixed: 1000000,
    variable: 200000,
  });
  assert.equal(issued.status, 200);
  await c.action({ action: "role", role: "candidate" });
  const after = await c.get("/api/notifications");
  assert.equal(after.status, 200);
  assert.ok(after.body.unreadNotifications >= 1);
  assert.ok(
    after.body.notifications.some((item: { title: string }) =>
      item.title.includes("OT-NOTIF-4001"),
    ),
  );
  await c.action({ action: "readNotifications" });
  assert.equal((await c.get("/api/notifications")).body.unreadNotifications, 0);
});

test("new pages return 200 with the demo cookie", async () => {
  const c = new Client();
  await c.action({ action: "start" });
  for (const path of ["/review", "/transparency", "/notifications"]) {
    const r = await fetch(base + path, { headers: { Cookie: c.cookie } });
    assert.equal(r.status, 200, `${path} should render`);
    const html = await r.text();
    assert.ok(html.includes("OfferTrust"), `${path} renders the shell`);
  }
});
