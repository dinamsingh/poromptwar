import { useState } from "react";
import type { SubjectType } from "@/lib/types";
import type { ActFn } from "./view-types";

export function FraudReportForm({
  idPrefix,
  title,
  badge,
  description,
  options,
  defaultSubjectType,
  busy,
  successMessage,
  placeholder,
  evidenceLabel = "Interaction evidence",
  submissionId = null,
  includeEml = false,
  act,
}: {
  idPrefix: string;
  title: string;
  badge: string;
  description: string;
  options: { value: SubjectType; label: string; subject: string }[];
  defaultSubjectType: SubjectType;
  busy: boolean;
  successMessage: string;
  placeholder: string;
  evidenceLabel?: string;
  submissionId?: string | null;
  includeEml?: boolean;
  act: ActFn;
}) {
  const [subjectType, setSubjectType] =
    useState<SubjectType>(defaultSubjectType);
  const [evidence, setEvidence] = useState("");
  const [emlText, setEmlText] = useState("");
  const selected = options.find((o) => o.value === subjectType) || options[0];
  const shortEvidence =
    evidence.trim().length > 0 && evidence.trim().length < 12;

  return (
    <section className="panel">
      <div className="section-heading">
        <h2>{title}</h2>
        <span className="pill">{badge}</span>
      </div>
      <p className="muted">{description}</p>
      <div className="consentform">
        <div>
          <label htmlFor={`${idPrefix}-subject`}>Subject type</label>
          <select
            id={`${idPrefix}-subject`}
            value={subjectType}
            onChange={(e) => setSubjectType(e.target.value as SubjectType)}
          >
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label htmlFor={`${idPrefix}-evidence`}>{evidenceLabel}</label>
      <textarea
        id={`${idPrefix}-evidence`}
        aria-invalid={shortEvidence}
        aria-describedby={`${idPrefix}-hint`}
        value={evidence}
        onChange={(e) => setEvidence(e.target.value)}
        placeholder={placeholder}
      />
      <span
        id={`${idPrefix}-hint`}
        className={shortEvidence ? "field-error" : "field-hint"}
      >
        {shortEvidence
          ? "Provide at least 12 characters of evidence."
          : "Evidence is reviewed before any restriction takes effect."}
      </span>
      {includeEml && (
        <div className="field-gap">
          <label htmlFor={`${idPrefix}-eml`}>
            Optional raw .eml email headers (SPF/DKIM/DMARC check)
          </label>
          <textarea
            id={`${idPrefix}-eml`}
            value={emlText}
            onChange={(e) => setEmlText(e.target.value)}
            placeholder="Paste From / Return-Path / Authentication-Results headers (optional)"
          />
        </div>
      )}
      <div className="actions btn-gap">
        <button
          className="secondary"
          disabled={busy || evidence.trim().length < 12}
          onClick={async () => {
            const res = await act(
              {
                action: "report",
                id: submissionId,
                evidence,
                subjectType: selected.value,
                subject: selected.subject,
                ...(emlText.trim() ? { emlText } : {}),
              },
              successMessage,
            );
            if (res) {
              setEvidence("");
              setEmlText("");
            }
          }}
        >
          Submit fraud report
        </button>
      </div>
    </section>
  );
}
