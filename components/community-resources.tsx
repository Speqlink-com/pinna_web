"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Gift,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { User } from "@/lib/types";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import {
  resourceDate as date,
  resourceLabel as label,
  resourceLocalTime as localTime,
  resourceUtcTime as utcTime,
  type Resource,
  type ResourceDetail,
  type ResourceDraft,
  type ResourceKind,
  type ResourceRequest,
  type RequestReceipt,
} from "@/lib/community-resources";
import { ActionFeedback } from "./action-feedback";
import { ResourceAttachments } from "./resource-attachments";

function blank(kind: ResourceKind): ResourceDraft {
  return {
    revision: 0,
    title: "",
    body: "",
    county: "",
    area: kind === "EVENT" ? "HEALTHCARE" : "AGRICULTURE",
    consent: false,
    details:
      kind === "EVENT"
        ? {
            type: "EVENT",
            startsAt: "",
            endsAt: "",
            capacity: 20,
            venue: "",
            informationUrl: "",
          }
        : {
            type: "DONATION",
            category: "FARM_HAND_TOOL",
            condition: "GOOD",
            quantity: 1,
            handover: "ARRANGE",
            safetyNotes: "",
            expiresAt: "",
            free: true,
          },
  };
}
const active = (status: string) => ["PENDING", "ACCEPTED"].includes(status);

