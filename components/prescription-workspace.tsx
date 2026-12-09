"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { ActionFeedback } from "./action-feedback";

type Inquiry = {
  id: string;
  customer_id: string;
  portfolio_id: string;
  pharmacy: string;
  scan_state: string;
  state: string;
  quote: number | string | null;
  response: string;
  revision: number;
  expires_at: string;
  created_at: string;
};
type Event = {
  id: number;
  action: string;
  created_at: string;
  actor_name?: string;
};

function InquiryDetail({
  id,
  userId,
  canReview,
  onChanged,
  onDirty,
}: {
  id: string;
  userId: string;
  canReview: boolean;
  onChanged: () => void;
  onDirty: (v: boolean) => void;
}) {
  const resource = useWorkspaceResource<{ inquiry: Inquiry; history: Event[] }>(
    `prescriptions/${id}`,
  );
  const row = resource.data?.inquiry,
    customer = row?.customer_id === userId,
    terminal =
      row && ["CLOSED", "CANCELLED", "DECLINED", "EXPIRED"].includes(row.state);
  return (
    <section className="pw-panel">
      <h2>Inquiry details</h2>
      <ActionFeedback
        busy={resource.busy}
        error={resource.error}
        message={resource.message}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      {resource.loading && <p role="status">Loading the selected inquiry…</p>}
      {row && (
        <>
          <h3>{row.pharmacy}</h3>
          <p>
            {row.state} · Original check: {row.scan_state} · Sharing ends{" "}
            {new Date(row.expires_at).toLocaleString()}
          </p>
          {row.quote != null && (
            <p>
              <strong>
                Quoted{" "}
                {new Intl.NumberFormat("en-KE", {
                  style: "currency",
                  currency: "KES",
                }).format(Number(row.quote))}
              </strong>
            </p>
          )}
          {row.response && <p>{row.response}</p>}
          {(customer ||
            (!terminal && canReview && row.scan_state === "CLEAN")) && (
            <a
              className="pw-button quiet"
              href={`/api/v1/prescriptions/${id}/original`}
              download
            >
              Download original securely
            </a>
          )}
          {!customer && !canReview && (
            <p className="pw-inline-note">
              Original-file review requires a current, independently approved
              pharmacy reviewer. Business or staff access alone does not enable
              it.
            </p>
          )}
          {!terminal && customer && (
            <div className="pw-inline-actions">
              {row.state === "QUOTED" && (
                <button
                  className="pw-button primary"
                  disabled={resource.busy}
                  onClick={async () => {
                    const r = await resource.run(`prescriptions/${id}`, {
                      revision: row.revision,
                      action: "close",
                    });
                    if (r) onChanged();
                  }}
                >
                  Close inquiry
                </button>
              )}
              <button
                className="pw-button quiet"
                disabled={resource.busy}
                onClick={async () => {
                  const r = await resource.run(`prescriptions/${id}`, {
                    revision: row.revision,
                    action: "cancel",
                  });
                  if (r) onChanged();
                }}
              >
                Cancel inquiry & sharing
              </button>
            </div>
          )}
          {!terminal && !customer && canReview && (
            <form
              className="pw-record-form"
              onChange={() => onDirty(true)}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  action = String(f.get("action"));
                const r = await resource.run(`prescriptions/${id}`, {
                  revision: row.revision,
                  action,
                  originalReviewed: f.get("reviewed") === "on",
                  quote: action === "quote" ? String(f.get("quote")) : null,
                  note: f.get("note") ?? "",
                });
                if (r) {
                  onDirty(false);
                  onChanged();
                }
              }}
            >
              <fieldset disabled={resource.busy || row.scan_state !== "CLEAN"}>
                <label>
                  Next step
                  <select
                    name="action"
                    defaultValue={row.state === "REVIEWED" ? "quote" : "review"}
                    key={row.state}
                  >
                    {row.state === "ASSIGNED" && (
                      <option value="review">Record original review</option>
                    )}
                    {row.state === "REVIEWED" && (
                      <option value="quote">Send reviewed quote</option>
                    )}
                    <option value="decline">Decline inquiry</option>
                  </select>
                </label>
                {row.state === "ASSIGNED" && (
                  <label className="pw-check">
                    <input type="checkbox" name="reviewed" />I opened and
                    reviewed the original prescription and am authorized for
                    this pharmacy.
                  </label>
                )}
                {row.state === "REVIEWED" && (
                  <label>
                    Quote · KES
                    <input
                      type="number"
                      name="quote"
                      min="0"
                      step="0.01"
                      max="100000000"
                    />
                  </label>
                )}
                <label>
                  Non-clinical response
                  <textarea
                    name="note"
                    maxLength={1000}
                    rows={3}
                    placeholder="Collection, pricing or a brief reason for declining"
                  />
                </label>
                <button className="pw-button primary">Record next step</button>
              </fieldset>
              {row.scan_state !== "CLEAN" && (
                <p>Review and quotes wait for a successful security scan.</p>
              )}
            </form>
          )}
          <h3>Recorded progress</h3>
          {resource.data?.history.map((e) => (
            <p key={e.id}>
              {e.action.replaceAll("_", " ")} ·{" "}
              {new Date(e.created_at).toLocaleString()}{" "}
              {e.actor_name ? `· ${e.actor_name}` : ""}
            </p>
          ))}
        </>
      )}
    </section>
  );
}

