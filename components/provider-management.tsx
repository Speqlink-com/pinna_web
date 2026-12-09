"use client";
import { useEffect, useState } from "react";
import type { ClientPortfolio } from "@/lib/client-types";
import type { User } from "@/lib/types";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { ActionFeedback } from "./action-feedback";
import { KenyaLocationFields, type Area } from "./kenya-location-fields";

type Branch = {
  id: string;
  name: string;
  county: string;
  address: string;
  status: string;
  parent_portfolio_id: string | null;
};
export function BranchWorkspace({
  portfolio,
  onDirty,
}: {
  portfolio: ClientPortfolio;
  onDirty?: (dirty: boolean) => void;
}) {
  const resource = useWorkspaceResource<{ rootId: string; branches: Branch[] }>(
    `portfolios/${portfolio.id}/branches`,
  );
  const [area, setArea] = useState<Area>({}),
    [county, setCounty] = useState(""),
    [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty);
  useEffect(() => {
    onDirty?.(dirty);
    return () => onDirty?.(false);
  }, [dirty, onDirty]);
  return (
    <section className="pw-panel">
      <h2>Registered sites</h2>
      <ActionFeedback
        busy={resource.busy}
        pending="Saving branch draft…"
        error={resource.error}
        message={resource.message}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      {resource.loading && <p role="status">Loading registered branches…</p>}
      {resource.data?.branches.map((b) => (
        <article key={b.id} className="pw-branch-card">
          <div>
            <h3>{b.name}</h3>
            <p>
              {b.address} · {b.county}
            </p>
            <span className="pw-tag">
              {b.parent_portfolio_id ? "Branch" : "Parent business"} ·{" "}
              {b.status.replaceAll("_", " ")}
            </span>
          </div>
          <a
            className="pw-inline-link"
            href={`/dashboard/portfolios?portfolio=${b.id}`}
          >
            Open workspace →
          </a>
        </article>
      ))}
      {portfolio.parent_portfolio_id ? (
        <p className="pw-inline-note">
          Register additional branches from the parent business workspace.
        </p>
      ) : (
        <details className="pw-branch-designer">
          <summary>Register a branch</summary>
          <p>
            The legal organization stays the same. This site needs its own
            address, evidence and direct Admin approval.
          </p>
          <form
            className="pw-record-form"
            onChange={() => setDirty(true)}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const result = await resource.run<{
                id: string;
                message: string;
              }>(`portfolios/${portfolio.id}/branches`, {
                revision: portfolio.revision,
                portfolio: {
                  name: f.get("name"),
                  category: portfolio.category,
                  description: f.get("description"),
                  phone: f.get("phone"),
                  county,
                  countyCode: area.countyCode ?? "",
                  constituencyCode: area.constituencyCode ?? "",
                  wardCode: area.wardCode ?? "",
                  subcounty: f.get("subcounty"),
                  estate: f.get("estate"),
                  address: f.get("address"),
                  registrationNumber: portfolio.registration_number,
                  categoryDetails: {},
                  services: [],
                  insurance: [],
                  openingHours: [],
                },
              });
              if (result) {
                setDirty(false);
                window.location.assign(
                  `/dashboard/portfolios?editor=1&portfolio=${result.id}`,
                );
              }
            }}
          >
            <fieldset disabled={resource.busy}>
              <div className="pw-field-grid">
                <label>
                  Parent organization
                  <input value={portfolio.name} readOnly />
                </label>
                <label>
                  Branch name
                  <input name="name" required minLength={2} maxLength={150} />
                </label>
                <label>
                  Branch phone
                  <input name="phone" type="tel" maxLength={30} />
                </label>
              </div>
              <KenyaLocationFields
                value={area}
                onChange={(v, label) => {
                  setArea(v);
                  setCounty(label);
                  setDirty(true);
                }}
              />
              <div className="pw-field-grid">
                <label>
                  Administrative subcounty · optional
                  <input name="subcounty" maxLength={100} />
                </label>
                <label>
                  Estate / locality
                  <input name="estate" maxLength={100} />
                </label>
              </div>
              <label>
                Physical address
                <input name="address" maxLength={300} />
              </label>
              <label>
                Branch description
                <textarea name="description" maxLength={2000} rows={3} />
              </label>
              <button className="pw-button primary" disabled={resource.busy}>
                Save branch & continue registration
              </button>
            </fieldset>
          </form>
        </details>
      )}
    </section>
  );
}

