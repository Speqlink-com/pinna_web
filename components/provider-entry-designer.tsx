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
export function ProviderEntryDesigner({
  category,
  business,
  onBack,
  onDirty,
}: {
  category: string;
  business: string;
  onBack: () => void;
  onDirty: (value: boolean) => void;
}) {
  const [kind, setKind] = useState("SERVICE"),
    [values, setValues] = useState<Record<string, string>>({}),
    [quote, setQuote] = useState(false),
    [preview, setPreview] = useState(false),
    [check, setCheck] = useState(false);
  const dirty = Object.values(values).some(Boolean);
  useUnsavedChanges(dirty || quote);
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
        value={values[key] ?? ""}
        placeholder={placeholder}
        onChange={(e) => {
          setValues({ ...values, [key]: e.target.value });
          onDirty(true);
          setCheck(false);
        }}
      />
    </label>
  );
  function change(next: string) {
    if (
      (dirty || quote) &&
      !window.confirm("Discard this unsaved entry before switching its type?")
    )
      return;
    setKind(next);
    setValues({});
    setQuote(false);
    setPreview(false);
    setCheck(false);
    onDirty(false);
  }
  return (
    <section className="pw-entry pw-panel">
      <header className="pw-panel-heading">
        <div>
          <span className="pw-eyebrow">CUSTOMER CATALOGUE</span>
          <h2>
            {categoryCapabilities(category).inventory
              ? "Add product / service"
              : "Add service"}
          </h2>
          <p>Choose the section first. Only relevant fields will appear.</p>
        </div>
        <button className="pw-button quiet" onClick={onBack}>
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
          Detailed entry preview · Review this form here. Publishing these
          additional fields will be available in the next release. Existing
          catalogue editing is still available from Products & services.
        </span>
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPreview(true);
        }}
      >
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
                  onDirty(true);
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
                  {field("unit", "Unit / pack size", "e.g. pack, litre, pair")}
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
                            onDirty(true);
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
                            onDirty(true);
                          }}
                        >
                          <option value="">
                            Choose after professional review
                          </option>
                          <option>Prescription required</option>
                          <option>Non-prescription</option>
                          <option>Needs classification</option>
                        </select>
                      </label>
                    </div>
                    <p className="pw-muted">
                      Copy label information faithfully. Listing a medicine does
                      not authorize supply or substitute for professional review
                      of the original prescription.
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
                  checked={quote}
                  onChange={(e) => {
                    setQuote(e.target.checked);
                    onDirty(true);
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
          <button type="button" className="pw-button quiet" onClick={onBack}>
            Cancel entry
          </button>
          <button className="pw-button primary">Preview entry</button>
        </footer>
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
        </div>
      )}
    </section>
  );
}
