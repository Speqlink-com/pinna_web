"use client";
import { useState, useEffect, useCallback, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { ActionFeedback } from "./action-feedback";
import type { User } from "@/lib/types";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
type ServiceCase = {
  id: string;
  ticket: number;
  portfolio_id: string;
  customer_id: string;
  location_name: string;
  customer_name: string;
  offering_name: string;
  request_note: string;
  state: string;
  revision: number;
  appointment_state: string;
  starts_at: string | null;
  ends_at: string | null;
  resource_id: string | null;
  updated_at: string;
  proposal_expires_at: string | null;
};
type Detail = {
  request: ServiceCase;
  history: {
    id: number;
    action: string;
    note: string;
    created_at: string;
    actor_name: string | null;
  }[];
};
const states = [
  "REQUESTED",
  "ACCEPTED",
  "IN_PROGRESS",
  "AWAITING_CUSTOMER",
  "COMPLETED",
  "CLOSED",
  "CANCELLED",
  "REJECTED",
  "EXPIRED",
  "DISPUTED",
];
const label = (s: string) => s.toLowerCase().replaceAll("_", " ");
const date = (s: string) =>
  new Date(s).toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    dateStyle: "medium",
    timeStyle: "short",
  });
export function RequestComposer({
  portfolioId,
  offerings,
}: {
  portfolioId: string;
  offerings: { id?: string; name: string }[];
}) {
  const [offering, setOffering] = useState(""),
    [note, setNote] = useState(""),
    [key] = useState(() => crypto.randomUUID()),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api<{ id: string }>("requests", {
        portfolioId,
        offeringId: offering,
        requestKey: key,
        note,
      });
      window.location.assign("/dashboard/requests?request=" + r.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request could not be sent.");
      setBusy(false);
    }
  }
  return (
    <form className="request-composer" onSubmit={(e) => void send(e)}>
      <h3>Request a service or product</h3>
      <p>
        The provider will confirm your requirements, availability and charges.
      </p>
      <ActionFeedback
        busy={busy}
        pending="Sending your request…"
        error={error}
        onDismiss={() => setError("")}
      />
      <label>
        Offering
        <select
          required
          value={offering}
          onChange={(e) => setOffering(e.target.value)}
        >
          <option value="">Choose an offering</option>
          {offerings
            .filter((s) => s.id)
            .map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        Your requirements
        <textarea
          minLength={5}
          maxLength={1000}
          required
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ask about availability, pricing or a suitable time."
        />
      </label>
      <button className="button primary" disabled={busy}>
        {busy ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}
export function ServiceRequests({ user }: { user: User }) {
  const params = useSearchParams();
  const [list, setList] = useState<ServiceCase[]>([]),
    [selected, setSelected] = useState(params.get("request") ?? ""),
    [detail, setDetail] = useState<Detail | null>(null),
    [filter, setFilter] = useState(""),
    [offset, setOffset] = useState(0),
    [next, setNext] = useState<number | null>(null),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [note, setNote] = useState(""),
    [action, setAction] = useState("note"),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [resource, setResource] = useState(""),
    [resources, setResources] = useState<{ id: string; name: string }[]>([]);
  const reload = useCallback(async () => {
    const r = await api<{ requests: ServiceCase[]; nextOffset: number | null }>(
      `requests?offset=${offset}&state=${filter}`,
    );
    setList(r.requests);
    setNext(r.nextOffset);
  }, [offset, filter]);
  useEffect(() => {
    let active = true;
    api<{ requests: ServiceCase[]; nextOffset: number | null }>(
      `requests?offset=${offset}&state=${filter}`,
    )
      .then((r) => {
        if (active) {
          setList(r.requests);
          setNext(r.nextOffset);
          setLoading(false);
        }
      })
      .catch((e) => {
        if (active) {
          setError(e.message);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [offset, filter]);
  useEffect(() => {
    if (!selected) return;
    let active = true;
    api<Detail>("requests/" + selected)
      .then(async (r) => {
        if (active) {
          setDetail(r);
          setAction("note");
          setNote("");
          setStart("");
          setEnd("");
          setResource("");
        }
        if (user.role === "BUSINESS" && r.request.customer_id !== user.id) {
          const rs = await api<{ resources: { id: string; name: string }[] }>(
            `portfolios/${r.request.portfolio_id}/appointment-resources`,
          );
          if (active) setResources(rs.resources);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [selected, user.role, user.id]);
  useUnsavedChanges(Boolean(note.trim() || start || end));
  async function update(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("requests/" + selected, {
        revision: detail.request.revision,
        action,
        note,
        ...(action === "propose_time"
          ? {
              startsAt: start + ":00+03:00",
              endsAt: end + ":00+03:00",
              ...(resource ? { resourceId: resource } : {}),
            }
          : {}),
      });
      setDetail(await api<Detail>("requests/" + selected));
      setNote("");
      setStart("");
      setEnd("");
      setAction("note");
      setMessage("Request updated.");
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update request.");
    } finally {
      setBusy(false);
    }
  }
  function choose(id: string) {
    if (
      (note.trim() || start || end) &&
      !window.confirm("Discard your unsaved progress note?")
    )
      return;
    setDetail(null);
    setNote("");
    setStart("");
    setEnd("");
    setError("");
    setSelected(id);
  }
  const r = detail?.request,
    customer = r?.customer_id === user.id,
    terminal =
      r && ["CLOSED", "CANCELLED", "REJECTED", "EXPIRED"].includes(r.state);
  const allowed: string[] = ["note"];
  if (r && !terminal) {
    if (customer) {
      if (["COMPLETED", "DISPUTED"].includes(r.state)) allowed.push("close");
      if (
        ["ACCEPTED", "IN_PROGRESS", "AWAITING_CUSTOMER", "COMPLETED"].includes(
          r.state,
        )
      )
        allowed.push("dispute");
      if (r.appointment_state === "PROPOSED")
        allowed.push("confirm_time", "decline_time");
    } else {
      if (r.state === "REQUESTED") allowed.push("accept", "reject");
      if (["ACCEPTED", "AWAITING_CUSTOMER"].includes(r.state))
        allowed.push("start", "propose_time");
      if (["ACCEPTED", "IN_PROGRESS"].includes(r.state))
        allowed.push("await_customer");
      if (["IN_PROGRESS", "AWAITING_CUSTOMER"].includes(r.state))
        allowed.push("complete");
    }
    if (!["DISPUTED", "COMPLETED"].includes(r.state)) allowed.push("cancel");
  }
  return (
    <div className="provider-module">
      <header>
        <span className="eyebrow">CONNECTIONS THAT MOVE FORWARD</span>
        <h1>Requests & appointments</h1>
        <p>
          Keep requirements, provider responses and appointment confirmations in
          one place.
        </p>
      </header>
      <ActionFeedback
        busy={busy}
        pending="Updating request…"
        error={error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
        }}
        onRetry={() =>
          void (async () => {
            try {
              if (selected)
                setDetail(await api<Detail>("requests/" + selected));
              await reload();
              setError("");
            } catch (e) {
              setError(e instanceof Error ? e.message : "Retry failed.");
            }
          })()
        }
        retryLabel="Reload current version"
      />
      <div className="requests-layout">
        <section className="panel provider-module-panel">
          <label>
            Filter requests
            <select
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">All statuses</option>
              {states.map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          </label>
          {loading && <p role="status">Loading requests…</p>}
          {list.map((c) => (
            <button
              key={c.id}
              className={`request-list-item ${selected === c.id ? "selected" : ""}`}
              onClick={() => choose(c.id)}
            >
              <strong>
                #{c.ticket} · {c.offering_name}
              </strong>
              <span>{c.location_name}</span>
              <span>{user.role === "BUSINESS" ? c.customer_name : ""}</span>
              <small>
                {label(c.state)} · {date(c.updated_at)} EAT
              </small>
            </button>
          ))}
          {!loading && !list.length && <p>No requests match this filter.</p>}
          <div className="button-row">
            <button
              className="button secondary"
              disabled={offset === 0}
              onClick={() => setOffset((x) => Math.max(0, x - 30))}
            >
              Previous
            </button>
            <button
              className="button secondary"
              disabled={next === null}
              onClick={() => setOffset(next!)}
            >
              Next
            </button>
          </div>
        </section>
        <section className="panel provider-module-panel">
          {r ? (
            <>
              <div className="request-heading">
                <span className="eyebrow">REQUEST #{r.ticket}</span>
                <span className="client-status">{label(r.state)}</span>
              </div>
              <h2>{r.offering_name}</h2>
              <p>
                {r.location_name} · {r.customer_name}
              </p>
              <p className="request-note">{r.request_note}</p>
              {user.role === "BUSINESS" &&
                !customer &&
                [
                  "ACCEPTED",
                  "IN_PROGRESS",
                  "AWAITING_CUSTOMER",
                  "COMPLETED",
                ].includes(r.state) && (
                  <Link
                    className="button secondary"
                    href={`/dashboard/network?sourceRequest=${r.id}&location=${r.portfolio_id}`}
                  >
                    Refer with customer consent
                  </Link>
                )}
              {r.starts_at && (
                <div className="notice">
                  <strong>Appointment · {label(r.appointment_state)}</strong>
                  <p>
                    {date(r.starts_at)} – {date(r.ends_at!)} EAT
                  </p>
                  {["CONFIRMED", "CANCELLED"].includes(r.appointment_state) && <a className="button secondary" href={`/api/v1/requests/${r.id}/calendar`} download>Download calendar {r.appointment_state === "CANCELLED" ? "cancellation" : "appointment"}</a>}
                  {r.appointment_state === "PROPOSED" && (
                    <p>
                      Awaiting customer confirmation. Proposal expires{" "}
                      {date(r.proposal_expires_at!)} EAT.
                    </p>
                  )}
                </div>
              )}
              <h3>Progress</h3>
              <ol className="request-timeline">
                {detail?.history.map((h) => (
                  <li key={h.id}>
                    <strong>{label(h.action)}</strong>
                    <p>{h.note}</p>
                    <small>
                      {h.actor_name ?? "Pinnaa"} · {date(h.created_at)} EAT
                    </small>
                  </li>
                ))}
              </ol>
              {!terminal && (
                <form onSubmit={(e) => void update(e)}>
                  <fieldset disabled={busy}>
                    <label>
                      Next action
                      <select
                        value={action}
                        onChange={(e) => setAction(e.target.value)}
                      >
                        {allowed.map((a) => (
                          <option key={a} value={a}>
                            {label(a)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {action === "propose_time" && (
                      <>
                        <p className="small-muted">
                          Times use East Africa Time. The customer must confirm
                          a proposal before it becomes a confirmed appointment.
                        </p>
                        <label>
                          Provider colleague
                          <select
                            value={resource}
                            onChange={(e) => setResource(e.target.value)}
                          >
                            <option value="">Assign to me</option>
                            {resources.map((u) => (
                              <option value={u.id} key={u.id}>
                                {u.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Starts (EAT)
                          <input
                            type="datetime-local"
                            required
                            value={start}
                            onChange={(e) => setStart(e.target.value)}
                          />
                        </label>
                        <label>
                          Ends (EAT)
                          <input
                            type="datetime-local"
                            required
                            value={end}
                            onChange={(e) => setEnd(e.target.value)}
                          />
                        </label>
                      </>
                    )}
                    <label>
                      Progress note
                      <textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        required
                        minLength={5}
                        maxLength={1000}
                        rows={3}
                        placeholder="Keep the note focused on the service request."
                      />
                    </label>
                    <button className="button primary">
                      {busy ? "Updating…" : "Update request"}
                    </button>
                  </fieldset>
                </form>
              )}
            </>
          ) : (
            <p>
              {selected
                ? "Loading request…"
                : "Choose a request to review its progress."}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
