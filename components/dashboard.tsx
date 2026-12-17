"use client";
import { ProviderWorkbench } from "./provider-workbench";
import { ProviderGuide } from "./provider-guide";
import { RecordsWorkspace } from "./records-workspace";
import { OtherServices } from "./other-services";
import { ReferenceWorkspace } from "./reference-workspace";
import { OwnershipRequests } from "./provider-management";
import { useSearchParams } from "next/navigation";
import { categoryLabel } from "@/lib/service-categories";
import { CommunityWorkspace } from "./community-workspace";
import { CoordinationWorkspace } from "./coordination-workspace";
import { Discovery } from "./discovery-workspace";
import { AmbulanceRoute } from "./business-service-gate";
import { ProviderTeam } from "./provider-team";
import { WorkspaceActivity } from "./workspace-activity";
import { ServiceRequests } from "./service-requests";
import { InsuranceAdmin } from "./insurance-controls";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  LayoutGrid,
  Search,
  Bookmark,
  MessagesSquare,
  Building2,
  SlidersHorizontal,
  Plus,
  HeartPulse,
  Pill,
  ShieldCheck,
  Clock,
  Users,
  FileCheck2,
  X,
  LoaderCircle,
  Stethoscope,
  FlaskConical,
  Truck,
  Leaf,
  CheckCircle2,
  AlertCircle,
  Mail,
  CircleHelp,
  History,
  MapPin,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ProviderOverview } from "./provider-overview";
import { AdminOverview } from "./admin-overview";
import { PremiumIcon } from "./premium-icon";
import { WorkspaceInbox } from "./workspace-inbox";
import { ClientWorkspace } from "./client-workspace";
import { IdentityAdmin } from "./identity-admin";
import { IdentitySecurity } from "./identity-security";
import { SessionConfirmation } from "./session-confirmation";
import { Brand } from "./brand";
import { PersonalWorkspace } from "./personal-workspace";
import { InventoryWorkspace } from "./inventory-workspace";
import { api } from "@/lib/api";
import { Messages } from "./messages";
import {
  portfolioTypes,
  type User,
  type Portfolio,
  type DashboardData,
} from "@/lib/types";
import { previewData } from "@/lib/preview";
const categoryIcon = (category: string): LucideIcon =>
  category.includes("chemist")
    ? Pill
    : category.includes("Ambulance")
      ? Truck
      : category.includes("Agrovet") || category.includes("Veterinary")
        ? Leaf
        : category.includes("Laboratory")
          ? FlaskConical
          : Stethoscope;
