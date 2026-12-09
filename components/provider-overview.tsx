"use client";
import { categoryLabel } from "@/lib/service-categories";
import Link from "next/link";
import {
  Building2,
  Check,
  FileCheck2,
  MessageCircle,
  Package,
  Plus,
  ArrowUpRight,
  ShieldCheck,
  SlidersHorizontal,
  Ambulance,
  MapPin,
} from "lucide-react";
import type { DashboardData, Portfolio, User } from "@/lib/types";
import { BusinessAvailability } from "./business-availability";
import { WorkspaceActivity } from "./workspace-activity";
const states: Record<Portfolio["status"], string> = {
  DRAFT: "Draft",
  SUBMITTED: "In review",
  ADMIN_RECOMMENDED: "In review",
  APPROVED: "Published",
  CHANGES_REQUESTED: "Action needed",
};
export function ProviderOverview({
  user,
  data,
  preview = false,
}: {
  user: User;
  data: DashboardData;
  preview?: boolean;
}) {
  const businessHref = preview
      ? "/preview/business?section=portfolios"
      : "/dashboard/portfolios",
    createHref = preview ? businessHref : `${businessHref}?create=1`,
    messageHref = preview
      ? "/preview/business?section=messages"
      : "/dashboard/messages";
  const published = data.portfolios.filter(
      (p) => p.publicly_visible ?? p.status === "APPROVED",
    ),
    reviewing = data.portfolios.filter((p) =>
      ["SUBMITTED", "ADMIN_RECOMMENDED"].includes(p.status),
    ),
    drafts = data.portfolios.filter((p) =>
      ["DRAFT", "CHANGES_REQUESTED"].includes(p.status),
    );
  const metrics = [
    {
      label: "Business locations",
      value: data.portfolios.length,
      detail: "Across your service categories",
      Icon: Building2,
    },
    {
      label: "Published",
      value: published.length,
      detail: "Visible to customers",
      Icon: ShieldCheck,
    },
    {
      label: "In review",
      value: reviewing.length,
      detail: "Awaiting Admin approval",
      Icon: FileCheck2,
    },
    {
      label: "Conversations",
      value: data.conversations.length,
      detail: "Customer and business connections",
      Icon: MessageCircle,
    },
  ];
  const detail = (p: Portfolio, tab?: string) =>
    preview
      ? `${businessHref}&portfolio=${encodeURIComponent(p.id)}${tab ? `&workspaceTab=${tab}` : ""}`
      : `${businessHref}?portfolio=${encodeURIComponent(p.id)}${tab ? `&tab=${tab}` : ""}`;
  return (
    <div className="provider-overview provider-desktop-overview">
      <header className="provider-page-heading">
        <div>
          <span className="desk-eyebrow">BUSINESS WORKSPACE</span>
          <h1>
            Overview<span>.</span>
          </h1>
          <p>
            {user.name.split(" ")[0]}, manage your locations, services and
            customer connections from one place.
          </p>
        </div>
        <Link className="desk-button filled" href={createHref}>
          <Plus size={17} /> Register a business
        </Link>
      </header>
      <section
        className="provider-metric-grid"
        aria-label="Business overview metrics"
      >
        {metrics.map(({ label, value, detail, Icon }) => (
          <article className="provider-metric" key={label}>
            <div>
              <span className="provider-metric-label">{label}</span>
              <Icon size={19} />
            </div>
            <strong>{value.toLocaleString()}</strong>
            <p>{detail}</p>
          </article>
        ))}
      </section>
      <div className="provider-command-grid">
        <section className="provider-section provider-businesses">
          <header className="provider-section-heading">
            <div>
              <h2>Your businesses</h2>
              <p>
                Each location has its own registration and service controls.
              </p>
            </div>
            <Link href={businessHref}>
              View all <ArrowUpRight size={14} />
            </Link>
          </header>
          <div
            className="provider-panel-scroll"
            tabIndex={0}
            aria-label="Scroll your businesses"
          >
            {data.portfolios.length ? (
              data.portfolios.map((p) => (
                <article className="provider-business-row" key={p.id}>
                  <span className="provider-business-icon">
                    {p.category === "Ambulance service" ? (
                      <Ambulance size={23} />
                    ) : (
                      <Building2 size={23} />
                    )}
                  </span>
                  <div className="provider-business-summary">
                    <Link href={detail(p)}>{p.name}</Link>
                    <span>{categoryLabel(p.category)}</span>
                    <p>
                      <MapPin size={13} />
                      {p.county || "Location not set"}
                    </p>
                    <div className="provider-business-tools">
                      <Link href={detail(p, "services")}>
                        Services & prices
                      </Link>
                      <Link href={detail(p, "operations")}>Availability</Link>
                      {p.category === "Ambulance service" && (
                        <Link href={detail(p, "vehicles")}>
                          Vehicles & approval
                        </Link>
                      )}
                    </div>
                  </div>
                  <div className="provider-business-meta">
                    <span
                      className={`provider-state ${p.status.toLowerCase()}`}
                    >
                      {p.status === "APPROVED" && <Check size={11} />}{" "}
                      {states[p.status]}
                    </span>
                    <span>{p.services.length} offerings</span>
                  </div>
                  <Link
                    className="provider-manage-link"
                    aria-label={`Manage ${p.name}`}
                    href={detail(p, "services")}
                  >
                    <ArrowUpRight size={18} />
                  </Link>
                </article>
              ))
            ) : (
              <div className="provider-first-business">
                <Building2 size={33} />
                <h3>Register your first business</h3>
                <p>
                  Choose the service you offer, add the location and submit the
                  required registration details. Add products, prices and hours
                  when you’re ready.
                </p>
                <Link className="desk-button filled" href={createHref}>
                  <Plus size={17} /> Register your first business
                </Link>
              </div>
            )}
            {!preview && published.length > 0 && (
              <BusinessAvailability portfolios={published} />
            )}
          </div>
          <footer className="provider-section-footer">
            <ShieldCheck size={15} />
            <p>
              Only approved businesses are published. Service-specific tools
              appear when relevant to your business.
            </p>
          </footer>
        </section>
        <aside className="provider-section provider-action-panel">
          <header className="provider-section-heading">
            <div>
              <h2>Actions & updates</h2>
              <p>What needs your attention.</p>
            </div>
          </header>
          <div
            className="provider-panel-scroll"
            tabIndex={0}
            aria-label="Scroll business actions"
          >
            <Link
              className="provider-task"
              href={drafts.length ? detail(drafts[0], "documents") : createHref}
            >
              <span>
                <FileCheck2 size={19} />
              </span>
              <div>
                <strong>
                  {drafts.length
                    ? `${drafts.length} registration${drafts.length === 1 ? "" : "s"} to complete`
                    : "Register another business"}
                </strong>
                <p>
                  {drafts.length
                    ? "Review requested changes and complete verification."
                    : "Add a new service category or location when you need it."}
                </p>
              </div>
            </Link>
            <Link
              className="provider-task"
              href={
                published.length
                  ? detail(published[0], "operations")
                  : businessHref
              }
            >
              <span>
                <SlidersHorizontal size={19} />
              </span>
              <div>
                <strong>Keep availability up to date</strong>
                <p>
                  Update hours and accepting-customer status for each published
                  location.
                </p>
              </div>
            </Link>
            <Link className="provider-task" href={businessHref}>
              <span>
                <Package size={19} />
              </span>
              <div>
                <strong>Services, products & prices</strong>
                <p>
                  List what you offer, your charges and accepted insurance.
                  Stock is separate from registration.
                </p>
              </div>
            </Link>
            {data.serviceAccess?.ambulanceOperations && (
              <Link className="provider-task" href="/dashboard/ambulances">
                <span>
                  <Ambulance size={19} />
                </span>
                <div>
                  <strong>Open ambulance desk</strong>
                  <p>Approved vehicles and incoming requests.</p>
                </div>
              </Link>
            )}
            {!preview && <WorkspaceActivity compact />}
          </div>
        </aside>
        <section className="provider-section provider-connections-panel">
          <header className="provider-section-heading">
            <div>
              <h2>Conversations</h2>
              <p>Continue a customer or business enquiry.</p>
            </div>
            <Link href={messageHref}>All messages</Link>
          </header>
          <div
            className="provider-panel-scroll"
            tabIndex={0}
            aria-label="Scroll conversations"
          >
            {data.conversations.length ? (
              data.conversations.map((c) => (
                <Link
                  className="provider-conversation"
                  key={c.id}
                  href={
                    preview
                      ? messageHref
                      : `${messageHref}?conversation=${encodeURIComponent(c.id)}`
                  }
                >
                  <span className="provider-person-avatar">
                    {(c.customer_id === user.id
                      ? c.provider_name
                      : c.customer_name
                    ).slice(0, 1)}
                  </span>
                  <div>
                    <strong>
                      {c.customer_id === user.id
                        ? c.provider_name
                        : c.customer_name}
                      <span>{c.provider_name}</span>
                    </strong>
                    <p>{c.last_message || "Open this connection to reply."}</p>
                  </div>
                  <MessageCircle size={17} />
                </Link>
              ))
            ) : (
              <div className="provider-empty-conversation">
                <MessageCircle size={27} />
                <h3>No conversations yet</h3>
                <p>
                  Customer enquiries will appear here once you start connecting.
                </p>
                <Link
                  className="text-link"
                  href={preview ? businessHref : "/dashboard/discover"}
                >
                  Explore the B2B marketplace <ArrowUpRight size={14} />
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