export function PrescriptionWorkspace({
  userId,
  portfolioId,
  onDirty,
}: {
  userId: string;
  portfolioId?: string;
  onDirty?: (value: boolean) => void;
}) {
  const [offset, setOffset] = useState(0),
    [selected, setSelected] = useState<string | null>(null),
    [query, setQuery] = useState(""),
    [dirty, setLocalDirty] = useState(false),
    [uploadBusy, setUploadBusy] = useState(false),
    [uploadError, setUploadError] = useState("");
  const list = useWorkspaceResource<{
      inquiries: Inquiry[];
      nextOffset: number | null;
    }>(
      `prescriptions?offset=${offset}${portfolioId ? `&portfolioId=${portfolioId}` : ""}`,
    ),
    gate = useWorkspaceResource<{
      canReview: boolean;
      reviewers: {
        user_id: string;
        name: string;
        profession: string;
        current: boolean;
        expires_on: string;
      }[];
    }>(portfolioId ? `portfolios/${portfolioId}/prescription-reviewers` : null),
    documents = useWorkspaceResource<{
      documents: {
        id: string;
        title: string;
        filename: string;
        scan_state: string;
      }[];
    }>(portfolioId ? null : "documents"),
    pharmacies = useWorkspaceResource<{
      providers: { id: string; name: string; county: string }[];
    }>(
      portfolioId
        ? null
        : `providers?category=${encodeURIComponent("Pharmacy / chemist")}&q=${encodeURIComponent(query)}`,
    );
  const requestKey = useRef(crypto.randomUUID());
  const setDirty = (value: boolean) => {
    setLocalDirty(value);
    onDirty?.(value);
  };
  const refreshList = list.refresh;
  useUnsavedChanges(dirty);
  useEffect(() => {
    if (dirty || uploadBusy) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refreshList();
    }, 15000);
    return () => clearInterval(timer);
  }, [dirty, uploadBusy, refreshList]);
  return (
    <section className="pw-support-page">
      <header>
        <span className="pw-eyebrow">
          {portfolioId ? "PHARMACY OPERATIONS" : "YOUR PRIVATE INQUIRIES"}
        </span>
        <h1>
          {portfolioId
            ? "Prescription inquiry inbox"
            : "Prescription inquiries"}
        </h1>
        <p>
          Original-file checks, authorized professional review and the
          pharmacy’s quote remain separate steps.
        </p>
      </header>
      <ActionFeedback
        busy={list.busy || uploadBusy}
        pending={
          uploadBusy ? "Storing the original privately…" : "Updating inquiry…"
        }
        error={
          list.error ||
          gate.error ||
          documents.error ||
          pharmacies.error ||
          uploadError
        }
        message={list.message}
        onDismiss={() => {
          list.dismiss();
          gate.dismiss();
          documents.dismiss();
          pharmacies.dismiss();
          setUploadError("");
        }}
        onRetry={list.refresh}
      />
      {portfolioId && (
        <section className="pw-panel">
          <h2>Reviewer access</h2>
          <p>
            {gate.loading
              ? "Checking current reviewer access…"
              : gate.data?.canReview
                ? "Your current review assignment is active."
                : "A current professional credential and independent pharmacy review assignment are required."}
          </p>
          {gate.data?.reviewers.map((r) => (
            <p key={r.user_id}>
              {r.name} · {r.profession} ·{" "}
              {r.current ? "Current" : "Not current"} · Expires {r.expires_on}
            </p>
          ))}
          <Link
            className="pw-inline-link"
            href="/dashboard/community?professional=1"
          >
            Manage professional credential profile →
          </Link>
        </section>
      )}
      {!portfolioId && (
        <>
          <section className="pw-panel">
            <h2>Store an original privately</h2>
            <p>
              Choose a PDF, PNG, JPEG or WebP up to 3 MB. Sharing remains
              blocked until the required scan succeeds.
            </p>
            <form
              className="pw-record-form"
              onChange={() => setDirty(true)}
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  f = new FormData(form),
                  file = f.get("file");
                if (!(file instanceof File) || !file.size) return;
                setUploadBusy(true);
                setUploadError("");
                try {
                  if (file.size > 3 * 1024 * 1024)
                    throw Error("Choose an original up to 3 MB.");
                  const response = await fetch("/api/v1/documents/upload", {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/octet-stream",
                      "X-Pinna-Evidence": encodeURIComponent(
                        JSON.stringify({
                          title: "Original prescription",
                          filename: file.name,
                          consent: f.get("consent") === "on",
                        }),
                      ),
                    },
                    body: await file.arrayBuffer(),
                    credentials: "same-origin",
                    signal: AbortSignal.timeout(30000),
                  });
                  const result = await response.json();
                  if (!response.ok)
                    throw Error(
                      result.error ?? "The original could not be stored.",
                    );
                  list.setMessage(result.message);
                  documents.refresh();
                  form.reset();
                  setDirty(false);
                } catch (e) {
                  setUploadError(
                    e instanceof Error
                      ? e.message
                      : "The upload could not complete. Refresh the document list before retrying.",
                  );
                } finally {
                  setUploadBusy(false);
                }
              }}
            >
              <label>
                Original prescription
                <input
                  name="file"
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  required
                />
              </label>
              <label className="pw-check">
                <input name="consent" type="checkbox" required />I consent to
                storing this original privately.
              </label>
              <button className="pw-button quiet" disabled={uploadBusy}>
                Store original
              </button>
            </form>
          </section>
          <section className="pw-panel">
            <h2>Select the pharmacy</h2>
            <form
              className="pw-record-form"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(
                  String(new FormData(e.currentTarget).get("query") ?? ""),
                );
              }}
            >
              <label>
                Pharmacy name or area
                <input name="query" maxLength={100} />
              </label>
              <button className="pw-button quiet">Search pharmacies</button>
            </form>
            <form
              className="pw-record-form"
              onChange={() => {
                setDirty(true);
                requestKey.current = crypto.randomUUID();
              }}
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  f = new FormData(form),
                  r = await list.run<{ id: string; message: string }>(
                    "prescriptions",
                    {
                      documentId: f.get("document"),
                      portfolioId: f.get("pharmacy"),
                      requestKey: requestKey.current,
                      consent: f.get("consent") === "on",
                    },
                  );
                if (r) {
                  requestKey.current = crypto.randomUUID();
                  setDirty(false);
                  setSelected(r.id);
                  form.reset();
                }
              }}
            >
              <div className="pw-field-grid">
                <label>
                  Your original
                  <select name="document" required defaultValue="">
                    <option value="">Choose a privately stored original</option>
                    {documents.data?.documents.map((d) => (
                      <option value={d.id} key={d.id}>
                        {d.filename} · {d.scan_state}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Selected pharmacy
                  <select name="pharmacy" required defaultValue="">
                    <option value="">Choose an approved pharmacy</option>
                    {pharmacies.data?.providers.map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.name} · {p.county}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="pw-check">
                <input name="consent" type="checkbox" required />I consent to
                sharing this original with this pharmacy’s approved reviewers
                for seven days. I can cancel sooner.
              </label>
              <button
                className="pw-button primary"
                disabled={list.busy || uploadBusy}
              >
                Send prescription inquiry
              </button>
            </form>
          </section>
        </>
      )}
      <section className="pw-panel">
        <h2>{portfolioId ? "Assigned inquiries" : "My inquiries"}</h2>
        {list.loading && <p role="status">Loading inquiries…</p>}
        <div className="pw-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pharmacy</th>
                <th>Submitted</th>
                <th>File check</th>
                <th>Inquiry</th>
                <th>Quote</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.data?.inquiries.map((r) => (
                <tr key={r.id}>
                  <td>{r.pharmacy}</td>
                  <td>{new Date(r.created_at).toLocaleDateString()}</td>
                  <td>{r.scan_state}</td>
                  <td>{r.state}</td>
                  <td>
                    {r.quote == null
                      ? "Not quoted"
                      : new Intl.NumberFormat("en-KE", {
                          style: "currency",
                          currency: "KES",
                        }).format(Number(r.quote))}
                  </td>
                  <td>
                    <button
                      className="pw-inline-link"
                      onClick={() => {
                        if (
                          !dirty ||
                          window.confirm("Discard unsaved inquiry changes?")
                        ) {
                          setSelected(r.id);
                          setDirty(false);
                        }
                      }}
                    >
                      Open inquiry
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list.data?.inquiries.length === 0 && (
          <p>No inquiries in this scope.</p>
        )}
        <div className="pw-pagination">
          <button
            className="pw-button quiet"
            disabled={!offset || list.loading}
            onClick={() => setOffset(Math.max(0, offset - 30))}
          >
            Previous
          </button>
          <button
            className="pw-button quiet"
            disabled={list.data?.nextOffset == null || list.loading}
            onClick={() => setOffset(list.data!.nextOffset!)}
          >
            Next
          </button>
        </div>
      </section>
      {selected && (
        <InquiryDetail
          key={selected}
          id={selected}
          userId={userId}
          canReview={Boolean(gate.data?.canReview)}
          onChanged={list.refresh}
          onDirty={setDirty}
        />
      )}
    </section>
  );
}

