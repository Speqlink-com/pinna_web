"use client";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { ActionFeedback } from "./action-feedback";
export type InsuranceCatalogue = {
  providers: { id: string; name: string; aliases: string[]; active: boolean }[];
  plans: { id: string; provider_id: string; name: string; active: boolean }[];
};
export function useInsuranceCatalogue(enabled = true) {
  const [catalogue, setCatalogue] = useState<InsuranceCatalogue>({
    providers: [],
    plans: [],
  });
  const [error, setError] = useState("");
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    api<InsuranceCatalogue>("insurance/catalogue")
      .then((c) => {
        if (active) {
          setCatalogue(c);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [enabled]);
  async function reload() {
    const fresh = await api<InsuranceCatalogue>("insurance/catalogue");
    setCatalogue(fresh);
    setError("");
  }
  return { catalogue, error, reload };
}
export function InsuranceSelector({
  providerIds,
  planIds,
  onChange,
}: {
  providerIds: string[];
  planIds: string[];
  onChange: (providers: string[], plans: string[]) => void;
}) {
  const { catalogue, error } = useInsuranceCatalogue();
  return (
    <section className="insurance-selector">
      <h3>Accepted insurers & plans</h3>
      <p>
        Select insurers, then the exact plans this location accepts. Insurer
        selection alone does not confirm a customer’s plan coverage.
      </p>
      {error && <p role="alert">{error} Reload this page to retry.</p>}
      <div className="provider-check-grid">
        {catalogue.providers
          .filter((p) => p.active || providerIds.includes(p.id))
          .map((p) => (
            <label key={p.id}>
              <input
                type="checkbox"
                checked={providerIds.includes(p.id)}
                onChange={(e) => {
                  const ids = e.target.checked
                    ? [...providerIds, p.id]
                    : providerIds.filter((x) => x !== p.id);
                  onChange(
                    ids,
                    planIds.filter((id) =>
                      catalogue.plans.some(
                        (pl) => pl.id === id && ids.includes(pl.provider_id),
                      ),
                    ),
                  );
                }}
              />
              {p.name}
              {!p.active && " (retired)"}
            </label>
          ))}
      </div>
      <div className="provider-check-grid">
        {catalogue.plans
          .filter(
            (p) =>
              providerIds.includes(p.provider_id) &&
              (p.active || planIds.includes(p.id)),
          )
          .map((p) => (
            <label key={p.id}>
              <input
                type="checkbox"
                checked={planIds.includes(p.id)}
                onChange={(e) =>
                  onChange(
                    providerIds,
                    e.target.checked
                      ? [...planIds, p.id]
                      : planIds.filter((x) => x !== p.id),
                  )
                }
              />
              {catalogue.providers.find((i) => i.id === p.provider_id)?.name} ·{" "}
              {p.name}
              {!p.active && " (retired)"}
            </label>
          ))}
      </div>
      {providerIds.length > 0 &&
        !catalogue.plans.some((p) => providerIds.includes(p.provider_id)) && (
          <p className="small-muted">
            No exact plans are listed for these insurers yet. Ask Pinnaa support
            to add the plan; do not assume coverage.
          </p>
        )}
    </section>
  );
}
export function InsuranceAdmin() {
  const { catalogue, error, reload } = useInsuranceCatalogue();
  const [message, setMessage] = useState(""),
    [failure, setFailure] = useState(""),
    [busy, setBusy] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>, path: string) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setFailure("");
    setMessage("");
    try {
      await api(
        path,
        path.endsWith("providers")
          ? {
              id: data.get("id"),
              name: data.get("name"),
              aliases: String(data.get("aliases") ?? "")
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean),
              active: true,
            }
          : {
              providerId: data.get("providerId"),
              name: data.get("name"),
              active: true,
            },
      );
      await reload();
      setMessage("Catalogue entry saved.");
      form.reset();
    } catch (e) {
      setFailure(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }
  async function toggle(path: string, body: unknown) {
    setBusy(true);
    setFailure("");
    setMessage("");
    try {
      await api(path, body);
      await reload();
      setMessage("Catalogue status updated.");
    } catch (e) {
      setFailure(
        e instanceof Error ? e.message : "Could not update catalogue.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="provider-module">
      <header>
        <span className="eyebrow">DISCOVERY CONTROLS</span>
        <h1>Insurance catalogue</h1>
        <p>
          Maintain consistent insurer and exact plan names. Entries describe
          discovery choices; providers declare which plans they accept.
        </p>
      </header>
      {error && <p role="alert">{error}</p>}
      <ActionFeedback
        busy={busy}
        pending="Updating insurance catalogue…"
        error={failure}
        message={message}
        onDismiss={() => {
          setFailure("");
          setMessage("");
        }}
      />
      <div className="provider-module-grid">
        <form
          className="panel provider-module-panel"
          onSubmit={(e) => void save(e, "insurance/providers")}
        >
          <h2>Add or update an insurer</h2>
          <label>
            Stable reference
            <input
              name="id"
              required
              pattern="[a-z][a-z0-9-]{1,49}"
              placeholder="e.g. jubilee"
              maxLength={50}
            />
          </label>
          <label>
            Display name
            <input name="name" required minLength={2} maxLength={100} />
          </label>
          <label>
            Alternative names
            <input
              name="aliases"
              maxLength={1000}
              placeholder="Separate names with commas"
            />
          </label>
          <button className="button primary" disabled={busy}>
            Save insurer
          </button>
        </form>
        <form
          className="panel provider-module-panel"
          onSubmit={(e) => void save(e, "insurance/plans")}
        >
          <h2>Add an exact plan</h2>
          <label>
            Insurer
            <select name="providerId" required>
              <option value="">Choose insurer</option>
              {catalogue.providers
                .filter((p) => p.active)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Exact plan name
            <input name="name" required minLength={2} maxLength={100} />
          </label>
          <button className="button primary" disabled={busy}>
            Save plan
          </button>
        </form>
      </div>
      <section className="panel provider-module-panel">
        <h2>Current catalogue</h2>
        {catalogue.providers.map((p) => (
          <div key={p.id} className="provider-list-row">
            <strong>{p.name}</strong>
            <span>
              {p.id} · {p.active ? "Active" : "Retired"}
            </span>
            <button
              className="text-link"
              disabled={busy}
              onClick={() =>
                void toggle("insurance/providers", { ...p, active: !p.active })
              }
            >
              {p.active ? "Retire insurer" : "Restore insurer"}
            </button>
            <span>
              {catalogue.plans
                .filter((pl) => pl.provider_id === p.id)
                .map((pl) => pl.name)
                .join(", ") || "No exact plans yet"}
            </span>
            {catalogue.plans
              .filter((pl) => pl.provider_id === p.id)
              .map((pl) => (
                <div className="button-row" key={pl.id}>
                  <span>
                    {pl.name} · {pl.active ? "Active" : "Retired"}
                  </span>
                  <button
                    className="text-link"
                    disabled={busy}
                    onClick={() =>
                      void toggle("insurance/plans", {
                        id: pl.id,
                        providerId: pl.provider_id,
                        name: pl.name,
                        active: !pl.active,
                      })
                    }
                  >
                    {pl.active ? "Retire plan" : "Restore plan"}
                  </button>
                </div>
              ))}
          </div>
        ))}
      </section>
    </div>
  );
}
