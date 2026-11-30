import Link from "next/link";
import {
  Accessibility,
  ArrowUpRight,
  FileCheck2,
  LockKeyhole,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import type { ActFn } from "./view-types";

export function LandingHero({ busy, act }: { busy: boolean; act: ActFn }) {
  return (
    <>
      <section className="welcome panel">
        <div>
          <span className="pill green">
            <ShieldCheck size={13} aria-hidden="true" /> Proof before promise
          </span>
          <h2>
            An offer is personal.
            <br />
            Sharing it should be too.
          </h2>
          <p>
            Follow Asha’s offer from Neem Labs. Verify the original PDF, share
            only her CTC with a recruiter, revoke access, and review a changed
            copy.
          </p>
          <div className="heroactions">
            <Link className="herobutton" href="/account">
              Sign in / Create account{" "}
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                void act(
                  { action: "start" },
                  "Your isolated fictional scenario is ready.",
                )
              }
            >
              Try demo <ArrowUpRight size={17} aria-hidden="true" />
            </button>
            <Link className="textbutton" href="/verify">
              Public verify <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <small>
            Real accounts for Candidate, Recruiter, Issuer, Reviewer and
            Placement Coordinator. Your role comes from the database — never
            self-selected.
          </small>
          <small>
            Or explore the demo as a guest — Candidate, Recruiter, Issuer,
            Reviewer or Placement, no account needed. Synthetic data only.
          </small>
        </div>
        <div className="welcome-receipt">
          <div className="spread">
            <span className="papericon">
              <FileCheck2 aria-hidden="true" />
            </span>
            <span className="pill green">Issuer-bound verification</span>
          </div>
          <h3>Neem Labs</h3>
          <p>Software Engineer · Fictional sample</p>
          <hr />
          <div className="bigmoney">
            ₹12 <span>LPA</span>
          </div>
          <p>Annual cost to company</p>
          <div className="receiptfoot">
            <LockKeyhole size={15} aria-hidden="true" /> Private until you give
            permission
          </div>
        </div>
      </section>
      <div className="truststrip" aria-label="Verified platform facts">
        <span>
          <ShieldCheck size={14} aria-hidden="true" /> 5 role-based accounts
        </span>
        <span>
          <ScanLine size={14} aria-hidden="true" /> Live AI extraction
        </span>
        <span>
          <FileCheck2 size={14} aria-hidden="true" /> SHA-256 + signed
          attestation
        </span>
        <span>
          <LockKeyhole size={14} aria-hidden="true" /> Hash-chained audit log
        </span>
        <span>
          <Accessibility size={14} aria-hidden="true" /> WCAG 2.1 AA axe-tested
        </span>
      </div>
      <div className="intro-grid">
        {[
          [
            "01",
            "Verify the source",
            "Exact document bytes, approved issuer and candidate binding.",
          ],
          [
            "02",
            "Share selectively",
            "A named recruiter sees only the fields you approve.",
          ],
          [
            "03",
            "Review with evidence",
            "Quoted salary lines help a human assess discrepancies.",
          ],
          [
            "04",
            "Live AI extraction",
            "Groq reads the salary lines and quotes them back, so a reviewer checks evidence, not a black box.",
          ],
          [
            "05",
            "Hash-chained audit",
            "Every action links to the one before it, so the history cannot be quietly rewritten.",
          ],
          [
            "06",
            "Role-based accounts",
            "Candidate, Recruiter, Issuer, Reviewer and Placement Coordinator — each role sees only its own work.",
          ],
        ].map(([n, title, text]) => (
          <section key={n} className="panel">
            <span className="stepnum">{n}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </section>
        ))}
      </div>
    </>
  );
}
