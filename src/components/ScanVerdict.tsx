type ScanVerdictProps = {
  verdict?: string;
  verdictReasons?: string[];
};

/** Deterministic verdict display for the /verify pre-scanner. */
export function ScanVerdict({ verdict, verdictReasons }: ScanVerdictProps) {
  if (!verdict) return null;
  const tone =
    verdict === "VERIFIED"
      ? "green"
      : verdict === "UNVERIFIABLE"
        ? ""
        : "amber";
  return (
    <div>
      <p>
        <strong>Verdict:</strong>{" "}
        <span className={`pill ${tone}`}>{verdict}</span>
      </p>
      {verdictReasons?.length ? (
        <ul className="forensic-list">
          {verdictReasons.map((reason, i) => (
            <li key={i}>{reason}</li>
          ))}
        </ul>
      ) : null}
      <p className="muted">
        Advisory only — a human reviewer makes the decision.
      </p>
    </div>
  );
}