export function PrescriptionReviewAccess() {
  const [query, setQuery] = useState(""),
    [pharmacy, setPharmacy] = useState("");
  const options = useWorkspaceResource<{
      pharmacies: { id: string; name: string; county: string }[];
      professionals: {
        id: string;
        user_id: string;
        name: string;
        profession: string;
        approved_until: string;
      }[];
    }>(`prescription-reviewer-options${query ? `?${query}` : ""}`),
    current = useWorkspaceResource<{
      reviewers: {
        user_id: string;
        profile_id: string;
        name: string;
        expires_on: string;
        current: boolean;
      }[];
    }>(pharmacy ? `portfolios/${pharmacy}/prescription-reviewers` : null);
  return (
    <section className="pw-support-page">
      <header>
        <span className="pw-eyebrow">INDEPENDENT ACCESS REVIEW</span>
        <h1>Pharmacy reviewer access</h1>
        <p>
          Business publication and personal pharmacy-review authority are
          separate. Approve the current credential, verify the location
          relationship, then grant a time-limited assignment.
        </p>
      </header>
      <ActionFeedback
        busy={current.busy}
        error={current.error || options.error}
        message={current.message}
        onDismiss={() => {
          current.dismiss();
          options.dismiss();
        }}
        onRetry={options.refresh}
      />
      <section className="pw-panel">
        <form
          className="pw-record-form"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setQuery(
              new URLSearchParams({
                pharmacy: String(f.get("pharmacy") ?? ""),
                professional: String(f.get("professional") ?? ""),
              }).toString(),
            );
          }}
        >
          <div className="pw-field-grid">
            <label>
              Find pharmacy
              <input name="pharmacy" maxLength={100} />
            </label>
            <label>
              Find reviewed professional
              <input name="professional" maxLength={100} />
            </label>
          </div>
          <button className="pw-button quiet">Search eligible records</button>
        </form>
        <label>
          Pharmacy
          <select
            value={pharmacy}
            onChange={(e) => setPharmacy(e.target.value)}
          >
            <option value="">Choose a published pharmacy</option>
            {options.data?.pharmacies.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.county}
              </option>
            ))}
          </select>
        </label>
        {pharmacy && (
          <form
            className="pw-record-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                p = options.data?.professionals.find(
                  (p) => p.id === f.get("profile"),
                );
              if (!p) return;
              await current.run(
                `portfolios/${pharmacy}/prescription-reviewers`,
                {
                  userId: p.user_id,
                  profileId: p.id,
                  expiresOn: f.get("expires"),
                  note: f.get("note"),
                  revoke: false,
                },
              );
            }}
          >
            <label>
              Reviewed pharmacy professional
              <select name="profile" required defaultValue="">
                <option value="">Choose a current credential</option>
                {options.data?.professionals.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name} · {p.profession} · Approved through{" "}
                    {p.approved_until}
                  </option>
                ))}
              </select>
            </label>
            <p>
              The person must own this pharmacy or have accepted its Requests
              permission.
            </p>
            <label>
              Assignment expiry
              <input name="expires" type="date" required />
            </label>
            <label>
              Independent review note
              <textarea name="note" minLength={10} maxLength={500} required />
            </label>
            <button className="pw-button primary" disabled={current.busy}>
              Approve time-limited reviewer
            </button>
          </form>
        )}
        {current.data?.reviewers.map((r) => (
          <article className="pw-branch-card" key={r.user_id}>
            <div>
              <h3>{r.name}</h3>
              <p>
                {r.current ? "Current" : "Not current"} · {r.expires_on}
              </p>
            </div>
            {r.current && (
              <button
                className="pw-button quiet"
                disabled={current.busy}
                onClick={() =>
                  current.run(`portfolios/${pharmacy}/prescription-reviewers`, {
                    userId: r.user_id,
                    profileId: r.profile_id,
                    expiresOn: r.expires_on,
                    revoke: true,
                    note: "Reviewer access independently revoked by administrator.",
                  })
                }
              >
                Revoke reviewer access
              </button>
            )}
          </article>
        ))}
      </section>
    </section>
  );
}
