import { History, ShieldCheck } from "lucide-react";
import type { AuditEntry, AuditIntegrity } from "@/lib/types";

export function AuditTimeline({
  audit,
  integrity,
}: {
  audit?: AuditEntry[];
  integrity?: AuditIntegrity;
}) {
  if (!audit) return null;

  return (
    <section className="panel activity">
      <div className="section-heading">
        <h2>
          <History size={18} aria-hidden="true" />
          Activity history
        </h2>
        <span className="muted">Server-recorded actions</span>
      </div>
      {integrity && (
        <div className="integrity-bar">
          <span className={`pill ${integrity.valid ? "green" : "amber"}`}>
            <ShieldCheck size={12} aria-hidden="true" />
            {integrity.valid
              ? `Hash chain verified · ${integrity.count} events`
              : "Hash chain mismatch"}
          </span>
          <code className="small-note">
            Head {integrity.headHash.slice(0, 14)}…
          </code>
        </div>
      )}
      {audit.length ? (
        <ol>
          {[...audit]
            .reverse()
            .slice(0, 15)
            .map((a) => (
              <li key={a.id}>
                <span className="timeline-dot" aria-hidden="true" />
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
          Your verification, consent and review actions will appear here.
        </p>
      )}
    </section>
  );
}
