"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { HealthReminders } from "./health-record-tools";
import { api } from "@/lib/api";
import { ActionFeedback } from "./action-feedback";
type Reminder = {
  id: string;
  title: string;
  due_at: string;
  channel: string;
  status: string;
  revision: number;
};
type Doc = {
  id: string;
  title: string;
  filename: string;
  byte_size: number;
  scan_state: string;
  shared_by?: string;
  purpose?: string;
  document_id?: string;
};
type Grant = {
  id: string;
  document_id: string;
  name: string;
  expires_at: string;
  revoked_at: string | null;
};
type RecordItem = {
  id: string;
  provider: string;
  offering_name: string;
  state: string;
  starts_at: string | null;
  created_at: string;
};
type Bookmark = {
  portfolio_id: string;
  name: string;
  offering: { id: string; name: string; price: number | null };
};
export function PersonalWorkspace({
  view = "records",
  business = false,
}: {
  view?: string;
  business?: boolean;
}) {
  const [reminders, setReminders] = useState<Reminder[]>([]),
    [records, setRecords] = useState<RecordItem[]>([]),
    [recordsNext, setRecordsNext] = useState<number | null>(null),
    [bookmarks, setBookmarks] = useState<Bookmark[]>([]),
    [docs, setDocs] = useState<Doc[]>([]),
    [shared, setShared] = useState<Doc[]>([]),
    [grants, setGrants] = useState<Grant[]>([]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true),
    [edit, setEdit] = useState<Reminder | null>(null),
    [selected, setSelected] = useState(""),
    [providerSearch, setProviderSearch] = useState(""),
    [providers, setProviders] = useState<{ id: string; name: string }[]>([]);
  const load = useCallback(async () => {
    const [r, h, b, d] = await Promise.all([
      api<{ reminders: Reminder[] }>("reminders"),
      api<{ records: RecordItem[]; nextOffset: number | null }>("records"),
      api<{ bookmarks: Bookmark[] }>("bookmarks"),
      api<{ documents: Doc[]; grants: Grant[] }>("documents"),
    ]);
    setReminders(r.reminders);
    setRecords(h.records);
    setRecordsNext(h.nextOffset);
    setBookmarks(b.bookmarks);
    setDocs(d.documents);
    setGrants(d.grants);
    if (business)
      setShared(
        (await api<{ documents: Doc[] }>("shared-documents")).documents,
      );
  }, [business]);
  useEffect(() => {
    let alive = true;
    void Promise.resolve()
      .then(load)
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [load]);
  useEffect(() => {
    if (!selected) return;
    let alive = true;
    const timer = setTimeout(() => {
      api<{ providers: { id: string; name: string }[] }>(
        `providers?q=${encodeURIComponent(providerSearch)}`,
      )
        .then((r) => {
          if (alive) setProviders(r.providers);
        })
        .catch((e) => {
          if (alive) setError(e.message);
        });
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [selected, providerSearch]);
  const inFlight = useRef(false),
    reminderKey = useRef(crypto.randomUUID());
  async function run(work: () => Promise<string>, refresh = true) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await work();
      setMessage(result);
      try {
        if (refresh) await load();
      } catch {
        setError("Change saved. Refresh this page to load the updated view.");
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "The action could not be completed.",
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  async function saveReminder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      d = new FormData(form);
    await run(async () => {
      const due = new Date(String(d.get("due"))).toISOString();
      const r = await api<{ message: string }>(
        edit ? `reminders/${edit.id}` : "reminders",
        {
          requestKey: edit ? undefined : reminderKey.current,
          title: d.get("title"),
          dueAt: due,
          channel: d.get("channel"),
          revision: edit?.revision ?? 1,
        },
      );
      reminderKey.current = crypto.randomUUID();
      setEdit(null);
      form.reset();
      return r.message;
    });
  }
  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      d = new FormData(form),
      file = d.get("file");
    if (!(file instanceof File) || !file.size) return;
    await run(async () => {
      const r = await fetch("/api/v1/documents/upload", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Pinna-Evidence": encodeURIComponent(
            JSON.stringify({
              title: d.get("title"),
              filename: file.name,
              consent: d.get("consent") === "on",
            }),
          ),
        },
        body: await file.arrayBuffer(),
        signal: AbortSignal.timeout(45000),
      });
      const result = await r.json();
      if (!r.ok) throw Error(result.error ?? "Upload failed.");
      form.reset();
      return result.message;
    });
  }
  async function download(doc: Doc) {
    await run(async () => {
      const r = await fetch(
        `/api/v1/documents/${doc.document_id ?? doc.id}/download`,
        { cache: "no-store", signal: AbortSignal.timeout(20000) },
      );
      if (!r.ok) {
        const data = await r.json();
        throw Error(data.error ?? "Download unavailable.");
      }
      const url = URL.createObjectURL(await r.blob()),
        link = document.createElement("a");
      link.href = url;
      link.download = doc.filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return "Document downloaded. Store any copy securely.";
    });
  }
  if (loading) return <p role="status">Loading your private workspace…</p>;
  return (
    <div className="personal-workspace">
      <header>
        <span className="eyebrow">YOUR PRIVATE SERVICE WORKSPACE</span>
        <h1>
          {view === "reminders"
            ? "Reminders"
            : view === "bookmarks"
              ? "Bookmarked services"
              : "Records & medical documents"}
        </h1>
        <p>
          Your reminders and documents are private. Service history shows your
          enquiries and appointments. Provider document access requires an
          explicit sharing grant and expires automatically.
        </p>
      </header>
      <ActionFeedback
        busy={busy}
        pending="Updating private workspace…"
        error={error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
        }}
      />
      {view === "reminders" && <HealthReminders />}
      {view === "reminders" ? (
        <>
          <form
            className="panel workspace-module-form"
            key={edit?.id ?? "new"}
            onChange={() => {
              reminderKey.current = crypto.randomUUID();
            }}
            onSubmit={saveReminder}
          >
            <h2>{edit ? "Edit reminder" : "Create a reminder"}</h2>
            <label>
              What should Pinnaa remind you about?
              <input
                name="title"
                minLength={2}
                maxLength={150}
                required
                defaultValue={edit?.title}
              />
            </label>
            <label>
              Date and time · your device timezone
              <input
                type="datetime-local"
                name="due"
                required
                defaultValue={
                  edit
                    ? new Date(
                        new Date(edit.due_at).getTime() -
                          new Date().getTimezoneOffset() * 60000,
                      )
                        .toISOString()
                        .slice(0, 16)
                    : undefined
                }
              />
            </label>
            <label>
              Delivery
              <select name="channel" defaultValue={edit?.channel ?? "in_app"}>
                <option value="in_app">Private in-app reminder</option>
                <option value="email">Also email my verified address</option>
              </select>
            </label>
            <button className="button primary" disabled={busy}>
              Schedule reminder
            </button>
            {edit && (
              <button
                className="button secondary"
                type="button"
                onClick={() => setEdit(null)}
              >
                Cancel editing
              </button>
            )}
          </form>
          {reminders.map((r) => (
            <article className="panel workspace-module-row" key={r.id}>
              <h3>{r.title}</h3>
              <p>
                {new Date(r.due_at).toLocaleString()} · {r.status}
              </p>
              <div className="client-inline-actions">
                <button
                  disabled={busy}
                  className="button secondary"
                  onClick={() => setEdit(r)}
                >
                  Edit / reschedule
                </button>
                {["DONE", "CANCELLED"].map((status) => (
                  <button
                    key={status}
                    disabled={busy || r.status === status}
                    className="text-link"
                    onClick={() =>
                      void run(async () => {
                        await api(`reminders/${r.id}/status`, {
                          revision: r.revision,
                          status,
                        });
                        return "Reminder updated.";
                      })
                    }
                  >
                    {status === "DONE" ? "Mark done" : "Cancel reminder"}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </>
      ) : view === "bookmarks" ? (
        <>
          <h2>Your saved services</h2>
          {!bookmarks.length && (
            <p>
              Use Bookmark in the service comparison table to save individual
              services.
            </p>
          )}
          {bookmarks.map((b) => (
            <article className="panel workspace-module-row" key={b.offering.id}>
              <h3>{b.offering.name}</h3>
              <p>
                {b.name} ·{" "}
                {b.offering.price == null
                  ? "Request quote"
                  : `KES ${b.offering.price}`}
              </p>
              <Link
                className="text-link"
                href={`/providers/${b.portfolio_id}?offering=${b.offering.id}`}
              >
                View current service details
              </Link>
              <button
                className="text-link"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await api("bookmarks", {
                      portfolioId: b.portfolio_id,
                      offeringId: b.offering.id,
                      save: false,
                    });
                    return "Service bookmark removed.";
                  })
                }
              >
                Remove bookmark
              </button>
            </article>
          ))}
        </>
      ) : (
        <>
          <section className="panel workspace-module-form">
            <h2>Your service history</h2>
            <p>
              Enquiries and appointments are retained here. Listed prices are
              not proof of payment or an agreed final bill.
            </p>
            {records.map((r) => (
              <div className="workspace-module-row" key={r.id}>
                <h3>
                  {r.offering_name} · {r.provider}
                </h3>
                <p>
                  {r.state} · {new Date(r.created_at).toLocaleDateString()}
                </p>
                <Link
                  className="text-link"
                  href={`/dashboard/requests?request=${r.id}`}
                >
                  Open request record
                </Link>
              </div>
            ))}
            {recordsNext !== null && (
              <button
                className="button secondary"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const r = await api<{
                      records: RecordItem[];
                      nextOffset: number | null;
                    }>(`records?offset=${recordsNext}`);
                    setRecords((old) => [
                      ...old,
                      ...r.records.filter(
                        (item) =>
                          !old.some((previous) => previous.id === item.id),
                      ),
                    ]);
                    setRecordsNext(r.nextOffset);
                    return "Older records loaded.";
                  }, false)
                }
              >
                Load older records
              </button>
            )}
            {!records.length && (
              <p>Your requests and bookings will appear here.</p>
            )}
          </section>
          <form className="panel workspace-module-form" onSubmit={upload}>
            <h2>Private medical documents</h2>
            <p>
              PDF or image, up to 3 MB. Files are encrypted in private storage.
              Provider sharing waits for a successful security scan. Do not
              upload someone else’s record without authority.
            </p>
            <label>
              Document title
              <input name="title" required maxLength={150} />
            </label>
            <label>
              Document
              <input
                name="file"
                type="file"
                required
                accept="application/pdf,image/png,image/jpeg,image/webp"
              />
            </label>
            <label className="operation-toggle">
              <input type="checkbox" name="consent" required />I consent to
              Pinnaa storing this document privately. It is not shared
              automatically.
            </label>
            <button disabled={busy} className="button primary">
              Upload privately
            </button>
          </form>
          {docs.map((d) => (
            <article className="panel workspace-module-row" key={d.id}>
              <h3>{d.title}</h3>
              <p>
                {d.filename} · {Math.ceil(d.byte_size / 1024)} KB ·{" "}
                {d.scan_state === "CLEAN"
                  ? "Security scan passed"
                  : "Security scan pending; sharing is unavailable"}
              </p>
              <div className="client-inline-actions">
                <button
                  disabled={busy}
                  className="button secondary"
                  onClick={() => void download(d)}
                >
                  Download my document
                </button>
                <button
                  disabled={busy || d.scan_state !== "CLEAN"}
                  className="button secondary"
                  onClick={() => setSelected(d.id)}
                >
                  Share with a provider
                </button>
                <button
                  disabled={busy}
                  className="text-link"
                  onClick={() => {
                    if (
                      window.confirm(
                        "Permanently delete this stored document and revoke future access?",
                      )
                    )
                      void run(async () => {
                        await api(`documents/${d.id}/delete`, {});
                        return "Document content deleted. Previously downloaded copies cannot be recalled.";
                      });
                  }}
                >
                  Delete document
                </button>
              </div>
            </article>
          ))}
          {selected && (
            <form
              className="panel workspace-module-form"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                void run(async () => {
                  const r = await api<{ message: string }>(
                    `documents/${selected}/share`,
                    {
                      portfolioId: d.get("provider"),
                      expiresAt: new Date(
                        Date.now() + Number(d.get("days")) * 86400000,
                      ).toISOString(),
                      purpose: d.get("purpose"),
                      consent: d.get("consent") === "on",
                    },
                  );
                  setSelected("");
                  return r.message;
                });
              }}
            >
              <h2>Choose exactly who can access this document</h2>
              <label>
                Find a published provider
                <input
                  value={providerSearch}
                  onChange={(e) => setProviderSearch(e.target.value)}
                />
              </label>
              <label>
                Provider
                <select name="provider" required>
                  <option value="">Select provider</option>
                  {providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Purpose
                <input
                  name="purpose"
                  required
                  minLength={5}
                  maxLength={300}
                  placeholder="e.g. Review for my consultation"
                />
              </label>
              <label>
                Access expires after
                <select name="days">
                  <option value="1">1 day</option>
                  <option value="7">7 days</option>
                  <option value="30">30 days</option>
                </select>
              </label>
              <label className="operation-toggle">
                <input name="consent" type="checkbox" required />I authorise
                this provider’s business owner to download this document for the
                stated purpose. Downloaded copies cannot be recalled.
              </label>
              <button className="button primary" disabled={busy}>
                Grant access
              </button>
              <button
                className="button secondary"
                type="button"
                onClick={() => setSelected("")}
              >
                Cancel
              </button>
            </form>
          )}
          {grants.length > 0 && (
            <section className="panel workspace-module-form">
              <h2>Document access you granted</h2>
              {grants.map((g) => (
                <div className="workspace-module-row" key={g.id}>
                  <strong>{g.name}</strong>
                  <p>
                    {g.revoked_at
                      ? "Revoked"
                      : `Expires ${new Date(g.expires_at).toLocaleString()}`}
                  </p>
                  <button
                    disabled={busy || Boolean(g.revoked_at)}
                    className="text-link"
                    onClick={() =>
                      void run(async () => {
                        const r = await api<{ message: string }>(
                          `document-grants/${g.id}/revoke`,
                          {},
                        );
                        return r.message;
                      })
                    }
                  >
                    Revoke access
                  </button>
                </div>
              ))}
            </section>
          )}
          {business && (
            <section className="panel workspace-module-form">
              <h2>Documents explicitly shared with your business</h2>
              <p>
                Only the business owner can access these grants. Use them solely
                for the stated purpose.
              </p>
              {shared.map((d) => (
                <article key={d.id}>
                  <h3>
                    {d.title} · {d.shared_by}
                  </h3>
                  <p>{d.purpose}</p>
                  <button
                    disabled={busy}
                    className="button secondary"
                    onClick={() => void download(d)}
                  >
                    Download authorised document
                  </button>
                </article>
              ))}
              {!shared.length && <p>No active document grants.</p>}
            </section>
          )}
        </>
      )}
    </div>
  );
}
