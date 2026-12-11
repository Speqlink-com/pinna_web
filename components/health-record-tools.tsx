"use client";
import { useEffect, useRef, useState } from "react";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { ActionFeedback } from "./action-feedback";

export function HealthReminders({
  recordId,
  onDirty,
}: {
  recordId?: string;
  onDirty?: (dirty: boolean) => void;
}) {
  const [offset, setOffset] = useState(0),
    [dirty, setDirty] = useState(false);
  const resource = useWorkspaceResource<{
      reminders: {
        id: string;
        record_id: string;
        title: string;
        section: string;
        due_at: string;
        snoozed_until: string | null;
        status: string;
        outcome: string;
        revision: number;
      }[];
      nextOffset: number | null;
    }>(
      `health-reminders?offset=${offset}${recordId ? `&recordId=${recordId}` : ""}`,
    ),
    key = useRef(crypto.randomUUID());
  useEffect(() => {
    onDirty?.(dirty);
    return () => onDirty?.(false);
  }, [dirty, onDirty]);
  return (
    <section className="pw-panel">
      <h3>Record reminders & reported outcomes</h3>
      <p>
        Times are chosen by you. Taken or skipped is your report; unconfirmed
        does not mean a dose was missed. Notifications appear in your private
        workspace.
      </p>
      <ActionFeedback
        busy={resource.busy}
        error={resource.error}
        message={resource.message}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      {recordId && (
        <form
          className="pw-record-form"
          onChange={() => {
            setDirty(true);
            key.current = crypto.randomUUID();
          }}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form),
              result = await resource.run(
                `health-records/${recordId}/reminders`,
                {
                  dueAt: new Date(String(f.get("due"))).toISOString(),
                  requestKey: key.current,
                },
              );
            if (result) {
              form.reset();
              setDirty(false);
              key.current = crypto.randomUUID();
            }
          }}
        >
          <label>
            Explicit reminder time · your device timezone
            <input name="due" type="datetime-local" required />
          </label>
          <button className="pw-button primary" disabled={resource.busy}>
            Schedule reminder
          </button>
        </form>
      )}
      {resource.loading && <p role="status">Loading record reminders…</p>}
      {resource.data?.reminders.length === 0 && (
        <p>No record reminders on this page.</p>
      )}
      {resource.data?.reminders.map((r) => (
        <article key={r.id} className="pw-panel">
          <strong>{r.title}</strong>
          <p>
            {new Date(r.snoozed_until ?? r.due_at).toLocaleString()} ·{" "}
            {r.status.toLowerCase()} · {r.outcome.toLowerCase()}
          </p>
          {r.status !== "CANCELLED" && (
            <div className="pw-inline-actions">
              {(r.section === "medications"
                ? ["TAKEN", "SKIPPED", "UNCONFIRMED"]
                : ["SEEN", "UNCONFIRMED"]
              ).map((outcome) => (
                <button
                  type="button"
                  className="pw-button quiet"
                  key={outcome}
                  disabled={resource.busy}
                  onClick={() =>
                    resource.run(`health-reminders/${r.id}`, {
                      revision: r.revision,
                      outcome,
                    })
                  }
                >
                  {outcome === "TAKEN"
                    ? "Record taken"
                    : outcome === "SKIPPED"
                      ? "Record skipped"
                      : outcome === "SEEN"
                        ? "Mark seen"
                        : "Set unconfirmed"}
                </button>
              ))}
              <button
                type="button"
                className="pw-button quiet"
                disabled={resource.busy}
                onClick={() =>
                  resource.run(`health-reminders/${r.id}`, {
                    revision: r.revision,
                    outcome: "SNOOZED",
                    snoozedUntil: new Date(
                      Date.now() + 10 * 60000,
                    ).toISOString(),
                  })
                }
              >
                Snooze 10 minutes
              </button>
              <button
                type="button"
                className="pw-button quiet"
                disabled={resource.busy}
                onClick={() =>
                  resource.run(`health-reminders/${r.id}`, {
                    revision: r.revision,
                    outcome: "CANCELLED",
                  })
                }
              >
                Cancel reminder
              </button>
            </div>
          )}
        </article>
      ))}
      <div className="pw-inline-actions">
        <button
          className="pw-button quiet"
          disabled={!offset || resource.loading}
          onClick={() => setOffset(Math.max(0, offset - 30))}
        >
          Newer reminders
        </button>
        <button
          className="pw-button quiet"
          disabled={resource.data?.nextOffset == null || resource.loading}
          onClick={() => setOffset(resource.data?.nextOffset ?? offset)}
        >
          Older reminders
        </button>
      </div>
    </section>
  );
}

