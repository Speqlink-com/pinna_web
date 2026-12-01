"use client";
import { useState, type FormEvent } from "react";
import {
  Building2,
  Pill,
  Leaf,
  Ambulance,
  FlaskConical,
  HeartPulse,
  Stethoscope,
  House,
  Bookmark,
  Share2,
} from "lucide-react";
import { api } from "@/lib/api";
import type { Provider } from "@/lib/types";
const categories = [
  ["Hospitals", "Hospital / clinic", Building2],
  ["Pharmacy", "Pharmacy / chemist", Pill],
  ["Agrovets", "Agrovet", Leaf],
  ["Ambulance", "Ambulance service", Ambulance],
  ["Labs", "Laboratory", FlaskConical],
  ["Vets", "Veterinary practice", HeartPulse],
  ["Home care", "Home care", House],
  ["Consults", "Independent consultant", Stethoscope],
  ["Insurance", "Insurance provider", HeartPulse],
  ["Wholesale", "Pharmaceutical distributor", Pill],
  ["Equipment", "Equipment / consumables distributor", Building2],
  ["Nursing care", "Hospice / nursing care", House],
  ["Other services", "Other service", Stethoscope],
] as const;
export function ServiceLauncher({
  value,
  onSelect,
}: {
  value: string;
  onSelect: (category: string) => void;
}) {
  const [all, setAll] = useState(false);
  return (
    <section className="service-launcher" aria-label="Find a service">
      <div>
        <h2>What do you need?</h2>
        <button className="text-link" onClick={() => setAll(!all)}>
          {all ? "Show essentials" : "View all services"}
        </button>
      </div>
      <div className="service-shortcuts">
        {categories
          .slice(0, all ? categories.length : 4)
          .map(([label, category, Icon]) => (
            <button
              key={category}
              className={value === category ? "selected" : ""}
              aria-pressed={value === category}
              onClick={() => onSelect(value === category ? "" : category)}
            >
              <span>
                <Icon size={28} />
              </span>
              <strong>{label}</strong>
            </button>
          ))}
      </div>
    </section>
  );
}
export function ShareService({
  portfolioId,
  offeringId,
}: {
  portfolioId: string;
  offeringId?: string;
}) {
  const [message, setMessage] = useState("");
  return (
    <span className="share-service">
      <button
        className="text-link"
        type="button"
        onClick={async () => {
          const url = `${window.location.origin}/providers/${portfolioId}${offeringId ? `?offering=${offeringId}` : ""}`;
          try {
            const nativeShare = typeof navigator.share === "function";
            if (nativeShare)
              await navigator.share({ title: "Service on Pinnaa", url });
            else await navigator.clipboard.writeText(url);
            setMessage(nativeShare ? "Shared" : "Link copied");
          } catch (e) {
            if (!(e instanceof DOMException && e.name === "AbortError"))
              setMessage(
                "Could not share. Open the provider link to copy its address.",
              );
          }
        }}
      >
        <Share2 size={15} /> Share
      </button>
      <small role="status">{message}</small>
    </span>
  );
}
export function ServiceComparison({
  providers,
  query = "",
  maxPrice = "",
}: {
  providers: Provider[];
  query?: string;
  maxPrice?: string;
}) {
  const [page, setPage] = useState(0);
  const rows = providers.flatMap((p) =>
    p.services
      .filter(
        (s) =>
          (!query ||
            p.name.toLowerCase().includes(query.toLowerCase()) ||
            s.name.toLowerCase().includes(query.toLowerCase())) &&
          (!maxPrice || (s.price !== null && s.price <= Number(maxPrice))),
      )
      .map((s) => ({ p, s })),
  );

  const [saved, setSaved] = useState<string[]>([]),
    [error, setError] = useState(""),
    [pending, setPending] = useState("");
  return (
    <section className="service-comparison">
      <h2>Compare services & prices</h2>
      <p>
        Listed prices and provider-declared insurance. A quote or coverage
        confirmation may still be needed.
      </p>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      <div className="comparison-scroll">
        <table>
          <thead>
            <tr>
              <th>Service / product</th>
              <th>Provider</th>
              <th>Distance</th>
              <th>Listed price</th>
              <th>Insurance</th>
              <th>Save / share</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(page * 50, (page + 1) * 50).map(({ p, s }) => (
              <tr key={`${p.id}:${s.id ?? s.name}`}>
                <td>
                  <a href={`/providers/${p.id}?offering=${s.id ?? ""}`}>
                    {s.name}
                  </a>
                </td>
                <td>{p.name}</td>
                <td>
                  {p.distance == null
                    ? "Choose location"
                    : p.distance < 1
                      ? `${Math.round(p.distance * 1000)} m`
                      : `${p.distance.toFixed(1)} km`}
                </td>
                <td>
                  {s.price == null
                    ? "Request quote"
                    : `${s.priceType === "from" ? "From " : ""}KES ${s.price.toLocaleString()}`}
                </td>
                <td>{p.insurance.join(", ") || "Ask provider"}</td>
                <td>
                  {s.id && (
                    <button
                      className="text-link"
                      disabled={pending === s.id}
                      onClick={async () => {
                        setPending(s.id!);
                        setError("");
                        try {
                          await api("bookmarks", {
                            portfolioId: p.id,
                            offeringId: s.id,
                            save: !saved.includes(s.id!),
                          });
                          setSaved((old) =>
                            old.includes(s.id!)
                              ? old.filter((x) => x !== s.id)
                              : [...old, s.id!],
                          );
                        } catch (e) {
                          setError(
                            e instanceof Error
                              ? e.message
                              : "Could not save service.",
                          );
                        } finally {
                          setPending("");
                        }
                      }}
                    >
                      <Bookmark size={15} />
                      {saved.includes(s.id) ? "Saved" : "Bookmark"}
                    </button>
                  )}
                  <ShareService portfolioId={p.id} offeringId={s.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 50 && (
        <div className="client-inline-actions">
          <button
            disabled={page === 0}
            onClick={() => setPage((n) => n - 1)}
            className="button secondary"
          >
            Previous services
          </button>
          <span>
            Page {page + 1} · {rows.length} matching services
          </span>
          <button
            disabled={(page + 1) * 50 >= rows.length}
            onClick={() => setPage((n) => n + 1)}
            className="button secondary"
          >
            Next services
          </button>
        </div>
      )}
      {!rows.length && (
        <p>
          No matching services have listed prices in these results. Message a
          provider for a quote.
        </p>
      )}
    </section>
  );
}
export function SearchAssistant({
  point,
  onResults,
}: {
  point: { lat: number; lng: number } | null;
  onResults: (
    providers: Provider[],
    filters: Record<string, unknown>,
    location: { lat: number; lng: number } | null,
  ) => void;
}) {
  const [message, setMessage] = useState(""),
    [reply, setReply] = useState(""),
    [busy, setBusy] = useState(false),
    [previous, setPrevious] = useState<Record<string, unknown> | null>(null);
  async function ask(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api<{
        providers: Provider[];
        filters: Record<string, unknown>;
        location: { lat: number; lng: number } | null;
        message: string;
        mode: string;
      }>("assistant/search", { message, ...(point ?? {}), previous });
      setPrevious(r.filters);
      setReply(
        r.message +
          (r.mode === "unavailable"
            ? " AI is unavailable; use the search filters to refine these results."
            : r.mode === "standard_search"
              ? " Using standard search until the AI service is configured."
              : ""),
      );
      onResults(r.providers, r.filters, r.location);
    } catch (e) {
      setReply(
        e instanceof Error
          ? e.message
          : "Search is unavailable. Your normal filters still work.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="search-assistant">
      <h2>Tell Pinnaa what you’re looking for</h2>
      <p>
        Try “a pharmacy in Umoja 1 under KES 1,000 with Jubilee”, or just “Umoja
        1”. Search assistance compares published listings; it does not provide
        diagnosis. Use service and area names; avoid personal medical details.
        When AI search is enabled, your search text is sent to our AI service.
      </p>
      <form onSubmit={ask}>
        <label className="sr-only" htmlFor="assistant-prompt">
          Describe your service search
        </label>
        <input
          id="assistant-prompt"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          minLength={2}
          maxLength={1000}
          required
          placeholder="Find a healthcare facility near Umoja 1…"
        />
        <button className="button primary" disabled={busy}>
          {busy ? "Searching…" : "Find services"}
        </button>
      </form>
      {reply && <p role="status">{reply}</p>}
    </section>
  );
}
