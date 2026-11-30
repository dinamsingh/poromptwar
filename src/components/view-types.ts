import type {
  AuditEntry,
  AuditIntegrity,
  CandidateComparison,
  Case,
  CohortMetric,
  Grant,
  IssuedOffer,
  Notification,
  Organization,
  Role,
  Submission,
} from "@/lib/types";

export type EnrichedOffer = IssuedOffer & {
  issuerName: string;
  verification: string;
};

export type HoldingSummary = {
  status: "Consent required" | "Consent active" | "No current offer";
  holdsActiveOffer: boolean | null;
  verifiedCount: number | null;
};

export type View = {
  role: Role;
  mode: string;
  scenarioId: string;
  aiConfigured: boolean;
  requestCode?: string;
  organizations?: Organization[];
  offer?: IssuedOffer & { verification: string };
  offers?: EnrichedOffer[];
  submissions?: Submission[];
  requests?: { id: string; recipient: string; created: string }[];
  grants?: Grant[];
  cases?: Case[];
  notifications?: Notification[];
  unreadNotifications?: number;
  audit?: AuditEntry[];
  auditIntegrity?: AuditIntegrity;
  holdingSummary?: HoldingSummary;
  restricted?: boolean;
  analytics?: CohortMetric[];
  comparison?: CandidateComparison[];
  requestStatus?: string;
};

export type ActFn = (
  body: Record<string, unknown>,
  success?: string,
) => Promise<Record<string, unknown> | undefined>;

export const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);

export const lpa = (n: number) => `${n / 100000} LPA`;

export const ROLES: { id: Role; label: string; person: string }[] = [
  { id: "candidate", label: "Candidate", person: "Asha" },
  { id: "recruiter", label: "Recruiter", person: "Kite Works" },
  { id: "issuer", label: "Issuer", person: "Neem Labs" },
  { id: "reviewer", label: "Reviewer", person: "Demo admin" },
  { id: "student", label: "Placement", person: "Group insights" },
  { id: "other-recruiter", label: "Other recruiter", person: "Isolation test" },
];