type Role = { id: string; name: string; scopes: string[]; revision: number };
type Member = {
  id: string;
  portfolio_id: string;
  name: string;
  email: string;
  revoked_at: string | null;
};
export function ProviderAccessPanel({
  portfolio,
  onDirty,
}: {
  portfolio: ClientPortfolio;
  onDirty?: (dirty: boolean) => void;
}) {
  const roles = useWorkspaceResource<{ roles: Role[] }>(
      `portfolios/${portfolio.id}/roles`,
    ),
    team = useWorkspaceResource<{ memberships: Member[] }>("team");
  const [editing, setEditing] = useState<Role | null>(null),
    [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty);
  useEffect(() => {
    onDirty?.(dirty);
    return () => onDirty?.(false);
  }, [dirty, onDirty]);
  return (
    <section className="pw-panel">
      <h2>Custom responsibility roles</h2>
      <p>
        Group the existing Operations, Messages and Requests permissions. A role
        does not grant clinical or platform Admin authority.
      </p>
      <ActionFeedback
        busy={roles.busy}
        error={roles.error}
        message={roles.message}
        onDismiss={roles.dismiss}
        onRetry={roles.refresh}
      />
      <form
        key={editing?.id ?? "new"}
        className="pw-record-form"
        onChange={() => setDirty(true)}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          const result = await roles.run(
            `portfolios/${portfolio.id}/roles${editing ? `/${editing.id}` : ""}`,
            {
              name: f.get("name"),
              scopes: f.getAll("scope"),
              revision: editing?.revision ?? 0,
            },
          );
          if (result) {
            setEditing(null);
            setDirty(false);
            form.reset();
            team.refresh();
          }
        }}
      >
        <label>
          Role name
          <input
            name="name"
            minLength={2}
            maxLength={80}
            required
            defaultValue={editing?.name}
          />
        </label>
        <div className="pw-inline-actions">
          {["operations", "messages", "requests"].map((s) => (
            <label className="pw-check" key={s}>
              <input
                type="checkbox"
                name="scope"
                value={s}
                defaultChecked={editing?.scopes.includes(s)}
              />
              {s[0].toUpperCase() + s.slice(1)}
            </label>
          ))}
        </div>
        <button className="pw-button primary" disabled={roles.busy}>
          {editing ? "Update role" : "Create role"}
        </button>
        {editing && (
          <button
            type="button"
            className="pw-button quiet"
            onClick={() => {
              if (!dirty || window.confirm("Discard unsaved role changes?")) {
                setEditing(null);
                setDirty(false);
              }
            }}
          >
            Cancel
          </button>
        )}
      </form>
      {roles.data?.roles.map((r) => (
        <article className="pw-branch-card" key={r.id}>
          <div>
            <h3>{r.name}</h3>
            <p>{r.scopes.join(" · ")}</p>
          </div>
          <button
            className="pw-button quiet"
            onClick={() => {
              if (!dirty || window.confirm("Discard unsaved role changes?")) {
                setEditing(r);
                setDirty(false);
              }
            }}
          >
            Edit role
          </button>
        </article>
      ))}
      <form
        className="pw-record-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const result = await roles.run(
            `portfolios/${portfolio.id}/members/${f.get("member")}/role`,
            { roleId: f.get("role") },
          );
          if (result) team.refresh();
        }}
      >
        <h3>Assign to an accepted colleague</h3>
        <div className="pw-field-grid">
          <label>
            Colleague
            <select name="member" required defaultValue="">
              <option value="">Choose an active team member</option>
              {team.data?.memberships
                .filter((m) => m.portfolio_id === portfolio.id && !m.revoked_at)
                .map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.name} · {m.email}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Responsibility role
            <select name="role" required defaultValue="">
              <option value="">Choose a role</option>
              {roles.data?.roles.map((r) => (
                <option value={r.id} key={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="pw-button quiet" disabled={roles.busy}>
          Assign role
        </button>
      </form>
    </section>
  );
}

type Transfer = {
  id: string;
  portfolio_id: string;
  name: string;
  source_id: string;
  target_id: string;
  target_email: string;
  state: string;
  revision: number;
  reason: string;
  expires_at: string;
  decision_note: string | null;
};
export function OwnershipRequests({
  user,
  portfolio,
  onDirty,
}: {
  user: User;
  onDirty?: (dirty: boolean) => void;
  portfolio?: ClientPortfolio;
}) {
  const resource = useWorkspaceResource<{ requests: Transfer[] }>(
    "ownership-requests",
  );
  const [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty);
  useEffect(() => {
    onDirty?.(dirty);
    return () => onDirty?.(false);
  }, [dirty, onDirty]);
  const admin = ["ADMIN", "SUPER_ADMIN"].includes(user.role);
  return (
    <section className="pw-panel">
      <h2>Ownership review</h2>
      <p>
        A proposed owner accepts the request before an independent administrator
        reviews it. Private customer history and branch groups require a
        separately agreed migration.
      </p>
      <ActionFeedback
        busy={resource.busy}
        error={resource.error}
        message={resource.message}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      {portfolio && (
        <form
          className="pw-record-form"
          onChange={() => setDirty(true)}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            const result = await resource.run(
              `portfolios/${portfolio.id}/ownership-requests`,
              {
                email: f.get("email"),
                reason: f.get("reason"),
                revision: portfolio.revision,
              },
            );
            if (result) {
              setDirty(false);

              form.reset();
            }
          }}
        >
          <div className="pw-field-grid">
            <label>
              Proposed owner’s verified account email
              <input name="email" type="email" required />
            </label>
            <label>
              Reason
              <input name="reason" minLength={10} maxLength={500} required />
            </label>
          </div>
          <button className="pw-button quiet" disabled={resource.busy}>
            Request ownership review
          </button>
        </form>
      )}
      {resource.data?.requests
        .filter((r) => !portfolio || r.portfolio_id === portfolio.id)
        .map((r) => (
          <article className="pw-branch-card" key={r.id}>
            <div>
              <h3>{r.name}</h3>
              <p>
                {r.target_email} · {r.state.replaceAll("_", " ")}
              </p>
              <p>{r.reason}</p>
              {r.decision_note && <p>{r.decision_note}</p>}
              <small>Expires {new Date(r.expires_at).toLocaleString()}</small>
            </div>
            {["REQUESTED", "ACCEPTED"].includes(r.state) &&
              new Date(r.expires_at) > new Date() && (
                <div className="pw-inline-actions">
                  {r.target_id === user.id &&
                    r.state === "REQUESTED" &&
                    ["accept", "decline"].map((a) => (
                      <button
                        className="pw-button quiet"
                        disabled={resource.busy}
                        key={a}
                        onClick={() =>
                          resource.run(`ownership-requests/${r.id}`, {
                            revision: r.revision,
                            action: a,
                          })
                        }
                      >
                        {a[0].toUpperCase() + a.slice(1)}
                      </button>
                    ))}
                  {r.source_id === user.id && (
                    <button
                      className="pw-button quiet"
                      disabled={resource.busy}
                      onClick={() =>
                        resource.run(`ownership-requests/${r.id}`, {
                          revision: r.revision,
                          action: "cancel",
                        })
                      }
                    >
                      Cancel request
                    </button>
                  )}
                  {admin && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        await resource.run(`ownership-requests/${r.id}`, {
                          revision: r.revision,
                          action: f.get("action"),
                          note: f.get("note"),
                        });
                      }}
                    >
                      <label>
                        Independent review note
                        <input
                          name="note"
                          minLength={10}
                          maxLength={500}
                          required
                        />
                      </label>
                      <select name="action">
                        <option value="reject">Decline transfer</option>
                        {r.state === "ACCEPTED" && (
                          <option value="approve">
                            Approve eligible transfer
                          </option>
                        )}
                      </select>
                      <button
                        className="pw-button primary"
                        disabled={resource.busy}
                      >
                        Record decision
                      </button>
                    </form>
                  )}
                </div>
              )}
          </article>
        ))}
    </section>
  );
}
