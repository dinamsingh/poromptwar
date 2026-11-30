import { Building2, TrendingUp } from "lucide-react";
import type { CandidateComparison, CohortMetric } from "@/lib/types";
import { money } from "./view-types";

export function TransparencyPanel({
  analytics,
  comparison,
  heading = "Placement snapshot",
  subtitle = "Predefined fictional cohort · Verified offers only · Annual INR",
}: {
  analytics?: CohortMetric[];
  comparison?: CandidateComparison[];
  heading?: string;
  subtitle?: string;
}) {
  if (!analytics && !comparison) return null;

  return (
    <section className="panel">
      <span className="panelicon">
        <Building2 size={20} />
      </span>
      <h2>{heading}</h2>
      <p>{subtitle}</p>
      {comparison && comparison.length > 0 && (
        <div className="comparisonlist">
          <h3>
            <TrendingUp size={16} /> Your verified compensation vs market cohort
          </h3>
          {comparison.map((item) => (
            <div className="cohort" key={item.offerId}>
              <div className="spread">
                <strong>
                  {item.company} · {item.role} ({item.reference})
                </strong>
                <span className="pill green">Verified offer</span>
              </div>
              <div className="bigmoney">{money(item.candidateCtc)}</div>
              <p>
                {item.cohortMedian != null
                  ? `Cohort median: ${money(item.cohortMedian)} (${item.cohortSampleSize} verified candidates · delta ${item.deltaFromMedian! >= 0 ? "+" : ""}${money(item.deltaFromMedian!)})`
                  : "Peer cohort suppressed (< 5 distinct verified candidates)."}
              </p>
            </div>
          ))}
        </div>
      )}
      {analytics && analytics.length > 0 && (
        <div className="analyticsgrid">
          {analytics.map((g) => (
            <div className="cohort" key={`${g.company}-${g.role}`}>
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
      )}
      <p className="muted">
        Groups below five distinct candidates are suppressed on the server. Five
        is a demo threshold, not a general privacy guarantee. No individual
        records are exposed through this API.
      </p>
    </section>
  );
}
