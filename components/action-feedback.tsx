"use client";
import { AlertCircle, CheckCircle2, LoaderCircle, X } from "lucide-react";

export function ActionFeedback({
  busy = false,
  pending = "Saving changes…",
  error,
  message,
  onDismiss,
  onRetry,
  retryLabel = "Refresh view",
}: {
  busy?: boolean;
  pending?: string;
  error?: string;
  message?: string;
  onDismiss: () => void;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  if (!busy && !error && !message) return null;
  const Icon = busy ? LoaderCircle : error ? AlertCircle : CheckCircle2;
  return (
    <div
      className={`action-feedback${!busy && error ? " action-feedback-error" : ""}`}
      role={!busy && error ? "alert" : "status"}
      aria-live={!busy && error ? "assertive" : "polite"}
      aria-atomic="true"
    >
      <Icon
        size={21}
        className={busy ? "spin" : undefined}
        aria-hidden="true"
      />
      <div>
        <strong>
          {busy ? pending : error ? "Action needs attention" : "Done"}
        </strong>
        {!busy && <p>{error || message}</p>}
        {!busy && error && onRetry && (
          <button type="button" className="text-link" onClick={onRetry}>
            {retryLabel}
          </button>
        )}
      </div>
      {!busy && (
        <button
          type="button"
          className="action-feedback-dismiss"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          <X size={18} />
        </button>
      )}
    </div>
  );
}
