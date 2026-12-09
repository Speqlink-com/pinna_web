"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { ActionFeedback } from "./action-feedback";

type Entry = {
  id: string;
  section: string;
  revision: number;
  dependent_id: string | null;
  payload: Record<string, string>;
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
    }[];
    nextOffset: number | null;
  }>(`health-record-grants?offset=${grantOffset}`);
  const [editing, setEditing] = useState<Entry | null>(null),
    [history, setHistory] = useState<
      | {
          revision: number;
          payload: Record<string, string>;
          created_at: string;
        }[]
      | null
    >(null),
    [shared, setShared] = useState<Entry | null>(null),
    [dirty, setDirty] = useState(false);
  const key = useRef(crypto.randomUUID());
  const [sharingDirty, setSharingDirty] = useState(false),
    [dependentDirty, setDependentDirty] = useState(false);
  useUnsavedChanges(dirty || sharingDirty || dependentDirty);
  useEffect(() => {
    onDirty(dirty || sharingDirty || dependentDirty);
    return () => onDirty(false);
  }, [dirty, sharingDirty, dependentDirty, onDirty]);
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
      ]
        .filter((k) => f.get(k))
        .map((k) => [k, String(f.get(k))]),
    );
    const result = await resource.run(
      editing ? `health-records/${editing.id}` : "health-records",
      {
        section,
        payload,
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
          payload: Record<string, string>;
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
              defaultValue={editing?.payload.recordedOn}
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
            {dependents.data?.dependents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.payload.name}
              </option>
            ))}
          </select>
        </label>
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
        {section === "medications" && (
          <div className="pw-field-grid">
            <label>
              Start date · optional
              <input
                name="startDate"
                type="date"
                defaultValue={editing?.payload.startDate}
              />
            </label>
            <label>
              End date · optional
              <input
                name="endDate"
                type="date"
                defaultValue={editing?.payload.endDate}
              />
            </label>
          </div>
        )}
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
          </div>
          <div className="pw-inline-actions">
            <button
              className="pw-button quiet"
              onClick={() => {
                if (!dirty || window.confirm("Discard the unsaved entry?")) {
                  setEditing(entry);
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
          onClick={() => setOffset(Math.max(0, offset - 50))}
        >
          Previous entries
        </button>
        <span>Page {offset / 50 + 1}</span>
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
                inspect(historyEntry, Math.max(0, historyOffset - 50))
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
          {history.map((r, i) => (
            <article key={`${r.revision}-${i}`}>
              <h3>
                {r.payload.title} · Revision {r.revision}
              </h3>
              <p>{r.created_at}</p>
              <p>{r.payload.note ?? r.payload.instructions}</p>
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
            The recipient can read the current version, including later
            corrections, after accepting. Revoking access cannot recall copies
            they already downloaded.
          </p>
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
        <form
          className="pw-panel"
          onChange={() => setDependentDirty(true)}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            const result = await dependents.run("care-dependents", {
              name: f.get("name"),
              dateOfBirth: f.get("dob"),
              relationship: f.get("relationship"),
              guardianConsent: f.get("consent") === "on",
            });
            if (result) {
              form.reset();
              dependents.refresh();
              setDependentDirty(false);
            }
          }}
        >
          <h3>Dependent child profile</h3>
          <p>
            Adults keep their own records and share specific entries by
            invitation. Child records remain guardian-private.
          </p>
          <ActionFeedback
            busy={dependents.busy}
            error={dependents.error}
            message={dependents.message}
            onDismiss={dependents.dismiss}
          />
          <div className="pw-field-grid">
            <label>
              Child name
              <input name="name" minLength={2} maxLength={100} required />
            </label>
            <label>
              Date of birth
              <input type="date" name="dob" required />
            </label>
            <label>
              Your relationship
              <input
                name="relationship"
                minLength={2}
                maxLength={80}
                required
              />
            </label>
          </div>
          <label className="pw-check">
            <input name="consent" type="checkbox" required />I confirm my
            guardianship and consent to private storage.
          </label>
          <button className="pw-button primary" disabled={dependents.busy}>
            Add dependent profile
          </button>
          {dependents.data?.dependents.map((p) => (
            <p key={p.id}>
              {p.payload.name}{" "}
              <button
                type="button"
                className="pw-inline-link"
                disabled={dependents.busy}
                onClick={async () => {
                  if (
                    window.confirm(
                      "Erase this dependent profile and all its stored record contents?",
                    )
                  ) {
                    await dependents.run(`care-dependents/${p.id}/delete`, {});
                    resource.refresh();
                  }
                }}
              >
                Delete profile & records
              </button>
            </p>
          ))}
        </form>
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
          <p key={g.id}>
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
                        const result = await api<{ record: Entry }>(
                          `health-record-grants/${g.id}/record`,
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
                      action: "revoke",
                    })
                  }
                >
                  Revoke
                </button>
              </>
            )}
          </p>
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
    </section>
  );
}
