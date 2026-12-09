"use client";
import { useEffect, useState, useCallback, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { api } from "@/lib/api";
import { ActionFeedback } from "./action-feedback";
import type { User } from "@/lib/types";
import { LocationOperations } from "./location-operations";
const scopes = ["operations", "messages", "requests"];
type TeamData = {
  locations: {
    id: string;
    name: string;
    owner_id: string;
    scopes: string[] | null;
  }[];
  memberships: {
    id: string;
    portfolio_id: string;
    location_name: string;
    name: string;
    email: string;
    scopes: string[];
    revoked_at: string | null;
  }[];
  invitations: {
    id: string;
    portfolio_id: string;
    location_name: string;
    email: string;
    scopes: string[];
    expires_at: string;
    accepted_at: string | null;
    revoked_at: string | null;
  }[];
};
export function ProviderTeam({
  user,
  operations = false,
  initialLocationId = "",
}: {
  user: User;
  operations?: boolean;
  initialLocationId?: string;
}) {
  const params = useSearchParams();
  const [data, setData] = useState<TeamData | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [location, setLocation] = useState(
      initialLocationId || params.get("location") || "",
    ),
    [dirty, setDirty] = useState(false);
  const load = useCallback(async () => {
    setData(await api<TeamData>("team"));
  }, []);
  useEffect(() => {
    let active = true;
    api<TeamData>("team")
      .then((r) => {
        if (active) setData(r);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  async function act(path: string, body: unknown) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await api<{ message: string }>(path, body);
      setMessage(r.message);
      try {
        await load();
      } catch {
        setError(
          "The access change was saved. The latest team view could not be loaded; refresh the view before making another change.",
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update access.");
    } finally {
      setBusy(false);
    }
  }
  async function invite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget,
      d = new FormData(f);
    if (!d.getAll("scope").length) {
      setError("Choose at least one location permission.");
      return;
    }
    await act(`portfolios/${d.get("location")}/invitations`, {
      email: d.get("email"),
      scopes: d.getAll("scope"),
    });
  }
  useUnsavedChanges(dirty);
  const selected = data?.locations.find((l) => l.id === location);
  return (
    <div className="provider-module">
      <header>
        <span className="eyebrow">YOUR LOCATION NETWORK</span>
        <h1>{operations ? "Location operations" : "Your business team"}</h1>
        <p>
          {operations
            ? "Manage availability, hours and stock for the locations you can operate."
            : "Invite colleagues and give them only the permissions they need at each location."}
        </p>
      </header>
      <ActionFeedback
        busy={busy}
        pending="Updating business team…"
        error={error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
        }}
        onRetry={() =>
          void load()
            .then(() => setError(""))
            .catch((e) => setError(e.message))
        }
      />
      {!data && !error && <p role="status">Loading locations…</p>}
      {data &&
        (operations ? (
          <>
            <div className="panel provider-module-panel">
              <label>
                Choose a location
                <select
                  value={location}
                  onChange={(e) => {
                    if (
                      !dirty ||
                      window.confirm(
                        "Discard unsaved operating changes and switch location?",
                      )
                    ) {
                      setDirty(false);
                      setLocation(e.target.value);
                    }
                  }}
                >
                  <option value="">Select a location</option>
                  {data.locations
                    .filter(
                      (l) =>
                        l.owner_id === user.id ||
                        l.scopes?.includes("operations"),
                    )
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                        {l.owner_id === user.id ? "" : " · shared"}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            {selected &&
              (selected.owner_id === user.id ||
                selected.scopes?.includes("operations")) && (
                <div className="panel provider-module-panel">
                  <h2>{selected.name}</h2>
                  <LocationOperations
                    key={selected.id}
                    id={selected.id}
                    onDirtyChange={setDirty}
                    onSaved={load}
                  />
                </div>
              )}
            {data.locations.length === 0 && (
              <p className="notice">
                Register a business location or accept a colleague’s invitation
                to get started.
              </p>
            )}
          </>
        ) : (
          <>
            <div className="provider-module-grid">
              <form
                className="panel provider-module-panel"
                onSubmit={(e) => void invite(e)}
              >
                <h2>Invite a colleague</h2>
                <fieldset disabled={busy}>
                  <label>
                    Business location
                    <select name="location" required>
                      <option value="">Choose your location</option>
                      {data.locations
                        .filter((l) => l.owner_id === user.id)
                        .map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Colleague’s email
                    <input
                      name="email"
                      type="email"
                      autoComplete="off"
                      required
                      maxLength={254}
                    />
                  </label>
                  <h3>Location permissions</h3>
                  <div className="provider-check-grid">
                    {scopes.map((s) => (
                      <label key={s}>
                        <input type="checkbox" name="scope" value={s} />
                        {s === "operations"
                          ? "Hours, availability & stock"
                          : s === "messages"
                            ? "Customer messages"
                            : "Requests & appointments"}
                      </label>
                    ))}
                  </div>
                  <p className="small-muted">
                    Your colleague accepts using a verified Pinnaa business
                    account with MFA. Business identity, verification documents
                    and ownership stay private to the owner.
                  </p>
                  <button
                    className="button primary"
                    disabled={
                      !data.locations.some((l) => l.owner_id === user.id)
                    }
                  >
                    {busy ? "Sending…" : "Send invitation"}
                  </button>
                </fieldset>
              </form>
              <section className="panel provider-module-panel">
                <h2>Your location access</h2>
                {data.locations.map((l) => (
                  <div className="provider-list-row" key={l.id}>
                    <strong>{l.name}</strong>
                    <span>
                      {l.owner_id === user.id ? "Owner" : l.scopes?.join(", ")}
                    </span>
                    {(l.owner_id === user.id ||
                      l.scopes?.includes("operations")) && (
                      <a
                        className="text-link"
                        href={`/dashboard/locations?location=${l.id}`}
                      >
                        Open operating controls →
                      </a>
                    )}
                  </div>
                ))}
                {!data.locations.length && <p>No locations yet.</p>}
              </section>
            </div>
            <section className="panel provider-module-panel">
              <h2>Invitations</h2>
              {data.invitations.map((i) => (
                <div className="provider-list-row" key={i.id}>
                  <strong>{i.location_name}</strong>
                  <span>
                    {i.email} · {i.scopes.join(", ")}
                  </span>
                  <small>
                    {i.revoked_at
                      ? "Revoked"
                      : i.accepted_at
                        ? "Accepted"
                        : new Date(i.expires_at) <= new Date()
                          ? "Expired"
                          : `Expires ${new Date(i.expires_at).toLocaleDateString("en-KE")}`}
                  </small>
                  {!i.revoked_at &&
                    !i.accepted_at &&
                    new Date(i.expires_at) > new Date() &&
                    (i.email === user.email ? (
                      <button
                        className="button primary"
                        disabled={busy}
                        onClick={() =>
                          void act(`invitations/${i.id}/accept`, {})
                        }
                      >
                        Accept location access
                      </button>
                    ) : (
                      <button
                        className="button secondary"
                        disabled={busy}
                        onClick={() =>
                          void act(
                            `portfolios/${i.portfolio_id}/invitations/${i.id}/revoke`,
                            {},
                          )
                        }
                      >
                        Revoke invitation
                      </button>
                    ))}
                </div>
              ))}
              {!data.invitations.length && <p>No invitations.</p>}
            </section>
            <section className="panel provider-module-panel">
              <h2>Location members</h2>
              {data.memberships.map((m) => (
                <Member
                  key={`${m.id}:${m.scopes}:${m.revoked_at}`}
                  member={m}
                  busy={busy}
                  save={(values) =>
                    act(`portfolios/${m.portfolio_id}/members/${m.id}`, values)
                  }
                />
              ))}
              {!data.memberships.length && (
                <p>Accepted colleagues will appear here.</p>
              )}
            </section>
          </>
        ))}
    </div>
  );
}
function Member({
  member,
  busy,
  save,
}: {
  member: TeamData["memberships"][number];
  busy: boolean;
  save: (values: { scopes: string[]; revoke?: boolean }) => Promise<void>;
}) {
  const [values, setValues] = useState(member.scopes);
  return (
    <div className="provider-list-row">
      <strong>
        {member.name} · {member.location_name}
      </strong>
      <span>
        {member.email}
        {member.revoked_at ? " · Revoked" : ""}
      </span>
      <div className="provider-check-grid">
        {scopes.map((s) => (
          <label key={s}>
            <input
              type="checkbox"
              checked={values.includes(s)}
              onChange={(e) =>
                setValues(
                  e.target.checked
                    ? [...values, s]
                    : values.filter((v) => v !== s),
                )
              }
            />
            {s}
          </label>
        ))}
      </div>
      <div className="button-row">
        <button
          className="button secondary"
          disabled={busy || !values.length}
          onClick={() => void save({ scopes: values })}
        >
          {member.revoked_at ? "Restore selected access" : "Save permissions"}
        </button>
        {!member.revoked_at && (
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => void save({ scopes: values, revoke: true })}
          >
            Revoke access
          </button>
        )}
      </div>
    </div>
  );
}
