import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";

export function WorkspaceToast({
  busy,
  message,
  error,
  onDismiss,
}: {
  busy: boolean;
  message: string;
  error: string;
  onDismiss: () => void;
}) {
  if (!busy && !message && !error) return null;

  return (
    <div
      className={`toast ${error ? "error" : ""}`}
      role={error ? "alert" : "status"}
    >
      {busy ? (
        <RefreshCw size={17} className="spin" aria-hidden="true" />
      ) : error ? (
        <AlertTriangle size={17} aria-hidden="true" />
      ) : (
        <CheckCircle2 size={17} aria-hidden="true" />
      )}
      <span>{busy ? "Saving securely…" : error || message}</span>
      {!busy && (
        <button
          className="textbutton"
          aria-label="Dismiss notification"
          onClick={onDismiss}
        >
          ×
        </button>
      )}
    </div>
  );
}
