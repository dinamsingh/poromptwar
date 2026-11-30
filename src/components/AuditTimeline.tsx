import { History } from "lucide-react";
import type { AuditEntry } from "@/lib/types";

export function AuditTimeline({ audit }: { audit?: AuditEntry[] }) {
  if (!audit) return null;

  return (
    <section className="panel activity">
      <div className="section-heading">
        <h2>
          <History size={18} />
          Activity history
        </h2>
        <span className="muted">Server-recorded actions</span>
      </div>
      {audit.length ? (
        <ol>
          {[...audit]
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
          Your verification, consent and review actions will appear here.
        </p>
      )}
    </section>
  );
}