export function CommunityResources({
  user,
  kind,
  preview = false,
  onDirtyChange,
}: {
  user: User;
  kind: ResourceKind;
  preview?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const params = useSearchParams(),
    resourceId = params.get("resource"),
    requestedKind = params.get("resourceKind");
  const admin = ["ADMIN", "SUPER_ADMIN"].includes(user.role),
    isEvent = kind === "EVENT";
  const [view, setView] = useState("browse"),
    [items, setItems] = useState<Resource[]>([]),
    [receipts, setReceipts] = useState<RequestReceipt[]>([]);
  const [query, setQuery] = useState(""),
    [search, setSearch] = useState(""),
    [county, setCounty] = useState(""),
    [area, setArea] = useState("");
  const [counties, setCounties] = useState<{ code: string; name: string }[]>(
      [],
    ),
    [locationError, setLocationError] = useState(false),
    [locationRetry, setLocationRetry] = useState(0);
  const [offset, setOffset] = useState(0),
    [next, setNext] = useState<number | null>(null);
  const [loading, setLoading] = useState(!preview),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [draft, setDraft] = useState<ResourceDraft | null>(null),
    [detail, setDetailState] = useState<ResourceDetail | null>(null);
  const [requests, setRequests] = useState<ResourceRequest[]>([]),
    [requestOffset, setRequestOffset] = useState(0),
    [requestNext, setRequestNext] = useState<number | null>(null);
  const [note, setNote] = useState(""),
    [consent, setConsent] = useState(false),
    [reason, setReason] = useState(""),
    [checked, setChecked] = useState(false),
    [reporting, setReporting] = useState(false),
    [decision, setDecision] = useState("publish");
  const formDialog = useRef<HTMLDialogElement>(null),
    detailDialog = useRef<HTMLDialogElement>(null),
    flight = useRef(false),
    seq = useRef(0);
  const submissionKey = useRef(crypto.randomUUID()),
    requestKey = useRef(crypto.randomUUID());
  const reviewStamp = useRef(""),
    viewGeneration = useRef(0);
  const setDetail = useCallback((value: ResourceDetail | null) => {
    setDetailState(value);
    const stamp = value
      ? `${value.resource.id}:${value.resource.revision}:${value.reports.length}`
      : "";
    if (stamp !== reviewStamp.current) {
      reviewStamp.current = stamp;
      setReason("");
      setChecked(false);
      const status = value?.resource.status;
      setDecision(
        status === "PUBLISHED"
          ? "hide"
          : ["PENDING", "HIDDEN"].includes(status ?? "")
            ? "publish"
            : value?.reports.length
              ? "resolve-report"
              : "",
      );
    }
  }, []);
  const [initialDraft, setInitialDraft] = useState("");
  const [attachmentDirty, setAttachmentDirty] = useState(false);
  const dirty = Boolean(
    attachmentDirty ||
    (draft && JSON.stringify(draft) !== initialDraft) ||
    note.trim() ||
    reason.trim(),
  );
  useUnsavedChanges(dirty);
  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (draft) formDialog.current?.showModal();
    else formDialog.current?.close();
  }, [draft]);
  useEffect(() => {
    if (detail) detailDialog.current?.showModal();
    else detailDialog.current?.close();
  }, [detail]);
  useEffect(() => {
    if (preview) return;
    let current = true;
    api<{ counties: { code: string; name: string }[] }>("geography")
      .then((r) => {
        if (current) {
          setCounties(r.counties);
          setLocationError(false);
        }
      })
      .catch(() => {
        if (current) setLocationError(true);
      });
    return () => {
      current = false;
    };
  }, [preview, locationRetry]);
  const load = useCallback(async () => {
    if (preview) {
      setLoading(false);
      return;
    }
    const id = ++seq.current;
    setLoading(true);
    try {
      if (view === "requests") {
        const r = await api<{
          requests: RequestReceipt[];
          nextOffset: number | null;
        }>(`community/resources/my-requests?offset=${offset}`);
        if (id === seq.current) {
          setReceipts(r.requests);
          setNext(r.nextOffset);
        }
      } else {
        const r = await api<{
          resources: Resource[];
          nextOffset: number | null;
        }>(
          `community/resources?${new URLSearchParams({ kind, view, q: query, county, area, offset: String(offset) })}`,
        );
        if (id === seq.current) {
          setItems(r.resources);
          setNext(r.nextOffset);
        }
      }
    } catch (e) {
      if (id === seq.current)
        setError(
          e instanceof Error
            ? e.message
            : "Community resources could not load.",
        );
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [preview, kind, view, query, county, area, offset]);
  useEffect(() => {
    const counter = seq;
    const timer = setTimeout(() => void load(), 0);
    return () => {
      clearTimeout(timer);
      counter.current++;
    };
  }, [load]);
  const fetchDetail = useCallback(async (id: string, page = 0) => {
    const result = await api<ResourceDetail>(
      `community/resources/${encodeURIComponent(id)}`,
    );
    const r = await api<{
      requests: ResourceRequest[];
      nextOffset: number | null;
    }>(`community/resources/${encodeURIComponent(id)}/requests?offset=${page}`);
    // Refresh may expire a listing or cancel an ineligible reservation.
    const fresh = await api<ResourceDetail>(
      `community/resources/${encodeURIComponent(id)}`,
    );
    return { result: { ...result, ...fresh }, requests: r };
  }, []);
  const openId = detail?.resource.id;
  useEffect(() => {
    if (preview) return;
    let current = true;
    const refresh = async () => {
      if (document.visibilityState !== "visible" || flight.current) return;
      void load();
      const generation = viewGeneration.current;
      if (openId) {
        try {
          const r = await fetchDetail(openId, requestOffset);
          if (
            current &&
            !flight.current &&
            generation === viewGeneration.current
          ) {
            setDetail(r.result);
            setRequests(r.requests.requests);
            setRequestNext(r.requests.nextOffset);
          }
        } catch (e) {
          if (current) {
            setError(
              e instanceof Error ? e.message : "The listing could not refresh.",
            );
            if (e instanceof ApiError && [403, 404].includes(e.status)) {
              setDetail(null);
              setRequests([]);
              setNote("");
            }
          }
        }
      }
    };
    const timer = setInterval(() => void refresh(), 30000);
    window.addEventListener("focus", refresh);
    return () => {
      current = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [load, fetchDetail, openId, requestOffset, preview, setDetail]);
  useEffect(() => {
    if (!resourceId || preview || (requestedKind && requestedKind !== kind))
      return;
    let current = true;
    fetchDetail(resourceId)
      .then((r) => {
        if (current) {
          setDetail(r.result);
          setRequests(r.requests.requests);
          setRequestNext(r.requests.nextOffset);
          setDecision(
            r.result.resource.status === "PUBLISHED" ? "hide" : "publish",
          );
        }
      })
      .catch((e) => {
        if (current) {
          setError(e.message);
          setView("requests");
        }
      });
    return () => {
      current = false;
    };
  }, [resourceId, preview, fetchDetail, setDetail, requestedKind, kind]);
  async function run(task: () => Promise<string | void>) {
    if (flight.current || preview) return;
    viewGeneration.current++;
    flight.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const text = await task();
      if (text) setMessage(text);
      await load();
    } catch (e) {
      setError(
        e instanceof ApiError && e.issues.length
          ? e.issues.map((i) => `${i.label}: ${i.message}`).join(" · ")
          : e instanceof Error
            ? e.message
            : "The action could not finish. Refresh its status and try again.",
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  async function open(item: Resource) {
    await run(async () => {
      const r = await fetchDetail(item.id);
      setDetail(r.result);
      setRequests(r.requests.requests);
      setRequestOffset(0);
      setRequestNext(r.requests.nextOffset);
      setNote("");
      setConsent(false);
      setReason("");
      setChecked(false);
      setReporting(false);
      setDecision(
        r.result.resource.status === "PUBLISHED" ? "hide" : "publish",
      );
      requestKey.current = crypto.randomUUID();
    });
  }
  function close() {
    if (busy || (dirty && !window.confirm("Discard the unsaved changes?")))
      return;
    viewGeneration.current++;
    setDraft(null);
    setDetail(null);
    setRequests([]);
    setNote("");
    setReason("");
    setChecked(false);
    setConsent(false);
    setReporting(false);
  }
  function compose(item?: Resource) {
    if (busy) return;
    submissionKey.current = crypto.randomUUID();
    const value = item
      ? {
          id: item.id,
          revision: item.revision,
          title: item.title,
          body: item.body,
          area: item.area,
          county: item.county,
          details: item.details,
          consent: false,
        }
      : blank(kind);
    setInitialDraft(JSON.stringify(value));
    setDraft(value);
    setDetail(null);
    setNote("");
    setReason("");
    setError("");
    setMessage("");
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const { id, ...body } = draft;
    await run(async () => {
      await api(`community/resources${id ? `/${id}/submission` : ""}`, {
        ...body,
        requestKey: submissionKey.current,
      });
      setDraft(null);
      submissionKey.current = crypto.randomUUID();
      setView("mine");
      setOffset(0);
      return "Submitted for Admin review. You’ll receive a notification when the review is complete.";
    });
  }
  async function listingAction(action: string) {
    if (!detail) return;
    const resource = detail.resource;
    await run(async () => {
      await api(`community/resources/${resource.id}/actions`, {
        action,
        revision: resource.revision,
        reason,
        checked,
      });
      setDetail(null);
      setRequests([]);
      setReason("");
      setChecked(false);
      return action === "withdraw"
        ? "Listing withdrawn. Active requests have been cancelled."
        : "Review recorded. The organizer has been notified.";
    });
  }
  async function requestAction(
    resource: { id: string; revision: number },
    request: { id: string; revision: number },
    action: string,
  ) {
    await run(async () => {
      await api(
        `community/resources/${resource.id}/requests/${request.id}/actions`,
        {
          action,
          revision: request.revision,
          resourceRevision: resource.revision,
          confirmed: true,
        },
      );
      if (detail?.resource.id === resource.id) {
        if (action === "received") {
          setDetail(null);
          setRequests([]);
        } else {
          const r = await fetchDetail(resource.id, requestOffset);
          setDetail(r.result);
          setRequests(r.requests.requests);
          setRequestNext(r.requests.nextOffset);
        }
      }
      return action === "received"
        ? "Receipt confirmed. This donation lot is now closed."
        : `Request ${action === "accept" ? "accepted" : action === "decline" ? "declined" : "cancelled"}. Both participants have been notified.`;
    });
  }
  const r = detail?.resource,
    own = r?.owner_id === user.id;
  return (
    <section
      className="community-resources"
      aria-label={isEvent ? "Learn and events" : "Give and exchange"}
    >
      <header
        className={`resource-banner ${isEvent ? "" : "resource-banner-exchange"}`}
      >
        <span className="resource-emblem">
          {isEvent ? <CalendarDays size={28} /> : <Gift size={28} />}
        </span>
        <div>
          <span className="resource-overline">
            {isEvent
              ? "MAKE CONNECTIONS. KEEP LEARNING."
              : "SOMETHING USEFUL. A NEW HOME."}
          </span>
          <h1>{isEvent ? "Learn & events" : "Give & exchange"}</h1>
          <p>
            {isEvent
              ? "Find community learning sessions. Request a place and keep your plans together."
              : "Share useful equipment for free. Find a recipient and arrange a handover."}
          </p>
        </div>
        <button
          className="button resource-create"
          disabled={busy || preview}
          onClick={() => compose()}
        >
          <Plus size={18} />
          {isEvent ? "Create an event" : "Donate an item"}
        </button>
      </header>
      <ActionFeedback
        busy={busy}
        pending="Updating Community…"
        error={error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
        }}
        onRetry={() => void load()}
      />
      <nav className="resource-views" aria-label="Resource views">
        {[
          ["browse", isEvent ? "Upcoming events" : "Available items"],
          ["mine", "My listings"],
          ["saved", "Saved"],
          ["requests", "My requests"],
          ...(admin ? [["review", "Admin review"]] : []),
        ].map(([id, title]) => (
          <button
            key={id}
            disabled={busy}
            aria-pressed={view === id}
            onClick={() => {
              setView(id);
              setOffset(0);
            }}
          >
            {title}
          </button>
        ))}
      </nav>
      {view !== "requests" && (
        <form
          className="resource-filters"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(search);
            setOffset(0);
          }}
        >
          <label className="resource-search">
            <span className="sr-only">Search listings</span>
            <Search size={18} />
            <input
              placeholder={
                isEvent ? "Search learning sessions…" : "Search useful items…"
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label>
            <span className="sr-only">Community area</span>
            <select
              aria-label="Community area"
              value={area}
              onChange={(e) => {
                setArea(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">All communities</option>
              <option value="HEALTHCARE">Healthcare</option>
              <option value="AGRICULTURE">Agriculture</option>
            </select>
          </label>
          <label>
            <span className="sr-only">County filter</span>
            <select
              aria-label="County filter"
              value={county}
              onChange={(e) => {
                setCounty(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">All counties</option>
              {counties.map((c) => (
                <option key={c.code}>{c.name}</option>
              ))}
            </select>
          </label>
          <button className="button secondary" disabled={busy}>
            Search
          </button>
        </form>
      )}
      {locationError && (
        <p role="alert">
          County choices could not load.{" "}
          <button
            className="text-link"
            onClick={() => {
              setLocationError(false);
              setLocationRetry((v) => v + 1);
            }}
          >
            Retry locations
          </button>
        </p>
      )}
      <div className="resource-list-heading">
        <strong>
          {view === "requests"
            ? "Your reservation history"
            : view === "review"
              ? "Listings and open reports awaiting review"
              : view === "mine"
                ? "Everything you’re organizing or giving"
                : view === "saved"
                  ? "Your saved listings"
                  : isEvent
                    ? "A place to learn, nearby"
                    : "Good things, shared locally"}
        </strong>
        <span>
          {view === "requests"
            ? "Requests need organizer acceptance"
            : "Reviewed before publication"}
        </span>
      </div>
      <div className="resource-results" aria-busy={loading}>
        {loading ? (
          <div className="resource-empty" role="status">
            Loading community resources…
          </div>
        ) : view === "requests" ? (
          receipts.length ? (
            <div className="resource-receipts">
              {receipts.map((item) => (
                <article key={item.id}>
                  <span className="resource-type">
                    {item.kind === "EVENT" ? (
                      <CalendarDays size={18} />
                    ) : (
                      <Gift size={18} />
                    )}
                    {label(item.kind)}
                  </span>
                  <h3>{item.title}</h3>
                  <span
                    className={`resource-status status-${item.status.toLowerCase()}`}
                  >
                    {label(item.status)}
                  </span>
                  <p>
                    Listing: {label(item.resource_status)}
                    {item.starts_at ? ` · ${date(item.starts_at)} EAT` : ""}
                  </p>
                  <div>
                    <button
                      className="button secondary"
                      disabled={busy || preview}
                      onClick={() =>
                        void run(async () => {
                          const data = await fetchDetail(item.resource_id);
                          setDetail(data.result);
                          setRequests(data.requests.requests);
                          setRequestOffset(0);
                          setRequestNext(data.requests.nextOffset);
                          setNote("");
                          setReason("");
                          setChecked(false);
                          setConsent(false);
                          setReporting(false);
                          requestKey.current = crypto.randomUUID();
                        })
                      }
                    >
                      Open listing
                    </button>
                    {active(item.status) && (
                      <button
                        className="text-link"
                        disabled={busy || preview}
                        onClick={() => {
                          if (window.confirm("Cancel this request?"))
                            void requestAction(
                              {
                                id: item.resource_id,
                                revision: item.resource_revision,
                              },
                              item,
                              "cancel",
                            );
                        }}
                      >
                        Cancel request
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="resource-empty">
              <Users size={32} />
              <h3>No requests yet</h3>
              <p>Your event places and exchange requests will appear here.</p>
            </div>
          )
        ) : items.length ? (
          <div className="resource-grid">
            {items.map((item) => (
              <article className="resource-card" key={item.id}>
                <div className="resource-card-top">
                  <span className="resource-type">
                    {item.kind === "EVENT" ? (
                      <CalendarDays size={17} />
                    ) : (
                      <Gift size={17} />
                    )}
                    {item.kind === "EVENT"
                      ? "COMMUNITY EVENT"
                      : "FREE · ONE LOT"}
                  </span>
                  <span
                    className={`resource-status status-${item.status.toLowerCase()}`}
                  >
                    {label(item.status)}
                  </span>
                </div>
                {item.starts_at && (
                  <div className="resource-event-time">
                    <strong>
                      {new Date(item.starts_at).toLocaleDateString("en-KE", {
                        day: "2-digit",
                        timeZone: "Africa/Nairobi",
                      })}
                    </strong>
                    <span>
                      {new Date(item.starts_at).toLocaleDateString("en-KE", {
                        month: "short",
                        timeZone: "Africa/Nairobi",
                      })}
                    </span>
                    <p>{date(item.starts_at)} EAT</p>
                  </div>
                )}
                <h3>{item.title}</h3>
                <p className="resource-excerpt">{item.body}</p>
                <div className="resource-place">
                  <MapPin size={16} />
                  {item.county}
                  <span>·</span>
                  {label(item.area)}
                </div>
                <div className="resource-card-meta">
                  <span>
                    {item.kind === "EVENT"
                      ? `${Math.max(0, item.capacity - item.accepted)} places remaining`
                      : item.details.type === "DONATION"
                        ? `${item.details.quantity} item${item.details.quantity === 1 ? "" : "s"} · ${label(item.details.condition)}`
                        : ""}
                  </span>
                  <strong>
                    {item.request
                      ? label(item.request.status)
                      : item.registrationOpen
                        ? "Requests open"
                        : "Requests closed"}
                  </strong>
                </div>
                <footer>
                  <span>By {item.owner_name}</span>
                  <button
                    className="button secondary"
                    disabled={busy || preview}
                    onClick={() => void open(item)}
                  >
                    View details <span aria-hidden="true">↗</span>
                  </button>
                </footer>
              </article>
            ))}
          </div>
        ) : (
          <div className="resource-empty">
            {isEvent ? <CalendarDays size={36} /> : <Gift size={36} />}
            <h3>
              {view === "review"
                ? "Your review queue is clear"
                : view === "mine"
                  ? "Start something useful"
                  : view === "saved"
                    ? "Keep a listing for later"
                    : isEvent
                      ? "Your next connection starts here"
                      : "Make room for something good"}
            </h3>
            <p>
              {view === "review"
                ? "New listings and reports will appear here."
                : view === "mine"
                  ? "Create a listing. Track its review and manage requests here."
                  : view === "saved"
                    ? "Save an event or item from its details."
                    : "Try another county or search, or create the first listing."}
            </p>
            {["browse", "mine"].includes(view) && (
              <button
                className="button primary"
                disabled={preview || busy}
                onClick={() => compose()}
              >
                {isEvent ? "Create an event" : "Donate an item"}
              </button>
            )}
          </div>
        )}
      </div>
      <div className="resource-pagination">
        <button
          className="button secondary"
          disabled={offset === 0 || busy || loading}
          onClick={() => setOffset(Math.max(0, offset - 20))}
        >
          Previous
        </button>
        <span>Page {Math.floor(offset / 20) + 1}</span>
        <button
          className="button secondary"
          disabled={next === null || busy || loading}
          onClick={() => setOffset(next!)}
        >
          Next
        </button>
      </div>
      <dialog
        ref={formDialog}
        className="resource-dialog"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        {draft && (
          <form onSubmit={submit}>
            <header>
              <div>
                <span className="resource-overline">
                  {draft.id ? "UPDATE YOUR LISTING" : "BRING PEOPLE TOGETHER"}
                </span>
                <h2>
                  {draft.details.type === "EVENT"
                    ? "Create a community event"
                    : "Donate an item"}
                </h2>
              </div>
              <button
                type="button"
                className="resource-close"
                aria-label="Close form"
                disabled={busy}
                onClick={close}
              >
                <X />
              </button>
            </header>
            <ActionFeedback
              busy={busy}
              pending="Submitting for review…"
              error={error}
              onDismiss={() => setError("")}
            />
            <fieldset disabled={busy}>
              <label>
                Title
                <input
                  required
                  minLength={5}
                  maxLength={160}
                  value={draft.title}
                  onChange={(e) =>
                    setDraft({ ...draft, title: e.target.value })
                  }
                  placeholder={
                    isEvent
                      ? "e.g. A practical session on soil health"
                      : "e.g. Two hand-held garden tools"
                  }
                />
              </label>
              <label>
                Description
                <textarea
                  required
                  minLength={20}
                  maxLength={3000}
                  rows={4}
                  value={draft.body}
                  onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                  placeholder="Explain what you’re offering and who it is for. Keep private contact and medical details out."
                />
              </label>
              <div className="resource-fields">
                <label>
                  Community
                  <select
                    value={draft.area}
                    onChange={(e) =>
                      setDraft({ ...draft, area: e.target.value })
                    }
                  >
                    <option value="HEALTHCARE">Healthcare</option>
                    <option value="AGRICULTURE">Agriculture</option>
                  </select>
                </label>
                <label>
                  County
                  <select
                    required
                    value={draft.county}
                    onChange={(e) =>
                      setDraft({ ...draft, county: e.target.value })
                    }
                  >
                    <option value="">Choose a county</option>
                    {counties.map((c) => (
                      <option key={c.code}>{c.name}</option>
                    ))}
                  </select>
                </label>
              </div>
              {locationError && (
                <p role="alert">
                  Locations are unavailable. Close this form and use Retry
                  locations; your draft stays here.
                </p>
              )}
              {draft.details.type === "EVENT" ? (
                <>
                  <div className="resource-fields">
                    <label>
                      Starts · Nairobi time (EAT)
                      <input
                        type="datetime-local"
                        required
                        value={localTime(draft.details.startsAt)}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            details: {
                              ...draft.details,
                              type: "EVENT",
                              startsAt: utcTime(e.target.value),
                            } as ResourceDraft["details"],
                          })
                        }
                      />
                    </label>
                    <label>
                      Ends · Nairobi time (EAT)
                      <input
                        type="datetime-local"
                        required
                        value={localTime(draft.details.endsAt)}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            details: {
                              ...draft.details,
                              type: "EVENT",
                              endsAt: utcTime(e.target.value),
                            } as ResourceDraft["details"],
                          })
                        }
                      />
                    </label>
                  </div>
                  <label>
                    Venue or meeting area
                    <input
                      required
                      minLength={3}
                      maxLength={160}
                      value={draft.details.venue}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          details: {
                            ...draft.details,
                            venue: e.target.value,
                          } as ResourceDraft["details"],
                        })
                      }
                      placeholder="Public venue and broad area; no private home address"
                    />
                  </label>
                  <div className="resource-fields">
                    <label>
                      Places available
                      <input
                        type="number"
                        required
                        min={1}
                        max={5000}
                        value={draft.details.capacity}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            details: {
                              ...draft.details,
                              capacity: Number(e.target.value),
                            } as ResourceDraft["details"],
                          })
                        }
                      />
                    </label>
                    <label>
                      Information link · optional
                      <input
                        type="url"
                        maxLength={500}
                        value={draft.details.informationUrl}
                        placeholder="https://…"
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            details: {
                              ...draft.details,
                              informationUrl: e.target.value,
                            } as ResourceDraft["details"],
                          })
                        }
                      />
                    </label>
                  </div>
                  <p className="resource-notice">
                    Free community learning sessions. Registration closes at the
                    start. Each request reserves one place only after your
                    acceptance.
                  </p>
                </>
              ) : (
                <>
                  <div className="resource-fields">
                    <label>
                      Item category
                      <select
                        value={draft.details.category}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            details: {
                              ...draft.details,
                              category: e.target.value,
                            } as ResourceDraft["details"],
                          })
                        }
                      >
                        <option value="FARM_HAND_TOOL">Farm hand tool</option>
                        <option value="MOBILITY_AID">Mobility aid</option>
                        <option value="NON_POWERED_EQUIPMENT">
                          Non-powered equipment
                        </option>
                      </select>
                    </label>
                    <label>
                      Condition
                      <select
                        value={draft.details.condition}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            details: {
                              ...draft.details,
                              condition: e.target.value,
                            } as ResourceDraft["details"],
                          })
                        }
                      >
                        {["NEW", "GOOD", "USED"].map((v) => (
                          <option key={v} value={v}>
                            {label(v)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="resource-fields">
                    <label>
                      Items in this one lot
                      <input
                        type="number"
                        min={1}
                        max={100}
                        required
                        value={draft.details.quantity}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            details: {
                              ...draft.details,
                              quantity: Number(e.target.value),
                            } as ResourceDraft["details"],
                          })
                        }
                      />
                    </label>
                    <label>
                      Handover
                      <select
                        value={draft.details.handover}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            details: {
                              ...draft.details,
                              handover: e.target.value,
                            } as ResourceDraft["details"],
                          })
                        }
                      >
                        <option value="ARRANGE">
                          Arrange with the recipient
                        </option>
                        <option value="COLLECT">Recipient collects</option>
                      </select>
                    </label>
                  </div>
                  <label>
                    Condition and safety notes
                    <textarea
                      required
                      minLength={10}
                      maxLength={1000}
                      rows={3}
                      value={draft.details.safetyNotes}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          details: {
                            ...draft.details,
                            safetyNotes: e.target.value,
                          } as ResourceDraft["details"],
                        })
                      }
                      placeholder="Describe wear, cleaning and any limitations honestly."
                    />
                  </label>
                  <label>
                    Listing expires · Nairobi time (EAT)
                    <input
                      type="datetime-local"
                      required
                      value={localTime(draft.details.expiresAt)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          details: {
                            ...draft.details,
                            expiresAt: utcTime(e.target.value),
                          } as ResourceDraft["details"],
                        })
                      }
                    />
                  </label>
                  <p className="resource-notice">
                    Free items only. Medicines, chemicals, medical consumables,
                    powered devices, money and paid exchanges are excluded.
                    Arrange collection yourself; the recipient confirms receipt.
                  </p>
                </>
              )}
              <label className="resource-check">
                <input
                  type="checkbox"
                  required
                  checked={draft.consent}
                  onChange={(e) =>
                    setDraft({ ...draft, consent: e.target.checked })
                  }
                />
                <span>
                  I confirm this listing is accurate, follows the rules above
                  and can be shared with signed-in members after Admin review. I
                  have left out personal medical details and private contact
                  information.
                </span>
              </label>
            </fieldset>
            <footer>
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={close}
              >
                Cancel
              </button>
              <button
                className="button primary"
                disabled={busy || !draft.consent || !counties.length}
              >
                {busy ? "Submitting…" : "Submit for review"}
              </button>
            </footer>
          </form>
        )}
      </dialog>
      <dialog
        ref={detailDialog}
        className="resource-dialog resource-detail-dialog"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        {r && (
          <div>
            <header>
              <div>
                <span className="resource-overline">
                  {r.kind === "EVENT" ? "LEARN & EVENTS" : "GIVE & EXCHANGE"}
                </span>
                <h2>{r.title}</h2>
              </div>
              <button
                className="resource-close"
                aria-label="Close details"
                disabled={busy}
                onClick={close}
              >
                <X />
              </button>
            </header>
            <ActionFeedback
              busy={busy}
              pending="Updating this listing…"
              error={error}
              message={message}
              onDismiss={() => {
                setError("");
                setMessage("");
              }}
            />
            <div className="resource-detail-meta">
              <span
                className={`resource-status status-${r.status.toLowerCase()}`}
              >
                {label(r.status)}
              </span>
              <span>
                <MapPin size={15} />
                {r.county}
              </span>
              <span>By {r.owner_name}</span>
            </div>
            <p className="resource-body">{r.body}</p>
            {!preview && r.kind === "DONATION" && (
              <ResourceAttachments
                resourceId={r.id}
                revision={r.revision}
                status={r.status}
                owner={r.owner_id === user.id}
                onBusy={setBusy}
                onDirty={setAttachmentDirty}
                onChanged={async () => {
                  const fresh = await fetchDetail(r.id);
                  setDetail(fresh.result);
                  setRequests(fresh.requests.requests);
                  await load();
                }}
              />
            )}
            <dl className="resource-facts">
              {r.details.type === "EVENT" ? (
                <>
                  <div>
                    <dt>Starts</dt>
                    <dd>{date(r.details.startsAt)} EAT</dd>
                  </div>
                  <div>
                    <dt>Ends</dt>
                    <dd>{date(r.details.endsAt)} EAT</dd>
                  </div>
                  <div>
                    <dt>Venue</dt>
                    <dd>{r.details.venue}</dd>
                  </div>
                  <div>
                    <dt>Places</dt>
                    <dd>
                      {r.accepted} accepted of {r.capacity}
                    </dd>
                  </div>
                  {r.details.informationUrl && (
                    <div>
                      <dt>Organizer information</dt>
                      <dd>
                        <a
                          href={r.details.informationUrl}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                        >
                          Open information link ↗
                        </a>
                      </dd>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <dt>Category</dt>
                    <dd>{label(r.details.category)}</dd>
                  </div>
                  <div>
                    <dt>Condition</dt>
                    <dd>{label(r.details.condition)}</dd>
                  </div>
                  <div>
                    <dt>One lot</dt>
                    <dd>{r.details.quantity} item(s) · Free</dd>
                  </div>
                  <div>
                    <dt>Handover</dt>
                    <dd>{label(r.details.handover)}</dd>
                  </div>
                  <div>
                    <dt>Condition & safety</dt>
                    <dd>{r.details.safetyNotes}</dd>
                  </div>
                  <div>
                    <dt>Expires</dt>
                    <dd>{date(r.details.expiresAt)} EAT</dd>
                  </div>
                </>
              )}
            </dl>
            {r.review_note && (
              <p className="resource-notice">
                <strong>Review note:</strong> {r.review_note}
              </p>
            )}
            <div className="resource-detail-actions">
              {r.status === "PUBLISHED" && (
                <button
                  className="button secondary"
                  disabled={busy || preview}
                  onClick={() =>
                    void run(async () => {
                      await api(`community/resources/${r.id}/actions`, {
                        action: r.saved ? "unsave" : "save",
                        revision: r.revision,
                      });
                      setDetail({
                        ...detail!,
                        resource: { ...r, saved: !r.saved },
                      });
                      return r.saved
                        ? "Removed from saved listings."
                        : "Listing saved.";
                    })
                  }
                >
                  <Bookmark
                    size={17}
                    fill={r.saved ? "currentColor" : "none"}
                  />
                  {r.saved ? "Saved" : "Save listing"}
                </button>
              )}
              {own && !["COMPLETED", "WITHDRAWN"].includes(r.status) && (
                <>
                  <button
                    className="button secondary"
                    disabled={busy || preview || r.accepted > 0}
                    onClick={() => compose(r)}
                  >
                    Edit & resubmit
                  </button>
                  <button
                    className="text-link"
                    disabled={busy || preview}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Withdraw this listing and cancel its active requests?",
                        )
                      )
                        void listingAction("withdraw");
                    }}
                  >
                    Withdraw listing
                  </button>
                </>
              )}
              {!own && r.status === "PUBLISHED" && (
                <button
                  className="text-link"
                  disabled={busy || preview}
                  onClick={() => {
                    setReporting(!reporting);
                    setReason("");
                  }}
                >
                  Report listing
                </button>
              )}
            </div>
            {admin &&
              !own &&
              (["PENDING", "PUBLISHED", "HIDDEN"].includes(r.status) ||
                detail!.reports.length > 0) && (
                <form
                  className="resource-review"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void listingAction(decision);
                  }}
                >
                  <h3>
                    <ShieldCheck size={19} />
                    Admin review
                  </h3>
                  {detail!.reports.map((report) => (
                    <p className="resource-notice" key={report.id}>
                      <strong>Reported:</strong> {report.reason}
                    </p>
                  ))}
                  <label>
                    Decision
                    <select
                      value={decision}
                      onChange={(e) => setDecision(e.target.value)}
                    >
                      {["PENDING", "HIDDEN"].includes(r.status) && (
                        <option value="publish">Publish</option>
                      )}
                      {r.status === "PENDING" && (
                        <option value="reject">Reject</option>
                      )}
                      {r.status === "PUBLISHED" && (
                        <option value="hide">
                          Hide and cancel reservations
                        </option>
                      )}
                      {detail!.reports.length > 0 && (
                        <option value="resolve-report">
                          Resolve reports and retain current status
                        </option>
                      )}
                    </select>
                  </label>
                  <label>
                    Review reason
                    <textarea
                      required
                      minLength={10}
                      maxLength={1000}
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <label className="resource-check">
                    <input
                      type="checkbox"
                      required
                      checked={checked}
                      onChange={(e) => setChecked(e.target.checked)}
                    />
                    <span>
                      I downloaded and reviewed every attachment and checked the
                      full listing, safety and condition notes, dates, venue and
                      information link where supplied. It meets the free,
                      non-regulated Community rules for the selected decision.
                    </span>
                  </label>
                  <button
                    className="button primary"
                    disabled={busy || preview || !checked || !decision}
                  >
                    Record review
                  </button>
                </form>
              )}
            {reporting && (
              <form
                className="resource-review"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    await api(`community/resources/${r.id}/report`, { reason });
                    setReason("");
                    setReporting(false);
                    return "Report sent to Admin review.";
                  });
                }}
              >
                <label>
                  Why are you reporting this listing?
                  <textarea
                    required
                    minLength={10}
                    maxLength={1000}
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <button className="button primary" disabled={busy || preview}>
                  Send report
                </button>
              </form>
            )}
            {!own &&
              r.registrationOpen &&
              (!r.request || !active(r.request.status)) && (
                <form
                  className="resource-request-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run(async () => {
                      await api(`community/resources/${r.id}/requests`, {
                        requestKey: requestKey.current,
                        message: note,
                        consent,
                      });
                      const result = await fetchDetail(r.id);
                      setDetail(result.result);
                      setRequests(result.requests.requests);
                      setRequestOffset(0);
                      setRequestNext(result.requests.nextOffset);
                      setNote("");
                      setConsent(false);
                      requestKey.current = crypto.randomUUID();
                      return "Request sent. The organizer will confirm whether a place or item is reserved for you.";
                    });
                  }}
                >
                  <h3>
                    {r.kind === "EVENT"
                      ? "Request one place"
                      : "Request this donation lot"}
                  </h3>
                  <label>
                    Private note to the{" "}
                    {r.kind === "EVENT" ? "organizer" : "donor"}
                    <textarea
                      required
                      minLength={5}
                      maxLength={1000}
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Introduce your request. Keep medical and financial information out."
                    />
                  </label>
                  <label className="resource-check">
                    <input
                      required
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    <span>
                      Share my display name and this note with the organizer to
                      coordinate this request. I understand it needs their
                      acceptance.
                    </span>
                  </label>
                  <button
                    className="button primary"
                    disabled={busy || preview || !consent}
                  >
                    {r.kind === "EVENT"
                      ? "Request a place"
                      : "Request this lot"}
                  </button>
                </form>
              )}
            {!own && !r.registrationOpen && (
              <p className="resource-notice">
                New requests are closed, capacity is full or this lot is
                reserved. Your existing request status is shown below.
              </p>
            )}
            <section className="resource-private-requests">
              <h3>{own ? "Manage requests" : "Your request"}</h3>
              {own && (
                <p className="small-muted">
                  Only you and each requester can read their private note.
                  Acceptance reserves one event place or the full donation lot.
                </p>
              )}
              {requests.length ? (
                requests.map((q) => (
                  <article key={q.id}>
                    <div>
                      <strong>{q.name}</strong>
                      <span
                        className={`resource-status status-${q.status.toLowerCase()}`}
                      >
                        {label(q.status)}
                      </span>
                    </div>
                    <p>{q.message}</p>
                    <div className="resource-request-actions">
                      {own &&
                        q.status === "PENDING" &&
                        r.status === "PUBLISHED" && (
                          <>
                            <button
                              className="button primary"
                              disabled={busy || preview || !r.registrationOpen}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    "Accept this request and reserve the place or donation lot?",
                                  )
                                )
                                  void requestAction(r, q, "accept");
                              }}
                            >
                              Accept request
                            </button>
                            <button
                              className="button secondary"
                              disabled={busy || preview}
                              onClick={() =>
                                void requestAction(r, q, "decline")
                              }
                            >
                              Decline
                            </button>
                          </>
                        )}
                      {active(q.status) && (
                        <button
                          className="text-link"
                          disabled={busy || preview}
                          onClick={() => {
                            if (
                              window.confirm(
                                "Cancel this reservation or request?",
                              )
                            )
                              void requestAction(r, q, "cancel");
                          }}
                        >
                          Cancel request
                        </button>
                      )}
                      {q.user_id === user.id &&
                        q.status === "ACCEPTED" &&
                        r.kind === "DONATION" && (
                          <button
                            className="button primary"
                            disabled={busy || preview}
                            onClick={() => {
                              if (
                                window.confirm(
                                  "Confirm that you have actually received this donation lot? This closes the exchange.",
                                )
                              )
                                void requestAction(r, q, "received");
                            }}
                          >
                            <CheckCircle2 size={17} />
                            Confirm item received
                          </button>
                        )}
                    </div>
                  </article>
                ))
              ) : (
                <p className="small-muted">
                  {own
                    ? "New requests will appear here."
                    : "You have no visible request for this listing."}
                </p>
              )}
              {(requestOffset > 0 || requestNext !== null) && (
                <div className="resource-pagination">
                  <button
                    className="button secondary"
                    disabled={busy || requestOffset === 0}
                    onClick={() =>
                      void run(async () => {
                        const page = Math.max(0, requestOffset - 20);
                        const result = await fetchDetail(r.id, page);
                        setRequests(result.requests.requests);
                        setRequestOffset(page);
                        setRequestNext(result.requests.nextOffset);
                      })
                    }
                  >
                    Previous requests
                  </button>
                  <span>Page {requestOffset / 20 + 1}</span>
                  <button
                    className="button secondary"
                    disabled={busy || requestNext === null}
                    onClick={() =>
                      void run(async () => {
                        const page = requestNext!;
                        const result = await fetchDetail(r.id, page);
                        setRequests(result.requests.requests);
                        setRequestOffset(page);
                        setRequestNext(result.requests.nextOffset);
                      })
                    }
                  >
                    Next requests
                  </button>
                </div>
              )}
            </section>
            {detail!.history.length > 0 && (
              <details className="resource-history">
                <summary>Listing history</summary>
                {detail!.history.map((entry, i) => (
                  <p key={i}>
                    {label(entry.action)} · {date(entry.created_at)} EAT
                  </p>
                ))}
              </details>
            )}
          </div>
        )}
      </dialog>
    </section>
  );
}
