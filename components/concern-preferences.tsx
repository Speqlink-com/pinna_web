"use client";
import { useRef, useState } from "react";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import type { ClientPortfolio } from "@/lib/client-types";
import { ActionFeedback } from "./action-feedback";
import { KenyaLocationFields, type Area } from "./kenya-location-fields";
import { PushControls } from "./push-controls";

export function ConcernComposer() {
  const [offset, setOffset] = useState(0);
  const resource = useWorkspaceResource<{
      reports: {
        id: string;
        category: string;
        status: string;
        revision: number;
        observed_on: string;
        classification: string | null;
      }[];
      nextOffset: number | null;
    }>(`concerns?offset=${offset}`),
    key = useRef(crypto.randomUUID());
  const [area, setArea] = useState<Area>({}),
    [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty);
  return (
    <div className="pw-support-page">
      <header>
        <span className="pw-eyebrow">PRIVATE OBSERVATIONS</span>
        <h1>Report a concern</h1>
        <p>
          Human health, livestock and crops. An observation is reviewed
          privately; it does not establish a diagnosis or emergency response.
        </p>
      </header>
      <ActionFeedback
        busy={resource.busy}
        error={resource.error}
        message={resource.message}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      <section className="pw-panel">
        <form
          className="pw-record-form"
          onChange={() => setDirty(true)}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            const result = await resource.run("concerns", {
              category: f.get("category"),
              countyCode: area.countyCode ?? "",
              observedOn: f.get("date"),
              observation: f.get("observation"),
              consent: f.get("consent") === "on",
              requestKey: key.current,
            });
            if (result) {
              key.current = crypto.randomUUID();
              setDirty(false);
              form.reset();
            }
          }}
        >
          <div className="pw-field-grid">
            <label>
              Category
              <select name="category">
                <option value="HUMAN">Human health</option>
                <option value="LIVESTOCK">Livestock health</option>
                <option value="CROP">Crop health</option>
              </select>
            </label>
            <label>
              Observation date
              <input type="date" name="date" required />
            </label>
          </div>
          <KenyaLocationFields
            countyOnly
            value={area}
            onChange={(v) => {
              setArea(v);
              setDirty(true);
            }}
          />
          <label>
            What did you observe?
            <textarea
              name="observation"
              minLength={10}
              maxLength={3000}
              rows={5}
              required
              placeholder="Describe the observation without names, contact details or private medical records."
            />
          </label>
          <label className="pw-check">
            <input type="checkbox" name="consent" required />I consent to
            private storage and review by an assigned Pinnaa administrator.
          </label>
          <button className="pw-button primary" disabled={resource.busy}>
            Submit for private review
          </button>
        </form>
      </section>
      <section className="pw-panel">
        <h2>My submitted observations</h2>
        {resource.loading && <p role="status">Loading observations…</p>}
        {resource.data?.reports.length === 0 && (
          <p>No observations submitted.</p>
        )}
        {resource.data?.reports.map((r) => (
          <article className="pw-branch-card" key={r.id}>
            <div>
              <h3>{r.category} observation</h3>
              <p>
                {r.observed_on} · {r.status.replaceAll("_", " ")}
              </p>
              {r.classification && (
                <p>{r.classification.replaceAll("_", " ")}</p>
              )}
            </div>
            {r.status !== "WITHDRAWN" && (
              <button
                className="pw-button quiet"
                disabled={resource.busy}
                onClick={() => {
                  if (
                    window.confirm(
                      "Withdraw this observation and erase its stored text and review notes?",
                    )
                  )
                    void resource.run(`concerns/${r.id}`, {
                      revision: r.revision,
                      action: "withdraw",
                    });
                }}
              >
                Withdraw & erase
              </button>
            )}
          </article>
        ))}
        <div className="pw-inline-actions">
          <button
            type="button"
            className="pw-button quiet"
            disabled={offset === 0 || resource.loading}
            onClick={() => setOffset(Math.max(0, offset - 30))}
          >
            Previous observations
          </button>
          <button
            type="button"
            className="pw-button quiet"
            disabled={resource.data?.nextOffset == null || resource.loading}
            onClick={() => setOffset(resource.data?.nextOffset ?? offset)}
          >
            More observations
          </button>
        </div>
      </section>
    </div>
  );
}

