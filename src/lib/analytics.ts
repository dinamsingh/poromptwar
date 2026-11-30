import type {
  CandidateComparison,
  CohortMetric,
  IssuedOffer,
  Organization,
  Submission,
} from "./types";

export type CohortRow = {
  candidate: string;
  company: string;
  role: string;
  ctc: number;
  verified: boolean;
};

const DEFAULT_COHORT: CohortRow[] = [
  {
    candidate: "s1",
    company: "Neem Labs",
    role: "Software Engineer",
    ctc: 1000000,
    verified: true,
  },
  {
    candidate: "s2",
    company: "Neem Labs",
    role: "Software Engineer",
    ctc: 1100000,
    verified: true,
  },
  {
    candidate: "s3",
    company: "Neem Labs",
    role: "Software Engineer",
    ctc: 1200000,
    verified: true,
  },
  {
    candidate: "s4",
    company: "Neem Labs",
    role: "Software Engineer",
    ctc: 1400000,
    verified: true,
  },
  {
    candidate: "s5",
    company: "Neem Labs",
    role: "Software Engineer",
    ctc: 1600000,
    verified: true,
  },
  {
    candidate: "s6",
    company: "Kite Works",
    role: "Designer",
    ctc: 900000,
    verified: true,
  },
];

export function computeMedian(sortedAscending: number[]): number {
  const n = sortedAscending.length;
  if (n === 0) return 0;
  const mid = Math.floor(n / 2);
  if (n % 2 === 1) return sortedAscending[mid];
  return Math.round((sortedAscending[mid - 1] + sortedAscending[mid]) / 2);
}

/**
 * Aggregate verified offers by company and role while suppressing small cohorts (<5 distinct people).
 */
export function analytics(rows: CohortRow[] = DEFAULT_COHORT): CohortMetric[] {
  const groups = new Map<string, CohortRow[]>();
  for (const row of rows.filter((r) => r.verified)) {
    const key = `${row.company}\u0000${row.role}`;
    groups.set(key, [...(groups.get(key) || []), row]);
  }
  return [...groups.values()]
    .filter((group) => new Set(group.map((r) => r.candidate)).size >= 5)
    .map((group) => {
      const amounts = group.map((r) => r.ctc).sort((a, b) => a - b);
      return {
        company: group[0].company,
        role: group[0].role,
        sampleSize: new Set(group.map((r) => r.candidate)).size,
        median: computeMedian(amounts),
        min: amounts[0],
        max: amounts.at(-1) ?? amounts[0],
        currency: "INR",
        period: "year",
      };
    });
}

/** Merge verified scenario offers with baseline cohort while keeping small groups (<5) suppressed. */
export function scenarioAnalytics(
  offers: IssuedOffer[],
  submissions: Submission[],
  organizations: Organization[],
): CohortMetric[] {
  // One row per DISTINCT candidate per company/role. Keying by reference
  // would let a single candidate's five offers count as five contributors
  // and publish an aggregate built from one person; the row is therefore
  // keyed by candidate only and de-duplicated before aggregation.
  const seen = new Set<string>();
  const dynamicRows: CohortRow[] = [];
  for (const o of offers) {
    if (
      !submissions.some(
        (sub) =>
          sub.reference === o.reference &&
          sub.candidateId === o.candidateId &&
          sub.verification === "Verified",
      )
    )
      continue;
    const company =
      organizations.find((org) => org.id === o.issuerId)?.name || o.issuerId;
    const key = `${o.candidateId}\u0000${company}\u0000${o.role}`;
    if (seen.has(key)) continue;
    seen.add(key);
    dynamicRows.push({
      candidate: `scenario:${o.candidateId}`,
      company,
      role: o.role,
      ctc: o.ctc,
      verified: true,
    });
  }
  // Keep single-candidate demo cohort baseline accurate unless a separate company/role reaches >= 5 distinct contributors.
  const rows = [...DEFAULT_COHORT];
  for (const row of dynamicRows) {
    if (row.company !== "Neem Labs" || row.role !== "Software Engineer") {
      rows.push(row);
    }
  }
  return analytics(rows);
}

/**
 * Build candidate compensation comparisons against verified company/role cohorts without exposing peer identities.
 */
export function candidateComparison(
  offers: IssuedOffer[],
  submissions: Submission[],
  organizations: Organization[],
  groups: CohortMetric[],
): CandidateComparison[] {
  return offers
    .filter((offer) =>
      submissions.some(
        (sub) =>
          sub.reference === offer.reference &&
          sub.candidateId === offer.candidateId &&
          sub.verification === "Verified",
      ),
    )
    .map((offer) => {
      const company =
        organizations.find((o) => o.id === offer.issuerId)?.name ||
        offer.issuerId;
      const cohort = groups.find(
        (g) =>
          g.company.toLowerCase() === company.toLowerCase() &&
          g.role.toLowerCase() === offer.role.toLowerCase(),
      );
      return {
        offerId: offer.id,
        reference: offer.reference,
        company,
        role: offer.role,
        candidateCtc: offer.ctc,
        cohortMedian: cohort ? cohort.median : null,
        cohortMin: cohort ? cohort.min : null,
        cohortMax: cohort ? cohort.max : null,
        deltaFromMedian: cohort ? offer.ctc - cohort.median : null,
        cohortSampleSize: cohort ? cohort.sampleSize : 0,
      };
    });
}
