"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Check,
  Network,
  Search,
  Send,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { categoryLabel as serviceCategoryLabel } from "@/lib/service-categories";
import {
  coordinationLabel as label,
  type CoordinationData,
  type NetworkLocation,
  type NetworkLink,
  type ReferralDetail,
} from "@/lib/coordination";
import type { User } from "@/lib/types";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { ActionFeedback } from "./action-feedback";

const date = (s: string) =>
  new Date(s).toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    dateStyle: "medium",
    timeStyle: "short",
  });
const empty: CoordinationData = {
  locations: [],
  locationId: "",
  links: [],
  referrals: [],
  nextOffset: null,
  nextLinkOffset: null,
  pendingInvitations: 0,
};
type Provider = NetworkLocation & { address: string };
type Source = {
  id: string;
  ticket: number;
  offering_name: string;
  customer_name: string;
};
type Target = {
  id: string;
  name: string;
  services: {
    id: string;
    name: string;
    price: number | null;
    priceType: string;
  }[];
};

export function CoordinationWorkspace({
  user,
  preview = false,
  initialLocationId = "",
}: {
  user: User;
  preview?: boolean;
  initialLocationId?: string;
}) {
  const params = useSearchParams();
  const business = user.role === "BUSINESS";
  const [tab, setTab] = useState(
    params.get("sourceRequest") || params.get("referral") || !business
      ? "referrals"
      : "connections",
  );
  const [data, setData] = useState<CoordinationData>(empty);
  const [location, setLocation] = useState(
    initialLocationId || params.get("location") || "",
  );
  const [offset, setOffset] = useState(0);
  const [linkOffset, setLinkOffset] = useState(0);
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [query, setQuery] = useState(""),
    [directory, setDirectory] = useState<Provider[]>([]);
  const [directoryOffset, setDirectoryOffset] = useState(0),
    [directoryMore, setDirectoryMore] = useState(false);
  const [searched, setSearched] = useState(false);
  const [invite, setInvite] = useState<Provider | null>(null),
    [inviteMessage, setInviteMessage] = useState("");
  const [selected, setSelected] = useState(params.get("referral") ?? ""),
    [detail, setDetail] = useState<ReferralDetail | null>(null);
  const [composer, setComposer] = useState(
    Boolean(params.get("sourceRequest")),
  );
  const [source, setSource] = useState(params.get("sourceRequest") ?? ""),
    [destination, setDestination] = useState("");
  const [offering, setOffering] = useState(""),
    [note, setNote] = useState("");
  const [sources, setSources] = useState<Source[]>([]),
    [targets, setTargets] = useState<Target[]>([]);
  const [confirm, setConfirm] = useState<{
    link: NetworkLink;
    action: string;
  } | null>(null);
  const [consent, setConsent] = useState(false);
  const inviteKey = useRef(crypto.randomUUID()),
    referralKey = useRef(crypto.randomUUID());
  const flight = useRef(false),
    sequence = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const own =
    data.locations.find((x) => x.id === data.locationId)?.owner_id === user.id;
  useUnsavedChanges(Boolean(note.trim() || inviteMessage.trim()));

  const load = useCallback(async () => {
    if (preview) {
      setLoading(false);
      return;
    }
    const seq = ++sequence.current;
    setLoading(true);
    try {
      const query = new URLSearchParams({
        offset: String(offset),
        linkOffset: String(linkOffset),
        linkView: tab === "invitations" ? "invitations" : "connections",
      });
      if (location) query.set("locationId", location);
      const result = await api<CoordinationData>(`coordination?${query}`);
      if (seq === sequence.current) setData(result);
    } catch (e) {
      if (seq === sequence.current)
        setError(
          e instanceof Error ? e.message : "Could not load coordination.",
        );
    } finally {
      if (seq === sequence.current) setLoading(false);
    }
  }, [location, offset, linkOffset, tab, preview]);
  useEffect(() => {
    const counter = sequence;
    const timer = setTimeout(() => void load(), 0);
    return () => {
      clearTimeout(timer);
      counter.current++;
    };
  }, [load]);
  useEffect(() => {
    if (preview) return;
    const refresh = () => {
      if (document.visibilityState === "visible" && !flight.current) {
        void load();
        if (selected)
          void api<ReferralDetail>(`coordination/referrals/${selected}`)
            .then(setDetail)
            .catch((e) => setError(e.message));
      }
    };
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [load, preview, selected]);
  useEffect(() => {
    if (!selected || preview) return;
    let active = true;
    api<ReferralDetail>(`coordination/referrals/${selected}`)
      .then((r) => {
        if (active) {
          setDetail(r);
          setConsent(false);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [selected, preview]);
  useEffect(() => {
    if (!composer || !data.locationId || preview) return;
    let active = true;
    api<{ sources: Source[]; targets: Target[] }>(
      `coordination/referral-options?locationId=${data.locationId}`,
    )
      .then((r) => {
        if (active) {
          setSources(r.sources);
          setTargets(r.targets);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [composer, data.locationId, preview]);
  useEffect(() => {
    if (invite || confirm) dialog.current?.showModal();
    else dialog.current?.close();
  }, [invite, confirm]);

  async function run(work: () => Promise<void>) {
    if (flight.current || preview) return;
    flight.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await work();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not complete this action.",
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  async function search(e?: FormEvent, page = 0) {
    e?.preventDefault();
    await run(async () => {
      const r = await api<{ providers: Provider[]; nextOffset: number | null }>(
        `coordination/directory?${new URLSearchParams({ locationId: data.locationId, q: query, offset: String(page) })}`,
      );
      setDirectory(r.providers);
      setDirectoryMore(r.nextOffset !== null);
      setDirectoryOffset(page);
      setSearched(true);
    });
  }
  async function respondReferral(action: string) {
    if (!detail) return;
    await run(async () => {
      const r = await api<ReferralDetail>(
        `coordination/referrals/${detail.referral.id}/actions`,
        {
          action,
          revision: detail.referral.revision,
          consent: action === "consent" && consent,
        },
      );
      setDetail(r);
      setConsent(false);
      await load();
      setMessage(
        action === "consent"
          ? "Confirmed. Your new service request has been sent to the destination provider."
          : "Referral updated.",
      );
    });
  }
  const r = detail?.referral.id === selected ? detail.referral : undefined;
  const connections = data.links.filter((l) => l.status === "ACCEPTED");
  return (
    <div className="coordination-workspace">
      <header className="coordination-hero">
        <div className="coordination-hero-icon">
          <Network size={27} />
        </div>
        <div>
          <span className="eyebrow">
            {business ? "WORK BETTER, TOGETHER" : "YOUR NEXT CONNECTION"}
          </span>
          <h1>{business ? "Network & referrals" : "My referrals"}</h1>
          <p>
            {business
              ? "Connect your businesses with trusted providers. Coordinate a next step with your customer's approval."
              : "Review a suggested provider, choose whether to proceed, and follow your service request."}
          </p>
        </div>
        {business && (
          <button
            className="button primary"
            disabled={!data.locationId || preview || busy}
            onClick={() => {
              setTab("referrals");
              setComposer(true);
            }}
          >
            {" "}
            <Send size={17} /> New referral
          </button>
        )}
      </header>
      <ActionFeedback
        busy={busy}
        pending="Completing your action…"
        error={error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
        }}
        onRetry={() => {
          void load();
          if (selected)
            void api<ReferralDetail>(`coordination/referrals/${selected}`)
              .then(setDetail)
              .catch((e) => setError(e.message));
        }}
      />
      <div className="coordination-toolbar">
        {business && (
          <label>
            Business location
            <select
              aria-label="Business location"
              disabled={busy}
              value={data.locationId}
              onChange={(e) => {
                if (
                  (note.trim() || inviteMessage.trim()) &&
                  !window.confirm(
                    "Discard this unsaved draft and change location?",
                  )
                )
                  return;
                setLocation(e.target.value);
                setOffset(0);
                setSelected("");
                setComposer(false);
                setSource("");
                setDestination("");
                setOffering("");
                setNote("");
                setDirectory([]);
                setSearched(false);
              }}
            >
              <option value="">Choose a location</option>
              {data.locations.map((l) => (
                <option value={l.id} key={l.id}>
                  {l.name}
                  {l.eligible ? "" : " · currently unpublished"}
                </option>
              ))}
            </select>
          </label>
        )}
        <nav aria-label="Coordination sections">
          {(business
            ? [
                ["connections", "Connections"],
                ["invitations", `Invitations (${data.pendingInvitations})`],
                ["referrals", "Referrals"],
                ["find", "Find providers"],
              ]
            : [["referrals", "Referrals"]]
          ).map(([key, title]) => (
            <button
              key={key}
              className={tab === key ? "active" : ""}
              aria-current={tab === key ? "page" : undefined}
              onClick={() => {
                setLinkOffset(0);
                setTab(key);
              }}
            >
              {title}
            </button>
          ))}
        </nav>
        <button
          className="button secondary"
          disabled={busy || loading || preview}
          onClick={() => {
            void load();
            if (selected)
              void api<ReferralDetail>(`coordination/referrals/${selected}`)
                .then(setDetail)
                .catch((e) => setError(e.message));
          }}
        >
          Refresh
        </button>
      </div>
      {loading && <p role="status">Loading your network…</p>}
      {preview && (
        <div className="coordination-empty">
          <Network />
          <h2>A connected provider workspace</h2>
          <p>
            Accepted invitations and customer-confirmed referrals appear here
            when you sign in.
          </p>
        </div>
      )}
      {!preview && business && !loading && !data.locations.length && (
        <div className="coordination-empty">
          <Building2 />
          <h2>Start with a business location</h2>
          <p>
            Register a business or accept a location invitation with Requests
            permission.
          </p>
          <Link className="button primary" href="/dashboard/portfolios">
            My businesses
          </Link>
        </div>
      )}
      {!preview && tab === "find" && data.locationId && (
        <section className="coordination-panel">
          <h2>Find a provider for your network</h2>
          <p>
            Invitations are managed by business owners. Both locations must have
            current approval.
          </p>
          <form
            className="coordination-search"
            onSubmit={(e) => void search(e)}
          >
            <label>
              Provider, service or county
              <input
                value={query}
                maxLength={100}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search hospitals, pharmacies, agrovets…"
              />
            </label>
            <button className="button primary" disabled={busy || !own}>
              <Search size={17} /> Search
            </button>
          </form>
          <div className="coordination-cards">
            {directory.map((p) => (
              <article key={p.id}>
                <span className="coordination-category">
                  {serviceCategoryLabel(p.category)}
                </span>
                <h3>{p.name}</h3>
                <p>
                  {p.county} · {p.address}
                </p>
                <button
                  className="button secondary"
                  disabled={busy || !own}
                  onClick={() => setInvite(p)}
                >
                  Invite to network <ArrowRight size={15} />
                </button>
              </article>
            ))}
          </div>
          {searched && !directory.length && (
            <p>No providers match this search.</p>
          )}
          {searched && (
            <div className="button-row">
              <button
                className="button secondary"
                disabled={busy || directoryOffset === 0}
                onClick={() => void search(undefined, directoryOffset - 20)}
              >
                Previous
              </button>
              <button
                className="button secondary"
                disabled={busy || !directoryMore}
                onClick={() => void search(undefined, directoryOffset + 20)}
              >
                Next
              </button>
            </div>
          )}
        </section>
      )}
      {!preview &&
        ["connections", "invitations"].includes(tab) &&
        data.locationId && (
          <section className="coordination-panel">
            <div className="coordination-section-heading">
              <div>
                <h2>
                  {tab === "connections"
                    ? "Your provider network"
                    : "Network invitations"}
                </h2>
                <p>
                  {tab === "connections"
                    ? "Reciprocal connections for this location. A connection does not grant access to another business's records."
                    : "Accept, decline or withdraw an invitation. Invitations expire after seven days."}
                </p>
              </div>
              {tab === "connections" && (
                <button
                  className="button secondary"
                  onClick={() => setTab("find")}
                >
                  Find providers
                </button>
              )}
            </div>
            <div className="coordination-cards">
              {(tab === "connections"
                ? connections
                : data.links.filter((l) => l.status !== "ACCEPTED")
              ).map((l) => {
                const incoming = l.destination_id === data.locationId;
                return (
                  <article key={l.id}>
                    <span className="coordination-category">
                      {label(l.status)}
                      {l.status === "PENDING"
                        ? ` · ${incoming ? "incoming" : "sent"}`
                        : ""}
                    </span>
                    <h3>{incoming ? l.source_name : l.destination_name}</h3>
                    {l.message && (
                      <p className="coordination-note">{l.message}</p>
                    )}
                    <small>
                      {l.status === "PENDING"
                        ? `Expires ${date(l.expires_at)}`
                        : `Updated ${date(l.updated_at)}`}
                    </small>
                    <div className="button-row">
                      {own &&
                        l.status === "PENDING" &&
                        (incoming ? ["accept", "decline"] : ["withdraw"]).map(
                          (action) => (
                            <button
                              key={action}
                              className={`button ${action === "accept" ? "primary" : "secondary"}`}
                              disabled={busy}
                              onClick={() => setConfirm({ link: l, action })}
                            >
                              {label(action)}
                            </button>
                          ),
                        )}
                      {own && l.status === "ACCEPTED" && (
                        <button
                          className="button secondary"
                          disabled={busy}
                          onClick={() =>
                            setConfirm({ link: l, action: "revoke" })
                          }
                        >
                          Remove connection
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="button-row">
              <button
                className="button secondary"
                disabled={busy || loading || linkOffset === 0}
                onClick={() => setLinkOffset((n) => Math.max(0, n - 20))}
              >
                Previous
              </button>
              <button
                className="button secondary"
                disabled={busy || loading || data.nextLinkOffset === null}
                onClick={() => setLinkOffset(data.nextLinkOffset!)}
              >
                Next
              </button>
            </div>
            {!(
              tab === "connections"
                ? connections
                : data.links.filter((l) => l.status !== "ACCEPTED")
            ).length && (
              <div className="coordination-empty">
                <Network />
                <h3>
                  {tab === "connections"
                    ? "Build your first connection"
                    : "No invitations yet"}
                </h3>
                <p>
                  Search for an approved provider and send a network invitation.
                </p>
              </div>
            )}
          </section>
        )}
      {!preview && tab === "referrals" && (
        <>
          {composer && business && (
            <section className="coordination-panel">
              <div className="coordination-section-heading">
                <div>
                  <h2>Suggest the next provider</h2>
                  <p>
                    The customer reviews this exact note and destination before
                    anything is sent.
                  </p>
                </div>
                <button
                  className="icon-button"
                  aria-label="Close referral form"
                  disabled={busy}
                  onClick={() => {
                    if (
                      !note.trim() ||
                      window.confirm("Discard this referral draft?")
                    ) {
                      setComposer(false);
                      setNote("");
                    }
                  }}
                >
                  <X size={20} />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    const result = await api<{ id: string }>(
                      "coordination/referrals",
                      {
                        sourceCaseId: source,
                        destinationId: destination,
                        offeringId: offering,
                        note,
                        requestKey: referralKey.current,
                      },
                    );
                    referralKey.current = crypto.randomUUID();
                    setNote("");
                    setComposer(false);
                    setSelected(result.id);
                    await load();
                    setMessage(
                      "Referral saved. The customer has been asked to review and confirm it.",
                    );
                  });
                }}
              >
                <fieldset disabled={busy}>
                  <div className="coordination-form-grid">
                    <label>
                      Current service request
                      <select
                        required
                        value={source}
                        onChange={(e) => setSource(e.target.value)}
                      >
                        <option value="">Choose a customer request</option>
                        {sources.map((s) => (
                          <option value={s.id} key={s.id}>
                            #{s.ticket} · {s.customer_name} · {s.offering_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Connected destination
                      <select
                        required
                        value={destination}
                        onChange={(e) => {
                          setDestination(e.target.value);
                          setOffering("");
                        }}
                      >
                        <option value="">Choose a connected provider</option>
                        {targets.map((t) => (
                          <option value={t.id} key={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Destination offering
                      <select
                        required
                        value={offering}
                        onChange={(e) => setOffering(e.target.value)}
                      >
                        <option value="">Choose a published offering</option>
                        {targets
                          .find((t) => t.id === destination)
                          ?.services.map((s) => (
                            <option value={s.id} key={s.id}>
                              {s.name}
                              {s.price == null
                                ? " · confirm price"
                                : ` · KES ${s.price.toLocaleString()}`}
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>
                  <label>
                    Note for the customer and destination
                    <textarea
                      required
                      minLength={5}
                      maxLength={500}
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Explain the service requested and practical next step."
                    />
                  </label>
                  <p className="small-muted">
                    Use a short coordination note. Do not add diagnoses,
                    document contents or private conversation history.
                  </p>
                  <button
                    className="button primary"
                    disabled={!sources.length || !targets.length}
                  >
                    <Send size={16} /> Ask customer to confirm
                  </button>
                  {(!sources.length || !targets.length) && (
                    <p>
                      Referrals need an active customer request and an accepted
                      connection with a published offering.
                    </p>
                  )}
                </fieldset>
              </form>
            </section>
          )}
          <div className="coordination-referrals">
            <section
              className="coordination-panel coordination-list"
              aria-label="Referral list"
            >
              <h2>
                {business ? "Referral activity" : "Suggested connections"}
              </h2>
              {data.referrals.map((item) => (
                <button
                  key={item.id}
                  className={`coordination-referral-row ${selected === item.id ? "selected" : ""}`}
                  onClick={() => {
                    setSelected(item.id);
                    setError("");
                  }}
                >
                  <span>
                    {item.source_name} <ArrowRight size={13} />{" "}
                    {item.destination_name}
                  </span>
                  <strong>{item.offering_name}</strong>
                  <small>
                    {label(
                      item.status === "SENT" && item.target_state
                        ? item.target_state
                        : item.status,
                    )}{" "}
                    · {date(item.created_at)}
                  </small>
                </button>
              ))}
              {!loading && !data.referrals.length && (
                <p>No referrals to show yet.</p>
              )}
              <div className="button-row">
                <button
                  className="button secondary"
                  disabled={offset === 0 || loading || busy}
                  onClick={() => setOffset((n) => Math.max(0, n - 20))}
                >
                  Previous
                </button>
                <button
                  className="button secondary"
                  disabled={data.nextOffset === null || loading || busy}
                  onClick={() => setOffset(data.nextOffset!)}
                >
                  Next
                </button>
              </div>
            </section>
            <section
              className="coordination-panel coordination-detail"
              aria-label="Referral details"
            >
              {r ? (
                <>
                  <span className="coordination-category">
                    {label(r.status)}
                  </span>
                  <h2>{r.offering_name}</h2>
                  <p>
                    Listed price:{" "}
                    {r.offering_price === null
                      ? "Request a quote"
                      : `KES ${Number(r.offering_price).toLocaleString()} · ${label(r.offering_price_type)}`}
                  </p>
                  <div className="coordination-route">
                    <div>
                      <small>From</small>
                      <strong>{r.source_name}</strong>
                    </div>
                    <ArrowRight size={21} />
                    <div>
                      <small>To</small>
                      <strong>{r.destination_name}</strong>
                    </div>
                  </div>
                  <p className="coordination-note">{r.note}</p>
                  {r.status === "AWAITING_CONSENT" && (
                    <p>Confirmation expires {date(r.expires_at)} EAT.</p>
                  )}
                  {r.customer_id === user.id &&
                    r.status === "AWAITING_CONSENT" && (
                      <div className="coordination-consent">
                        <h3>You choose whether to proceed</h3>
                        <p>
                          Confirming creates a new request at{" "}
                          {r.destination_name}. They receive your name, chosen
                          offering and the note above. Previous messages and
                          records are not attached. The provider will confirm
                          price and availability.
                        </p>
                        <label className="coordination-check">
                          <input
                            type="checkbox"
                            checked={consent}
                            onChange={(e) => setConsent(e.target.checked)}
                            disabled={busy}
                          />{" "}
                          I agree to send this request to the destination
                          provider.
                        </label>
                        <div className="button-row">
                          <button
                            className="button primary"
                            disabled={busy || !consent}
                            onClick={() => void respondReferral("consent")}
                          >
                            <Check size={17} /> Confirm and send
                          </button>
                          <button
                            className="button secondary"
                            disabled={busy}
                            onClick={() => void respondReferral("decline")}
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    )}
                  {r.status === "SENT" && (
                    <div className="notice">
                      <strong>
                        Destination request:{" "}
                        {label(r.target_state ?? "REQUESTED")}
                      </strong>
                      <p>
                        Availability, appointment proposals and progress are
                        managed in Requests & appointments.
                      </p>
                    </div>
                  )}
                  <div className="button-row">
                    {r.can_open_source && (
                      <Link
                        className="button secondary"
                        href={`/dashboard/requests?request=${r.source_case_id}`}
                      >
                        Original request
                      </Link>
                    )}
                    {r.can_open_target && r.target_case_id && (
                      <Link
                        className="button primary"
                        href={`/dashboard/requests?request=${r.target_case_id}`}
                      >
                        Open destination request <ArrowRight size={16} />
                      </Link>
                    )}
                    {r.can_cancel && (
                      <button
                        className="button secondary"
                        disabled={busy}
                        onClick={() => void respondReferral("cancel")}
                      >
                        Withdraw suggestion
                      </button>
                    )}
                  </div>
                  <h3>Activity</h3>
                  <ol className="coordination-timeline">
                    {detail?.history.map((event) => (
                      <li key={event.id}>
                        <strong>{label(event.action)}</strong>
                        <small>{date(event.created_at)} EAT</small>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <div className="coordination-empty">
                  <Send />
                  <h3>
                    {selected ? "Loading referral…" : "A clear next step"}
                  </h3>
                  <p>
                    Select a referral to review its destination, confirmation
                    and progress.
                  </p>
                </div>
              )}
            </section>
          </div>
        </>
      )}
      <dialog
        ref={dialog}
        className="coordination-dialog"
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else {
            setInvite(null);
            setConfirm(null);
          }
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              if (invite) {
                await api("coordination/invitations", {
                  sourceId: data.locationId,
                  destinationId: invite.id,
                  message: inviteMessage,
                  requestKey: inviteKey.current,
                });
                inviteKey.current = crypto.randomUUID();
                setInvite(null);
                setInviteMessage("");
                setTab("invitations");
                setMessage(
                  "Invitation sent. The other business owner can accept it from their network workspace.",
                );
              } else if (confirm) {
                await api(
                  `coordination/invitations/${confirm.link.id}/actions`,
                  {
                    locationId: data.locationId,
                    revision: confirm.link.revision,
                    action: confirm.action,
                  },
                );
                setConfirm(null);
                setMessage("Network connection updated.");
              }
              await load();
            });
          }}
        >
          <h2>
            {invite
              ? `Invite ${invite.name}`
              : confirm?.action === "revoke"
                ? "Remove this connection?"
                : `${label(confirm?.action ?? "")} invitation?`}
          </h2>
          <p>
            {invite
              ? "Send a brief business introduction. Only the recipient owner can accept."
              : confirm?.action === "revoke"
                ? "New referrals and unconfirmed suggestions will stop. Requests already confirmed by customers retain their normal workflow."
                : "This decision applies to the selected business location."}
          </p>
          <ActionFeedback
            busy={busy}
            error={error}
            onDismiss={() => setError("")}
          />
          {invite && (
            <label>
              Introduction (optional)
              <textarea
                maxLength={500}
                rows={3}
                value={inviteMessage}
                onChange={(e) => setInviteMessage(e.target.value)}
                disabled={busy}
              />
            </label>
          )}
          <div className="button-row">
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => {
                setInvite(null);
                setConfirm(null);
              }}
            >
              Cancel
            </button>
            <button className="button primary" disabled={busy}>
              {busy ? "Saving…" : invite ? "Send invitation" : "Confirm"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
