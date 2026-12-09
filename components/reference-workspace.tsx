"use client";

import Link from "next/link";
import {
  Building2,
  FileSearch,
  History,
  MapPinned,
  Pill,
  ShieldCheck,
  BarChart3,
} from "lucide-react";
import type { User } from "@/lib/types";
import { PendingWorkflow, PreviewModule } from "./provider-workbench";
import { OversightWorkspace } from "./oversight-workspace";
import { BillingWorkspace } from "./billing-workspace";
import {
  PrescriptionWorkspace,
  PrescriptionReviewAccess,
} from "./prescription-workspace";

const previewSections: Record<
  string,
  { title: string; description: string; columns: string[] }
> = {
  billing: { title:"Plans, invoices & payments", description:"Configured plans and independently verified payment references.", columns:["Invoice","Plan","Amount","Payment state","Period"] },
  "prescription-review": { title:"Pharmacy reviewer access",description:"Independent, time-limited review authority linked to current professional credentials.",columns:["Pharmacy","Professional","Credential","Review expiry","Current access"] },
  insurance: {
    title: "Insurance catalogue",
    description:
      "Manage referenced insurers and plans without automatically declaring provider acceptance.",
    columns: ["Insurer", "Plan / network", "Reference status", "Updated"],
  },
  ambulances: {
    title: "Fleet review",
    description:
      "Review registered vehicles independently of business approval and current operating availability.",
    columns: ["Vehicle", "Operator", "Evidence", "Review status", "Decision"],
  },
  clients: {
    title: "Account access",
    description:
      "Review business account access separately from portfolio publication decisions.",
    columns: ["Account", "Role", "Access status", "MFA", "Updated"],
  },
  inventory: {
    title: "Inventory & sales",
    description:
      "Receive stock, track lots and expiry, record sales and inspect stock movements.",
    columns: [
      "Product",
      "Batch",
      "Expiry",
      "Quantity",
      "Unit cost",
      "Movement",
    ],
  },
  locations: {
    title: "Operating desk",
    description:
      "Select a permitted business location to confirm availability and operating hours.",
    columns: [
      "Business",
      "Current status",
      "Confirmed at",
      "Hours",
      "Offerings",
    ],
  },
  staff: {
    title: "Team & access",
    description:
      "Location-scoped staff invitations and Operations, Messages or Requests permissions.",
    columns: ["Member", "Location", "Scopes", "Invitation", "Access status"],
  },
  requests: {
    title: "Requests & appointments",
    description:
      "Follow requests from acceptance through appointment, progress and customer closure.",
    columns: [
      "Reference",
      "Provider",
      "Service",
      "Status",
      "Appointment",
      "Updated",
    ],
  },
  updates: {
    title: "Updates & notifications",
    description:
      "Read service updates and open their related request, message or review.",
    columns: ["Received", "Update", "Related item", "Read status"],
  },
  reminders: {
    title: "Reminders",
    description: "Keep personal reminders and agreed follow-ups together.",
    columns: ["Reminder", "Due · EAT", "Status", "Related service"],
  },
  bookmarks: {
    title: "Saved services",
    description: "Return to providers and offerings you have bookmarked.",
    columns: ["Provider", "Offering", "Listed price", "Location", "Saved at"],
  },
};

const oversight = {
  intelligence: {
    title: "Intelligence review",
    Icon: FileSearch,
    description:
      "Review reported observations, record a reasoned assessment and keep an accountable decision history.",
    steps: [
      "Receive observation",
      "Assign reviewer",
      "Assess evidence",
      "Record decision",
    ],
    columns: [
      "Reference",
      "Category",
      "Area",
      "Review status",
      "Reviewer",
      "Updated",
    ],
    note: "Concern intake and intelligence review are not connected yet. No reports or patient details are available in this layout.",
  },
  surveillance: {
    title: "Surveillance & coverage",
    Icon: MapPinned,
    description:
      "A scoped view of reviewed observations by category, area and time period.",
    steps: [
      "Choose scope",
      "Review definitions",
      "Compare periods",
      "Follow up",
    ],
    columns: [
      "County",
      "Category",
      "Period",
      "Reviewed observations",
      "Definition",
      "Freshness",
    ],
    note: "No surveillance dataset is connected. Empty cells do not mean zero cases, and no public-health estimates or disease claims are generated.",
  },
  reports: {
    title: "Platform reports",
    Icon: BarChart3,
    description:
      "Understand service coverage and request progress using defined, dated measures.",
    steps: [
      "Select period",
      "Confirm scope",
      "Review measures",
      "Request export",
    ],
    columns: [
      "Measure",
      "Definition",
      "Period",
      "Scope",
      "Value",
      "Generated at",
    ],
    note: "Dated aggregate reporting and audited exports are not connected yet. No activity, revenue or clinical outcomes are invented.",
  },
  audit: {
    title: "Platform audit trail",
    Icon: History,
    description:
      "A Super Admin workspace for accountable events with actors, entity references, timestamps and recorded reasons.",
    steps: [
      "Choose entity",
      "Filter events",
      "Inspect detail",
      "Request export",
    ],
    columns: [
      "Time · EAT",
      "Actor",
      "Action",
      "Entity",
      "Reference",
      "Recorded reason",
    ],
    note: "A platform-wide event query and audited export are not connected yet. Existing business review and operational histories remain separate; this screen is not a complete audit log.",
  },
  entities: {
    title: "Organizations & branches",
    Icon: Building2,
    description:
      "Separate organization identity, ownership, independent businesses and branch locations.",
    steps: [
      "Organization",
      "Verified owner",
      "Business locations",
      "Review lineage",
    ],
    columns: [
      "Organization",
      "Owner",
      "Business category",
      "Branches",
      "Verification",
      "Updated",
    ],
    note: "Organization hierarchy and branch ownership models are not connected yet. Independent portfolios are not automatically merged or treated as branches.",
  },
};

