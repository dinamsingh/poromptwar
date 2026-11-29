"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  ArrowUpRight,
  FileCheck2,
  LockKeyhole,
  Check,
  Upload,
  ArrowRight,
  Building2,
  History,
  RefreshCw,
  ScanLine,
  Users,
  ChevronRight,
  Leaf,
  AlertTriangle,
  Download,
  CheckCircle2,
} from "lucide-react";
import type { State, Role, Field, Submission, Case } from "@/lib/domain";
type View = {
  role: Role;
  mode: string;
  scenarioId: string;
  aiConfigured: boolean;
  requestCode?: string;
  offer?: State["offer"] & { verification: string };
  submissions?: Submission[];
  requests?: State["requests"];
  grants?: State["grants"];
  cases?: Case[];
  audit?: State["audit"];
  restricted?: boolean;
  analytics?: {
    company: string;
    role: string;
    sampleSize: number;
    median: number;
    min: number;
    max: number;
  }[];
  requestStatus?: string;
};
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
const lpa = (n: number) => `${n / 100000} LPA`;
const roles: { id: Role; label: string; person: string }[] = [
  { id: "candidate", label: "Candidate", person: "Asha" },
  { id: "recruiter", label: "Recruiter", person: "Kite Works" },
  { id: "issuer", label: "Issuer", person: "Neem Labs" },
  { id: "reviewer", label: "Reviewer", person: "Demo admin" },
  { id: "student", label: "Placement", person: "Group insights" },
  { id: "other-recruiter", label: "Other recruiter", person: "Isolation test" },
];
export default function Home() {
  const [data, setData] = useState<View | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [code, setCode] = useState(""),
    [fields, setFields] = useState<Field[]>(["ctc"]),
    [minutes, setMinutes] = useState(60),
    [recipient, setRecipient] = useState("recruiter"),
    [result, setResult] = useState<Record<string, unknown> | null>(null),
    [reasons, setReasons] = useState<Record<string, string>>({}),
    [boot, setBoot] = useState(true),
    [now, setNow] = useState(0);
  async function refresh() {
    const r = await fetch("/api/demo", { cache: "no-store" });
    if (r.ok) {
      const d = await r.json();
      setData(d);
      if (d.requestCode) setCode(d.requestCode);
    }
  }
  useEffect(() => {
    fetch("/api/demo", { cache: "no-store" })
      .then(async (r) => {
        if (r.ok) {
          const d = await r.json();
          setData(d);
          if (d.requestCode) setCode(d.requestCode);
        }
      })
      .finally(() => setBoot(false));
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(clock);
  }, []);
  async function act(body: object, success?: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      if ("action" in body && body.action === "disclosure") setResult(d);
      else if (
        "action" in body &&
        ["role", "restart"].includes(String(body.action))
      )
        setResult(null);
      await refresh();
      if (success) setMessage(success);
      return d;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }
  async function uploadFile(file: File) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("reference", "OT-DEMO-1042");
      const r = await fetch("/api/demo", { method: "POST", body: form });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      await refresh();
      setMessage(
        `Receipt ${d.receipt.id.slice(0, 8)} · ${d.receipt.verification}`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }
  async function sample(file: string) {
    setBusy(true);
    try {
      const r = await fetch(`/samples/${file}`);
      await uploadFile(
        new File([await r.blob()], file, { type: "application/pdf" }),
      );
    } catch {
      setError("Sample could not load. Retry the download.");
      setBusy(false);
    }
  }
  const role = data?.role || "candidate";
  const offer = data?.offer;
  const verified = data?.submissions?.find(
    (s) => s.verification === "Verified",
  );
  const caseCard = (c: Case) => (
    <article className="case" key={c.id}>
      <div className="spread">
        <strong>Investigation · {c.id.slice(0, 8)}</strong>
        <span className="pill amber">{c.status}</span>
      </div>
      <p>
        Subject: {c.subjectType} / {c.subject}
      </p>
      <p>{c.evidence}</p>
      {c.reason && <blockquote>Decision reason: {c.reason}</blockquote>}
      {c.appeal && <p>Appeal: {c.appeal}</p>}
      <ol className="casehistory">
        {c.history.map((h, i) => (
          <li key={i}>
            {h.action} · {h.reason}
          </li>
        ))}
      </ol>
      {((role === "reviewer" &&
        ["Investigating", "Appealed"].includes(c.status)) ||
        (role === "candidate" &&
          c.status === "Confirmed" &&
          c.subject === "asha")) && (
        <>
          <label htmlFor={c.id}>Reason / supporting explanation</label>
          <textarea
            id={c.id}
            value={reasons[c.id] || ""}
            onChange={(e) => setReasons({ ...reasons, [c.id]: e.target.value })}
            placeholder="Explain the evidence and your reason (12+ characters)"
          />
          <div className="actions">
            {role === "candidate" ? (
              <button
                disabled={busy}
                onClick={() =>
                  act(
                    { action: "appeal", id: c.id, reason: reasons[c.id] || "" },
                    "Appeal recorded. Restriction remains until review.",
                  )
                }
              >
                Submit appeal
              </button>
            ) : (
              (c.status === "Appealed"
                ? ["Overturned", "Upheld"]
                : ["Dismissed", "Confirmed"]
              ).map((decision) => (
                <button
                  className={decision === "Confirmed" ? "danger" : "secondary"}
                  disabled={busy}
                  key={decision}
                  onClick={() =>
                    act(
                      {
                        action: "decide",
                        id: c.id,
                        decision,
                        reason: reasons[c.id] || "",
                      },
                      "Decision recorded with history.",
                    )
                  }
                >
                  {decision === "Overturned"
                    ? "Allow appeal & lift restriction"
                    : decision === "Confirmed"
                      ? "Confirm fraud"
                      : decision}
                </button>
              ))
            )}
          </div>
        </>
      )}
    </article>
  );
  return (
    <div className="shell">
      <aside className="sidebar">
        <Link className="brand" href="/">
          <span className="brandmark">
            <ShieldCheck size={22} />
          </span>
          OfferTrust<span className="branddot">.</span>
        </Link>
        <div className="workspace">
          <span className="workspaceicon">OT</span>
          <div>
            Demo workspace<small>Fictional organizations</small>
          </div>
          <span className="online" />
        </div>
        <div className="navlabel">WORKSPACE</div>
        <div className="navitem active">
          <FileCheck2 size={18} />
          Offer workspace
          <ChevronRight size={14} />
        </div>
        <div className="navitem">
          <LockKeyhole size={18} />
          Privacy by permission
        </div>
        <div className="navitem">
          <ScanLine size={18} />
          Evidence-led review
        </div>
        <div className="sidebar-bottom">
          <div className="smallshield">
            <ShieldCheck size={24} />
          </div>
          <strong>Trust travels with you.</strong>
          <p>
            Your offer. Your permission.
            <br />
            Your next move.
          </p>
          <div className="sidebarfine">BUILT FOR PROMPTWARS 2026</div>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <span>
            Workspace <ChevronRight size={13} />{" "}
            <strong>
              {data ? roles.find((r) => r.id === role)?.label : "Overview"}
            </strong>
          </span>
          <div className="topright">
            <span className="fiction">
              <span />
              Fictional demo data
            </span>
            {data && (
              <button
                className="iconbutton"
                disabled={busy}
                onClick={() =>
                  act(
                    { action: "restart" },
                    "A new isolated scenario is ready.",
                  )
                }
                title="Restart demo"
              >
                <RefreshCw size={15} />
                <span>Restart demo</span>
              </button>
            )}
            <span className="avatar">{role === "candidate" ? "AS" : "OT"}</span>
          </div>
        </header>
        <main>
          <div className="eyebrow">
            <span /> THE OFFER VERIFICATION WORKSPACE
          </div>
          <div className="page-heading">
            <div>
              <h1>
                {!data
                  ? "A better offer starts with trust."
                  : role === "candidate"
                    ? "Your next move, verified."
                    : role === "recruiter" || role === "other-recruiter"
                      ? "Permission before information."
                      : role === "reviewer"
                        ? "Evidence first. Human decisions."
                        : role === "student"
                          ? "A clearer view of opportunity."
                          : "Issue with confidence."}
              </h1>
              <p>
                {!data
                  ? "Verify the source. Share on your terms. Move forward with confidence."
                  : role === "candidate"
                    ? "Keep your offers in one place. Choose exactly who gets to see what."
                    : "One fictional scenario. Real verification, permission checks and audit history."}
              </p>
            </div>
            <span className="edition">OFFERTRUST / 01</span>
          </div>
          {boot ? (
            <div className="panel empty">Loading your workspace…</div>
          ) : !data ? (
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
                    Follow Asha’s offer from Neem Labs. Verify the original PDF,
                    share only her CTC with a recruiter, revoke access, and
                    review a changed copy.
                  </p>
                  <button
                    disabled={busy}
                    onClick={() =>
                      act(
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
                    <span className="pill green">
                      Issuer-bound verification
                    </span>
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
          ) : (
            <>
              <section className="rolebar" aria-label="Demo persona">
                <div className="rolebarlabel">
                  <Users size={16} /> EXPLORE AS
                </div>
                <div className="roletabs">
                  {roles.map((r) => (
                    <button
                      key={r.id}
                      disabled={busy}
                      className={role === r.id ? "selected" : ""}
                      onClick={() => act({ action: "role", role: r.id })}
                    >
                      <span>{r.label}</span>
                      <small>{r.person}</small>
                    </button>
                  ))}
                </div>
              </section>
              <div className="demobanner">
                <Leaf size={16} />
                <span>
                  This workspace is yours alone. Demo personas act only on your
                  fictional records.
                </span>
                <span className="modebadge">SYNTHETIC ONLY</span>
              </div>
              {["candidate", "issuer"].includes(role) && (
                <>
                  <div className="metrics">
                    <div>
                      <span>VERIFIED OFFERS</span>
                      <strong>
                        {verified ? "01" : "00"}
                        <span className="metricnote">
                          {verified ? "Issuer matched" : "Upload to verify"}
                        </span>
                      </strong>
                    </div>
                    <div>
                      <span>ACTIVE CONSENTS</span>
                      <strong>
                        {String(
                          data.grants?.filter(
                            (g) => !g.revoked && Date.parse(g.expires) > now,
                          ).length || 0,
                        ).padStart(2, "0")}
                        <span className="metricnote">You control access</span>
                      </strong>
                    </div>
                    <div>
                      <span>YOUR PRIVACY</span>
                      <strong className="privacy">
                        <LockKeyhole size={22} />
                        Protected
                        <span className="metricnote">Private by default</span>
                      </strong>
                    </div>
                  </div>
                  <div className="contentgrid">
                    <section className="panel offerpanel">
                      <div className="section-heading">
                        <h2>
                          {role === "issuer" ? "Issued offer" : "Your offer"}
                        </h2>
                        <span className="muted">01 record</span>
                      </div>
                      <div className="companyrow">
                        <span className="company-logo">
                          n<span>↗</span>
                        </span>
                        <div>
                          <h3>
                            Neem Labs{" "}
                            <span className="tinycheck">
                              <Check size={12} />
                            </span>
                          </h3>
                          <p>Approved fictional issuer</p>
                        </div>
                        <span
                          className={`pill ${verified ? "green" : "amber"}`}
                        >
                          {offer?.verification}
                        </span>
                      </div>
                      <div className="jobrow">
                        <h3>{offer?.role}</h3>
                        <span>Full-time · India</span>
                      </div>
                      <div className="salary">
                        <div>
                          <span>TOTAL ANNUAL CTC · ISSUER RECORD</span>
                          <strong>
                            {money(offer?.ctc || 0)}
                            <small> / year</small>
                          </strong>
                        </div>
                        <div className="salarybreak">
                          <span>
                            Fixed pay<strong>{money(offer?.fixed || 0)}</strong>
                          </span>
                          <span>
                            Variable pay
                            <strong>{money(offer?.variable || 0)}</strong>
                          </span>
                        </div>
                      </div>
                      <div className="offermeta">
                        <span>
                          Offer reference<strong>OT-DEMO-1042</strong>
                        </span>
                        <span>
                          Employment lifecycle
                          <strong>{offer?.lifecycle}</strong>
                        </span>
                      </div>
                      <div className="receiptfoot">
                        <ShieldCheck size={17} />
                        {verified
                          ? "Matched to the exact issuer-supplied bytes."
                          : "Issuer master is ready. Upload the original to create your verification receipt."}
                      </div>
                      <div className="actions">
                        {role === "candidate" &&
                          offer?.lifecycle === "Offered" && (
                            <>
                              <button
                                className="secondary"
                                disabled={busy}
                                onClick={() =>
                                  act(
                                    { action: "lifecycle", value: "Accepted" },
                                    "Offer accepted. Verification status is separate.",
                                  )
                                }
                              >
                                Accept offer
                              </button>
                              <button
                                className="textbutton"
                                disabled={busy}
                                onClick={() =>
                                  act({
                                    action: "lifecycle",
                                    value: "Declined",
                                  })
                                }
                              >
                                Decline
                              </button>
                            </>
                          )}
                        {role === "issuer" &&
                          ["Offered", "Accepted"].includes(
                            offer?.lifecycle || "",
                          ) && (
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() =>
                                act({ action: "lifecycle", value: "Withdrawn" })
                              }
                            >
                              Withdraw offer
                            </button>
                          )}
                        {role === "issuer" &&
                          offer?.lifecycle === "Accepted" && (
                            <button
                              disabled={busy}
                              onClick={() =>
                                act({ action: "lifecycle", value: "Joined" })
                              }
                            >
                              Mark joined
                            </button>
                          )}
                      </div>
                    </section>
                    <section className="panel uploadpanel">
                      <span className="panelicon">
                        <Upload size={20} />
                      </span>
                      <h2>Verify a document</h2>
                      <p>
                        Compare a submitted PDF with the original saved by Neem
                        Labs.
                      </p>
                      <div className="dropzone">
                        <Upload size={24} />
                        <label htmlFor="pdf">
                          Choose a sample PDF to upload
                        </label>
                        <input
                          id="pdf"
                          type="file"
                          accept="application/pdf,.pdf"
                          disabled={busy || role !== "candidate"}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void uploadFile(f);
                            e.target.value = "";
                          }}
                        />
                        <small>
                          PDF only · Up to 3 MiB · Bundled samples only
                        </small>
                      </div>
                      <div className="samplebuttons">
                        <button
                          className="secondary"
                          disabled={busy || role !== "candidate"}
                          onClick={() => sample("issuer-original.pdf")}
                        >
                          <FileCheck2 size={16} />
                          Verify original
                          <ArrowRight size={15} />
                        </button>
                        <button
                          className="secondary"
                          disabled={busy || role !== "candidate"}
                          onClick={() => sample("candidate-copy.pdf")}
                        >
                          <ScanLine size={16} />
                          Upload changed copy
                          <ArrowRight size={15} />
                        </button>
                      </div>
                      <div className="samplelinks">
                        <a href="/samples/issuer-original.pdf" download>
                          <Download size={12} /> Original
                        </a>
                        <a href="/samples/candidate-copy.pdf" download>
                          <Download size={12} /> Changed copy
                        </a>
                      </div>
                    </section>
                  </div>
                  {data.submissions && data.submissions.length > 0 && (
                    <section className="panel receipts">
                      <div className="section-heading">
                        <h2>Verification receipts</h2>
                        <span className="muted">
                          Retries return the same receipt
                        </span>
                      </div>
                      {data.submissions.map((sub) => (
                        <div key={sub.id} className="submission">
                          <div className="spread">
                            <strong>{sub.file}</strong>
                            <span
                              className={`pill ${sub.verification === "Verified" ? "green" : "amber"}`}
                            >
                              {sub.verification}
                            </span>
                          </div>
                          <p>{sub.reason}</p>
                          <code>
                            Receipt {sub.id} · SHA-256 {sub.digest.slice(0, 18)}
                            …
                          </code>
                          <a
                            className="private-download"
                            href={`/api/document/${sub.id}`}
                            download
                          >
                            <Download size={12} />
                            Download submitted PDF
                          </a>
                        </div>
                      ))}
                    </section>
                  )}
                  {role === "candidate" && (
                    <section className="panel consentpanel">
                      <div className="section-heading">
                        <div>
                          <h2>Share on your terms</h2>
                          <p>
                            Your request code:{" "}
                            <strong className="requestcode">
                              {data.requestCode}
                            </strong>
                          </p>
                        </div>
                        <LockKeyhole size={22} />
                      </div>
                      <p className="muted">
                        Give this code to a recruiter. A request reveals no
                        offer information before you approve it.
                      </p>
                      {!data.requests?.length ? (
                        <div className="empty small">
                          <Users size={23} />
                          <strong>No requests yet</strong>
                          <span>
                            Switch to Recruiter, enter your code and request
                            access.
                          </span>
                        </div>
                      ) : (
                        <>
                          <div className="consentform">
                            <div>
                              <label htmlFor="recipient">Named recipient</label>
                              <select
                                id="recipient"
                                value={recipient}
                                onChange={(e) => setRecipient(e.target.value)}
                              >
                                {data.requests.map((r) => (
                                  <option value={r.recipient} key={r.id}>
                                    {r.recipient === "recruiter"
                                      ? "Kite Works recruiter"
                                      : "Other recruiter"}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label htmlFor="expiry">
                                Permission expires in
                              </label>
                              <select
                                id="expiry"
                                value={minutes}
                                onChange={(e) =>
                                  setMinutes(Number(e.target.value))
                                }
                              >
                                <option value={60}>1 hour</option>
                                <option value={1}>
                                  1 minute (expiry test)
                                </option>
                                <option value={1440}>24 hours</option>
                              </select>
                            </div>
                          </div>
                          <fieldset>
                            <legend>Fields this recipient may see</legend>
                            {(
                              [
                                "existence",
                                "ctc",
                                "fixed",
                                "variable",
                              ] as Field[]
                            ).map((f) => (
                              <label className="checkbox" key={f}>
                                <input
                                  type="checkbox"
                                  checked={fields.includes(f)}
                                  onChange={(e) =>
                                    setFields(
                                      e.target.checked
                                        ? [...fields, f]
                                        : fields.filter((x) => x !== f),
                                    )
                                  }
                                />
                                {
                                  {
                                    existence: "Current offer exists",
                                    ctc: "Total annual CTC",
                                    fixed: "Fixed pay",
                                    variable: "Variable pay",
                                  }[f]
                                }
                              </label>
                            ))}
                          </fieldset>
                          <p className="consentcopy">
                            Only the selected fields go to this named recruiter
                            for {minutes} minutes. The PDF is never included.
                            Revocation stops future disclosures; it cannot erase
                            information already seen.
                          </p>
                          <button
                            disabled={busy || !verified || !fields.length}
                            onClick={() =>
                              act(
                                { action: "grant", recipient, fields, minutes },
                                "Permission saved. Switch to Recruiter and read again.",
                              )
                            }
                          >
                            <Check size={16} />
                            Grant selected access
                          </button>
                          {!verified && (
                            <p className="muted">Verify the original first.</p>
                          )}
                        </>
                      )}
                      {data.grants?.map((g) => (
                        <div className="grantrow" key={g.id}>
                          <div>
                            <strong>
                              {g.recipient === "recruiter"
                                ? "Kite Works recruiter"
                                : "Other recruiter"}
                            </strong>
                            <p>
                              {g.fields.join(", ")} · Expires{" "}
                              {new Date(g.expires).toLocaleTimeString()}
                            </p>
                          </div>
                          {g.revoked ? (
                            <span className="pill">Revoked</span>
                          ) : Date.parse(g.expires) < now ? (
                            <span className="pill amber">Expired</span>
                          ) : (
                            <button
                              className="danger"
                              disabled={busy}
                              onClick={() => {
                                setResult(null);
                                void act(
                                  { action: "revoke", id: g.id },
                                  "Revoked. The next recruiter read requires consent.",
                                );
                              }}
                            >
                              Revoke access
                            </button>
                          )}
                        </div>
                      ))}
                    </section>
                  )}
                </>
              )}
              {["recruiter", "other-recruiter"].includes(role) && (
                <div className="contentgrid">
                  <section className="panel">
                    <span className="panelicon">
                      <Users size={20} />
                    </span>
                    <h2>Request candidate permission</h2>
                    <p>
                      Use the code Asha gives you. The response does not confirm
                      whether an offer exists.
                    </p>
                    <label htmlFor="request-code">
                      Candidate-provided request code
                    </label>
                    <input
                      id="request-code"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="ASHA-XXXXXXXX"
                    />
                    <button
                      disabled={busy || !code}
                      onClick={() =>
                        act(
                          { action: "request", code },
                          "Request received. Consent required.",
                        )
                      }
                      style={{ marginTop: 16 }}
                    >
                      Request access <ArrowRight size={15} />
                    </button>
                    <p className="muted">{data.requestStatus}</p>
                  </section>
                  <section className="panel">
                    <div className="section-heading">
                      <h2>Recruiter disclosure</h2>
                      <LockKeyhole size={20} />
                    </div>
                    <p>
                      Every read checks the named recipient, permitted fields
                      and current expiry.
                    </p>
                    <button
                      disabled={busy}
                      onClick={() => act({ action: "disclosure" })}
                    >
                      <RefreshCw size={15} />
                      Read / refresh offer
                    </button>
                    {result ? (
                      <div className="disclosure">
                        <span
                          className={`pill ${result.status === "Consent active" ? "green" : "amber"}`}
                        >
                          {String(result.status)}
                        </span>
                        {result.ctc != null && (
                          <div className="bigmoney">
                            ₹{lpa((result.ctc as { amount: number }).amount)}
                          </div>
                        )}
                        {result.currentOffer === true && (
                          <p>Current offer exists</p>
                        )}
                        {["fixed", "variable"].map((f) =>
                          result[f] ? (
                            <p key={f}>
                              {f}:{" "}
                              {money((result[f] as { amount: number }).amount)}{" "}
                              / year
                            </p>
                          ) : null,
                        )}
                        <h4>Actual server response</h4>
                        <pre>{JSON.stringify(result, null, 2)}</pre>
                      </div>
                    ) : (
                      <div className="empty small">
                        <LockKeyhole size={27} />
                        <span>Consent required</span>
                      </div>
                    )}
                  </section>
                </div>
              )}
              {role === "reviewer" && (
                <>
                  <div className="reviewintro">
                    <span className="pill green">
                      <ShieldCheck size={13} /> Assigned synthetic workspace
                    </span>
                    <p>
                      Changed bytes are a review signal, never an automatic
                      fraud verdict. The issuer master remains unchanged.
                    </p>
                  </div>
                  {!data.submissions?.length ? (
                    <section className="panel empty">
                      No submissions yet. Switch to Candidate and upload both
                      sample PDFs.
                    </section>
                  ) : (
                    data.submissions.map((sub) => (
                      <section className="panel reviewcard" key={sub.id}>
                        <div className="section-heading">
                          <div>
                            <h2>{sub.file}</h2>
                            <p>Neem Labs · OT-DEMO-1042 · Asha (demo)</p>
                          </div>
                          <span
                            className={`pill ${sub.verification === "Verified" ? "green" : "amber"}`}
                          >
                            {sub.verification}
                          </span>
                        </div>
                        <div className="comparison">
                          <div>
                            <span>ISSUER RECORD · VERIFIED SOURCE</span>
                            <strong>{money(offer?.ctc || 0)}</strong>
                            <small>INR / year · original bytes retained</small>
                          </div>
                          <div>
                            <span>SUBMITTED DOCUMENT · PROPOSED VALUE</span>
                            <strong>
                              {sub.evidence?.ctc != null
                                ? money(sub.evidence.ctc)
                                : "Awaiting extraction"}
                            </strong>
                            <small>
                              {sub.evidence?.source ||
                                "Extract the actual PDF compensation lines"}
                            </small>
                          </div>
                          <div className="difference">
                            <span>CALCULATED DIFFERENCE</span>
                            <strong>
                              {sub.evidence?.ctc != null
                                ? money(sub.evidence.ctc - (offer?.ctc || 0))
                                : "—"}
                            </strong>
                            <small>
                              Computed in code; no automatic sanction
                            </small>
                          </div>
                        </div>
                        {sub.evidence && (
                          <div className="evidence">
                            <span className="pill">{sub.evidence.source}</span>
                            {sub.evidence.quotes.map((q, i) => (
                              <blockquote key={i}>“{q}”</blockquote>
                            ))}
                            <p>{sub.evidence.note}</p>
                          </div>
                        )}
                        <div className="manualdecision">
                          <label htmlFor={`review-${sub.id}`}>
                            Human review reason
                          </label>
                          <textarea
                            id={`review-${sub.id}`}
                            value={reasons[sub.id] || ""}
                            onChange={(e) =>
                              setReasons({
                                ...reasons,
                                [sub.id]: e.target.value,
                              })
                            }
                            placeholder="Record your assessment before approving or rejecting this submission."
                          />
                          <div className="actions">
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() =>
                                act(
                                  {
                                    action: "review",
                                    id: sub.id,
                                    status: "Rejected",
                                    reason: reasons[sub.id] || "",
                                  },
                                  "Submission rejected. Issuer master and prior receipts are preserved.",
                                )
                              }
                            >
                              Reject submission
                            </button>
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() =>
                                act(
                                  {
                                    action: "review",
                                    id: sub.id,
                                    status: "Verified",
                                    reason: reasons[sub.id] || "",
                                  },
                                  "Human verification recorded; compensation still comes from issuer master.",
                                )
                              }
                            >
                              Verify after human review
                            </button>
                          </div>
                        </div>
                        <div className="actions">
                          <button
                            disabled={busy}
                            onClick={() =>
                              act(
                                { action: "extract", id: sub.id },
                                "Evidence saved. Review the provenance and exact quotes.",
                              )
                            }
                          >
                            <ScanLine size={16} />
                            {data.aiConfigured
                              ? "Extract with live AI"
                              : "Extract text for manual review"}
                          </button>
                          <button
                            className="secondary"
                            disabled={
                              busy ||
                              data.cases?.some((c) => c.submissionId === sub.id)
                            }
                            onClick={() =>
                              act(
                                {
                                  action: "report",
                                  id: sub.id,
                                  evidence:
                                    "Private evidence: compare the submitted compensation lines against the bound issuer master PDF. A discrepancy requires investigation.",
                                  subjectType: "candidate",
                                  subject: "asha",
                                },
                                "Investigation opened. No restriction is activated.",
                              )
                            }
                          >
                            Open investigation
                          </button>
                        </div>
                      </section>
                    ))
                  )}
                  <section className="panel">
                    <div className="section-heading">
                      <h2>Decisions & appeals</h2>
                      <span className="pill">Private review queue</span>
                    </div>
                    <p>
                      Confirmation requires evidence and a reason. A successful
                      appeal lifts the restricted entry while keeping the
                      history.
                    </p>
                    {data.cases?.length ? (
                      data.cases.map(caseCard)
                    ) : (
                      <div className="empty small">
                        No investigations. Reports do not automatically restrict
                        anyone.
                      </div>
                    )}
                  </section>
                </>
              )}
              {role === "candidate" && Boolean(data.cases?.length) && (
                <section className="panel">
                  <h2>Decisions concerning you</h2>
                  <p>
                    {data.restricted
                      ? "A confirmed decision has an active restricted entry. You may appeal below."
                      : "No active restriction."}
                  </p>
                  {data.cases?.map(caseCard)}
                </section>
              )}
              {role === "student" && (
                <>
                  <section className="panel">
                    <span className="panelicon">
                      <Building2 size={20} />
                    </span>
                    <h2>Placement snapshot</h2>
                    <p>
                      Predefined fictional cohort · Verified offers only ·
                      Annual INR
                    </p>
                    <div className="analyticsgrid">
                      {data.analytics?.map((g) => (
                        <div className="cohort" key={g.company}>
                          <span className="pill green">
                            {g.sampleSize} distinct synthetic candidates
                          </span>
                          <h3>{g.company}</h3>
                          <p>{g.role}</p>
                          <div className="bigmoney">{money(g.median)}</div>
                          <p>Median annual CTC · INR / year</p>
                          <div className="rangebar" />
                          <div className="spread">
                            <span>{money(g.min)}</span>
                            <span>{money(g.max)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="muted">
                      Groups below five distinct candidates are suppressed on
                      the server. Five is a demo threshold, not a general
                      privacy guarantee. No individual records are exposed
                      through this API.
                    </p>
                  </section>
                </>
              )}
              {data.audit && (
                <section className="panel activity">
                  <div className="section-heading">
                    <h2>
                      <History size={18} />
                      Activity history
                    </h2>
                    <span className="muted">Server-recorded actions</span>
                  </div>
                  {data.audit.length ? (
                    <ol>
                      {[...data.audit]
                        .reverse()
                        .slice(0, 15)
                        .map((a) => (
                          <li key={a.id}>
                            <span className="timeline-dot" />
                            <div>
                              <strong>{a.action}</strong>
                              <p>
                                {a.actor} · {a.outcome}
                              </p>
                            </div>
                            <time>
                              {new Date(a.at).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </time>
                          </li>
                        ))}
                    </ol>
                  ) : (
                    <p className="muted">
                      Your verification, consent and review actions will appear
                      here.
                    </p>
                  )}
                </section>
              )}
            </>
          )}
          {(busy || message || error) && (
            <div
              className={`toast ${error ? "error" : ""}`}
              role={error ? "alert" : "status"}
            >
              {busy ? (
                <RefreshCw size={17} className="spin" />
              ) : error ? (
                <AlertTriangle size={17} />
              ) : (
                <CheckCircle2 size={17} />
              )}
              <span>{busy ? "Saving securely…" : error || message}</span>
              {!busy && (
                <button
                  className="textbutton"
                  aria-label="Dismiss notification"
                  onClick={() => {
                    setMessage("");
                    setError("");
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
          <footer>
            <span>
              <ShieldCheck size={14} /> OfferTrust · Proof before promise.
            </span>
            <span>
              Synthetic demo ·{" "}
              {data?.aiConfigured
                ? "Live AI configured"
                : "AI key absent · manual review available"}{" "}
              · Private product closed
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
