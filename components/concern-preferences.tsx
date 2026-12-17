"use client";
import { useRef, useState } from "react";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import type { ClientPortfolio } from "@/lib/client-types";
import { ActionFeedback } from "./action-feedback";
import { KenyaLocationFields, type Area } from "./kenya-location-fields";
import { PushControls } from "./push-controls";
import { HeartPulse, PawPrint, Sprout } from "lucide-react";

const reportCategories = [
  { value: "LIVESTOCK", label: "Livestock health", Icon: PawPrint },
  { value: "HUMAN", label: "Human health", Icon: HeartPulse },
  { value: "CROP", label: "Crop health", Icon: Sprout },
];
const reportLabel = (value: string) =>
  reportCategories.find((c) => c.value === value)?.label ?? value;
export function ConcernComposer() {
  const [offset, setOffset] = useState(0),
    [category, setCategory] = useState("LIVESTOCK"),
    [opened, setOpened] = useState<string | null>(null);
  const resource = useWorkspaceResource<{
      reports: {
        id: string;
        category: string;
        county: string;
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
  function changed() {
    setDirty(true);
    key.current = crypto.randomUUID();
  }
  return (
    <div className="pw-support-page report-center-page">
      <header>
        <span className="pw-eyebrow">COMMUNITY REPORTING</span>
        <h1>Report center</h1>
        <p>
          Send unusual livestock, crop or human health observations privately to
          Pinnaa admins. Track your report and its review outcome here.
        </p>
      </header>
      <ActionFeedback
        busy={resource.busy}
        pending="Submitting your report…"
        error={resource.error}
        message={resource.message}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      <section className="pw-panel">
        <h2>Submit a report</h2>
        <form
          className="pw-record-form"
          onChange={changed}
          onSubmit={async (e) => {
            e.preventDefault();
            if (resource.busy) return;
            if (!area.countyCode) {
              resource.setError(
                "Choose the county where you observed the concern.",
              );
              return;
            }
            const form = e.currentTarget,
              f = new FormData(form);
            const result = await resource.run("concerns", {
              category,
              countyCode: area.countyCode,
              constituencyCode: area.constituencyCode ?? "",
              wardCode: area.wardCode ?? "",
              subcounty: area.subcounty ?? "",
              subject: f.get("subject") ?? "",
              affectedCount: f.get("count") ? Number(f.get("count")) : null,
              observedOn: f.get("date"),
              observation: f.get("observation"),
              consent: f.get("consent") === "on",
              requestKey: key.current,
            });
            if (result) {
              key.current = crypto.randomUUID();
              setDirty(false);
              form.reset();
              setArea({});
              setOffset(0);
            }
          }}
        >
          <fieldset disabled={resource.busy}>
            <legend className="sr-only">Report details</legend>
            <div className="report-kind-tabs" aria-label="Report category">
              {reportCategories.map(({ value, label, Icon }) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={category === value}
                  onClick={() => {
                    setCategory(value);
                    changed();
                  }}
                >
                  <Icon size={20} />
                  {label}
                </button>
              ))}
            </div>
            <div className="pw-field-grid">
              <label>
                {category === "LIVESTOCK"
                  ? "Animal or livestock type"
                  : category === "CROP"
                    ? "Crop or plant"
                    : "Concern subject"}
                <input
                  name="subject"
                  maxLength={120}
                  placeholder={
                    category === "LIVESTOCK"
                      ? "e.g. Cattle, goats or poultry"
                      : category === "CROP"
                        ? "e.g. Maize or tomatoes"
                        : "Brief subject, without personal names"
                  }
                />
              </label>
              <label>
                Number affected · optional
                <input
                  name="count"
                  type="number"
                  min={1}
                  max={1000000}
                  step={1}
                />
              </label>
              <label>
                Observation date
                <input
                  type="date"
                  name="date"
                  min="2000-01-01"
                  max={new Date().toLocaleDateString("en-CA", {
                    timeZone: "Africa/Nairobi",
                  })}
                  required
                />
              </label>
            </div>
            <KenyaLocationFields
              legend="Where did you observe it?"
              value={area}
              onChange={(v) => {
                setArea(v);
                changed();
              }}
              disabled={resource.busy}
            />
            <label>
              What did you observe?
              <textarea
                name="observation"
                minLength={10}
                maxLength={3000}
                rows={5}
                required
                placeholder="Describe the signs you observed, when they started and any changes. Avoid personal names, contact details or private medical records."
              />
            </label>
            <label className="pw-check">
              <input type="checkbox" name="consent" required />I consent to
              private storage and review by an assigned Pinnaa administrator.
            </label>
            <button className="pw-button primary" disabled={resource.busy}>
              {resource.busy ? "Submitting report…" : "Send report to Pinnaa"}
            </button>
            <p className="pw-muted">
              Reports are observations for review. For urgent assistance,
              contact a suitable provider directly.
            </p>
          </fieldset>
        </form>
      </section>
      <section className="pw-panel">
        <h2>My reports</h2>
        {resource.loading && <p role="status">Loading reports…</p>}
        {resource.data?.reports.length === 0 && (
          <p>Your submitted reports and review updates will appear here.</p>
        )}
        {resource.data?.reports.map((r) => (
          <article className="pw-branch-card" key={r.id}>
            <div>
              <h3>{reportLabel(r.category)}</h3>
              <p>
                {r.county} · {r.observed_on} · {r.status.replaceAll("_", " ")}
              </p>
              {r.classification && (
                <p>Review: {r.classification.replaceAll("_", " ")}</p>
              )}
              <button
                className="pw-inline-link"
                onClick={() => setOpened(opened === r.id ? null : r.id)}
                aria-expanded={opened === r.id}
              >
                {opened === r.id
                  ? "Close report"
                  : "View report & review history"}
              </button>
              {opened === r.id && (
                <OwnReport key={`${r.id}:${r.revision}`} id={r.id} />
              )}
            </div>
            {r.status !== "WITHDRAWN" && (
              <button
                className="pw-button quiet"
                disabled={resource.busy}
                onClick={() => {
                  if (
                    window.confirm(
                      "Withdraw this report and erase its stored text and review notes?",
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
            Previous reports
          </button>
          <button
            type="button"
            className="pw-button quiet"
            disabled={resource.data?.nextOffset == null || resource.loading}
            onClick={() => setOffset(resource.data?.nextOffset ?? offset)}
          >
            More reports
          </button>
        </div>
      </section>
    </div>
  );
}
function OwnReport({ id }: { id: string }) {
  const r = useWorkspaceResource<{
    report: {
      observation: string;
      details: {
        subject?: string;
        affectedCount?: number | null;
        subcounty?: string;
      };
    };
    history: { id: string; action: string; note: string; created_at: string }[];
  }>(`concerns/${id}`);
  return (
    <div className="report-detail">
      {r.loading && <p role="status">Loading report details…</p>}
      {r.error && <p role="alert">{r.error}</p>}
      {r.data && (
        <>
          {r.data.report.details?.subject && (
            <strong>{r.data.report.details.subject}</strong>
          )}
          {r.data.report.details?.affectedCount && (
            <p>Number affected: {r.data.report.details.affectedCount}</p>
          )}
          {r.data.report.details?.subcounty && (
            <p>Subcounty: {r.data.report.details.subcounty}</p>
          )}
          <p>{r.data.report.observation || "Report content withdrawn."}</p>
          <h4>Review history</h4>
          {!r.data.history.length && <p>Waiting for review.</p>}
          {r.data.history.map((event) => (
            <div key={event.id}>
              <strong>{event.action.replaceAll("_", " ")}</strong>
              <p>{event.note}</p>
              <small>
                {new Date(event.created_at).toLocaleString("en-KE", {
                  timeZone: "Africa/Nairobi",
                })}{" "}
                EAT
              </small>
            </div>
          ))}
        </>
      )}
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