const statusLabels: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Awaiting review",
  ADMIN_RECOMMENDED: "Awaiting final approval",
  APPROVED: "Published",
  CHANGES_REQUESTED: "Changes requested",
};
function Status({ status }: { status: string }) {
  return (
    <span className={`status-badge status-${status.toLowerCase()}`}>
      <span />
      {statusLabels[status] ?? status}
    </span>
  );
}
function Empty({
  icon: Icon = Building2,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={26} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function Dashboard({
  user,
  section = "overview",
  preview = false,
}: {
  user: User;
  section?: string;
  preview?: boolean;
}) {
  const workspaceParams = useSearchParams();
  const editingBusiness =
    workspaceParams.get("editor") === "1" ||
    workspaceParams.get("create") === "1";
  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN",
    isBusiness = user.role === "BUSINESS";
  const [data, setData] = useState<DashboardData>(() =>
      preview
        ? previewData(user.role)
        : { portfolios: [], conversations: [], admins: [], stats: [] },
    ),
    [loading, setLoading] = useState(!preview),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [menu, setMenu] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [creating, setCreating] = useState(false),
    [selected, setSelected] = useState<Portfolio | null>(null),
    [busy, setBusy] = useState(false);
  const base = preview
    ? `/preview/${isAdmin ? "admin" : isBusiness ? "business" : "customer"}`
    : "/dashboard";
  const href = (value: string) =>
    preview
      ? `${base}?section=${value}`
      : `${base}/${value === "overview" ? "" : value}`;
  const refresh = async () => {
    if (preview) return;
    setLoading(true);
    setError("");
    try {
      setData(await api<DashboardData>("dashboard"));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load your workspace.",
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    let active = true;
    if (!preview)
      api<DashboardData>("dashboard")
        .then((result) => {
          if (active) setData(result);
        })
        .catch((e) => {
          if (active)
            setError(
              e instanceof Error ? e.message : "Unable to load your workspace.",
            );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    return () => {
      active = false;
    };
  }, [preview]);
  useEffect(() => {
    if (preview) return;
    const timer = setInterval(
      () => {
        if (document.visibilityState === "hidden") return;
        api<DashboardData>("dashboard")
          .then(setData)
          .catch(() => {});
      },
      section === "messages" ? 10000 : 30000,
    );
    return () => clearInterval(timer);
  }, [preview, section, isBusiness]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 6500);
    return () => clearTimeout(timer);
  }, [toast]);
  const discoveryScreen =
    (!isAdmin &&
      !isBusiness &&
      ["overview", "discover", "saved"].includes(section)) ||
    (isBusiness && section === "discover");
  const navigation = isAdmin
    ? [
        { key: "community", label: "Community review", icon: Users },
        { key: "overview", label: "Overview", icon: LayoutGrid },
        { key: "applications", label: "Registrations", icon: FileCheck2 },
        { key: "clients", label: "Account access", icon: ShieldCheck },
        { key: "insurance", label: "Insurance catalogue", icon: ShieldCheck },
        { key: "ambulances", label: "Fleet review", icon: Truck },
        { key: "intelligence", label: "Report center", icon: FileCheck2 },
        { key: "surveillance", label: "Surveillance", icon: MapPin },
        { key: "reports", label: "Platform reports", icon: LayoutGrid },
        { key: "billing", label: "Billing review", icon: Building2 },
        {
          key: "prescription-review",
          label: "Pharmacy reviewers",
          icon: ShieldCheck,
        },
        { key: "concerns", label: "Submit a report", icon: AlertCircle },
        ...(user.role === "SUPER_ADMIN"
          ? [
              { key: "entities", label: "Organizations", icon: Building2 },
              { key: "audit", label: "Audit trail", icon: History },
              { key: "team", label: "Admin team", icon: Users },
            ]
          : []),
      ]
    : isBusiness
      ? [
          { key: "overview", label: "Overview", icon: LayoutGrid },
          {
            key: "portfolios",
            label: "My Product & Services",
            icon: Building2,
          },
          {
            key: "locations",
            label: "Operating desk",
            icon: SlidersHorizontal,
          },
          {
            key: "requests",
            label: "Requests & appointments",
            icon: FileCheck2,
          },
          { key: "messages", label: "Messages", icon: MessagesSquare },
          { key: "network", label: "Network & referrals", icon: Users },
          ...(data.serviceAccess?.inventory
            ? [{ key: "inventory", label: "Inventory", icon: Building2 }]
            : []),
          ...(data.serviceAccess?.ambulanceOperations
            ? [{ key: "ambulances", label: "Ambulance desk", icon: Truck }]
            : []),
          { key: "staff", label: "Team & access", icon: Users },
          ...(data.portfolios.some((p) => p.category === "Pharmacy / chemist")
            ? [
                {
                  key: "prescriptions",
                  label: "Prescription inbox",
                  icon: FileCheck2,
                },
              ]
            : []),
          ...(data.portfolios.some((p) => p.category === "Hospital / clinic")
            ? [{ key: "incoming", label: "Incoming ambulances", icon: Truck }]
            : []),
          { key: "performance", label: "Performance", icon: LayoutGrid },
          { key: "billing", label: "Plan & billing", icon: Building2 },
          { key: "discover", label: "B2B marketplace", icon: Search },
          { key: "updates", label: "Updates", icon: Clock },
          { key: "reminders", label: "Reminders", icon: Clock },
          { key: "bookmarks", label: "Saved services", icon: Bookmark },
          { key: "concerns", label: "Report center", icon: AlertCircle },
          { key: "preferences", label: "Preferences", icon: SlidersHorizontal },
        ]
      : [
          { key: "overview", label: "Discover", icon: Search },
          { key: "saved", label: "Saved providers", icon: Bookmark },
          { key: "bookmarks", label: "Saved services", icon: Bookmark },
          { key: "reminders", label: "Reminders", icon: Clock },
          {
            key: "requests",
            label: "Requests & appointments",
            icon: FileCheck2,
          },
          { key: "updates", label: "Updates", icon: Clock },
          { key: "messages", label: "Messages", icon: MessagesSquare },
          { key: "referrals", label: "My referrals", icon: Users },
          { key: "prescriptions", label: "Prescriptions", icon: FileCheck2 },
          { key: "concerns", label: "Report center", icon: AlertCircle },
        ];
  if (!isAdmin) {
    const serviceIndex = navigation.findIndex(
      (item) => item.key === (isBusiness ? "portfolios" : "overview"),
    );
    navigation.splice(
      serviceIndex + 1,
      0,
      { key: "community", label: "Community", icon: Users },
      { key: "other-services", label: "Other services", icon: LayoutGrid },
      { key: "records", label: "Medical records", icon: FileCheck2 },
    );
  }
  const titles: Record<string, string> = {
    "provider-help": "Provider guide",
    prescriptions: isBusiness ? "Prescription inbox" : "Prescriptions",
    "prescription-review": "Pharmacy reviewer access",
    intelligence: "Report center",
    surveillance: "Surveillance",
    reports: "Platform reports",
    entities: "Organizations",
    audit: "Audit trail",
    incoming: "Incoming ambulances",
    performance: "Performance",
    billing: "Plan & billing",
    concerns: "Report center",
    "other-services": "Other services",
    preferences: "Preferences",
    community: "Community",
    network: "Network & referrals",
    referrals: "My referrals",
    overview: isAdmin
      ? "Platform overview"
      : isBusiness
        ? "Business overview"
        : "Discover care",
    portfolios: isBusiness ? "My businesses" : "My portfolios",
    applications: "Business registrations",
    clients: "Business accounts",
    team: "Admin team",
    saved: "Saved providers",
    messages: "Messages",
    settings: "Account settings",
    locations: "Operating desk",
    staff: "Business team",
    requests: "Requests & appointments",
    updates: "Updates",
    insurance: "Insurance catalogue",
    discover: "B2B marketplace",
    inventory: "Inventory",
    records: "Medical records",
    reminders: "Reminders",
    bookmarks: "Saved services",
    ambulances: "Ambulances",
  };
  const notify = (message: string) => setToast(message);
  async function logout() {
    setBusy(true);
    try {
      if (!preview) {
        try {
          const registration =
            "serviceWorker" in navigator
              ? await navigator.serviceWorker.getRegistration("/")
              : undefined;
          const subscription =
            await registration?.pushManager.getSubscription();
          if (subscription) {
            await api("push/subscriptions/revoke", {
              endpoint: subscription.endpoint,
            });
            await subscription.unsubscribe();
          }
        } catch {
          /* Signing out must remain available if browser push is offline. */
        }
        await api("auth/logout", {});
      }
      window.location.assign("/sign-in");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign out failed. Try again.");
      setBusy(false);
    }
  }
  return (
    <div
      className={`workspace pinnaa-workspace workspace-${user.role.toLowerCase()} ${discoveryScreen ? "workspace-discovery" : ""} ${isBusiness && section === "overview" ? "workspace-business-overview" : ""} ${collapsed ? "provider-collapsed" : ""}`}
    >
      <SessionConfirmation user={user} />
      <a className="skip-link" href="#workspace-main">
        Skip to content
      </a>
      <aside className={`sidebar ${menu ? "sidebar-open" : ""}`}>
        <div className="sidebar-logo">
          <Brand light />
          <button
            className="icon-button mobile-close"
            aria-label="Close navigation"
            onClick={() => setMenu(false)}
          >
            <X size={20} />
          </button>
        </div>
        <div className="workspace-type">
          <span className="workspace-type-icon">
            {isAdmin ? (
              <ShieldCheck size={19} />
            ) : isBusiness ? (
              <PremiumIcon name="business" size={28} />
            ) : (
              <HeartPulse size={19} />
            )}
          </span>
          <div>
            <strong>
              {isAdmin
                ? "pinnaa Administration"
                : isBusiness
                  ? "Provider workspace"
                  : "Personal workspace"}
            </strong>
            <span>
              {isAdmin
                ? user.role === "SUPER_ADMIN"
                  ? "Super Admin"
                  : "Administrator"
                : isBusiness
                  ? "All your businesses"
                  : "Care on your terms"}
            </span>
          </div>
        </div>
        <div className="nav-caption">
          {isBusiness ? "PROVIDER OPERATIONS" : "WORKSPACE"}
        </div>
        <nav aria-label="Main navigation">
          {navigation.map((item) => (
            <Fragment key={item.key}>
              {isBusiness && item.key === "community" && (
                <div className="nav-caption pw-nav-caption">
                  PERSONAL WORKSPACE
                </div>
              )}
              {isBusiness && item.key === "locations" && (
                <div className="nav-caption pw-nav-caption">
                  BUSINESS OPERATIONS
                </div>
              )}
              {isBusiness && item.key === "discover" && (
                <div className="nav-caption pw-nav-caption">WORKSPACE</div>
              )}
              {isBusiness && item.key === "performance" && (
                <div className="nav-caption pw-nav-caption">
                  INSIGHTS & ACCOUNT
                </div>
              )}
              <Link
                key={item.key}
                href={href(item.key)}
                aria-label={item.label}
                title={item.label}
                className={`nav-item ${section === item.key ? "active" : ""}`}
                onClick={() => setMenu(false)}
                aria-current={section === item.key ? "page" : undefined}
              >
                {item.key === "messages" ? (
                  <PremiumIcon name="message" size={24} />
                ) : item.key === "portfolios" || item.key === "clients" ? (
                  <PremiumIcon name="business" size={26} />
                ) : item.key === "team" ? (
                  <PremiumIcon name="team" size={24} />
                ) : item.key === "overview" && !isAdmin && !isBusiness ? (
                  <PremiumIcon name="search" size={21} />
                ) : (
                  <item.icon size={18} />
                )}
                <span>{item.label}</span>
                {item.key === "messages" &&
                (data.unreadMessages ??
                  data.conversations.reduce(
                    (n, c) => n + (c.unread_count ?? 0),
                    0,
                  )) > 0 ? (
                  <span className="nav-count">
                    {data.unreadMessages ??
                      data.conversations.reduce(
                        (n, c) => n + (c.unread_count ?? 0),
                        0,
                      )}
                  </span>
                ) : null}
                {item.key === "applications" &&
                data.portfolios.filter((p) => p.status === "SUBMITTED")
                  .length ? (
                  <span className="nav-count">
                    {
                      data.portfolios.filter((p) => p.status === "SUBMITTED")
                        .length
                    }
                  </span>
                ) : null}
              </Link>
            </Fragment>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="note-mark">＋</span>
            <strong>
              {isBusiness
                ? "Grow your connections."
                : isAdmin
                  ? "Trust starts here."
                  : "A better way to find care."}
            </strong>
            <p>
              {isBusiness
                ? "One account for every service you offer."
                : isAdmin
                  ? "Every review makes the network stronger."
                  : "Your insurance. Your budget. Your choice."}
            </p>
            {isBusiness ? (
              preview ? (
                <button onClick={() => setCreating(true)}>
                  Register a business <PremiumIcon name="add" size={19} />
                </button>
              ) : (
                <Link href="/dashboard/portfolios?create=1">
                  Register a business <PremiumIcon name="add" size={19} />
                </Link>
              )
            ) : (
              <Link href="/help">
                Explore pinnaa <ArrowUpRight size={14} />
              </Link>
            )}
          </div>
          <Link
            href={href("settings")}
            aria-label="Account settings"
            title="Account settings"
            className={`nav-item ${section === "settings" ? "active" : ""}`}
          >
            <PremiumIcon name="settings" />
            <span>Account settings</span>
          </Link>
          {isBusiness && (
            <Link
              href={href("provider-help")}
              className="nav-item"
              aria-label="Help & support"
              title="Help & support"
            >
              <CircleHelp size={18} />
              <span>Help & support</span>
            </Link>
          )}
          <button
            className="nav-item"
            aria-label="Sign out"
            title="Sign out"
            disabled={busy}
            onClick={logout}
          >
            <PremiumIcon name="logout" size={22} />
            <span>Sign out</span>
          </button>
          <div className="sidebar-profile">
            <div className="avatar">
              {user.name
                .split(" ")
                .map((p) => p[0])
                .slice(0, 2)
                .join("")}
            </div>
            <div>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
            <span className="online-dot" />
          </div>
        </div>
      </aside>
      {menu ? (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      ) : null}
      <div className="workspace-content">
        <header className="workspace-header">
          <div>
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMenu(true)}
            >
              <PremiumIcon name="sidebar" size={23} />
            </button>
            <button
              className="icon-button provider-collapse-toggle"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((value) => !value)}
            >
              <PremiumIcon name="sidebar" size={23} />
            </button>
            <span>Workspace</span>
            <span className="breadcrumb-slash">/</span>
            <strong>{titles[section] ?? "Overview"}</strong>
          </div>
          {isBusiness && (
            <form
              className="provider-header-search"
              action={preview ? "/preview/business" : "/dashboard/portfolios"}
              method="get"
            >
              <input type="hidden" name="editor" value="1" />
              <PremiumIcon name="search" size={19} />
              <input
                type="search"
                name="q"
                maxLength={100}
                aria-label="Search your businesses"
                placeholder="Search your businesses…"
              />
              {preview && (
                <input type="hidden" name="section" value="portfolios" />
              )}
            </form>
          )}
          <div className="workspace-header-actions">
            <span className="secure-label">
              <PremiumIcon name="lock" size={17} /> Secure workspace
            </span>
            <WorkspaceInbox base={base} preview={preview} admin={isAdmin} />
            <Link
              href={href("settings")}
              className="account-profile-icon"
              aria-label="Open your account settings"
            >
              <PremiumIcon name="profile" size={30} />
            </Link>
          </div>
        </header>
        {preview ? (
          <div className="preview-banner">
            <span>
              <AlertCircle size={15} />
              <strong>Design preview</strong> · Synthetic data. Changes stay in
              this view.
            </span>
            <div>
              <Link href="/preview/customer">Customer</Link>
              <Link href="/preview/business">Business</Link>
              <Link href="/preview/admin">Admin</Link>
              <Link href="/sign-in">
                Sign in <ArrowUpRight size={12} />
              </Link>
            </div>
          </div>
        ) : null}
        <main id="workspace-main" className="workspace-main">
          {error ? (
            <div className="notice error" role="alert">
              {error}
              <button onClick={refresh}>Try again</button>
            </div>
          ) : null}
          {toast ? (
            <div className="toast" role="status">
              <CheckCircle2 size={18} />
              {toast}
              <button
                className="icon-button"
                aria-label="Dismiss notification"
                onClick={() => setToast("")}
              >
                <X size={15} />
              </button>
            </div>
          ) : null}
          {loading ? (
            <div className="workspace-loading" role="status">
              <LoaderCircle className="spin" /> Loading your workspace…
            </div>
          ) : (
            <>
              {(preview &&
                [
                  "inventory",
                  "locations",
                  "staff",
                  "requests",
                  "updates",
                  "reminders",
                  "bookmarks",
                  "insurance",
                  "ambulances",
                  "clients",
                ].includes(section)) ||
              (isAdmin &&
                [
                  "intelligence",
                  "surveillance",
                  "reports",
                  "entities",
                  "audit",
                  "billing",
                  "prescription-review",
                ].includes(section)) ||
              (user.role === "USER" && section === "prescriptions") ? (
                <ReferenceWorkspace
                  user={user}
                  section={section}
                  preview={preview}
                />
              ) : section === "other-services" && !isAdmin ? (
                <OtherServices preview={preview} business={isBusiness} />
              ) : section === "concerns" ||
                (isBusiness &&
                  ["provider-help", "preferences"].includes(section)) ? (
                <ProviderGuide view={section} preview={preview} />
              ) : isBusiness &&
                [
                  "portfolios",
                  "prescriptions",
                  "performance",
                  "incoming",
                  "billing",
                  "delivery",
                ].includes(section) &&
                !(section === "portfolios" && editingBusiness) ? (
                <ProviderWorkbench
                  key={section}
                  user={user}
                  data={data}
                  preview={preview}
                  section={section}
                />
              ) : section === "records" && !isAdmin ? (
                <RecordsWorkspace
                  business={isBusiness}
                  preview={preview}
                  user={user}
                />
              ) : section === "community" ? (
                <CommunityWorkspace user={user} preview={preview} />
              ) : ["network", "referrals"].includes(section) && !isAdmin ? (
                <CoordinationWorkspace user={user} preview={preview} />
              ) : !preview && section === "ambulances" ? (
                <AmbulanceRoute user={user} access={data.serviceAccess} />
              ) : !preview && section === "inventory" && isBusiness ? (
                <InventoryWorkspace />
              ) : !preview &&
                ["records", "reminders", "bookmarks"].includes(section) &&
                !isAdmin ? (
                <PersonalWorkspace view={section} business={isBusiness} />
              ) : !preview && section === "requests" && !isAdmin ? (
                <ServiceRequests user={user} />
              ) : !preview && section === "updates" ? (
                <WorkspaceActivity tasks={isBusiness} />
              ) : !preview &&
                ["staff", "locations"].includes(section) &&
                isBusiness ? (
                <>
                  <ProviderTeam
                    user={user}
                    operations={section === "locations"}
                  />
                  {section === "staff" && <OwnershipRequests user={user} />}
                </>
              ) : !preview && section === "insurance" && isAdmin ? (
                <InsuranceAdmin />
              ) : isBusiness && section === "overview" ? (
                <ProviderOverview user={user} data={data} preview={preview} />
              ) : isAdmin && section === "overview" ? (
                <AdminOverview user={user} data={data} preview={preview} />
              ) : !preview &&
                (isBusiness || isAdmin) &&
                ["overview", "portfolios", "applications"].includes(section) ? (
                <ClientWorkspace user={user} />
              ) : section === "clients" && isAdmin ? (
                preview ? (
                  <p>
                    Client approval is available in a signed-in admin workspace.
                  </p>
                ) : (
                  <IdentityAdmin user={user} />
                )
              ) : section === "settings" ? (
                <Account user={user} preview={preview} />
              ) : section === "messages" ? (
                <Messages
                  user={user}
                  data={data}
                  preview={preview}
                  notify={notify}
                  onChanged={refresh}
                />
              ) : (section === "discover" && isBusiness) ||
                (!isBusiness && !isAdmin) ? (
                <Discovery
                  savedOnly={section === "saved"}
                  businessBuyer={isBusiness}
                  preview={preview}
                  notify={notify}
                  onConnect={(id) =>
                    window.location.assign(
                      `${href("messages")}?conversation=${encodeURIComponent(id)}`,
                    )
                  }
                />
              ) : (
                <>
                  <div className="page-heading">
                    <div>
                      <div className="eyebrow">
                        {isAdmin
                          ? "PLATFORM OPERATIONS"
                          : "YOUR BUSINESS, CONNECTED"}
                      </div>
                      <h1>
                        {section === "overview" ? (
                          <>
                            Good{" "}
                            {new Intl.DateTimeFormat("en", {
                              hour: "numeric",
                              hour12: false,
                              timeZone: "Africa/Nairobi",
                            })
                              .format(new Date())
                              .startsWith("0")
                              ? "morning"
                              : "day"}
                            , {user.name.split(" ")[0]}
                            <span className="heading-dot">.</span>
                          </>
                        ) : (
                          titles[section]
                        )}
                      </h1>
                      <p>
                        {section === "team"
                          ? "Manage the people who keep the pinnaa network trusted."
                          : isAdmin
                            ? "Here’s what needs your attention across the pinnaa network."
                            : "A clear view of your services. A closer connection to your customers."}
                      </p>
                    </div>
                    {isBusiness ? (
                      <button
                        className="button primary"
                        onClick={() => setCreating(true)}
                      >
                        <Plus size={17} /> Add portfolio
                      </button>
                    ) : section === "team" && user.role === "SUPER_ADMIN" ? (
                      <button
                        className="button primary"
                        onClick={() => setCreating(true)}
                      >
                        <Plus size={17} /> Invite admin
                      </button>
                    ) : (
                      <span className="date-label">
                        {new Intl.DateTimeFormat("en-KE", {
                          dateStyle: "medium",
                          timeZone: "Africa/Nairobi",
                        }).format(new Date())}
                      </span>
                    )}
                  </div>
                  {section === "overview" ? (
                    <>
                      <div className="stats-grid">
                        {data.stats.map((stat, i) => (
                          <div className="stat-card" key={stat.label}>
                            <div>
                              <span>{stat.label}</span>
                              {i === 0 ? (
                                <Building2 size={17} />
                              ) : i === 1 ? (
                                <ShieldCheck size={17} />
                              ) : i === 2 ? (
                                <MessagesSquare size={17} />
                              ) : (
                                <Clock size={17} />
                              )}
                            </div>
                            <strong>
                              {stat.value.toString().padStart(2, "0")}
                            </strong>
                            <p>{stat.detail}</p>
                          </div>
                        ))}
                      </div>
                      {isBusiness ? (
                        <div className="business-hero">
                          <div>
                            <span className="eyebrow">
                              ONE ACCOUNT. EVERY POSSIBILITY.
                            </span>
                            <h2>
                              Your next connection
                              <br />
                              starts with your portfolio.
                            </h2>
                            <p>
                              Add your services, insurance plans, and prices.
                              <br />
                              Help the right customers find you.
                            </p>
                            <button
                              className="button white"
                              onClick={() => setCreating(true)}
                            >
                              Build your portfolio <ArrowUpRight size={16} />
                            </button>
                          </div>
                          <div className="business-hero-art" aria-hidden="true">
                            <div className="orbit orbit-one" />
                            <div className="orbit orbit-two" />
                            <div className="orbit-center">
                              <Building2 size={34} />
                            </div>
                            <span className="orbit-item orbit-a">
                              <Pill size={24} />
                            </span>
                            <span className="orbit-item orbit-b">
                              <Truck size={23} />
                            </span>
                            <span className="orbit-item orbit-c">
                              <Leaf size={24} />
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="review-callout">
                          <span className="callout-icon">
                            <FileCheck2 size={25} />
                          </span>
                          <div>
                            <h3>Every connection starts with trust.</h3>
                            <p>
                              Provider registration is approved directly by an
                              Admin or Super Admin. Verification evidence must
                              be reviewed before publication.
                            </p>
                          </div>
                          <Link
                            href={href("applications")}
                            className="text-link"
                          >
                            View applications <ArrowRight size={16} />
                          </Link>
                        </div>
                      )}
                    </>
                  ) : null}
                  {section === "team" ? (
                    <>
                      <AdminTeam
                        data={data}
                        onInvite={() => setCreating(true)}
                      />
                      {!preview && <IdentityAdmin user={user} kind="admins" />}
                    </>
                  ) : (
                    <section className="panel">
                      <div className="panel-heading">
                        <div>
                          <h2>
                            {isAdmin ? "Application queue" : "Your portfolios"}
                          </h2>
                          <p>
                            {isAdmin
                              ? "Portfolio verification and review status."
                              : "Manage each business independently, from one account."}
                          </p>
                        </div>
                        {section === "overview" ? (
                          <Link
                            className="text-link"
                            href={href(isAdmin ? "applications" : "portfolios")}
                          >
                            View all <ArrowUpRight size={15} />
                          </Link>
                        ) : (
                          <span className="count-tag">
                            {data.portfolios.length} total
                          </span>
                        )}
                      </div>
                      {data.portfolios.length ? (
                        <div className="portfolio-list">
                          {data.portfolios
                            .slice(0, section === "overview" ? 4 : 100)
                            .map((p) => {
                              const Icon = categoryIcon(p.category);
                              return (
                                <button
                                  key={p.id}
                                  className="portfolio-row"
                                  onClick={() => setSelected(p)}
                                >
                                  <span className="portfolio-icon">
                                    <Icon size={23} />
                                  </span>
                                  <div className="portfolio-row-name">
                                    <strong>{p.name}</strong>
                                    <span>
                                      {categoryLabel(p.category)}{" "}
                                      <span className="dot-divider">·</span>{" "}
                                      {p.county}
                                    </span>
                                  </div>
                                  <Status status={p.status} />
                                  <ArrowUpRight size={17} />
                                </button>
                              );
                            })}
                        </div>
                      ) : (
                        <Empty
                          title={
                            isAdmin
                              ? "The queue is clear."
                              : "Your first portfolio starts here."
                          }
                          description={
                            isAdmin
                              ? "New portfolio applications will appear here for review."
                              : "Add a clinic, chemist, ambulance service, or another business you manage."
                          }
                          action={
                            isBusiness ? (
                              <button
                                className="button primary"
                                onClick={() => setCreating(true)}
                              >
                                <Plus size={16} /> Add your first portfolio
                              </button>
                            ) : undefined
                          }
                        />
                      )}
                    </section>
                  )}
                  {section === "overview" ? (
                    <div className="dashboard-bottom-grid">
                      <section className="panel compact-panel">
                        <div className="panel-heading">
                          <h2>
                            {isAdmin ? "Review process" : "Recent connections"}
                          </h2>
                          {!isAdmin ? (
                            <Link className="text-link" href={href("messages")}>
                              <ArrowUpRight size={17} />
                            </Link>
                          ) : null}
                        </div>
                        {isAdmin ? (
                          <ol className="review-steps">
                            <li>
                              <span>01</span>
                              <div>
                                <strong>Review the application</strong>
                                <p>
                                  Check identity, evidence, and portfolio
                                  details.
                                </p>
                              </div>
                            </li>
                            <li>
                              <span>02</span>
                              <div>
                                <strong>Approve registration</strong>
                                <p>
                                  Record the outcome and any required changes.
                                </p>
                              </div>
                            </li>
                            <li>
                              <span>03</span>
                              <div>
                                <strong>Notify the business owner</strong>
                                <p>
                                  The provider can add products and operating
                                  hours later.
                                </p>
                              </div>
                            </li>
                          </ol>
                        ) : data.conversations.length ? (
                          data.conversations.slice(0, 2).map((c) => (
                            <Link
                              key={c.id}
                              href={href("messages")}
                              className="connection-row"
                            >
                              <div className="avatar">{c.customer_name[0]}</div>
                              <div>
                                <strong>{c.customer_name}</strong>
                                <p>{c.last_message ?? "New conversation"}</p>
                              </div>
                              <ArrowUpRight size={16} />
                            </Link>
                          ))
                        ) : (
                          <p className="subtle-empty">
                            Your customer conversations will appear here.
                          </p>
                        )}
                      </section>
                      <section className="panel compact-panel guide-panel">
                        <ShieldCheck size={27} />
                        <h3>
                          {isAdmin
                            ? "Built on accountability."
                            : "Ready to be discovered?"}
                        </h3>
                        <p>
                          {isAdmin
                            ? "Admin permissions are assigned by the platform owner. Every new admin secures their own account before accessing the platform."
                            : "Your portfolio stays private until verification is complete. Keep your contact details, services, and insurance information up to date."}
                        </p>
                        <Link href="/help" className="text-link">
                          How pinnaa works <ArrowUpRight size={14} />
                        </Link>
                      </section>
                    </div>
                  ) : null}
                </>
              )}
            </>
          )}
          <footer className="workspace-footer" hidden={discoveryScreen}>
            <span>Pinnaa</span>
            <div>
              <Link href="/privacy">Privacy</Link>
              <Link href="/help">
                Help & support <ArrowUpRight size={12} />
              </Link>
            </div>
          </footer>
        </main>
      </div>
      {creating ? (
        <Modal
          title={section === "team" ? "Invite an admin" : "Add a portfolio"}
          onClose={() => setCreating(false)}
        >
          {section === "team" ? (
            <InviteAdmin
              preview={preview}
              done={async (message) => {
                setCreating(false);
                notify(message);
                await refresh();
              }}
            />
          ) : (
            <PortfolioForm
              preview={preview}
              done={async (p, message) => {
                setCreating(false);
                notify(message);
                if (preview && p)
                  setData((d) => ({ ...d, portfolios: [p, ...d.portfolios] }));
                else await refresh();
              }}
            />
          )}
        </Modal>
      ) : null}
      {selected ? (
        <Modal title="Portfolio details" onClose={() => setSelected(null)}>
          <div className="portfolio-detail">
            <Status status={selected.status} />
            <h3>{selected.name}</h3>
            <p>{categoryLabel(selected.category)}</p>
            <dl>
              <div>
                <dt>Location</dt>
                <dd>
                  {selected.address}, {selected.county}
                </dd>
              </div>
              <div>
                <dt>Contact</dt>
                <dd>{selected.phone || "Not provided in preview"}</dd>
              </div>
              <div>
                <dt>Insurance plans</dt>
                <dd>{selected.insurance.join(", ") || "None listed"}</dd>
              </div>
            </dl>
            <h4>Services & listed prices</h4>
            {selected.services.map((s) => (
              <div className="service-line" key={s.name}>
                <span>
                  {s.name}
                  {s.available !== undefined && (
                    <small className="availability-label">
                      {s.inStock === false
                        ? "Out of stock"
                        : s.available
                          ? "Available now"
                          : "Currently unavailable"}
                    </small>
                  )}
                </span>
                <strong>
                  {s.price === null
                    ? "Request a quote"
                    : `${s.priceType === "from" ? "From " : ""}KES ${s.price.toLocaleString()}`}
                </strong>
              </div>
            ))}
            <div className="notice">
              <ShieldCheck size={17} />
              <p>
                Registration requires business details and verification
                documents reviewed by an Admin or Super Admin. Products, prices
                and opening hours are optional setup.
              </p>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      className="modal"
      ref={ref}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="modal-title"
    >
      <div className="modal-header">
        <h2 id="modal-title">{title}</h2>
        <button
          className="icon-button"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={21} />
        </button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}
function PortfolioForm({
  preview,
  done,
}: {
  preview: boolean;
  done: (p: Portfolio | null, message: string) => void;
}) {
  const [category, setCategory] = useState<string>(portfolioTypes[0]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const v = Object.fromEntries(new FormData(e.currentTarget));
    const input = {
      name: String(v.name),
      category,
      county: String(v.county),
      address: String(v.address),
      phone: String(v.phone),
      registrationNumber: String(v.registrationNumber),
      insurance: String(v.insurance)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      services: v.serviceName
        ? [
            {
              name: String(v.serviceName),
              price: v.price ? Number(v.price) : null,
            },
          ]
        : [],
    };
    try {
      if (preview) {
        done(
          {
            ...input,
            id: `demo-${Date.now()}`,
            status: "DRAFT",
            created_at: new Date().toISOString(),
          },
          "Preview portfolio added. This was not saved to a database.",
        );
        return;
      }
      const result = await api<{ message: string }>("portfolios", input);
      done(null, result.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="workspace-form" onSubmit={submit}>
      <p className="small-muted">
        Each portfolio represents an independent business. You can add as many
        as you manage under this account.
      </p>
      <label>
        Portfolio type
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {portfolioTypes.map((t) => (
            <option key={t} value={t}>
              {categoryLabel(t)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {category.includes("Ambulance")
          ? "Ambulance company name"
          : category.includes("chemist")
            ? "Pharmacy / chemist name"
            : category === "Agrovet"
              ? "Agrovet name"
              : "Business / facility name"}
        <input
          name="name"
          required
          minLength={2}
          maxLength={150}
          placeholder="Registered business name"
        />
      </label>
      <div className="form-two-col">
        <label>
          County
          <input
            name="county"
            required
            minLength={2}
            maxLength={80}
            placeholder="e.g. Nairobi"
          />
        </label>
        <label>
          Contact number
          <input
            name="phone"
            type="tel"
            required
            pattern="\+?[\d\s()\-]{9,20}"
            placeholder="+254 7XX XXX XXX"
          />
        </label>
      </div>
      <label>
        Physical address
        <input
          name="address"
          required
          minLength={5}
          maxLength={250}
          placeholder="Building, street, and area"
        />
      </label>
      <label>
        {category.includes("Ambulance")
          ? "Operator registration number"
          : "Business registration number"}
        <input
          name="registrationNumber"
          required
          minLength={2}
          maxLength={100}
          placeholder="Registration or permit reference"
        />
      </label>
      <label>
        Accepted insurance plans <span className="optional">(optional)</span>
        <input
          name="insurance"
          placeholder="e.g. Jubilee, SHA, AAR"
          maxLength={500}
        />
        <small>Separate plans with commas. List only plans you accept.</small>
      </label>
      <div className="form-section-label">
        FIRST SERVICE <span>Optional · add more during catalogue setup</span>
      </div>
      <div className="form-two-col">
        <label>
          Service name
          <input
            name="serviceName"
            placeholder={
              category === "Agrovet"
                ? "Veterinary consultation"
                : "e.g. General consultation"
            }
            minLength={2}
            maxLength={120}
          />
        </label>
        <label>
          Starting price (KES)
          <input
            name="price"
            type="number"
            min="0"
            max="10000000"
            step="0.01"
            placeholder="Leave blank for a quote"
          />
        </label>
      </div>
      <div className="notice">
        <ShieldCheck size={17} />
        <p>
          Saved as a private draft. Verification evidence, Admin review, and
          final approval are required before publication.
        </p>
      </div>
      {error ? (
        <p className="notice error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="button primary full-width" disabled={busy}>
        {busy ? (
          <LoaderCircle className="spin" size={17} />
        ) : (
          <Plus size={17} />
        )}{" "}
        Save portfolio draft
      </button>
    </form>
  );
}
function InviteAdmin({
  preview,
  done,
}: {
  preview: boolean;
  done: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <form
      className="workspace-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const input = Object.fromEntries(new FormData(e.currentTarget));
        try {
          if (preview) {
            done("Preview only. No admin was created or emailed.");
            return;
          }
          const result = await api<{ message: string }>("admins", input);
          done(result.message);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Please try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="small-muted">
        Create an admin account. pinnaa will email a temporary password; the
        recipient must change it and set up two-step verification at first
        sign-in.
      </p>
      <label>
        Full name
        <input
          name="name"
          required
          minLength={2}
          maxLength={100}
          autoComplete="name"
          placeholder="Admin’s full name"
        />
      </label>
      <label>
        Email address
        <input
          name="email"
          required
          type="email"
          autoComplete="email"
          placeholder="admin@example.com"
        />
      </label>
      <div className="notice">
        <ShieldCheck size={17} />
        <p>
          This invitation grants Admin access. Only the seeded Super Admin can
          create admins.
        </p>
      </div>
      {error ? (
        <p className="notice error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="button primary full-width" disabled={busy}>
        {busy ? (
          <LoaderCircle className="spin" size={17} />
        ) : (
          <Mail size={17} />
        )}{" "}
        Create & email admin
      </button>
    </form>
  );
}
function AdminTeam({
  data,
  onInvite,
}: {
  data: DashboardData;
  onInvite: () => void;
}) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Platform administrators</h2>
          <p>Admin access is issued by the platform owner.</p>
        </div>
        <span className="count-tag">{data.admins.length} admins</span>
      </div>
      {data.admins.length ? (
        <div className="portfolio-list">
          {data.admins.map((a) => (
            <div className="portfolio-row" key={a.id}>
              <div className="avatar">
                {a.name
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")}
              </div>
              <div className="portfolio-row-name">
                <strong>{a.name}</strong>
                <span>{a.email}</span>
              </div>
              <span className="status-badge">
                <span />
                {a.must_change_password
                  ? "Security setup pending"
                  : "Account activated"}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          icon={Users}
          title="Build your admin team."
          description="Invite the people who will help review applications and manage the platform."
          action={
            <button className="button primary" onClick={onInvite}>
              <Plus size={16} /> Invite admin
            </button>
          }
        />
      )}
    </section>
  );
}
function Account({ user, preview }: { user: User; preview: boolean }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR ACCOUNT</div>
          <h1>A little about you.</h1>
          <p>Your identity and security, in one place.</p>
        </div>
      </div>
      <section className="panel account-panel">
        <div className="account-identity">
          <div className="avatar large-avatar">
            {user.name
              .split(" ")
              .map((n) => n[0])
              .slice(0, 2)
              .join("")}
          </div>
          <div>
            <h2>{user.name}</h2>
            <p>{user.email}</p>
          </div>
        </div>
        <dl>
          <div>
            <dt>Account type</dt>
            <dd>
              {user.role === "SUPER_ADMIN"
                ? "Super Admin"
                : user.role === "ADMIN"
                  ? "Administrator"
                  : user.role === "BUSINESS"
                    ? "Pinnaa Business"
                    : "Personal account"}
            </dd>
          </div>
          <div>
            <dt>Access</dt>
            <dd>
              <ShieldCheck size={16} /> Assigned securely to your account
            </dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>Shared only when you choose to search nearby</dd>
          </div>
        </dl>
        <div className="account-security">
          <PremiumIcon name="lock" size={26} />
          <div>
            <h3>Keep your account secure.</h3>
            <p>
              {user.mfaEnrolled
                ? "Your account is protected by an authenticator."
                : "Use a unique password and keep access to your email private."}
            </p>
          </div>
          {!preview ? (
            <Link className="button secondary" href="/forgot-password">
              Reset password <ArrowUpRight size={15} />
            </Link>
          ) : null}
        </div>
      </section>
      {!preview && <IdentitySecurity user={user} />}
    </>
  );
}
