"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { healthFields } from "@/lib/health-fields";
import {
  HealthRecordTools,
  SharedRecordDocuments,
  RecordedHealthCalendar,
} from "./health-record-tools";
import { api } from "@/lib/api";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { ActionFeedback } from "./action-feedback";

type HealthPayload = Partial<
  Record<
    | "title"
    | "recordedOn"
    | "category"
    | "note"
    | "instructions"
    | "source"
    | "startDate"
    | "endDate"
    | "nextAppointment",
    string
  >
> & { details?: Record<string, string> };
function PayloadDetails({ payload }: { payload: HealthPayload }) {
  return (
    <dl className="health-record-values">
      {Object.entries(payload)
        .filter(([k, v]) => k !== "details" && v)
        .map(([key, value]) => (
          <div key={key}>
            <dt>
              {(
                {
                  recordedOn: "Record date",
                  source: "Information source",
                  note: "Notes",
                  instructions: "Recorded instructions",
                } as Record<string, string>
              )[key] ?? key}
            </dt>
            <dd>{String(value).replaceAll("_", " ")}</dd>
          </div>
        ))}
      {Object.entries(payload.details ?? {})
        .filter(([, v]) => v)
        .map(([key, value]) => (
          <div key={key}>
            <dt>
              {Object.values(healthFields)
                .flat()
                .find((f) => f.key === key)?.label ?? key}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
    </dl>
  );
}
type Entry = {
  id: string;
  section: string;
  revision: number;
  dependent_id: string | null;
  payload: HealthPayload;
  updated_at: string;
};
type Dependent = { id: string; payload: { name: string } };
export function PrivateRecordPanel({
  section,
  userId,
  onDirty,
}: {
  section: string;
  userId?: string;
  onDirty: (dirty: boolean) => void;
}) {
  const [offset, setOffset] = useState(0),
    [grantOffset, setGrantOffset] = useState(0);
  const resource = useWorkspaceResource<{
    records: Entry[];
    nextOffset: number | null;
  }>(`health-records?section=${section}&offset=${offset}`);
  const dependents = useWorkspaceResource<{ dependents: Dependent[] }>(
    "care-dependents",
  );
  const grants = useWorkspaceResource<{
    grants: {
      id: string;
      owner_id: string;
      recipient_id: string;
      owner_name: string;
      recipient_name: string;
      accepted_at: string | null;
      revoked_at: string | null;
      expires_at: string;
      fields: string[];
      live_updates: boolean;
      dateRange: { from: string; to: string } | null;
      purpose: string;
    }[];
    nextOffset: number | null;
  }>(`health-record-grants?offset=${grantOffset}`);
  const [editing, setEditing] = useState<Entry | null>(null),
    [history, setHistory] = useState<
      | {
          revision: number;
          payload: HealthPayload;
          created_at: string;
        }[]
      | null
    >(null),
    [shared, setShared] = useState<Entry | null>(null),
    [dirty, setDirty] = useState(false);
  const key = useRef(crypto.randomUUID());
  const [recordDate, setRecordDate] = useState<string | null>(null);
  const [toolsId, setToolsId] = useState<string | null>(null),
    [toolsDirty, setToolsDirty] = useState(false),
    [sharedDocumentGrant, setSharedDocumentGrant] = useState<string | null>(
      null,
    );
  const [sharingDirty, setSharingDirty] = useState(false),
    [dependentDirty, setDependentDirty] = useState(false);
  useUnsavedChanges(dirty || sharingDirty || dependentDirty || toolsDirty);
  useEffect(() => {
    onDirty(dirty || sharingDirty || dependentDirty || toolsDirty);
    return () => onDirty(false);
  }, [dirty, sharingDirty, dependentDirty, toolsDirty, onDirty]);
  const touch = (value: boolean) => {
    setDirty(value);
  };
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    const payload = Object.fromEntries(
      [
        "title",
        "recordedOn",
        "category",
        "note",
        "instructions",
        "startDate",
        "endDate",
        "nextAppointment",
        "source",
      ]
        .filter((k) => f.get(k))
        .map((k) => [k, String(f.get(k))]),
    );
    const details = Object.fromEntries(
      (healthFields[section] ?? [])
        .filter((field) => f.get(`detail:${field.key}`))
        .map((field) => [
          field.key,
          field.type === "datetime-local"
            ? new Date(String(f.get(`detail:${field.key}`))).toISOString()
            : String(f.get(`detail:${field.key}`)),
        ]),
    );
    const result = await resource.run(
      editing ? `health-records/${editing.id}` : "health-records",
      {
        section,
        payload: {
          ...payload,
          ...(section === "medications"
            ? {
                startDate: details.startDate || null,
                endDate: details.endDate || null,
              }
            : {}),
          details,
        },
        dependentId: editing?.dependent_id ?? (f.get("dependent") || null),
        consent: f.get("consent") === "on",
        requestKey: key.current,
        revision: editing?.revision ?? 0,
      },
    );
    if (result) {
      form.reset();
      key.current = crypto.randomUUID();
      setEditing(null);
      setRecordDate(null);
      touch(false);
    }
  }
  const [historyEntry, setHistoryEntry] = useState<Entry | null>(null),
    [historyOffset, setHistoryOffset] = useState(0),
    [historyNext, setHistoryNext] = useState<number | null>(null);
  async function inspect(entry: Entry, offset = 0) {
    try {
      const r = await api<{
        nextOffset: number | null;
        history: {
          revision: number;
          payload: HealthPayload;
          created_at: string;
        }[];
      }>(`health-records/${entry.id}/history?offset=${offset}`);
      setHistory(r.history);
      setHistoryEntry(entry);
      setHistoryOffset(offset);
      setHistoryNext(r.nextOffset);
    } catch (e) {
      resource.setError(
        e instanceof Error ? e.message : "History could not load.",
      );
    }
  }
  return (
    <section className="pw-panel">
      <header className="pw-panel-heading">
        <div>
          <h2>
            {section === "medical"
              ? "Structured medical records"
              : "Your private entries"}
          </h2>
          <p>
            Owner-entered information. No diagnosis, dose changes or predictions
            are generated.
          </p>
        </div>
        <a
          className="pw-button quiet"
          download
          href="/api/v1/health-records/export"
        >
          Export my records
        </a>
      </header>
      <ActionFeedback
        busy={resource.busy}
        pending="Saving private record…"
        error={resource.error}
        message={resource.message}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      {(section === "cycle" || section === "pregnancy") && (
        <RecordedHealthCalendar
          section={section}
          onPick={(date) => {
            setRecordDate(date);
            touch(true);
          }}
        />
      )}
      <form
        key={editing?.id ?? "new"}
        onSubmit={submit}
        onChange={() => touch(true)}
        className="pw-record-form"
      >
        <div className="pw-field-grid">
          <label>
            Title
            <input
              name="title"
              required
              minLength={2}
              maxLength={150}
              defaultValue={editing?.payload.title}
            />
          </label>
          <label>
            Record date
            <input
              name="recordedOn"
              type="date"
              required
              value={recordDate ?? editing?.payload.recordedOn ?? ""}
              onChange={(e) => setRecordDate(e.target.value)}
            />
          </label>
        </div>
        <label>
          Record belongs to
          <select
            name="dependent"
            disabled={Boolean(editing)}
            defaultValue={editing?.dependent_id ?? ""}
          >
            <option value="">Me</option>
            {["medical", "medications"].includes(section) &&
              dependents.data?.dependents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.payload.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Information source
          <select
            name="source"
            defaultValue={editing?.payload.source ?? "SELF_ENTERED"}
          >
            <option value="SELF_ENTERED">Self-entered, unverified</option>
            <option value="TRANSCRIBED_CLINICIAN_INSTRUCTIONS">
              Copied clinician instructions
            </option>
            <option value="TRANSCRIBED_DOCUMENT">Copied from a document</option>
          </select>
        </label>
        {(healthFields[section] ?? []).length > 0 && (
          <details className="health-detailed-fields" open>
            <summary>Personal and medical details</summary>
            <div className="pw-field-grid">
              {healthFields[section].map((field) => {
                const raw =
                    editing?.payload.details?.[field.key] ??
                    (field.key === "startDate" || field.key === "endDate"
                      ? (editing?.payload[field.key] ?? "")
                      : ""),
                  value =
                    field.type === "datetime-local" && raw
                      ? new Date(
                          new Date(raw).getTime() -
                            new Date(raw).getTimezoneOffset() * 60000,
                        )
                          .toISOString()
                          .slice(0, 16)
                      : raw;
                return (
                  <label key={field.key}>
                    {field.label}
                    {field.options ? (
                      <select name={`detail:${field.key}`} defaultValue={value}>
                        <option value="">Not recorded</option>
                        {field.options.map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    ) : field.type === "textarea" ? (
                      <textarea
                        name={`detail:${field.key}`}
                        maxLength={1500}
                        defaultValue={value}
                      />
                    ) : (
                      <input
                        name={`detail:${field.key}`}
                        type={field.type ?? "text"}
                        maxLength={1500}
                        defaultValue={value}
                      />
                    )}
                  </label>
                );
              })}
            </div>
          </details>
        )}
        {["medical", "cycle", "pregnancy"].includes(section) && (
          <label>
            Record type
            <select
              name="category"
              defaultValue={editing?.payload.category ?? "NOTE"}
            >
              {(section === "medical"
                ? [
                    ["NOTE", "Private note"],
                    ["HISTORY", "History"],
                    ["TEST", "Test record"],
                    ["VACCINATION", "Vaccination record"],
                  ]
                : section === "cycle"
                  ? [
                      ["NOTE", "Private note"],
                      ["PERIOD_START", "Recorded period start"],
                      ["OBSERVATION", "Observation"],
                    ]
                  : [
                      ["NOTE", "Private note"],
                      ["ANC_VISIT", "ANC visit"],
                      ["TEST", "Test record"],
                    ]
              ).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {section === "medications" ? "Recorded instructions" : "Private note"}
          <textarea
            name={section === "medications" ? "instructions" : "note"}
            rows={3}
            maxLength={
              section === "medications" ||
              section === "cycle" ||
              section === "family"
                ? 2000
                : 4000
            }
            defaultValue={
              editing?.payload.instructions ?? editing?.payload.note
            }
          />
        </label>
        {section === "pregnancy" && (
          <label>
            Next agreed appointment · optional
            <input
              name="nextAppointment"
              type="date"
              defaultValue={editing?.payload.nextAppointment}
            />
          </label>
        )}
        <label className="pw-check">
          <input name="consent" type="checkbox" required />I consent to
          privately storing this entry and any correction history.
        </label>
        <div className="pw-inline-actions">
          <button className="pw-button primary" disabled={resource.busy}>
            {resource.busy
              ? "Saving…"
              : editing
                ? "Save correction"
                : "Add private entry"}
          </button>
          {editing && (
            <button
              type="button"
              className="pw-button quiet"
              onClick={() => {
                if (
                  !dirty ||
                  window.confirm("Discard the unsaved correction?")
                ) {
                  setEditing(null);
                  touch(false);
                }
              }}
            >
              Cancel correction
            </button>
          )}
        </div>
      </form>
      {resource.loading && <p role="status">Loading private entries…</p>}
      {resource.data?.records.length === 0 && (
        <p className="pw-inline-note">No entries in this section yet.</p>
      )}
      {resource.data?.records.map((entry) => (
        <article className="pw-branch-card" key={entry.id}>
          <div>
            <h3>{entry.payload.title}</h3>
            <p>
              {entry.payload.recordedOn} · Revision {entry.revision}
            </p>
            <p>{entry.payload.note ?? entry.payload.instructions}</p>
            <p>
              {entry.dependent_id
                ? `For ${dependents.data?.dependents.find((p) => p.id === entry.dependent_id)?.payload.name ?? "your child profile"}`
                : "For me"}{" "}
              · {entry.payload.source?.replaceAll("_", " ") ?? "Self-entered"}
            </p>
            <details>
              <summary>Recorded details</summary>
              <PayloadDetails payload={entry.payload} />
            </details>
            <button
              type="button"
              className="pw-button quiet"
              onClick={() => {
                if (
                  toolsDirty &&
                  !window.confirm("Discard the unsaved reminder?")
                )
                  return;
                setToolsDirty(false);
                setToolsId(toolsId === entry.id ? null : entry.id);
              }}
            >
              Reminders, attachments & access
            </button>
            {toolsId === entry.id && (
              <HealthRecordTools
                key={entry.id}
                id={entry.id}
                revision={entry.revision}
                onDirty={setToolsDirty}
                onChanged={resource.refresh}
              />
            )}
          </div>
          <div className="pw-inline-actions">
            <button
              className="pw-button quiet"
              onClick={() => {
                if (!dirty || window.confirm("Discard the unsaved entry?")) {
                  setEditing(entry);
                  setRecordDate(null);
                  touch(false);
                }
              }}
            >
              Correct
            </button>
            <button className="pw-button quiet" onClick={() => inspect(entry)}>
              History
            </button>
            {!entry.dependent_id && (
              <button
                className="pw-button quiet"
                onClick={() => setShared(entry)}
              >
                Share
              </button>
            )}
            <button
              className="pw-button quiet"
              disabled={resource.busy}
              onClick={async () => {
                if (
                  window.confirm(
                    "Erase this entry, its correction content and sharing access?",
                  )
                ) {
                  await resource.run(`health-records/${entry.id}/delete`, {
                    revision: entry.revision,
                  });
                  grants.refresh();
                }
              }}
            >
              Delete
            </button>
          </div>
        </article>
      ))}
      <div className="pw-pagination">
        <button
          className="pw-button quiet"
          disabled={offset === 0 || resource.loading}
          onClick={() => setOffset(Math.max(0, offset - 10))}
        >
          Previous entries
        </button>
        <span>Page {offset / 10 + 1}</span>
        <button
          className="pw-button quiet"
          disabled={resource.data?.nextOffset == null || resource.loading}
          onClick={() => setOffset(resource.data!.nextOffset!)}
        >
          Older entries
        </button>
      </div>
      {history && (
        <section className="pw-event-detail">
          <button className="pw-button quiet" onClick={() => setHistory(null)}>
            Close history
          </button>
          <div className="pw-inline-actions">
            <button
              type="button"
              className="pw-button quiet"
              disabled={historyOffset === 0}
              onClick={() =>
                historyEntry &&
                inspect(historyEntry, Math.max(0, historyOffset - 10))
              }
            >
              Newer revisions
            </button>
            <button
              type="button"
              className="pw-button quiet"
              disabled={historyNext === null}
              onClick={() =>
                historyEntry &&
                historyNext !== null &&
                inspect(historyEntry, historyNext)
              }
            >
              Older revisions
            </button>
          </div>
          {sharedDocumentGrant && (
            <SharedRecordDocuments grantId={sharedDocumentGrant} />
          )}
          {history.map((r, i) => (
            <article key={`${r.revision}-${i}`}>
              <h3>
                {r.payload.title} · Revision {r.revision}
              </h3>
              <p>{r.created_at}</p>
              <PayloadDetails payload={r.payload} />
            </article>
          ))}
        </section>
      )}
      {shared && (
        <form
          className="pw-panel"
          onChange={() => setSharingDirty(true)}
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const result = await resource.run(
              `health-records/${shared.id}/share`,
              {
                email: f.get("email"),
                purpose: f.get("purpose"),
                expiresAt: new Date(String(f.get("expires"))).toISOString(),
                consent: f.get("consent") === "on",
                fields: f.getAll("field"),
                liveUpdates: f.get("live") === "on",
                dateFrom: f.get("from") || null,
                dateTo: f.get("to") || null,
              },
            );
            if (result) {
              setShared(null);
              setSharingDirty(false);
              grants.refresh();
            }
          }}
        >
          <h3>Share {shared.payload.title}</h3>
          <p>
            Choose exactly what to share. The recipient must accept. Access ends
            on correction unless you explicitly include live updates. Revocation
            cannot recall downloaded copies.
          </p>
          <fieldset>
            <legend>Selected fields · nothing is preselected</legend>
            {[
              ...Object.keys(shared.payload)
                .filter((k) => k !== "details")
                .map((key) => ({
                  key,
                  label: key === "recordedOn" ? "Record date" : key,
                })),
              ...Object.keys(shared.payload.details ?? {}).map((key) => ({
                key: `details.${key}`,
                label:
                  healthFields[section]?.find((f) => f.key === key)?.label ??
                  key,
              })),
              {
                key: "documents",
                label:
                  "All linked documents, including future links if live updates are enabled",
              },
            ].map((field) => (
              <label className="pw-check" key={field.key}>
                <input name="field" type="checkbox" value={field.key} />
                {field.label}
              </label>
            ))}
          </fieldset>
          <label className="pw-check">
            <input name="live" type="checkbox" />
            Include future corrections to only the selected fields
          </label>
          <div className="pw-field-grid">
            <label>
              Optional record date from
              <input name="from" type="date" />
            </label>
            <label>
              Through
              <input name="to" type="date" />
            </label>
          </div>
          <label>
            Recipient account email
            <input type="email" name="email" required />
          </label>
          <label>
            Purpose
            <input name="purpose" minLength={5} maxLength={300} required />
          </label>
          <label>
            Expiry · your local time
            <input type="datetime-local" name="expires" required />
          </label>
          <label className="pw-check">
            <input type="checkbox" name="consent" required />
            Share this record with this recipient until the selected expiry.
          </label>
          <button className="pw-button primary" disabled={resource.busy}>
            Send sharing invitation
          </button>
          <button
            type="button"
            className="pw-button quiet"
            onClick={() => {
              if (
                !sharingDirty ||
                window.confirm("Discard this sharing invitation draft?")
              ) {
                setShared(null);
                setSharingDirty(false);
              }
            }}
          >
            Cancel
          </button>
        </form>
      )}
      {section === "family" && (
        <p>
          Manage child profiles in Add child profile. Medical and medication
          records can then be recorded for the child you select.
        </p>
      )}
      <section className="pw-panel">
        <h3>Record sharing invitations</h3>
        <ActionFeedback
          error={grants.error}
          message={grants.message}
          busy={grants.busy}
          onDismiss={grants.dismiss}
        />
        {grants.data?.grants.map((g) => (
          <article className="pw-panel" key={g.id}>
            {g.owner_id === userId
              ? `To ${g.recipient_name}`
              : `From ${g.owner_name}`}{" "}
            ·{" "}
            {g.revoked_at
              ? "Revoked"
              : new Date(g.expires_at) < new Date()
                ? "Expired"
                : g.accepted_at
                  ? "Accepted"
                  : "Awaiting acceptance"}{" "}
            <p>{g.purpose}</p>
            <p>
              Selected fields:{" "}
              {(g.fields ?? [])
                .map(
                  (field) =>
                    Object.values(healthFields)
                      .flat()
                      .find((f) => `details.${f.key}` === field)?.label ??
                    field,
                )
                .join(", ") || "No content fields"}
            </p>
            <p>
              Access expires {new Date(g.expires_at).toLocaleString()}.{" "}
              {g.live_updates
                ? "Only selected fields include later corrections."
                : "Access ends when this record changes."}
            </p>
            {g.dateRange && (
              <p>
                Record dates: {g.dateRange.from} through {g.dateRange.to}
              </p>
            )}
            {!g.revoked_at && new Date(g.expires_at) > new Date() && (
              <>
                {g.recipient_id === userId && !g.accepted_at && (
                  <button
                    className="pw-button quiet"
                    disabled={grants.busy}
                    onClick={() =>
                      grants.run(`health-record-grants/${g.id}`, {
                        action: "accept",
                      })
                    }
                  >
                    Accept
                  </button>
                )}
                {g.recipient_id === userId && g.accepted_at && (
                  <button
                    className="pw-button quiet"
                    onClick={async () => {
                      try {
                        const result = await api<{
                          record: Entry;
                          fields?: string[];
                        }>(`health-record-grants/${g.id}/record`);
                        setSharedDocumentGrant(
                          (result as { fields?: string[] }).fields?.includes(
                            "documents",
                          )
                            ? g.id
                            : null,
                        );
                        setHistoryEntry(null);
                        setHistoryNext(null);
                        setHistoryOffset(0);
                        setHistory([
                          {
                            revision: result.record.revision,
                            payload: result.record.payload,
                            created_at: result.record.updated_at,
                          },
                        ]);
                      } catch (e) {
                        grants.setError((e as Error).message);
                      }
                    }}
                  >
                    Open record
                  </button>
                )}
                <button
                  className="pw-button quiet"
                  disabled={grants.busy}
                  onClick={() =>
                    grants.run(`health-record-grants/${g.id}`, {
                      action:
                        g.recipient_id === userId && !g.accepted_at
                          ? "decline"
                          : "revoke",
                    })
                  }
                >
                  {g.recipient_id === userId && !g.accepted_at
                    ? "Decline invitation"
                    : "Revoke access"}
                </button>
              </>
            )}
          </article>
        ))}
        <div className="pw-inline-actions">
          <button
            type="button"
            className="pw-button quiet"
            disabled={grantOffset === 0 || grants.loading}
            onClick={() => setGrantOffset(Math.max(0, grantOffset - 30))}
          >
            Previous invitations
          </button>
          <button
            type="button"
            className="pw-button quiet"
            disabled={grants.data?.nextOffset == null || grants.loading}
            onClick={() =>
              setGrantOffset(grants.data?.nextOffset ?? grantOffset)
            }
          >
            More invitations
          </button>
        </div>
      </section>
      <details className="pw-panel">
        <summary>Privacy & export controls</summary>
        <p>
          Exports are unencrypted files on your device. Record deletion cannot
          recall copies shared recipients downloaded. Original files in your
          separate Documents library are retained until you delete them there.
        </p>
        <button
          className="pw-button quiet"
          disabled={resource.busy}
          onClick={async () => {
            if (
              !window.confirm(
                "Erase all your health-record content, correction versions and child profiles, cancel their reminders and revoke sharing? Separate Documents and their independent sharing grants are retained.",
              )
            )
              return;
            const result = await resource.run(
              "health-records/privacy/withdraw",
              { confirmed: true },
            );
            if (result) {
              dependents.refresh();
              grants.refresh();
              setHistory(null);
              setShared(null);
              setEditing(null);
              setToolsId(null);
              touch(false);
              setSharingDirty(false);
              setDependentDirty(false);
            }
          }}
        >
          Withdraw consent & erase my health records
        </button>
      </details>
    </section>
  );
}