export function ReferenceWorkspace({
  user,
  section,
  preview = false,
}: {
  user: User;
  section: string;
  preview?: boolean;
}) {
  const admin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
  if (section === "prescription-review" && admin && !preview)
    return <PrescriptionReviewAccess />;
  if (section === "prescriptions" && user.role === "USER" && !preview)
    return <PrescriptionWorkspace userId={user.id} />;
  if (section === "billing" && admin && !preview)
    return <BillingWorkspace user={user} />;
  if (
    preview &&
    previewSections[section] &&
    (!["inventory", "locations", "staff"].includes(section) ||
      user.role === "BUSINESS") &&
    (!["insurance", "ambulances", "clients", "billing", "prescription-review"].includes(section) || admin)
  )
    return (
      <section className="pw-support-page">
        <header>
          <span className="pw-eyebrow">WORKSPACE PREVIEW</span>
          <h1>{previewSections[section].title}</h1>
          <p>
            No live records are loaded in this design preview. The existing
            signed-in module is unchanged.
          </p>
        </header>
        <PreviewModule {...previewSections[section]} />
      </section>
    );
  if (section === "prescriptions") {
    if (user.role !== "USER") return null;
    return (
      <section className="pw-support-page">
        <header>
          <span className="pw-eyebrow">YOUR PERSONAL WORKSPACE</span>
          <h1>Prescription inquiries</h1>
          <p>
            Choose a pharmacy and follow its review of your original
            prescription.
          </p>
        </header>
        <div className="pw-profile-grid">
          <section className="pw-panel">
            <Pill size={28} />
            <h2>Send to a pharmacy</h2>
            <p className="pw-inline-note">
              Prescription intake is not connected yet. File selection, sharing
              and submission are unavailable.
            </p>
            <fieldset disabled className="pw-record-form">
              <label>
                Selected pharmacy
                <select>
                  <option>Choose an approved pharmacy</option>
                </select>
              </label>
              <label>
                Original prescription
                <input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg"
                />
              </label>
              <label className="pw-check">
                <input type="checkbox" />
                Authorize sharing with this pharmacy after the required file
                checks.
              </label>
              <button className="pw-button primary">
                Send prescription inquiry
              </button>
            </fieldset>
            <Link
              className="pw-inline-link"
              href={
                preview ? "/preview/customer?section=overview" : "/dashboard"
              }
            >
              Open the service directory →
            </Link>
          </section>
          <PendingWorkflow
            title="Inquiry status"
            subtitle="YOUR INQUIRIES"
            Icon={FileSearch}
            description="Keep track of original files, review status and pharmacy responses."
            steps={["File check", "Pharmacy review", "Quote", "Follow-up"]}
            columns={[
              "Reference",
              "Pharmacy",
              "File status",
              "Inquiry",
              "Response",
            ]}
            note="No prescription inquiries are connected. General service enquiries remain available through the existing directory and Messages."
          />
        </div>
      </section>
    );
  }
  const config = oversight[section as keyof typeof oversight];
  if (
    !config ||
    !admin ||
    (["audit", "entities"].includes(section) && user.role !== "SUPER_ADMIN")
  )
    return null;
  if (!preview) return <OversightWorkspace user={user} section={section} />;
  return (
    <section className="pw-support-page">
      <header className="pw-help-banner">
        <config.Icon size={30} />
        <div>
          <span className="pw-eyebrow">OVERSIGHT & INSIGHTS</span>
          <h1>{config.title}</h1>
          <p>{config.description}</p>
        </div>
      </header>
      <section className="pw-panel">
        <header className="pw-panel-heading">
          <div>
            <h2>Scope & filters</h2>
            <p>
              Controls will become available with the connected review or
              reporting service.
            </p>
          </div>
          <span className="pw-tag pending">Not connected yet</span>
        </header>
        <fieldset disabled className="pw-record-form">
          <div className="pw-field-grid">
            <label>
              From
              <input type="date" />
            </label>
            <label>
              To
              <input type="date" />
            </label>
            <label>
              {section === "audit"
                ? "Actor or entity reference"
                : "County or organization"}
              <input />
            </label>
            <label>
              {section === "audit" ? "Action" : "Category"}
              <select>
                <option>All</option>
                {(section === "audit"
                  ? ["Business review", "Account security", "Access changes"]
                  : ["Human health", "Livestock health", "Crop health"]
                ).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          <button className="pw-button quiet">Apply scope</button>
        </fieldset>
      </section>
      <PendingWorkflow
        {...config}
        subtitle={
          section === "audit" || section === "entities"
            ? "SUPER ADMIN"
            : "ADMIN REVIEW"
        }
      />
      <section className="pw-panel pw-inline-actions">
        <ShieldCheck size={25} />
        <p>
          Business approval and Community moderation remain available in their
          existing review queues. These controls do not grant access to private
          customer conversations or health records.
        </p>
        <Link
          className="pw-button quiet"
          href={
            preview
              ? "/preview/admin?section=applications"
              : "/dashboard/applications"
          }
        >
          Open registrations →
        </Link>
      </section>
    </section>
  );
}