type Document = {
  id: string;
  title: string;
  filename: string;
  scan_state: string;
  byte_size: number;
};
export function HealthRecordTools({
  id,
  revision,
  onChanged,
  onDirty,
}: {
  id: string;
  revision: number;
  onChanged: () => void;
  onDirty: (dirty: boolean) => void;
}) {
  const files = useWorkspaceResource<{ documents: Document[] }>(
      `health-records/${id}/documents`,
    ),
    library = useWorkspaceResource<{ documents: Document[] }>("documents"),
    [offset, setOffset] = useState(0),
    activity = useWorkspaceResource<{
      access: {
        id: string;
        actor: string;
        action: string;
        created_at: string;
      }[];
      nextOffset: number | null;
    }>(`health-records/${id}/access?offset=${offset}`);
  return (
    <section className="pw-panel">
      <HealthReminders recordId={id} onDirty={onDirty} />
      <h3>Report & prescription attachments</h3>
      <p>
        Choose an owned file from your private Documents library. Recipient
        downloads stay blocked until scanning succeeds, and require explicit
        document-sharing consent. Removing a link retains the original in
        Documents.
      </p>
      <ActionFeedback
        busy={files.busy}
        error={files.error || library.error}
        message={files.message}
        onDismiss={() => {
          files.dismiss();
          library.dismiss();
        }}
        onRetry={() => {
          files.refresh();
          library.refresh();
        }}
      />
      <form
        className="pw-record-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            result = await files.run(`health-records/${id}/documents`, {
              documentId: f.get("document"),
              revision,
            });
          if (result) {
            onChanged();
            activity.refresh();
          }
        }}
      >
        <label>
          Private document
          <select name="document" required defaultValue="">
            <option value="">Choose a document</option>
            {library.data?.documents
              .filter((d) => !files.data?.documents.some((a) => a.id === d.id))
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} · {d.scan_state}
                </option>
              ))}
          </select>
        </label>
        <button
          className="pw-button quiet"
          disabled={files.busy || files.loading}
        >
          Attach selected document
        </button>
        <button
          type="button"
          className="pw-button quiet"
          onClick={library.refresh}
        >
          Refresh library
        </button>
      </form>
      <p>
        Upload files in “Private documents & service history” below, then
        refresh the library.
      </p>
      {files.data?.documents.map((d) => (
        <article key={d.id} className="pw-branch-card">
          <span>
            <strong>{d.title}</strong>
            <p>
              {d.filename} · {d.scan_state}
            </p>
          </span>
          <a
            className="pw-button quiet"
            download
            href={`/api/v1/documents/${d.id}/download`}
          >
            Download original
          </a>
          <button
            className="pw-button quiet"
            disabled={files.busy}
            onClick={async () => {
              const result = await files.run(
                `health-records/${id}/documents/${d.id}/remove`,
                {},
              );
              if (result) {
                onChanged();
                activity.refresh();
              }
            }}
          >
            Remove link
          </button>
        </article>
      ))}
      <h3>Record access & change history</h3>
      <ActionFeedback
        error={activity.error}
        onDismiss={activity.dismiss}
        onRetry={activity.refresh}
      />
      {activity.loading && <p role="status">Loading access history…</p>}
      {activity.data?.access.map((a) => (
        <p key={a.id}>
          {new Date(a.created_at).toLocaleString()} ·{" "}
          {a.actor ?? "Account no longer available"} ·{" "}
          {a.action.replaceAll("_", " ").toLowerCase()}
        </p>
      ))}
      <div className="pw-inline-actions">
        <button
          className="pw-button quiet"
          disabled={!offset || activity.loading}
          onClick={() => setOffset(Math.max(0, offset - 50))}
        >
          Newer activity
        </button>
        <button
          className="pw-button quiet"
          disabled={activity.data?.nextOffset == null || activity.loading}
          onClick={() => setOffset(activity.data?.nextOffset ?? offset)}
        >
          Older activity
        </button>
      </div>
    </section>
  );
}

export function SharedRecordDocuments({ grantId }: { grantId: string }) {
  const resource = useWorkspaceResource<{ documents: Document[] }>(
    `health-record-grants/${grantId}/documents`,
  );
  return (
    <section>
      <h4>Shared documents</h4>
      <ActionFeedback
        error={resource.error}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      {resource.data?.documents.map((d) => (
        <p key={d.id}>
          {d.title} · {d.scan_state}{" "}
          {d.scan_state === "CLEAN" && (
            <a
              download
              href={`/api/v1/health-record-grants/${grantId}/documents/${d.id}/download`}
            >
              Download consented document
            </a>
          )}
        </p>
      ))}
    </section>
  );
}

