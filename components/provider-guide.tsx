"use client";
import Link from "next/link";
import { useState } from "react";
import { Bell, CircleHelp, FileText, ShieldCheck } from "lucide-react";
import { KenyaLocationFields, type Area } from "./kenya-location-fields";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { ConcernComposer, PreferencesPanel } from "./concern-preferences";
const questions = [
  [
    "How do I add products and services?",
    "Open My Product & Services, choose the business and select Manage catalogue. Stock batches and sales stay in Inventory & sales. Use the detailed Service, Medicine or Product form to save descriptions and category-specific fields.",
  ],
  [
    "How do I register another business?",
    "Use Register another business with your existing account. Each portfolio has its own category, address, evidence and approval. A branch relationship is separate and is not created automatically.",
  ],
  [
    "What makes my business visible?",
    "Complete the business registration and submit evidence for direct Admin review. Keep verification current, list your services and confirm availability. Products, insurance and operating hours can be updated after registration.",
  ],
  [
    "Can staff have different access?",
    "Team & access lets you invite people to selected locations with Operations, Messages or Requests permissions. Create custom roles within those permissions. Ownership changes require the proposed owner’s acceptance and independent Admin review; private customer history is protected.",
  ],
  [
    "Where can I track a customer request?",
    "Open Requests & appointments to accept, progress and complete a case. Use its recorded history for follow-up and agree appointment times with the requester.",
  ],
  [
    "How do provider connections and referrals work?",
    "Use Network & referrals to invite approved providers. The recipient accepts the relationship. A customer confirms a referral before a destination request is created.",
  ],
  [
    "Does every business need an ambulance?",
    "No. Register an ambulance-service portfolio only if you offer that service. Each vehicle needs Admin approval before serving users. Other businesses do not need a fleet or dispatch desk.",
  ],
  [
    "Who can see private messages and documents?",
    "Only authorized participants and appropriately scoped staff can read their conversations. Business review access does not give Admins access to customer records or private Messages.",
  ],
];
export function ProviderGuide({
  view,
  preview = false,
}: {
  view: string;
  preview?: boolean;
}) {
  const [q, setQ] = useState(""),
    [area, setArea] = useState<Area>({}),
    [kind, setKind] = useState("Human health"),
    [note, setNote] = useState(""),
    [review, setReview] = useState(false);
  useUnsavedChanges(Boolean(note.trim()));
  if (!preview && view === "concerns") return <ConcernComposer />;
  if (!preview && view === "preferences") return <PreferencesPanel />;
  if (view === "concerns")
    return (
      <div className="pw-support-page">
        <header>
          <span className="pw-eyebrow">COMMUNITY OBSERVATIONS</span>
          <h1>Report a concern</h1>
          <p>
            A private reporting journey for human health, livestock and crops.
          </p>
        </header>
        <div className="pw-inline-note">
          This reporting channel is not connected yet. This form previews the
          workflow; nothing is submitted or stored. Do not enter identifying
          health information.
        </div>
        <section className="pw-panel">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setReview(true);
            }}
          >
            <div className="pw-field-grid">
              <label>
                Category
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  {["Human health", "Livestock health", "Crop health"].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                Observation date
                <input type="date" />
              </label>
            </div>
            <KenyaLocationFields value={area} onChange={setArea} countyOnly />
            <label>
              What did you observe?
              <textarea
                rows={5}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe the observation without names, personal records or precise home locations."
              />
            </label>
            <label className="pw-check">
              <input type="checkbox" disabled />
              Private review and retention consent will be confirmed before this
              reporting service opens.
            </label>
            <footer className="pw-form-footer">
              <span>Preview only</span>
              <button className="pw-button primary">Preview report</button>
              <button className="pw-button quiet" disabled>
                Send to Admin
              </button>
            </footer>
          </form>
          {review && (
            <div className="pw-inline-note" role="status">
              <strong>{kind} observation preview</strong>
              <p>{note || "No observation entered."}</p>
              <p>Not submitted. The reporting service is not available yet.</p>
            </div>
          )}
        </section>
      </div>
    );
  if (view === "preferences")
    return (
      <div className="pw-support-page">
        <header>
          <span className="pw-eyebrow">YOUR WORKSPACE</span>
          <h1>Preferences & communication</h1>
          <p>
            Account security and business contacts stay separate from workspace
            preferences.
          </p>
        </header>
        <div className="pw-profile-grid">
          <section className="pw-panel">
            <Bell size={25} />
            <h2>Notifications & language</h2>
            <p>
              Broader delivery and language preferences are being prepared.
              Existing inbox notifications continue to appear in the header.
            </p>
            <fieldset disabled>
              <label>
                Preferred language
                <select>
                  <option>English</option>
                  <option>Kiswahili</option>
                </select>
              </label>
              <label>
                Preferred contact method
                <select>
                  <option>Email</option>
                  <option>Phone</option>
                  <option>WhatsApp</option>
                </select>
              </label>
              <label className="pw-check">
                <input type="checkbox" />
                Email service updates
              </label>
              <label className="pw-check">
                <input type="checkbox" />
                Browser push notifications
              </label>
            </fieldset>
            <span className="pw-tag pending">
              Preference saving is not connected yet
            </span>
          </section>
          <section className="pw-panel">
            <ShieldCheck size={25} />
            <h2>Account & security</h2>
            <p>
              Manage your current sign-in, password, Google connection, MFA and
              active sessions.
            </p>
            <Link
              className="pw-button primary"
              href={
                preview
                  ? "/preview/business?section=settings"
                  : "/dashboard/settings"
              }
            >
              Open account settings ↗
            </Link>
            <h3>Directory contacts</h3>
            <p>
              Change your business phone and location through Profile &
              verification. Separate customer-care, booking and WhatsApp
              contacts remain on the next-phase register.
            </p>
            <fieldset disabled className="pw-record-form">
              <div className="pw-field-grid">
                <label>
                  Customer care phone
                  <input type="tel" />
                </label>
                <label>
                  Bookings phone
                  <input type="tel" />
                </label>
                <label>
                  Reception phone
                  <input type="tel" />
                </label>
                <label>
                  WhatsApp contact
                  <input type="tel" />
                </label>
              </div>
              <button className="pw-button quiet">
                Save directory contacts
              </button>
            </fieldset>
            <Link
              className="pw-inline-link"
              href={
                preview
                  ? "/preview/business?section=portfolios&workspaceTab=profile"
                  : "/dashboard/portfolios?workspaceTab=profile"
              }
            >
              Open business profile →
            </Link>
          </section>
        </div>
      </div>
    );
  return (
    <div className="pw-support-page">
      <header className="pw-help-banner">
        <CircleHelp size={32} />
        <div>
          <span className="pw-eyebrow">PINNAA PROVIDER GUIDE</span>
          <h1>Good questions. Clear next steps.</h1>
          <p>Find your way around your business workspace.</p>
        </div>
      </header>
      <section className="pw-panel">
        <label>
          Search provider guidance
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Catalogue, approval, staff, referrals…"
          />
        </label>
        <div className="pw-help-list">
          {questions
            .filter(([title, body]) =>
              `${title} ${body}`.toLowerCase().includes(q.toLowerCase()),
            )
            .map(([title, body]) => (
              <details key={title}>
                <summary>{title}</summary>
                <p>{body}</p>
              </details>
            ))}
          {!questions.some((row) =>
            row.join(" ").toLowerCase().includes(q.toLowerCase()),
          ) && (
            <p>No guidance matches. Try a shorter search or contact support.</p>
          )}
        </div>
      </section>
      <section className="pw-panel pw-inline-actions">
        <FileText size={24} />
        <div>
          <h2>Need more help?</h2>
          <p>
            Contact Pinnaa support with the business and screen involved. Keep
            passwords, codes and medical documents out of email.
          </p>
        </div>
        <a className="pw-button quiet" href="mailto:info@pinnaa.com">
          info@pinnaa.com ↗
        </a>
      </section>
    </div>
  );
}
