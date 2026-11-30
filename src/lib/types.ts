import type { EmlSummary } from "./eml";
import type { ForensicSummary } from "./forensics";

export type Role =
  | "candidate"
  | "issuer"
  | "recruiter"
  | "other-recruiter"
  | "reviewer"
  | "student";

export type Verification =
  "Pending Verification" | "Verified" | "Rejected" | "Expired";

export type Lifecycle =
  "Offered" | "Accepted" | "Declined" | "Withdrawn" | "Joined";

export type Field = "existence" | "ctc" | "fixed" | "variable";

export type Evidence = {
  source: "Live AI" | "Local text • manual review";
  ctc: number | null;
  fixed: number | null;
  variable: number | null;
  quotes: string[];
  note: string;
};

export type Organization = {
  id: string;
  name: string;
  domain?: string;
  approved: boolean;
  approvedBy: string;
  evidenceNote?: string;
  reviewReason?: string;
  rejected?: boolean;
  dnsCheckedAt?: string;
  dnsTxtFound?: boolean;
  dnsMarkerFound?: boolean;
  dnsError?: string;
};

export type Membership = {
  user: string;
  org: string;
  approved: boolean;
};

export type IssuedOffer = {
  id: string;
  reference: string;
  candidateId: string;
  issuerId: string;
  role: string;
  ctc: number;
  fixed: number;
  variable: number;
  digest: string;
  validUntil: string;
  lifecycle: Lifecycle;
  signature?: string;
  signedAt?: string;
};

export type Submission = {
  id: string;
  candidateId: string;
  reference: string;
  digest: string;
  file: string;
  verification: Verification;
  reason: string;
  created: string;
  evidence?: Evidence;
  forensics?: ForensicSummary;
};

export type Grant = {
  id: string;
  candidateId: string;
  offerId: string;
  recipient: string;
  fields: Field[];
  expires: string;
  revoked: boolean;
};

export type SubjectType = "candidate" | "recruiter" | "company";

export type Case = {
  id: string;
  subject: string;
  subjectType: SubjectType;
  submissionId: string;
  evidence: string;
  filedByRole?: Role;
  emlSummary?: EmlSummary;
  status:
    | "Investigating"
    | "Dismissed"
    | "Confirmed"
    | "Appealed"
    | "Overturned"
    | "Upheld";
  reason: string;
  appeal: string;
  history: { action: string; reason: string; at: string }[];
};

export type Notification = {
  id: string;
  recipientRole: Role;
  title: string;
  body: string;
  read: boolean;
  at: string;
};

export type AuditEntry = {
  id: string;
  actor: string;
  action: string;
  object: string;
  outcome: string;
  at: string;
  /** Hash of the previous entry (AUDIT_GENESIS for the first entry). */
  prevHash: string;
  /** SHA-256 over [prevHash, actor, action, object, outcome, at]. */
  hash: string;
};

export type AuditIntegrity = {
  valid: boolean;
  count: number;
  headHash: string;
};

export type CohortMetric = {
  company: string;
  role: string;
  sampleSize: number;
  median: number;
  min: number;
  max: number;
  currency: "INR";
  period: "year";
};

export type CandidateComparison = {
  offerId: string;
  reference: string;
  company: string;
  role: string;
  candidateCtc: number;
  cohortMedian: number | null;
  cohortMin: number | null;
  cohortMax: number | null;
  deltaFromMedian: number | null;
  cohortSampleSize: number;
};

export type State = {
  id: string;
  role: Role;
  requestCode: string;
  organizations: Organization[];
  memberships: Membership[];
  offer: IssuedOffer;
  offers?: IssuedOffer[];
  submissions: Submission[];
  requests: { id: string; recipient: string; created: string }[];
  grants: Grant[];
  cases: Case[];
  notifications?: Notification[];
  audit: AuditEntry[];
  aiCalls: number;
};
