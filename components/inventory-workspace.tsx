"use client";
import { useEffect, useState, useRef } from "react";
import { categoryCapabilities } from "@/lib/service-categories";
import { api } from "@/lib/api";
import { ActionFeedback } from "./action-feedback";
type Offering = { id: string; name: string; kind?: string };
type Lot = {
  id: string;
  offering_id: string;
  lot_number: string;
  supplier: string;
  expires_on: string | null;
  quantity: number;
  unit_cost: number;
};
type Stock = {
  revision: number;
  offerings: Offering[];
  lots: Lot[];
  history: {
    id: string;
    kind: string;
    offering_id: string;
    lot_id: string;
    delta: number;
    balance: number;
    created_at: string;
    payload: { reference?: string; reason?: string };
  }[];
};
export function InventoryWorkspace({
  initialLocationId = "",
}: { initialLocationId?: string } = {}) {
  const [locations, setLocations] = useState<
      {
        id: string;
        name: string;
        category?: string;
        legacy_inventory?: boolean;
        scopes?: string[] | null;
      }[]
    >([]),
    [id, setId] = useState(""),
    [data, setData] = useState<Stock | null>(null),
    [kind, setKind] = useState("RECEIVE"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [query, setQuery] = useState("");
  const requestKey = useRef("");
  useEffect(() => {
    api<{
      locations: {
        id: string;
        name: string;
        category?: string;
        legacy_inventory?: boolean;
        scopes?: string[] | null;
      }[];
    }>("team")
      .then((r) => {
        const list = r.locations.filter(
          (x) =>
            (categoryCapabilities(x.category ?? "").inventory ||
              x.legacy_inventory) &&
            (!x.scopes || x.scopes.includes("operations")),
        );
        setLocations(list);
        setId(
          list.some((x) => x.id === initialLocationId)
            ? initialLocationId
            : (list[0]?.id ?? ""),
        );
      })
      .catch((e) => setError(e.message));
  }, [initialLocationId]);
  useEffect(() => {
    if (!id) return;
    let active = true;
    api<Stock>(`portfolios/${id}/stock`)
      .then((r) => {
        if (active) {
          setData(r);
          requestKey.current = crypto.randomUUID();
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id]);
  const product = (key: string) =>
    data?.offerings.find((o) => o.id === key)?.name ?? "Historical product";
  const lots =
    data?.lots.filter((l) =>
      `${product(l.offering_id)} ${l.lot_number} ${l.supplier}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    ) ?? [];
  return (
    <div className="inventory-workspace">
      <header>
        <span className="eyebrow">BUSINESS INVENTORY</span>
        <h1>Stock, batches & movements</h1>
        <p>
          Receive stock with supplier batches and expiry, record sales with
          first-expiring stock first, and write off damaged or expired stock.
          This ledger records business stock; it does not authorise medicine
          dispensing.
        </p>
      </header>
      <ActionFeedback
        busy={busy}
        pending="Recording stock movement…"
        error={error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
        }}
      />
      <label>
        Business location
        <select
          value={id}
          disabled={busy}
          onChange={(e) => {
            setData(null);
            setId(e.target.value);
            setError("");
          }}
        >
          <option value="">Choose location</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
      {data && (
        <>
          <div className="inventory-summary">
            <div>
              <strong>
                {data.lots.reduce((sum, l) => sum + l.quantity, 0)}
              </strong>
              <span>Units on hand</span>
            </div>
            <div>
              <strong>
                {
                  data.lots.filter(
                    (l) =>
                      l.expires_on &&
                      new Date(l.expires_on + "T23:59:59+03:00") < new Date() &&
                      l.quantity > 0,
                  ).length
                }
              </strong>
              <span>Expired lots · excluded from available stock</span>
            </div>
            <div>
              <strong>
                KES{" "}
                {data.lots
                  .reduce((sum, l) => sum + l.quantity * Number(l.unit_cost), 0)
                  .toLocaleString()}
              </strong>
              <span>Recorded stock cost</span>
            </div>
          </div>
          <form
            className="panel workspace-module-form"
            onChange={() => {
              requestKey.current = crypto.randomUUID();
            }}
            onSubmit={(e) => {
              e.preventDefault();
              if (busy) return;
              const form = e.currentTarget,
                d = new FormData(form);
              setBusy(true);
              setError("");
              setMessage("");
              void (async () => {
                try {
                  const r = await api<{ message: string }>(
                    `portfolios/${id}/stock`,
                    {
                      requestKey: requestKey.current || crypto.randomUUID(),
                      revision: data.revision,
                      offeringId: d.get("offering"),
                      kind,
                      quantity: Number(d.get("quantity")),
                      lotId: d.get("lot") || null,
                      lotNumber: d.get("batch") || "",
                      supplier: d.get("supplier") || "",
                      reference: d.get("reference") || "",
                      expiresOn: d.get("expires") || null,
                      unitCost: d.get("cost") || "0",
                      reason: d.get("reason"),
                    },
                  );
                  setMessage(r.message);
                  form.reset();
                  requestKey.current = crypto.randomUUID();
                  try {
                    setData(await api<Stock>(`portfolios/${id}/stock`));
                  } catch {
                    setError(
                      "Movement saved. Reload the stock view before recording another movement.",
                    );
                  }
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Could not record stock.",
                  );
                } finally {
                  setBusy(false);
                }
              })();
            }}
          >
            <h2>Record a movement</h2>
            <label>
              Movement
              <select
                value={kind}
                disabled={busy}
                onChange={(e) => setKind(e.target.value)}
              >
                <option value="RECEIVE">Receive supplier stock</option>
                <option value="SALE">Record a sale · FEFO</option>
                <option value="WRITE_OFF">Write off stock</option>
              </select>
            </label>
            <label>
              Product
              <select name="offering" required disabled={busy}>
                <option value="">Select a product</option>
                {data.offerings
                  .filter((o) => o.kind === "product")
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
              </select>
            </label>
            <p>
              Add products and listed prices in My businesses → Products &
              services. Each product keeps its identity through renames.
            </p>
            <label>
              Quantity
              <input
                name="quantity"
                type="number"
                min={1}
                max={100000000}
                required
                disabled={busy}
              />
            </label>
            {kind === "RECEIVE" ? (
              <>
                <label>
                  Batch / lot number
                  <input
                    name="batch"
                    required
                    maxLength={100}
                    disabled={busy}
                  />
                </label>
                <label>
                  Supplier
                  <input name="supplier" maxLength={150} disabled={busy} />
                </label>
                <label>
                  Expiry printed on the batch
                  <input type="date" name="expires" disabled={busy} />
                </label>
                <label>
                  Unit purchase cost · KES
                  <input
                    type="number"
                    name="cost"
                    min={0}
                    step="0.01"
                    defaultValue="0"
                    disabled={busy}
                  />
                </label>
              </>
            ) : (
              <label>
                Lot
                <select name="lot" disabled={busy}>
                  <option value="">
                    {kind === "SALE"
                      ? "Automatic first-expiry-first-out"
                      : "All eligible lots in expiry order"}
                  </option>
                  {data.lots
                    .filter((l) => l.quantity > 0)
                    .map((l) => (
                      <option value={l.id} key={l.id}>
                        {product(l.offering_id)} · {l.lot_number} · {l.quantity}{" "}
                        units
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label>
              Invoice / receipt reference
              <input name="reference" maxLength={100} disabled={busy} />
            </label>
            <label>
              Reason
              <textarea
                name="reason"
                required
                minLength={5}
                maxLength={500}
                disabled={busy}
              />
            </label>
            <button
              className="button primary"
              disabled={
                busy || !data.offerings.some((o) => o.kind === "product")
              }
            >
              Record movement
            </button>
          </form>
          <section className="panel workspace-module-form">
            <h2>Lot register</h2>
            <label>
              Find product, supplier or batch
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={100}
              />
            </label>
            <div className="comparison-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Batch</th>
                    <th>Supplier</th>
                    <th>Expiry</th>
                    <th>On hand</th>
                    <th>Unit cost</th>
                  </tr>
                </thead>
                <tbody>
                  {lots.map((l) => (
                    <tr key={l.id}>
                      <td>{product(l.offering_id)}</td>
                      <td>{l.lot_number}</td>
                      <td>{l.supplier || "—"}</td>
                      <td>{l.expires_on ?? "Not recorded"}</td>
                      <td>{l.quantity}</td>
                      <td>KES {Number(l.unit_cost).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!lots.length && (
              <p>
                No lots match. Existing unmanaged balances are retained and
                imported as an opening lot when you first record a movement.
              </p>
            )}
          </section>
          <section className="panel workspace-module-form">
            <h2>Immutable movement history</h2>
            <div className="comparison-scroll">
              <table>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Product</th>
                    <th>Movement</th>
                    <th>Change</th>
                    <th>Lot balance</th>
                    <th>Reference / reason</th>
                  </tr>
                </thead>
                <tbody>
                  {data.history.map((h, i) => (
                    <tr key={`${h.id}:${h.lot_id}:${i}`}>
                      <td>{new Date(h.created_at).toLocaleString()}</td>
                      <td>{product(h.offering_id)}</td>
                      <td>{h.kind}</td>
                      <td>
                        {h.delta > 0 ? "+" : ""}
                        {h.delta}
                      </td>
                      <td>{h.balance}</td>
                      <td>
                        {h.payload.reference} · {h.payload.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      {!locations.length && (
        <p>
          Register a business location or ask its owner for operations access.
        </p>
      )}
    </div>
  );
}
