import {
  ArrowUpRight,
  FileCheck2,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import type { ActFn } from "./view-types";

export function LandingHero({ busy, act }: { busy: boolean; act: ActFn }) {
  return (
    <>
      <section className="welcome panel">
        <div>
          <span className="pill green">
            <ShieldCheck size={13} /> Proof before promise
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
          <button
            disabled={busy}
            onClick={() =>
              void act(
                { action: "start" },
                "Your isolated fictional scenario is ready.",
              )
            }
          >
            Try demo <ArrowUpRight size={17} />
          </button>
          <small>
            No signup. Your own isolated scenario. Synthetic PDFs only.
          </small>
        </div>
        <div className="welcome-receipt">
          <div className="spread">
            <span className="papericon">
              <FileCheck2 />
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
            <LockKeyhole size={15} /> Private until you give permission
          </div>
        </div>
      </section>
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
