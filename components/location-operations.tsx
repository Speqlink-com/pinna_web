"use client";
import { useEffect, useState, useRef } from "react";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { api } from "@/lib/api";
import { ActionFeedback } from "./action-feedback";
import type { OpeningHours } from "@/lib/client-types";
const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
type Offering = {
  id: string;
  sku?: string;
  unit?: string;
  lowStockThreshold?: number;
  name: string;
  kind?: string;
  available: boolean;
  trackInventory: boolean;
  quantity: number;
};
type State = {
  revision: number;
  confirmedAt: string | null;
  freshnessHours: number;
  acceptingCustomers: boolean;
  openingHours: OpeningHours[];
  services: Offering[];
  nextMovementBefore?: number | null;
  movements: {
    id: number;
    service_name: string;
    delta: number;
    balance: number;
    reason: string;
    created_at: string;
  }[];
};
const fingerprint = (s: State) =>
  JSON.stringify({
    revision: s.revision,
    acceptingCustomers: s.acceptingCustomers,
    openingHours: s.openingHours,
    services: s.services,
  });
export function LocationOperations({
  id,
  onSaved,
  onDirtyChange,
  catalogueVersion,
}: {
  id: string;
  onSaved: () => Promise<void>;
  onDirtyChange?: (dirty: boolean) => void;
  catalogueVersion?: string;
}) {
  const [baseline, setBaseline] = useState("");
  const [query, setQuery] = useState(""),
    [page, setPage] = useState(0);
  const [state, setState] = useState<State | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const dirty = Boolean(
    state && (fingerprint(state) !== baseline || reason.trim()),
  );
  const dirtyRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  useUnsavedChanges(dirty && !onDirtyChange);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    let active = true;
    api<State>(`portfolios/${id}/operations`)
      .then((s) => {
        if (active) {
          if (dirtyRef.current) {
            setError(
              "The catalogue changed. Your pending edits are retained; reload operating controls before saving.",
            );
            return;
          }
          setBaseline(fingerprint(s));
          setState(s);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, catalogueVersion]);
  async function save() {
    if (!state) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await api<State>(`portfolios/${id}/operations`, {
        revision: state.revision,
        acceptingCustomers: state.acceptingCustomers,
        openingHours: state.openingHours,
        services: state.services,
        reason,
      });
      setBaseline(fingerprint(result));
      setState(result);
      onDirtyChange?.(false);
      setReason("");
      setMessage("Availability, opening hours and inventory saved.");
      try {
        await onSaved();
      } catch {
        setError(
          "Operating changes were saved. The overview could not be refreshed; reload the view to see the latest summary.",
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save operations.");
    } finally {
      setBusy(false);
    }
  }
  async function confirmAvailability(acceptingCustomers: boolean) {
    if (!state || busy || dirty) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await api<State>(`portfolios/${id}/availability`, {
        revision: state.revision,
        acceptingCustomers,
      });
      setState(result);
      setBaseline(fingerprint(result));
      setMessage(
        acceptingCustomers
          ? "Availability confirmed. Customers can see your update during the saved opening hours."
          : "Availability paused. Customers can still message you.",
      );
      try {
        await onSaved();
      } catch {
        /* The committed confirmation remains visible here. */
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not confirm availability.",
      );
    } finally {
      setBusy(false);
    }
  }
  function service(index: number, patch: Partial<Offering>) {
    setState((s) =>
      s
        ? {
            ...s,
            services: s.services.map((item, i) =>
              i === index ? { ...item, ...patch } : item,
            ),
          }
        : null,
    );
  }
  function hours(index: number, patch: Partial<OpeningHours>) {
    setState((s) =>
      s
        ? {
            ...s,
            openingHours: s.openingHours.map((h, i) =>
              i === index ? { ...h, ...patch } : h,
            ),
          }
        : null,
    );
  }
  return (
    <div className="operations-panel">
      <div>
        <span className="eyebrow">LIVE OPERATIONS · THIS LOCATION</span>
        <h2>Availability & inventory</h2>
        <button
          type="button"
          className="button secondary"
          disabled={busy}
          onClick={async () => {
            if (
              dirty &&
              !window.confirm("Discard unsaved operating changes and reload?")
            )
              return;
            setBusy(true);
            setError("");
            try {
              const fresh = await api<State>(`portfolios/${id}/operations`);
              setBaseline(fingerprint(fresh));
              setState(fresh);
              setReason("");
            } catch (e) {
              setError(
                e instanceof Error ? e.message : "Could not reload operations.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          Reload live operations
        </button>
        <p>
          Changes apply after you save. Business identity, licences and
          catalogue changes continue through review. Hours use East Africa Time.
        </p>
      </div>
      <ActionFeedback
        busy={busy}
        pending="Updating live operations…"
        error={error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
        }}
      />
      {!state ? (
        <p>Loading operating controls…</p>
      ) : (
        <>
          <fieldset disabled={busy}>
            <label className="operation-toggle">
              <input
                type="checkbox"
                checked={state.acceptingCustomers}
                onChange={(e) =>
                  setState({ ...state, acceptingCustomers: e.target.checked })
                }
              />{" "}
              Accept customer requests during opening hours
            </label>
            <p className="small-muted">
              Turn this off for temporary closure. Customers can still message
              you.
            </p>
            <div className="notice">
              <strong>
                {dirty ? "Unsaved operating changes" : "Operating controls"}
              </strong>
              <p>
                {state.confirmedAt
                  ? `Last confirmed ${new Date(state.confirmedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })} EAT.`
                  : "Availability has not been confirmed."}{" "}
                Confirm at least every {state.freshnessHours} hours to keep
                availability current.
              </p>
              <div className="client-inline-actions">
                <button
                  type="button"
                  className="button primary"
                  disabled={busy || dirty || state.openingHours.length !== 7}
                  onClick={() => void confirmAvailability(true)}
                >
                  Confirm accepting customers
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy || dirty || !state.acceptingCustomers}
                  onClick={() => void confirmAvailability(false)}
                >
                  Pause availability
                </button>
              </div>
              {dirty && (
                <p>
                  Save your operating edits before using quick confirmation.
                </p>
              )}
              {state.openingHours.length !== 7 && (
                <p>
                  Set a weekly schedule below, then save it to publish your
                  availability.
                </p>
              )}
            </div>
            <h3>Services & products</h3>
            <label className="client-field">
              Find an offering
              <input
                value={query}
                maxLength={100}
                placeholder="Name or SKU"
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </label>
            {state.services
              .map((item, index) => ({ item, index }))
              .filter(({ item }) =>
                `${item.name} ${item.sku ?? ""}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .slice(page * 12, (page + 1) * 12)
              .map(({ item, index }) => (
                <div className="operation-row" key={item.id}>
                  <strong>
                    {item.name}
                    <small>
                      {item.sku ? ` · ${item.sku}` : ""}
                      {item.unit ? ` · ${item.unit}` : ""}
                    </small>
                    {item.trackInventory &&
                      item.quantity <= (item.lowStockThreshold ?? 0) && (
                        <span className="client-status changes_requested">
                          Low stock
                        </span>
                      )}
                  </strong>
                  <label className="operation-toggle">
                    <input
                      type="checkbox"
                      checked={item.available}
                      onChange={(e) =>
                        service(index, { available: e.target.checked })
                      }
                    />{" "}
                    Available
                  </label>
                  {(item.kind === "product" || item.trackInventory) && (
                    <>
                      <label className="operation-toggle">
                        <input
                          type="checkbox"
                          checked={item.trackInventory}
                          onChange={(e) =>
                            service(index, { trackInventory: e.target.checked })
                          }
                        />{" "}
                        Track inventory
                      </label>
                      <label>
                        Stock on hand
                        <input
                          type="number"
                          aria-label={`${item.name} stock on hand`}
                          min={0}
                          max={1000000000}
                          step={1}
                          disabled={!item.trackInventory}
                          value={item.quantity}
                          onChange={(e) =>
                            service(index, { quantity: Number(e.target.value) })
                          }
                        />
                      </label>
                    </>
                  )}
                </div>
              ))}
            <div className="ops-pagination">
              <button
                type="button"
                className="button secondary"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous offerings
              </button>
              <span>Page {page + 1}</span>
              <button
                type="button"
                className="button secondary"
                disabled={
                  (page + 1) * 12 >=
                  state.services.filter((item) =>
                    `${item.name} ${item.sku ?? ""}`
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                  ).length
                }
                onClick={() => setPage((p) => p + 1)}
              >
                Next offerings
              </button>
            </div>
            {!state.services.length && (
              <p>Add services or products to the business catalogue first.</p>
            )}
            <p className="small-muted">
              Availability applies to every service. Inventory controls appear
              only for products; stock adjustments retain their reason and
              balance.
            </p>
            <h3>Opening hours</h3>
            <details className="ops-hours">
              <summary>Edit weekly opening hours</summary>
              {state.openingHours.length === 7 && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => {
                    const monday = state.openingHours.find((h) => h.day === 0)!;
                    setState({
                      ...state,
                      openingHours: state.openingHours.map((h) => ({
                        ...monday,
                        day: h.day,
                      })),
                    });
                  }}
                >
                  Apply Monday’s hours to every day
                </button>
              )}
              {state.openingHours.length === 0 && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={() =>
                    setState({
                      ...state,
                      openingHours: days.map((_, day) => ({
                        day,
                        closed: false,
                        allDay: false,
                        opens: "08:00",
                        closes: "21:00",
                        overnight: false,
                      })),
                    })
                  }
                >
                  Set a weekly schedule
                </button>
              )}
              {state.openingHours.map((h, index) => (
                <div className="client-hours-row" key={h.day}>
                  <strong>{days[h.day]}</strong>
                  <label>
                    <input
                      type="checkbox"
                      checked={h.closed}
                      onChange={(e) =>
                        hours(index, { closed: e.target.checked })
                      }
                    />{" "}
                    Closed
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={h.allDay}
                      disabled={h.closed}
                      onChange={(e) =>
                        hours(index, { allDay: e.target.checked })
                      }
                    />{" "}
                    24 hours
                  </label>
                  <input
                    type="time"
                    aria-label={`${days[h.day]} opening time`}
                    disabled={h.closed || h.allDay}
                    value={h.opens}
                    onChange={(e) => hours(index, { opens: e.target.value })}
                  />
                  <input
                    type="time"
                    aria-label={`${days[h.day]} closing time`}
                    disabled={h.closed || h.allDay}
                    value={h.closes}
                    onChange={(e) => hours(index, { closes: e.target.value })}
                  />
                  <label>
                    <input
                      type="checkbox"
                      disabled={h.closed || h.allDay}
                      checked={h.overnight}
                      onChange={(e) =>
                        hours(index, { overnight: e.target.checked })
                      }
                    />{" "}
                    Next day
                  </label>
                </div>
              ))}
            </details>
            <label className="client-field">
              <span>Reason for this update</span>
              <textarea
                rows={2}
                minLength={5}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Stock received, sale recorded, temporary closure or revised hours"
              />
            </label>
            <div className="ops-save-bar">
              <span role="status">
                {dirty
                  ? "You have unsaved changes"
                  : "Ready to confirm availability"}
              </span>
              <button
                type="button"
                className="button primary"
                disabled={
                  busy ||
                  reason.trim().length < 5 ||
                  state.openingHours.length !== 7
                }
                onClick={() => void save()}
              >
                {busy ? "Saving…" : "Save & confirm availability"}
              </button>
            </div>
          </fieldset>
          {state.movements.length > 0 && (
            <div className="inventory-history">
              <h3>Recent stock movements</h3>
              <table>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Offering</th>
                    <th>Change</th>
                    <th>Balance</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {state.movements.map((m) => (
                    <tr key={m.id}>
                      <td>
                        {new Date(m.created_at).toLocaleString("en-KE", {
                          timeZone: "Africa/Nairobi",
                        })}
                      </td>
                      <td>{m.service_name}</td>
                      <td>
                        {m.delta > 0 ? "+" : ""}
                        {m.delta}
                      </td>
                      <td>{m.balance}</td>
                      <td>{m.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {state.nextMovementBefore && (
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError("");
                    try {
                      const r = await api<{
                        movements: State["movements"];
                        nextBefore: number | null;
                      }>(
                        `portfolios/${id}/inventory/history?before=${state.nextMovementBefore}`,
                      );
                      setState({
                        ...state,
                        movements: [...state.movements, ...r.movements],
                        nextMovementBefore: r.nextBefore,
                      });
                    } catch (e) {
                      setError(
                        e instanceof Error
                          ? e.message
                          : "Could not load stock history.",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Load older stock movements
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
