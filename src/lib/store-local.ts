import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { seed, type State } from "./domain";
const dir = process.env.DATA_DIR || ".data";
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(join(dir, "offertrust.sqlite"));
db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS scenarios (token TEXT PRIMARY KEY, state TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS receipts (id TEXT PRIMARY KEY, scenario TEXT NOT NULL REFERENCES scenarios(token) ON DELETE CASCADE, candidate TEXT NOT NULL, reference TEXT NOT NULL, digest TEXT NOT NULL, UNIQUE(scenario,candidate,reference,digest));
CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);`);
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export function limit(key: string, max: number, seconds: number) {
  const now = Date.now();
  const row = db
    .prepare(
      `INSERT INTO limits VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires < ? THEN 1 ELSE count+1 END, expires=CASE WHEN expires < ? THEN excluded.expires ELSE expires END RETURNING count`,
    )
    .get(digest(key), now + seconds * 1000, now, now) as { count: number };
  if (row.count > max)
    throw new Error("Rate limit reached. Please try again later.");
}
export function createScenario() {
  const token = randomBytes(32).toString("base64url");
  const state = seed();
  db.prepare("INSERT INTO scenarios VALUES (?,?,?)").run(
    digest(token),
    JSON.stringify(state),
    Date.now(),
  );
  db.prepare("DELETE FROM scenarios WHERE created < ?").run(
    Date.now() - 7 * 86400000,
  );
  return token;
}
export function read(token: string): State | null {
  const row = db
    .prepare("SELECT state FROM scenarios WHERE token=?")
    .get(digest(token)) as { state: string } | undefined;
  return row ? JSON.parse(row.state) : null;
}
export function mutate<T>(token: string, fn: (s: State) => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const s = read(token);
    if (!s) throw new Error("Demo session expired. Start a new demo.");
    const result = fn(s);
    for (const sub of s.submissions)
      db.prepare(
        "INSERT INTO receipts VALUES (?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
      ).run(sub.id, digest(token), sub.candidateId, sub.reference, sub.digest);
    db.prepare("UPDATE scenarios SET state=? WHERE token=?").run(
      JSON.stringify(s),
      digest(token),
    );
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
