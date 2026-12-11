"use client";
import { useEffect, useRef, useState } from "react";
import { categoryCapabilities } from "@/lib/service-categories";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { ActionFeedback } from "./action-feedback";

type Offering = {
  id: string;
  name: string;
  kind?: string;
  unit?: string;
  section?: string;
};
type Lot = {
  id: string;
  offering_id: string;
  lot_number: string;
  supplier: string;
  expires_on: string | null;
  quantity: number;
  unit_cost: number | string;
};
type Stock = {
  revision: number;
  offerings: Offering[];
  lots: Lot[];
  nextOffset: number | null;
  asOfDate: string;
  unbatchedUnits: number;
  summary: {
    units: number;
    cost: number | string;
    expired_lots: number;
    saleable_units: number;
  };
};
const money = (value: number | string) => {
  const [whole, fraction = ""] = String(value).split(".");
  return `KES ${BigInt(whole).toLocaleString("en-KE")}.${fraction.padEnd(2, "0").slice(0, 2)}`;
};

export function InventoryWorkspace({
  initialLocationId = "",
}: { initialLocationId?: string } = {}) {
  const team = useWorkspaceResource<{
      locations: {
        id: string;
        name: string;
        category?: string;
        legacy_inventory?: boolean;
        scopes?: string[] | null;
      }[];
    }>("team"),
    [chosen, setChosen] = useState(""),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false);
  const locations =
      team.data?.locations.filter(
        (x) =>
          (categoryCapabilities(x.category ?? "").inventory ||
            x.legacy_inventory) &&
          (!x.scopes || x.scopes.includes("operations")),
      ) ?? [],
    id =
      chosen ||
      (locations.some((l) => l.id === initialLocationId)
        ? initialLocationId
        : (locations[0]?.id ?? ""));
  useUnsavedChanges(dirty);
  return (
    <div className="inventory-workspace">
      <header>
        <span className="eyebrow">BUSINESS INVENTORY</span>
        <h1>Stock, batches & movement history</h1>
        <p>
          Supplier receipts, first-expiry-first-out sales and reasoned
          write-offs. Product identity and every stock movement remain
          traceable.
        </p>
      </header>
      <ActionFeedback
        error={team.error}
        onDismiss={team.dismiss}
        onRetry={team.refresh}
      />
      <label>
        Business location
        <select
          value={id}
          disabled={busy || team.loading}
          onChange={(e) => {
            if (
              dirty &&
              !window.confirm("Discard the unsaved inventory movement?")
            )
              return;
            setDirty(false);
            setChosen(e.target.value);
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
      {team.loading && <p role="status">Loading inventory access…</p>}
      {!team.loading && !locations.length && (
        <p>
          Inventory is available for product-selling businesses. Ask the owner
          for Operations access to the appropriate location.
        </p>
      )}
      {id && (
        <InventoryLedger key={id} id={id} onDirty={setDirty} onBusy={setBusy} />
      )}
    </div>
  );
}
function InventoryLedger({
  id,
  onDirty,
  onBusy,
}: {
  id: string;
  onDirty: (v: boolean) => void;
  onBusy: (v: boolean) => void;
}) {
  const [offset, setOffset] = useState(0),
    [historyOffset, setHistoryOffset] = useState(0),
    [query, setQuery] = useState(""),
    [kind, setKind] = useState("RECEIVE"),
    [offering, setOffering] = useState(""),
    [lot, setLot] = useState(""),
    [dirty, setDirty] = useState(false),
    key = useRef(crypto.randomUUID());
  const stock = useWorkspaceResource<Stock>(`portfolios/${id}/stock`),
    lots = useWorkspaceResource<Stock>(
      `portfolios/${id}/stock?offset=${offset}&q=${encodeURIComponent(query)}`,
    ),
    selectedLots = useWorkspaceResource<Stock>(
      offering ? `portfolios/${id}/stock?offeringId=${offering}` : null,
    ),
    history = useWorkspaceResource<{
      movements: {
        id: string;
        kind: string;
        offering_id: string;
        actor: string;
        created_at: string;
        payload: {
          reference?: string;
          reason?: string;
          unitSalePrice?: string;
          _lineTotal?: string;
          _offering?: Offering;
        };
        entries: {
          lot_id: string;
          delta: number;
          balance: number;
          lot_number: string;
        }[];
      }[];
      nextOffset: number | null;
    }>(`portfolios/${id}/stock/movements?offset=${historyOffset}`);
  const saving = stock.busy,
    loading = stock.loading,
    product = (key: string) => stock.data?.offerings.find((p) => p.id === key),
    validLots = (selectedLots.data?.lots ?? []).filter(
      (l) =>
        l.quantity > 0 &&
        (kind !== "SALE" ||
          !l.expires_on ||
          l.expires_on >= (stock.data?.asOfDate ?? "9999-12-31")),
    );
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  useEffect(() => {
    onBusy(saving);
    return () => onBusy(false);
  }, [saving, onBusy]);
  function refresh() {
    stock.refresh();
    lots.refresh();
    selectedLots.refresh();
    history.refresh();
  }
  return (
    <>
      <ActionFeedback
        busy={saving}
        pending="Recording inventory movement…"
        error={stock.error}
        message={stock.message}
        onDismiss={stock.dismiss}
        onRetry={refresh}
      />
      <button
        type="button"
        className="pw-button quiet"
        disabled={saving}
        onClick={refresh}
      >
        Refresh inventory
      </button>
      {loading && <p role="status">Refreshing current stock…</p>}
      {stock.data && (
        <>
          <div className="inventory-summary">
            <div>
              <strong>{stock.data.summary.units}</strong>
              <span>Units in the lot ledger</span>
            </div>
            <div>
              <strong>{stock.data.summary.saleable_units}</strong>
              <span>Units not past recorded expiry</span>
            </div>
            <div>
              <strong>{stock.data.summary.expired_lots}</strong>
              <span>Expired lots · sales blocked</span>
            </div>
            <div>
              <strong>{money(stock.data.summary.cost)}</strong>
              <span>Recorded stock cost</span>
            </div>
          </div>
          <p>
            Unbatched opening units: {stock.data.unbatchedUnits ?? 0} · Stock
            date: {stock.data.asOfDate} · Unknown expiry is not proof of
            validity. Unbatched legacy stock is imported as an audited opening
            balance on its first movement.
          </p>
          <form
            className="panel workspace-module-form"
            key={kind}
            onChange={() => {
              setDirty(true);
              key.current = crypto.randomUUID();
            }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving || loading) return;
              const form = e.currentTarget,
                f = new FormData(form);
              const result = await stock.run(`portfolios/${id}/stock`, {
                requestKey: key.current,
                revision: stock.data!.revision,
                offeringId: offering,
                kind,
                quantity: Number(f.get("quantity")),
                lotId: kind === "RECEIVE" ? null : lot || null,
                lotNumber: f.get("batch") || "",
                supplier: f.get("supplier") || "",
                reference: f.get("reference") || "",
                expiresOn: f.get("expires") || null,
                unitCost: f.get("cost") || "0",
                unitSalePrice: kind === "SALE" ? f.get("salePrice") : null,
                reason: f.get("reason"),
              });
              if (result) {
                form.reset();
                setDirty(false);
                setLot("");
                key.current = crypto.randomUUID();
                lots.refresh();
                selectedLots.refresh();
                history.refresh();
              }
            }}
          >
            <h2>Record a stock movement</h2>
            <fieldset disabled={saving || loading}>
              <label>
                Movement
                <select
                  value={kind}
                  onChange={(e) => {
                    e.stopPropagation();
                    if (
                      dirty &&
                      !window.confirm("Discard this movement draft?")
                    )
                      return;
                    setKind(e.target.value);
                    setDirty(false);
                    setLot("");
                    key.current = crypto.randomUUID();
                  }}
                >
                  <option value="RECEIVE">Receive supplier stock</option>
                  <option value="SALE">Record sale · FEFO</option>
                  <option value="WRITE_OFF">Write off stock</option>
                </select>
              </label>
              <label>
                Product
                <select
                  required
                  value={offering}
                  onChange={(e) => {
                    setOffering(e.target.value);
                    setLot("");
                  }}
                >
                  <option value="">Choose product</option>
                  {stock.data.offerings
                    .filter((p) => p.kind === "product")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.unit ? ` · ${p.unit}` : ""}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Quantity · whole catalogue units
                <input
                  name="quantity"
                  type="number"
                  min={1}
                  max={100000000}
                  step={1}
                  required
                />
              </label>
              {kind === "RECEIVE" ? (
                <>
                  <label>
                    Supplier batch / lot number
                    <input name="batch" required maxLength={100} />
                  </label>
                  <label>
                    Supplier
                    <input name="supplier" maxLength={150} />
                  </label>
                  <label>
                    Expiry printed on this batch
                    <input
                      name="expires"
                      type="date"
                      required={product(offering)?.section === "MEDICINE"}
                    />
                  </label>
                  <label>
                    Unit purchase cost · KES
                    <input
                      name="cost"
                      type="number"
                      min={0}
                      max={100000000}
                      step="0.01"
                      required
                      defaultValue="0"
                    />
                  </label>
                </>
              ) : (
                <>
                  <label>
                    Lot
                    <select
                      value={lot}
                      onChange={(e) => setLot(e.target.value)}
                    >
                      <option value="">
                        {kind === "SALE"
                          ? "Automatic first-expiry-first-out"
                          : "Use eligible lots in expiry order"}
                      </option>
                      {validLots.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.lot_number} · {l.quantity} units ·{" "}
                          {l.expires_on ?? "Expiry not recorded"}
                        </option>
                      ))}
                    </select>
                  </label>
                  {kind === "SALE" && (
                    <label>
                      Actual unit sale price · KES
                      <input
                        name="salePrice"
                        type="number"
                        required
                        min={0}
                        max={100000000}
                        step="0.01"
                      />
                    </label>
                  )}
                </>
              )}
              <label>
                Invoice / receipt reference
                <input name="reference" maxLength={100} />
              </label>
              <label>
                Reason / provenance
                <textarea
                  name="reason"
                  minLength={5}
                  maxLength={500}
                  required
                />
              </label>
              <button className="button primary" disabled={!offering}>
                Record movement
              </button>
            </fieldset>
            <p>
              A sale records stock and its actual price. It does not collect
              payment or authorize medicine dispensing. Correct errors with
              reasoned stock movements; historical entries cannot be
              overwritten.
            </p>
          </form>
        </>
      )}
      <section className="panel workspace-module-form">
        <h2>Lot register</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setOffset(0);
            setQuery(String(new FormData(e.currentTarget).get("query") ?? ""));
          }}
        >
          <label>
            Find batch or supplier
            <input name="query" maxLength={100} />
          </label>
          <button className="pw-button quiet">Search lots</button>
        </form>
        <ActionFeedback
          error={lots.error}
          onDismiss={lots.dismiss}
          onRetry={lots.refresh}
        />
        {lots.loading && <p role="status">Loading lots…</p>}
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
              {lots.data?.lots.map((l) => (
                <tr key={l.id}>
                  <td>
                    {product(l.offering_id)?.name ?? "Historical product"}
                  </td>
                  <td>{l.lot_number}</td>
                  <td>{l.supplier || "Not recorded"}</td>
                  <td>{l.expires_on ?? "Not recorded"}</td>
                  <td>{l.quantity}</td>
                  <td>{money(l.unit_cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pw-inline-actions">
          <button
            className="pw-button quiet"
            disabled={!offset || lots.loading}
            onClick={() => setOffset(Math.max(0, offset - 100))}
          >
            Previous lots
          </button>
          <button
            className="pw-button quiet"
            disabled={lots.data?.nextOffset == null || lots.loading}
            onClick={() => setOffset(lots.data?.nextOffset ?? offset)}
          >
            More lots
          </button>
        </div>
      </section>
      <section className="panel workspace-module-form">
        <h2>Immutable movement receipts</h2>
        <ActionFeedback
          error={history.error}
          onDismiss={history.dismiss}
          onRetry={history.refresh}
        />
        {history.loading && <p role="status">Loading movement history…</p>}
        {history.data?.movements.map((m) => (
          <article className="pw-panel" key={m.id}>
            <strong>
              {m.payload._offering?.name ??
                product(m.offering_id)?.name ??
                "Historical product"}{" "}
              · {m.kind.replaceAll("_", " ")}
            </strong>
            <p>
              {new Date(m.created_at).toLocaleString()} ·{" "}
              {m.actor ?? "Account no longer available"}
            </p>
            <p>
              Reference: {m.payload.reference || "Not recorded"} ·{" "}
              {m.payload.reason}
            </p>
            {m.payload._lineTotal != null && (
              <p>
                Recorded sale total: {money(m.payload._lineTotal)} · unit price{" "}
                {money(m.payload.unitSalePrice ?? 0)}
              </p>
            )}
            {!m.payload._offering && (
              <p>
                Legacy receipt: original product-label snapshot was not
                recorded.
              </p>
            )}
            <details>
              <summary>Receipt ID & lot allocation</summary>
              <p>{m.id}</p>
              {m.entries.map((e) => (
                <p key={e.lot_id}>
                  {e.lot_number} · change {e.delta > 0 ? "+" : ""}
                  {e.delta} · balance {e.balance}
                </p>
              ))}
            </details>
          </article>
        ))}
        <div className="pw-inline-actions">
          <button
            className="pw-button quiet"
            disabled={!historyOffset || history.loading}
            onClick={() => setHistoryOffset(Math.max(0, historyOffset - 30))}
          >
            Newer movements
          </button>
          <button
            className="pw-button quiet"
            disabled={history.data?.nextOffset == null || history.loading}
            onClick={() =>
              setHistoryOffset(history.data?.nextOffset ?? historyOffset)
            }
          >
            Older movements
          </button>
        </div>
      </section>
    </>
  );
}