type Preferences = {
  revision: number;
  language: string;
  contact_method: string;
  email_updates: boolean;
  push_updates: boolean;
};
export function PreferencesPanel() {
  const resource = useWorkspaceResource<{
      preferences: Preferences;
      pushConfigured: boolean;
    }>("preferences"),
    portfolios = useWorkspaceResource<{ portfolios: ClientPortfolio[] }>(
      "portfolios?archived=false",
    );
  const [selected, setSelected] = useState(""),
    [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty);
  const p =
    portfolios.data?.portfolios.find((p) => p.id === selected) ??
    portfolios.data?.portfolios[0];
  return (
    <div className="pw-support-page">
      <header>
        <span className="pw-eyebrow">YOUR WORKSPACE</span>
        <h1>Preferences & communication</h1>
        <p>
          Save preferred channels and keep location contacts current. Account
          security emails remain enabled.
        </p>
      </header>
      <ActionFeedback
        busy={resource.busy}
        error={resource.error}
        message={resource.message}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      <div className="pw-profile-grid">
        <section className="pw-panel">
          <h2>Language & updates</h2>
          {resource.loading && <p role="status">Loading preferences…</p>}
          {resource.data && (
            <form
              key={resource.data.preferences.revision}
              className="pw-record-form"
              onChange={() => setDirty(true)}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  p = resource.data!.preferences;
                const result = await resource.run("preferences", {
                  revision: p.revision,
                  language: f.get("language"),
                  contactMethod: f.get("method"),
                  emailUpdates: f.get("email") === "on",
                  pushUpdates: f.get("push") === "on",
                });
                if (result) setDirty(false);
              }}
            >
              <label>
                Preferred language
                <select
                  name="language"
                  defaultValue={resource.data.preferences.language}
                >
                  <option value="en">English</option>
                  <option value="sw">Kiswahili</option>
                </select>
              </label>
              <p className="pw-muted">
                Your language preference is recorded for communications. Some
                interface text remains in English.
              </p>
              <label>
                Preferred contact method
                <select
                  name="method"
                  defaultValue={resource.data.preferences.contact_method}
                >
                  <option value="email">Email</option>
                  <option value="phone">Phone</option>
                  <option value="whatsapp">WhatsApp</option>
                </select>
              </label>
              <label className="pw-check">
                <input
                  type="checkbox"
                  name="email"
                  defaultChecked={resource.data.preferences.email_updates}
                />
                Optional email updates
              </label>
              <label className="pw-check">
                <input
                  type="checkbox"
                  name="push"
                  defaultChecked={resource.data.preferences.push_updates}
                  disabled={!resource.data.pushConfigured}
                />
                Browser notifications after enabling this browser below
              </label>
              <button className="pw-button primary" disabled={resource.busy}>
                Save preferences
              </button>
            </form>
          )}
          <PushControls onChanged={resource.refresh} />
        </section>
        <section className="pw-panel">
          <h2>Business directory contacts</h2>
          <ActionFeedback
            busy={portfolios.busy}
            error={portfolios.error}
            message={portfolios.message}
            onDismiss={portfolios.dismiss}
            onRetry={portfolios.refresh}
          />
          <label>
            Business location
            <select
              value={p?.id ?? ""}
              onChange={(e) => {
                if (
                  !dirty ||
                  window.confirm(
                    "Discard unsaved contact or preference changes?",
                  )
                ) {
                  setSelected(e.target.value);
                  setDirty(false);
                }
              }}
            >
              {portfolios.data?.portfolios.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {p ? (
            <form
              key={`${p.id}:${p.revision}`}
              className="pw-record-form"
              onChange={() => setDirty(true)}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const result = await portfolios.run(
                  `portfolios/${p.id}/contacts`,
                  {
                    revision: p.revision,
                    customerCare: f.get("customerCare"),
                    bookings: f.get("bookings"),
                    reception: f.get("reception"),
                    whatsapp: f.get("whatsapp"),
                  },
                );
                if (result) setDirty(false);
              }}
            >
              <p>Use international phone format, for example +254700000000.</p>
              {[
                ["customerCare", "Customer care"],
                ["bookings", "Bookings"],
                ["reception", "Reception"],
                ["whatsapp", "WhatsApp"],
              ].map(([id, label]) => (
                <label key={id}>
                  {label}
                  <input
                    name={id}
                    type="tel"
                    defaultValue={p.directory_contacts?.[id] ?? ""}
                    pattern="\+[1-9][0-9]{7,14}"
                  />
                </label>
              ))}
              <button className="pw-button primary" disabled={portfolios.busy}>
                Save directory contacts
              </button>
            </form>
          ) : (
            !portfolios.loading && (
              <p>Register a business to configure directory contacts.</p>
            )
          )}
        </section>
      </div>
    </div>
  );
}
