import { CandidatePortal } from "./CandidatePortal";
import { IssuerPortal } from "./IssuerPortal";
import { RecruiterPortal } from "./RecruiterPortal";
import { ReviewerPortal } from "./ReviewerPortal";
import { TransparencyPanel } from "./TransparencyPanel";
import type { ActFn, View } from "./view-types";

export function RolePortals({
  data,
  busy,
  now,
  code,
  setCode,
  result,
  reasons,
  setReasons,
  act,
  uploadFile,
  sample,
}: {
  data: View;
  busy: boolean;
  now: number;
  code: string;
  setCode: (next: string) => void;
  result: Record<string, unknown> | null;
  reasons: Record<string, string>;
  setReasons: (next: Record<string, string>) => void;
  act: ActFn;
  uploadFile: (file: File, reference: string) => Promise<void>;
  sample: (file: string, reference: string) => Promise<void>;
}) {
  const role = data.role;

  if (role === "candidate") {
    return (
      <CandidatePortal
        data={data}
        busy={busy}
        now={now}
        reasons={reasons}
        setReasons={setReasons}
        act={act}
        uploadFile={uploadFile}
        sample={sample}
      />
    );
  }
  if (role === "issuer") {
    return (
      <IssuerPortal
        data={data}
        busy={busy}
        reasons={reasons}
        setReasons={setReasons}
        act={act}
      />
    );
  }
  if (role === "recruiter" || role === "other-recruiter") {
    return (
      <RecruiterPortal
        data={data}
        busy={busy}
        code={code}
        setCode={setCode}
        result={result}
        reasons={reasons}
        setReasons={setReasons}
        act={act}
      />
    );
  }
  if (role === "reviewer") {
    return (
      <ReviewerPortal
        data={data}
        busy={busy}
        reasons={reasons}
        setReasons={setReasons}
        act={act}
      />
    );
  }
  return <TransparencyPanel analytics={data.analytics} />;
}
