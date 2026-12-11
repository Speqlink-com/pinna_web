"use client";
import { useState } from "react";
import {
  ClipboardList,
  Pill,
  Heart,
  Baby,
  Users,
  Plus,
  LockKeyhole,
} from "lucide-react";
import { PersonalWorkspace } from "./personal-workspace";
import { ChildProfilePanel } from "./health-record-tools";
import { PrivateRecordPanel } from "./private-record-panel";
import { PrescriptionWorkspace } from "./prescription-workspace";
const sections = [
  {
    id: "records",
    label: "Personal medical records",
    detail: "History, reports & documents",
    Icon: ClipboardList,
  },
  {
    id: "medications",
    label: "Medication & supplements",
    detail: "Owner-entered records & reminders",
    Icon: Pill,
  },
  {
    id: "cycle",
    label: "Menstrual & reproductive health",
    detail: "Private observations & calendar",
    Icon: Heart,
  },
  {
    id: "pregnancy",
    label: "Pregnancy & ANC",
    detail: "Records, learning & follow-up",
    Icon: Baby,
  },
  {
    id: "family",
    label: "Partner & family care",
    detail: "Consent & guardian profiles",
    Icon: Users,
  },
  {
    id: "children",
    label: "Add child profile",
    detail: "Guardian-private child records",
    Icon: Baby,
  },
];
export function RecordsWorkspace({
  business = false,
  preview = false,
  user,
}: {
  business?: boolean;
  preview?: boolean;
  user?: { id: string };
}) {
  const [tab, setTab] = useState("records");
  const [dirty, setDirty] = useState(false);
  const [rxDirty, setRxDirty] = useState(false),
    [rxOpen, setRxOpen] = useState(false);
  const current = sections.find((s) => s.id === tab)!;
  return (
    <section className="records-design-workspace pw-support-page">
      <header>
        <span className="pw-eyebrow">YOUR PERSONAL WORKSPACE</span>
        <h1>Health records</h1>
        <p>
          Your personal information stays separate from business operations and
          staff access.
        </p>
      </header>
      <nav className="pw-record-tabs" aria-label="Health record sections">
        {sections.map(({ id, label, detail, Icon }) => (
          <button
            key={id}
            aria-pressed={tab === id}
            onClick={() => {
              if (id === tab) return;
              if (
                !(dirty || rxDirty) ||
                window.confirm("Discard unsaved private-record changes?")
              ) {
                setTab(id);
                setDirty(false);
                setRxDirty(false);
                setRxOpen(false);
              }
            }}
          >
            <Icon size={20} />
            <span>
              <strong>{label}</strong>
              <small>{detail}</small>
            </span>
          </button>
        ))}
      </nav>
      {!preview ? (
        <>
          {tab === "children" ? (
            <ChildProfilePanel onDirty={setDirty} />
          ) : (
            <PrivateRecordPanel
              key={tab}
              section={tab === "records" ? "medical" : tab}
              userId={user?.id}
              onDirty={setDirty}
            />
          )}
          {tab === "records" && (
            <details className="pw-panel">
              <summary>Private documents & service history</summary>
              <PersonalWorkspace view="records" business={business} />
            </details>
          )}
          {tab === "records" && user?.id && (
            <details
              className="pw-panel"
              onToggle={(e) => {
                if (
                  !e.currentTarget.open &&
                  rxDirty &&
                  !window.confirm(
                    "Discard unsaved prescription inquiry changes?",
                  )
                ) {
                  e.currentTarget.open = true;
                  return;
                }
                setRxOpen(e.currentTarget.open);
                if (!e.currentTarget.open) setRxDirty(false);
              }}
            >
              <summary>My prescription inquiries</summary>
              {rxOpen && (
                <PrescriptionWorkspace userId={user.id} onDirty={setRxDirty} />
              )}
            </details>
          )}
        </>
      ) : tab === "records" ? (
        preview ? (
          <section className="pw-panel">
            <h2>Personal medical records</h2>
            <p>
              Your existing service history and privately stored documents
              appear here. Structured history, tests and vaccinations are being
              prepared.
            </p>
            <div className="pw-kind-tabs">
              <button>Service history</button>
              <button>Private documents</button>
              <button disabled>Structured records · Next phase</button>
            </div>
            <div className="pw-empty">
              <LockKeyhole size={30} />
              <h3>Your private record space</h3>
              <p>
                Design preview. No medical information is shown or collected.
              </p>
            </div>
          </section>
        ) : (
          <PersonalWorkspace view="records" business={business} />
        )
      ) : (
        <section className="pw-panel">
          <header className="pw-panel-heading">
            <div>
              <span className="pw-eyebrow">PRIVATE RECORDS</span>
              <h2>{current.label}</h2>
              <p>{current.detail}</p>
            </div>
            <span className="pw-tag pending">Not connected yet</span>
          </header>
          <p className="pw-inline-note">
            This section previews the layout only. Record creation, sharing and
            reminders for this module are not enabled. No personal or medical
            details are collected here.
          </p>
          <fieldset disabled className="pw-record-form">
            {tab === "medications" ? (
              <>
                <div className="pw-field-grid">
                  <label>
                    Medicine or supplement name
                    <input placeholder="As recorded by you or your clinician" />
                  </label>
                  <label>
                    Record date
                    <input type="date" />
                  </label>
                </div>
                <label>
                  Recorded instructions
                  <textarea
                    rows={3}
                    placeholder="Copy instructions without changing them"
                  />
                </label>
                <div className="pw-field-grid">
                  <label>
                    Start date
                    <input type="date" />
                  </label>
                  <label>
                    End date · optional
                    <input type="date" />
                  </label>
                </div>
                <label className="pw-check">
                  <input type="checkbox" />
                  Create a recording reminder
                </label>
              </>
            ) : tab === "cycle" ? (
              <>
                <div className="pw-field-grid">
                  <label>
                    Observation date
                    <input type="date" />
                  </label>
                  <label>
                    Observation type
                    <select>
                      <option>Recorded period start</option>
                      <option>General observation</option>
                      <option>Private note</option>
                    </select>
                  </label>
                </div>
                <label>
                  Private note
                  <textarea rows={3} />
                </label>
                <p>
                  No fertility, pregnancy or contraception predictions are
                  presented in this layout.
                </p>
              </>
            ) : tab === "pregnancy" ? (
              <>
                <div className="pw-field-grid">
                  <label>
                    Record date
                    <input type="date" />
                  </label>
                  <label>
                    Visit or observation
                    <select>
                      <option>ANC visit record</option>
                      <option>Test or result reference</option>
                      <option>Learning note</option>
                    </select>
                  </label>
                </div>
                <label>
                  Owner-entered note
                  <textarea rows={3} />
                </label>
                <label>
                  Next appointment, if agreed with your clinician
                  <input type="date" />
                </label>
              </>
            ) : (
              <>
                <div className="pw-field-grid">
                  <label>
                    Profile type
                    <select>
                      <option>Guardian child profile</option>
                      <option>Consenting adult connection</option>
                    </select>
                  </label>
                  <label>
                    Relationship
                    <input placeholder="Relationship to the record owner" />
                  </label>
                </div>
                <label>
                  Consent & access scope
                  <textarea
                    rows={3}
                    placeholder="Access is granted by the record owner through a separate consent workflow"
                  />
                </label>
              </>
            )}
            <button className="pw-button primary">
              <Plus size={16} />
              {tab === "family" ? "Add profile" : "Add record"}
            </button>
          </fieldset>
          <div className="pw-empty">
            <current.Icon size={30} />
            <h3>No connected records in this section</h3>
            <p>
              Storage, consent, correction history and sharing must be connected
              before this module can accept records.
            </p>
          </div>
        </section>
      )}
    </section>
  );
}