export function RecordedHealthCalendar({
  section,
  onPick,
}: {
  section: "cycle" | "pregnancy";
  onPick: (date: string) => void;
}) {
  const [month, setMonth] = useState(() =>
    new Date()
      .toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" })
      .slice(0, 7),
  );
  const resource = useWorkspaceResource<{
    days: Record<string, number>;
    definition: string;
  }>(`health-record-calendar?section=${section}&month=${month}`);
  const [year, monthNumber] = month.split("-").map(Number),
    count = new Date(year, monthNumber, 0).getDate(),
    first = new Date(year, monthNumber - 1, 1).getDay(),
    today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Africa/Nairobi",
    });
  return (
    <section className="pw-panel">
      <header className="pw-panel-heading">
        <div>
          <h3>Recorded observations calendar</h3>
          <p>
            Dates you recorded, with no inferred phases, fertility windows or
            pregnancy status. Select a past or current date to start an entry.
          </p>
        </div>
        <label>
          Month
          <input
            aria-label="Observation month"
            type="month"
            value={month}
            min="1900-01"
            onChange={(e) => e.target.value && setMonth(e.target.value)}
          />
        </label>
      </header>
      <ActionFeedback
        error={resource.error}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      <div
        className="recorded-health-calendar"
        aria-label="Recorded entry dates"
      >
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <strong key={d}>{d}</strong>
        ))}
        {Array.from({ length: first }, (_, n) => (
          <span key={`blank-${n}`} />
        ))}
        {Array.from({ length: count }, (_, n) => {
          const day = `${month}-${String(n + 1).padStart(2, "0")}`,
            entries = resource.data?.days[day] ?? 0;
          return (
            <button
              key={day}
              type="button"
              disabled={day > today || resource.loading}
              className={entries ? "recorded-day" : ""}
              aria-label={`${day}, ${entries} recorded entries`}
              onClick={() => onPick(day)}
            >
              <strong>{n + 1}</strong>
              <small>{entries ? `${entries} recorded` : ""}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function ChildProfilePanel({
  onDirty,
}: {
  onDirty: (dirty: boolean) => void;
}) {
  const resource = useWorkspaceResource<{
      dependents: {
        id: string;
        payload: { name: string; dateOfBirth: string; relationship: string };
      }[];
    }>("care-dependents"),
    [dirty, setDirty] = useState(false),
    key = useRef(crypto.randomUUID());
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  return (
    <section className="pw-panel">
      <h2>Child profiles</h2>
      <p>
        For a child under 18 whose parent or legal guardian you declare yourself
        to be. Profiles and records remain private to your account. Other adults
        use their own account and choose what to share.
      </p>
      <ActionFeedback
        busy={resource.busy}
        error={resource.error}
        message={resource.message}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      <form
        className="pw-record-form"
        onChange={() => {
          setDirty(true);
          key.current = crypto.randomUUID();
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form),
            result = await resource.run("care-dependents", {
              name: f.get("name"),
              dateOfBirth: f.get("dob"),
              relationship: f.get("relationship"),
              guardianConsent: f.get("consent") === "on",
              requestKey: key.current,
            });
          if (result) {
            setDirty(false);
            form.reset();
            key.current = crypto.randomUUID();
          }
        }}
      >
        <fieldset disabled={resource.busy}>
          <label>
            Child name or private nickname
            <input name="name" required minLength={2} maxLength={100} />
          </label>
          <label>
            Date of birth
            <input name="dob" type="date" required />
          </label>
          <label>
            Your relationship
            <input name="relationship" required minLength={2} maxLength={80} />
          </label>
          <label className="pw-check">
            <input name="consent" type="checkbox" required />I declare that I am
            this child’s parent or legal guardian and consent to private record
            storage.
          </label>
          <button className="pw-button primary">Save child profile</button>
        </fieldset>
      </form>
      <p>
        After saving, choose the child in Personal Medical Records or Medication
        & Supplements. Cycle and pregnancy sections are for yourself.
      </p>
      {resource.loading && <p role="status">Loading child profiles…</p>}
      {resource.data?.dependents.map((child) => (
        <article className="pw-branch-card" key={child.id}>
          <span>
            <strong>{child.payload.name}</strong>
            <p>
              {child.payload.dateOfBirth} · {child.payload.relationship}
            </p>
          </span>
          <button
            className="pw-button quiet"
            disabled={resource.busy}
            onClick={() => {
              if (
                window.confirm(
                  "Erase this child profile and the content of all its records?",
                )
              )
                void resource.run(`care-dependents/${child.id}/delete`, {});
            }}
          >
            Erase profile & records
          </button>
        </article>
      ))}
    </section>
  );
}
