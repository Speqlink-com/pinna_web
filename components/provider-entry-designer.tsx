"use client";
import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Pill,
  Package,
  Stethoscope,
} from "lucide-react";
import { providerIdentity } from "@/lib/provider-workspace";
import { categoryCapabilities } from "@/lib/service-categories";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import type { ClientService } from "@/lib/client-types";
import { ActionFeedback } from "./action-feedback";
export function ProviderEntryDesigner({
  category,
  business,
  onBack,
  onDirty,
  onSave,
  entry,
}: {
  category: string;
  business: string;
  onBack: () => void;
  onDirty: (value: boolean) => void;
  onSave?: (entry: ClientService) => Promise<void>;
  entry?: ClientService | null;
}) {
  const [kind, setKind] = useState<string>(
      entry?.section ?? (entry?.kind === "product" ? "PRODUCT" : "SERVICE"),
    ),
    [values, setValues] = useState<Record<string, string>>(
      (): Record<string, string> =>
        entry
          ? {
              name: entry.name,
              description: entry.description ?? "",
              minimum: entry.price == null ? "" : String(entry.price),
              maximum:
                entry.maximumPrice == null ? "" : String(entry.maximumPrice),
              sku: entry.sku ?? "",
              unit: entry.unit ?? "",
              brand: entry.brand ?? "",
              strength: entry.strength ?? "",
              form: entry.dosageForm ?? "",
              supply:
                entry.supplyCategory === "PRESCRIPTION"
                  ? "Prescription required"
                  : entry.supplyCategory === "OTC"
                    ? "Non-prescription"
                    : entry.supplyCategory === "PROFESSIONAL_ONLY"
                      ? "Professional use only"
                      : "",
              duration: entry.serviceTime ?? "",
              minutes:
                entry.serviceMinutes == null
                  ? ""
                  : String(entry.serviceMinutes),
              requirements: entry.requirements ?? "",
              material: entry.specification ?? "",
            }
          : {},
    ),
    [quote, setQuote] = useState(
      Boolean(entry && (entry.priceType === "quote" || entry.price === null)),
    ),
    [preview, setPreview] = useState(false),
    [check, setCheck] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [dirty, setDirty] = useState(false),
    [from, setFrom] = useState(entry?.priceType === "from");
  function markDirty() {
    setDirty(true);
    onDirty(true);
    setPreview(false);
    setCheck(false);
  }
  async function save() {
    if (!onSave || busy) return;
    setBusy(true);
    setError("");
    try {
      if (
        (values.name ?? "").trim().length < 2 ||
        (values.description ?? "").trim().length < 10
      )
        throw Error(
          "Enter an entry name and a description of at least 10 characters.",
        );
      if (!quote && (!values.minimum || Number(values.minimum) < 0))
        throw Error("Enter a minimum charge or choose an agreed quote.");
      await onSave({
        ...(entry?.id ? { id: entry.id } : {}),
        lowStockThreshold: entry?.lowStockThreshold ?? 0,
        name: values.name,
        kind: kind === "SERVICE" ? "service" : "product",
        section: kind as "SERVICE" | "MEDICINE" | "PRODUCT",
        description: values.description,
        price: quote ? null : Number(values.minimum),
        priceType: quote
          ? "quote"
          : from || (values.maximum && values.maximum !== values.minimum)
            ? "from"
            : "fixed",
        maximumPrice: quote || !values.maximum ? null : Number(values.maximum),
        sku: values.sku ?? "",
        unit: values.unit ?? "",
        brand: values.brand ?? "",
        strength: kind === "MEDICINE" ? (values.strength ?? "") : "",
        dosageForm: kind === "MEDICINE" ? (values.form ?? "") : "",
        supplyCategory:
          kind === "MEDICINE"
            ? values.supply === "Prescription required"
              ? "PRESCRIPTION"
              : values.supply === "Non-prescription"
                ? "OTC"
                : values.supply === "Professional use only"
                  ? "PROFESSIONAL_ONLY"
                  : ""
            : "",
        serviceTime: kind === "SERVICE" ? (values.duration ?? "") : "",
        serviceMinutes:
          kind === "SERVICE" && values.minutes ? Number(values.minutes) : null,
        requirements: kind === "SERVICE" ? (values.requirements ?? "") : "",
        specification: kind === "PRODUCT" ? (values.material ?? "") : "",
      });
      onDirty(false);
      setDirty(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Entry could not be saved.");
    } finally {
      setBusy(false);
    }
  }
  useUnsavedChanges(dirty);
  const field = (
    key: string,
    label: string,
    placeholder = "",
    type = "text",
    required = false,
  ) => (
    <label>
      {label}
      <input
        type={type}
        required={required}
        min={type === "number" ? 0 : undefined}
        step={key === "minutes" ? "1" : type === "number" ? "0.01" : undefined}
        value={values[key] ?? ""}
        placeholder={placeholder}
        onChange={(e) => {
          setValues({ ...values, [key]: e.target.value });
          markDirty();
          setCheck(false);
        }}
      />
    </label>
  );
  function change(next: string) {
    if (next === kind) return;
    if (
      dirty &&
      !window.confirm("Discard this unsaved entry before switching its type?")
    )
      return;
    setKind(next);
    setValues(
      entry
        ? {
            name: values.name ?? "",
            description: values.description ?? "",
            minimum: values.minimum ?? "",
            maximum: values.maximum ?? "",
          }
        : {},
    );
    if (!entry) setQuote(false);
    setPreview(false);
    setCheck(false);
    setDirty(Boolean(entry));
    onDirty(Boolean(entry));
  }
  return (
    <section className="pw-entry pw-panel">
      <header className="pw-panel-heading">
        <div>
          <span className="pw-eyebrow">CUSTOMER CATALOGUE</span>
          <h2>
            {entry ? "Edit entry · " : ""}
            {categoryCapabilities(category).inventory
              ? "Add product / service"
              : "Add service"}
          </h2>
          <p>Choose the section first. Only relevant fields will appear.</p>
        </div>
        <button className="pw-button quiet" onClick={onBack} disabled={busy}>
          <ArrowLeft size={16} />
          Back to catalogue
        </button>
      </header>
      <div
        className="pw-kind-tabs"
        role="group"
        aria-label="Add product and service sections"
      >
        {(
          [
            [
              "MEDICINE",
              "Pharmaceuticals",
              "Medicine label & supply details",
              Pill,
            ],
            [
              "PRODUCT",
              "Non-pharms",
              "Equipment, supplies & farm inputs",
              Package,
            ],
            [
              "SERVICE",
              "Services",
              "Consultations, tests & procedures",
              Stethoscope,
            ],
          ] as const
        )
          .filter(
            ([id]) =>
              id === "SERVICE" ||
              (categoryCapabilities(category).inventory &&
                (id !== "MEDICINE" || providerIdentity(category).medicine)),
          )
          .map(([id, name, description, Icon]) => (
            <button
              key={String(id)}
              disabled={busy}

              aria-pressed={kind === id}
              onClick={() => change(String(id))}
            >
              <Icon size={19} />
              <span>
                <strong>{String(name)}</strong>
                <small>{String(description)}</small>
              </span>
            </button>
          ))}
      </div>
      <p className="pw-design-state">
        <FileText size={17} />
        <span>
          {onSave
            ? "Review the entry and save it to this business’s catalogue. Registration approval is unchanged."
            : "Design preview. No entry is saved or published."}
        </span>
      </p>
      <ActionFeedback
        busy={busy}
        error={error}
        pending="Saving catalogue entry…"
        onDismiss={() => setError("")}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPreview(true);
        }}
      >
        <fieldset disabled={busy} className="pw-entry-fieldset">
          <div className="pw-entry-main">
            <div className="pw-entry-fields">
              <label>
                Business location
                <input value={business} readOnly />
              </label>
              {field(
                "name",
                kind === "SERVICE"
                  ? "Service name"
                  : kind === "MEDICINE"
                    ? "Medicine name"
                    : "Product name",
                kind === "SERVICE"
                  ? "e.g. General consultation"
                  : "Use the exact product label",
                "text",
                true,
              )}
              <label>
                Description
                <textarea
                  required
                  minLength={10}
                  rows={3}
                  value={values.description ?? ""}
                  onChange={(e) => {
                    setValues({ ...values, description: e.target.value });
                    markDirty();
                  }}
                  placeholder={
                    kind === "SERVICE"
                      ? "What is included and how a customer can book"
                      : "Describe the labelled item and ordering requirements"
                  }
                />
              </label>
              {kind === "SERVICE" ? (
                <>
                  {field(
                    "duration",
                    "Service time / duration",
                    "e.g. Monday–Friday, about 30 minutes",
                    "text",
                    true,
                  )}
                  {field(
                    "requirements",
                    "Preparation or booking requirements",
                    "Customer-facing information",
                  )}
                  {field(
                    "minutes",
                    "Duration in minutes · optional",
                    "Whole minutes",
                    "number",
                  )}
                </>
              ) : (
                <>
                  <div className="pw-field-grid">
                    {field("sku", "SKU / product code", "Your stock reference")}
                    {field(
                      "brand",
                      "Brand / manufacturer",
                      "As printed on the packaging",
                    )}
                    {field(
                      "unit",
                      "Unit / pack size",
                      "e.g. pack, litre, pair",
                    )}
                    {kind === "MEDICINE"
                      ? field(
                          "strength",
                          "Labelled strength",
                          "Copy exactly from the label",
                        )
                      : field(
                          "material",
                          "Model / specification",
                          "Size, material or model",
                        )}
                  </div>
                  {kind === "MEDICINE" && (
                    <>
                      <div className="pw-field-grid">
                        <label>
                          Product form
                          <select
                            value={values.form ?? ""}
                            onChange={(e) => {
                              setValues({ ...values, form: e.target.value });
                              markDirty();
                            }}
                          >
                            <option value="">Select labelled form</option>
                            {[
                              "Tablet",
                              "Capsule",
                              "Liquid",
                              "Cream / ointment",
                              "Drops",
                              "Injection",
                              "Other / unclassified",
                            ].map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Provider-declared supply category
                          <select
                            value={values.supply ?? ""}
                            onChange={(e) => {
                              setValues({ ...values, supply: e.target.value });
                              markDirty();
                            }}
                          >
                            <option value="">
                              Choose after professional review
                            </option>
                            <option>Prescription required</option>
                            <option>Non-prescription</option>
                            <option>Professional use only</option>
                            <option>Needs classification</option>
                          </select>
                        </label>
                      </div>
                      <p className="pw-muted">
                        Copy label information faithfully. Listing a medicine
                        does not authorize supply or substitute for professional
                        review of the original prescription.
                      </p>
                    </>
                  )}
                </>
              )}
              <div className="pw-form-section">
                <h3>Indicative customer charges</h3>
                <label className="pw-check">
                  <input
                    type="checkbox"
                    checked={from}
                    disabled={quote}
                    onChange={(e) => {
                      setFrom(e.target.checked);
                      markDirty();
                    }}
                  />
                  This is a starting charge rather than a fixed price
                </label>
                <label className="pw-check">
                  <input
                    type="checkbox"
                    checked={quote}
                    onChange={(e) => {
                      setQuote(e.target.checked);
                      markDirty();
                    }}
                  />
                  Variable charges — agree a quote
                </label>
                <fieldset disabled={quote} className="pw-field-grid">
                  {field("minimum", "Minimum charge (KES)", "0.00", "number")}
                  {field(
                    "maximum",
                    "Maximum charge (KES)",
                    "Leave blank for a single price",
                    "number",
                  )}
                </fieldset>
              </div>
            </div>
            <aside className="pw-entry-assistant">
              <ClipboardCheck size={25} />
              <h3>Check before publishing</h3>
              <p>A complete listing helps customers compare with confidence.</p>
              <ul>
                <li>Clear name and correct catalogue section</li>
                <li>Accurate label or service information</li>
                <li>Honest price or quote requirement</li>
                <li>Stock recorded separately in Inventory & sales</li>
              </ul>
              <button
                type="button"
                className="pw-button quiet"
                onClick={() => setCheck(true)}
              >
                Check this entry
              </button>
              {check && (
                <p role="status" className="pw-check-result">
                  {!values.name || !values.description
                    ? "Add the name and description first."
                    : "Name and description are present. Check all remaining fields against your source before publication."}
                </p>
              )}
            </aside>
          </div>
          <footer className="pw-form-footer">
            <span>Preview only · Nothing is submitted or stored</span>
            <button
              type="button"
              className="pw-button quiet"
              onClick={onBack}
              disabled={busy}
            >
              Cancel entry
            </button>
            <button className="pw-button primary">Preview entry</button>
          </footer>
        </fieldset>
      </form>
      {preview && (
        <div className="pw-entry-preview" role="status">
          <CheckCircle2 size={21} />
          <div>
            <strong>{values.name}</strong>
            <p>{values.description}</p>
            <span>
              {quote
                ? "Quote required"
                : `KES ${values.minimum || "Not set"}${values.maximum ? ` – ${values.maximum}` : ""}`}{" "}
              · {business}
            </span>
            <p>This preview has not been saved or published.</p>
          </div>
          <button className="pw-button quiet" onClick={() => setPreview(false)}>
            Continue editing
          </button>
          {onSave && (
            <button
              type="button"
              className="pw-button primary"
              disabled={busy}
              onClick={save}
            >
              {busy ? "Saving…" : "Save catalogue entry"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
