"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpRight,
  Building2,
  ChevronDown,
  FileCheck2,
  History,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Truck,
  Users,
  Wallet,
  X,
  Pill,
  Stethoscope,
  Network,
  CircleHelp,
  ClipboardList,
} from "lucide-react";
import { api } from "@/lib/api";
import type {
  ClientDetail,
  ClientPortfolio,
  ClientService,
} from "@/lib/client-types";
import { portfolioTypes } from "@/lib/types";
import type { DashboardData, User } from "@/lib/types";
import { categoryCapabilities, categoryLabel } from "@/lib/service-categories";
import {
  providerIdentity,
  providerTabs,
  providerTabAliases,
  providerStamp,
  type ProviderTab,
} from "@/lib/provider-workspace";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { ProviderEntryDesigner } from "./provider-entry-designer";
import { InventoryWorkspace } from "./inventory-workspace";
import { LocationOperations } from "./location-operations";
import { CoordinationWorkspace } from "./coordination-workspace";
import { ProviderTeam } from "./provider-team";
import { ActionFeedback } from "./action-feedback";
import {
  BranchWorkspace,
  ProviderAccessPanel,
  OwnershipRequests,
} from "./provider-management";
import { OversightWorkspace } from "./oversight-workspace";
import { BillingWorkspace } from "./billing-workspace";
import { PrescriptionWorkspace } from "./prescription-workspace";
import { FacilityWorkspace } from "./facility-workspace";

function previewDetail(data: DashboardData, id: string): ClientDetail | null {
  const row = data.portfolios.find((p) => p.id === id);
  if (!row) return null;
  return {
    portfolio: {
      ...row,
      owner_id: "preview-business",
      description:
        "Synthetic business profile for reviewing the provider workspace.",
      phone: "",
      registration_number: "PREVIEW ONLY",
      licensing_authority: "",
      license_number: "",
      latitude: null,
      longitude: null,
      category_details: {},
      opening_hours: [],
      revision: row.status === "APPROVED" ? 3 : row.status === "DRAFT" ? 1 : 2,
      updated_at: row.created_at,
      verification_expires_on: null,
      review_note: null,
      archived_at: null,
      services: row.services.map((s) => ({
        ...s,
        priceType: s.price === null ? "quote" : "fixed",
      })),
    },
    businessProfile: null,
    documents: [],
    requirements: [],
    submissions:
      row.status === "DRAFT"
        ? []
        : [
            {
              id: "preview-submission",
              version: 1,
              state: row.status,
              submitted_at: row.created_at,
              decision_note: "Synthetic review entry for layout inspection.",
            },
          ],
    history: [
      ...(row.status === "APPROVED"
        ? [
            {
              id: 3,
              action: "PORTFOLIO_APPROVED",
              note: "Synthetic Admin review completed. This is preview data only.",
              revision: 3,
              created_at: "2026-12-09T08:20:00Z",
              actor_name: "Preview reviewer",
            },
          ]
        : []),
      ...(row.status !== "DRAFT"
        ? [
            {
              id: 2,
              action: "PORTFOLIO_SUBMITTED",
              note: "Synthetic registration submitted for review.",
              revision: 2,
              created_at: "2026-12-09T07:45:00Z",
              actor_name: "Preview owner",
            },
          ]
        : []),
      {
        id: 1,
        action: "PORTFOLIO_DRAFT_CREATED",
        note: "Synthetic business draft created.",
        revision: 1,
        created_at: row.created_at,
        actor_name: "Preview owner",
      },
    ],
    submissionSnapshot: null,
  };
}
const statusLabel: Record<string, string> = {
  APPROVED: "Approved",
  DRAFT: "Draft",
  SUBMITTED: "In review",
  CHANGES_REQUESTED: "Changes requested",
  ADMIN_RECOMMENDED: "In review",
};
const money = (price: number | null | undefined) =>
  price == null
    ? "Quote required"
    : new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        maximumFractionDigits: 0,
      }).format(price);
export function ProviderWorkbench({
  user,
  data,
  preview = false,
  section = "portfolios",
}: {
  user: User;
  data: DashboardData;
  preview?: boolean;
  section?: string;
}) {
  const previewPortfolios = preview
    ? [
        ...data.portfolios,
        ...portfolioTypes
          .filter(
            (category) => !data.portfolios.some((p) => p.category === category),
          )
          .map((category, index) => ({
            id: `preview-category-${index}`,
            name: `Preview ${categoryLabel(category)}`,
            category,
            county: "Nairobi",
            address: "Synthetic review location",
            phone: "",
            status: "APPROVED" as const,
            created_at: "2026-12-09T08:00:00Z",
            insurance: [],
            services: [],
          })),
      ]
    : data.portfolios;
  const sampleData = { ...data, portfolios: previewPortfolios };
  const params = useSearchParams();
  const requested = params.get("portfolio") ?? params.get("location") ?? "";
  const [id, setId] = useState(
      requested ||
        previewPortfolios.find((p) =>
          section === "prescriptions"
            ? p.category === "Pharmacy / chemist"
            : section === "incoming"
              ? p.category === "Hospital / clinic"
              : true,
        )?.id ||
        "",
    ),
    [list, setList] = useState(previewPortfolios),
    [detail, setDetail] = useState<ClientDetail | null>(() =>
      preview
        ? previewDetail(
            sampleData,
            requested ||
              previewPortfolios.find((p) =>
                section === "prescriptions"
                  ? p.category === "Pharmacy / chemist"
                  : section === "incoming"
                    ? p.category === "Hospital / clinic"
                    : true,
              )?.id ||
              "",
          )
        : null,
    );
  const initial =
    params.get("workspaceTab") ??
    params.get("tab") ??
    {
      inventory: "inventory",
      locations: "availability",
      staff: "team",
      prescriptions: "prescriptions",
      performance: "performance",
      incoming: "incoming",
      billing: "plans",
      delivery: "delivery",
    }[section] ??
    "catalogue";
  const [tab, setTab] = useState<ProviderTab>(
      (providerTabAliases[initial] ?? initial) as ProviderTab,
    ),
    [query, setQuery] = useState(""),
    [kind, setKind] = useState("all"),
    [page, setPage] = useState(0),
    [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(!preview),
    [error, setError] = useState(""),
    [dirty, setDirty] = useState(false),
    [historyQuery, setHistoryQuery] = useState(""),
    [historyType, setHistoryType] = useState("all"),
    [event, setEvent] = useState<ClientDetail["history"][number] | null>(null);
  const [showAbout, setShowAbout] = useState(false),
    [catalogueSaving, setCatalogueSaving] = useState(false);
  const cataloguePending = useRef(false);
  const [editingEntry, setEditingEntry] = useState<ClientService | null>(null),
    [notice, setNotice] = useState("");
  const panel = useRef<HTMLDivElement>(null),
    dirtyRef = useRef(false);
  useUnsavedChanges(dirty);
  useEffect(() => {
    if (preview) return;
    let active = true;
    async function locations() {
      try {
        let offset: number | null = 0;
        const all: ClientPortfolio[] = [];
        while (offset !== null) {
          const r: {
            portfolios: ClientPortfolio[];
            nextOffset: number | null;
          } = await api(`portfolios?offset=${offset}&archived=false`);
          if (!active) return;
          all.push(...r.portfolios);
          if (
            r.nextOffset !== null &&
            (!Number.isFinite(r.nextOffset) || r.nextOffset <= offset)
          )
            break;
          offset = r.nextOffset;
        }
        if (active) {
          setList(all);
          if (!requested && !id) {
            setError("");
            const next =
              all.find((p) =>
                section === "prescriptions"
                  ? p.category === "Pharmacy / chemist"
                  : section === "incoming"
                    ? p.category === "Hospital / clinic"
                    : true,
              ) ?? all[0];
            setId(next?.id ?? "");
            if (!next) setLoading(false);
          }
        }
      } catch (e) {
        if (active) {
          setError(
            e instanceof Error ? e.message : "Businesses could not load.",
          );
          if (!id) setLoading(false);
        }
      }
    }
    void locations();
    return () => {
      active = false;
    };
  }, [preview, retry, requested, id, section]);
  useEffect(() => {
    if (preview) return;
    let active = true;
    if (!id) return;
    api<ClientDetail>(`portfolios/${encodeURIComponent(id)}`)
      .then((r) => {
        if (active) {
          setDetail(r);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, preview, retry]);
  const dirtySources = useRef<Record<string, boolean>>({});
  const updateDirty = useCallback((source: string, value: boolean) => {
    dirtySources.current[source] = value;
    const any = Object.values(dirtySources.current).some(Boolean);
    dirtyRef.current = any;
    setDirty(any);
  }, []);
  const changeDirty = useCallback(
    (value: boolean) => updateDirty("entry", value),
    [updateDirty],
  );
  const branchDirty = useCallback(
    (value: boolean) => updateDirty("branches", value),
    [updateDirty],
  );
  const roleDirty = useCallback(
    (value: boolean) => updateDirty("roles", value),
    [updateDirty],
  );
  const ownershipDirty = useCallback(
    (value: boolean) => updateDirty("ownership", value),
    [updateDirty],
  );
  const prescriptionDirty = useCallback(
    (value: boolean) => updateDirty("prescriptions", value),
    [updateDirty],
  );

  function leave() {
    if (cataloguePending.current) return false;
    return (
      !dirtyRef.current ||
      window.confirm("Discard the unsaved changes in this business workspace?")
    );
  }
  function navigate(next: ProviderTab, entry: ClientService | null = null) {
    if (
      (next === tab && (next !== "add" || editingEntry?.id === entry?.id)) ||
      !leave()
    )
      return;
    dirtySources.current = {};
    changeDirty(false);
    setEditingEntry(next === "add" ? entry : null);
    setTab(next);
    setEvent(null);
    setQuery("");
    setPage(0);
    panel.current?.scrollTo({ top: 0 });
    const url = new URL(window.location.href);
    url.searchParams.set("workspaceTab", next);
    if (id) url.searchParams.set("portfolio", id);
    window.history.replaceState(window.history.state, "", url);
  }
  function choose(next: string) {
    if (!leave()) return;
    dirtySources.current = {};
    changeDirty(false);
    setEditingEntry(null);
    setNotice("");
    if (!preview) {
      setLoading(true);
      setDetail(null);
    }
    setId(next);
    setEvent(null);
    setPage(0);
    setKind("all");
    setQuery("");
    setHistoryQuery("");
    setHistoryType("all");
    setShowAbout(false);
    const nextTab = providerTabs(
      list.find((p) => p.id === next)?.category ?? "",
    ).some((t) => t.id === tab)
      ? tab
      : "catalogue";
    setTab(nextTab);
    if (preview) setDetail(previewDetail(sampleData, next));
    const url = new URL(window.location.href);
    url.searchParams.set("portfolio", next);
    url.searchParams.set("workspaceTab", nextTab);
    window.history.replaceState(window.history.state, "", url);
  }
  const p = detail?.portfolio,
    identity = providerIdentity(p?.category ?? ""),
    tabs = providerTabs(p?.category ?? ""),
    activeTab = tabs.some((t) => t.id === tab) ? tab : "catalogue",
    capabilities = categoryCapabilities(p?.category ?? "", p?.category_details);
  const edit = (editorTab: string) =>
    preview
      ? `/preview/business?section=portfolios&editor=1&portfolio=${id}&tab=${editorTab}`
      : `/dashboard/portfolios?editor=1&portfolio=${id}&tab=${editorTab}`;
  const href = (target: string) =>
    preview ? `/preview/business?section=${target}` : `/dashboard/${target}`;
  const services = (p?.services ?? [])
    .filter(
      (s) =>
        kind === "all" ||
        (kind === "service"
          ? (s.kind ?? "service") === "service"
          : kind === "unclassified"
            ? s.kind === "product" && !s.section
            : kind === "medicine"
              ? s.section === "MEDICINE"
              : kind === "nonpharm"
                ? s.section === "PRODUCT"
                : false),
    )
    .filter((s) =>
      `${s.name} ${s.sku ?? ""}`.toLowerCase().includes(query.toLowerCase()),
    );
  const events = (detail?.history ?? []).filter(
    (e) =>
      (historyType === "all" || e.action.includes(historyType)) &&
      `${e.action} ${e.note} ${e.actor_name ?? ""} ${e.revision}`
        .toLowerCase()
        .includes(historyQuery.toLowerCase()),
  );
  if (!list.length && !loading)
    return (
      <section className="pw-empty pw-panel">
        <Building2 size={34} />
        <h1>Your business workspace starts here</h1>
        <p>
          Register a business to manage its catalogue, availability and customer
          requests.
        </p>
        <Link
          className="pw-button primary"
          href={
            preview
              ? "/preview/business?section=portfolios&create=1"
              : "/dashboard/portfolios?create=1"
          }
        >
          <Plus size={17} />
          Register a business
        </Link>
        {error && (
          <ActionFeedback
            error={error}
            onDismiss={() => setError("")}
            onRetry={() => {
              setLoading(true);
              setRetry((r) => r + 1);
            }}
          />
        )}
      </section>
    );
  return (
    <div className="provider-workbench">
      <div className="pw-context">
        <span>
          <Building2 size={17} />
          PROVIDER WORKSPACE
        </span>
        <label>
          Working business
          <select
            aria-label="Working business"
            disabled={catalogueSaving}
            value={id}
            onChange={(e) => choose(e.target.value)}
          >
            {list.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {categoryLabel(item.category)}
              </option>
            ))}
          </select>
        </label>
        <Link
          className="pw-context-archive"
          href={
            preview
              ? "/preview/business?section=portfolios&editor=1"
              : "/dashboard/portfolios?editor=1"
          }
        >
          Registrations & archive
        </Link>
        <Link
          className="pw-button quiet"
          href={
            preview
              ? "/preview/business?section=portfolios&create=1"
              : "/dashboard/portfolios?create=1"
          }
        >
          <Plus size={16} />
          Register another business
        </Link>
      </div>
      <ActionFeedback
        error={error}
        message={
          preview
            ? "Design preview · Fictional businesses. No changes are sent to the server."
            : notice || undefined
        }
        onDismiss={() => {
          setError("");
          setNotice("");
        }}
        onRetry={() => {
          setLoading(true);
          setRetry((r) => r + 1);
        }}
      />
      {loading ? (
        <div className="pw-empty" role="status">
          <RefreshCw className="spin" />
          Loading your business workspace…
        </div>
      ) : (
        p && (
          <>
            <header className="pw-business-heading">
              <div>
                <span className="pw-eyebrow">{identity.label}</span>
                <h1>{p.name}</h1>
                <p>
                  <MapPin size={15} />
                  {p.address || "Address not supplied"}
                  {p.county ? ` · ${p.county}` : ""}
                  {p.phone ? ` · ${p.phone}` : ""}
                </p>
                <button
                  className="pw-about"
                  aria-expanded={showAbout}
                  onClick={() => setShowAbout(!showAbout)}
                >
                  <ChevronDown size={14} />
                  About this business
                </button>
                {showAbout && (
                  <div className="pw-about-details">
                    <p>{p.description}</p>
                    <span>
                      {categoryLabel(p.category)} · Registration{" "}
                      {p.registration_number || "not supplied"}
                    </span>
                  </div>
                )}
              </div>
              <div className="pw-business-status">
                <span className={`pw-status ${p.status.toLowerCase()}`}>
                  <span />
                  {statusLabel[p.status] ?? p.status}
                </span>
                <small>
                  {p.verification_expires_on
                    ? `Verification expires ${p.verification_expires_on}`
                    : "Check verification details"}
                </small>
              </div>
            </header>
            {p.status !== "APPROVED" && (
              <p className="pw-warning">
                <FileCheck2 size={18} />
                <span>
                  {p.status === "DRAFT"
                    ? "This business is a draft. Complete its registration and evidence for Admin review."
                    : p.status === "CHANGES_REQUESTED"
                      ? "Admin has requested changes. Review the note and update your submission."
                      : "Your registration is being reviewed. Catalogue preparation and existing conversations remain available."}
                </span>
                <Link href={edit("documents")}>Review profile →</Link>
              </p>
            )}
            <section
              className="pw-workflow"
              aria-label="Provider operational flow"
            >
              <div>
                <span className="pw-eyebrow">OPERATIONAL FLOW</span>
                <h2>{identity.title}</h2>
              </div>
              <ol>
                {identity.steps.map(([name, text], i) => (
                  <li key={name}>
                    <strong>
                      <span>{i + 1}</span>
                      {name}
                    </strong>
                    <p>{text}</p>
                  </li>
                ))}
              </ol>
            </section>
            <nav className="pw-tabs" aria-label="Provider workspace sections">
              {tabs
                .filter((t) => t.group === "work")
                .map((t) => (
                  <button
                    key={t.id}
                    aria-pressed={activeTab === t.id}
                    onClick={() => navigate(t.id)}
                  >
                    {t.id === "add" && <Plus size={16} />} {t.label}
                  </button>
                ))}
            </nav>
            <nav
              className="pw-manage-tabs"
              aria-label="Business management sections"
            >
              {tabs
                .filter((t) => t.group === "manage")
                .map((t) => (
                  <button
                    key={t.id}
                    aria-pressed={activeTab === t.id}
                    onClick={() => navigate(t.id)}
                  >
                    {t.id === "history" ? (
                      <History size={14} />
                    ) : t.id === "team" ? (
                      <Users size={14} />
                    ) : null}
                    {t.label}
                  </button>
                ))}
            </nav>
            <div
              ref={panel}
              className="pw-content"
              id="provider-workspace-content"
              tabIndex={0}
              aria-label={`${tabs.find((t) => t.id === activeTab)?.label} content`}
            >
              {activeTab === "catalogue" ? (
                <section className="pw-panel">
                  <header className="pw-panel-heading">
                    <div>
                      <span className="pw-eyebrow">CUSTOMER CATALOGUE</span>
                      <h2>
                        {capabilities.inventory
                          ? "Services, products and charges"
                          : "Services and charges"}
                      </h2>
                      <p>
                        Keep what you offer clear, current and easy to compare.
                      </p>
                    </div>
                    <span className="pw-count">
                      {p.services.length} listings
                    </span>
                    <Link className="pw-button primary" href={edit("services")}>
                      <Plus size={16} />
                      Manage catalogue
                    </Link>
                  </header>
                  <div
                    className="pw-kind-tabs"
                    role="group"
                    aria-label="Catalogue sections"
                  >
                    {[
                      {
                        id: "all",
                        name: "All offerings",
                        sub: "Your complete customer catalogue",
                        Icon: ClipboardList,
                      },
                      {
                        id: "service",
                        name: "Services",
                        sub: "Consultations, tests & procedures",
                        Icon: Stethoscope,
                      },
                      ...(identity.medicine
                        ? [
                            {
                              id: "medicine",
                              name: "Pharmaceuticals",
                              sub: "Medicines & labelled products",
                              Icon: Pill,
                            },
                          ]
                        : []),
                      ...(capabilities.inventory
                        ? [
                            {
                              id: "nonpharm",
                              name: "Non-pharms",
                              sub: "Equipment, supplies & farm inputs",
                              Icon: Package,
                            },
                          ]
                        : []),
                      ...(capabilities.inventory ||
                      p.services.some((s) => s.kind === "product")
                        ? [
                            {
                              id: "unclassified",
                              name: "Unclassified products",
                              sub: "Existing products awaiting typed fields",
                              Icon: FileCheck2,
                            },
                          ]
                        : []),
                    ].map(({ id: key, name, sub, Icon }) => (
                      <button
                        key={key}

                        aria-pressed={kind === key}
                        onClick={() => {
                          setKind(key);
                          setPage(0);
                        }}
                      >
                        <Icon size={21} />
                        <span>
                          <strong>{name}</strong>
                          <small>{sub}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                  {["medicine", "nonpharm"].includes(kind) && (
                    <p className="pw-inline-note">
                      Existing products are listed under Unclassified products.
                      They are not automatically identified as medicines or
                      equipment. Add typed entries through Add product /
                      service, and classify historical products only after
                      checking their details.
                    </p>
                  )}
                  <div className="pw-toolbar">
                    <label>
                      <Search size={17} />
                      <input
                        aria-label="Search catalogue"
                        placeholder="Search products, services or SKU…"
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setPage(0);
                        }}
                      />
                    </label>
                    <span>
                      {services.length} matching{" "}
                      {services.length === 1 ? "entry" : "entries"}
                    </span>
                    <button
                      className="pw-button quiet"
                      onClick={() => navigate("add")}
                    >
                      <Plus size={16} />
                      Detailed entry preview
                    </button>
                  </div>
                  <div className="pw-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Product / service</th>
                          <th>Type</th>
                          <th>SKU / unit</th>
                          <th>Indicative charge</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {services
                          .slice(page * 12, (page + 1) * 12)
                          .map((s, i) => (
                            <tr key={s.id ?? `${s.name}-${i}`}>
                              <td>
                                <span className="pw-item-icon">
                                  {s.kind === "product" ? (
                                    <Package size={18} />
                                  ) : (
                                    <Stethoscope size={18} />
                                  )}
                                </span>
                                <strong>{s.name}</strong>
                              </td>
                              <td>
                                <span className="pw-tag">
                                  {s.kind === "product"
                                    ? "Unclassified product"
                                    : "Service"}
                                </span>
                              </td>
                              <td>
                                {s.sku || "—"}
                                <small>{s.unit || ""}</small>
                              </td>
                              <td>
                                <strong>
                                  {s.priceType === "from" ? "From " : ""}
                                  {money(s.price)}
                                </strong>
                              </td>
                              <td>
                                <button
                                  className="pw-inline-link"
                                  onClick={() => navigate("add", s)}
                                >
                                  Edit details & charges{" "}
                                  <ArrowUpRight size={14} />
                                </button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                  {!services.length && (
                    <div className="pw-empty">
                      <Package size={30} />
                      <h3>
                        {query
                          ? "No matching entries"
                          : "No entries in this section yet"}
                      </h3>
                      <p>
                        {query
                          ? "Try a different name or SKU."
                          : "Create a catalogue entry or review your unclassified products."}
                      </p>
                      <button
                        className="pw-button primary"
                        onClick={() => navigate("add")}
                      >
                        {capabilities.inventory
                          ? "Add product / service"
                          : "Add service"}
                      </button>
                    </div>
                  )}
                  <div className="pw-pagination">
                    <button
                      className="pw-button quiet"
                      disabled={page === 0}
                      onClick={() => setPage(page - 1)}
                    >
                      Previous
                    </button>
                    <span>Page {page + 1}</span>
                    <button
                      className="pw-button quiet"
                      disabled={(page + 1) * 12 >= services.length}
                      onClick={() => setPage(page + 1)}
                    >
                      Next
                    </button>
                  </div>
                </section>
              ) : activeTab === "add" ? (
                <ProviderEntryDesigner
                  key={`${id}:${editingEntry?.id ?? "new"}`}
                  entry={editingEntry}
                  category={p.category}
                  business={p.name}
                  onBack={() => navigate("catalogue")}
                  onDirty={changeDirty}
                  onSave={
                    preview
                      ? undefined
                      : async (entry) => {
                          if (cataloguePending.current)
                            throw Error("An entry is already being saved.");
                          cataloguePending.current = true;
                          setCatalogueSaving(true);
                          try {
                            const result = await api<{
                              portfolio: ClientPortfolio;
                            }>(`portfolios/${id}/catalogue`, {
                              revision: p.revision,
                              services: entry.id
                                ? p.services.map((s) =>
                                    s.id === entry.id ? entry : s,
                                  )
                                : [...p.services, entry],
                              insurance: p.insurance,
                              insuranceProviderIds:
                                p.insurance_provider_ids ?? [],
                              insurancePlanIds: p.insurance_plan_ids ?? [],
                            });
                            setDetail((current) =>
                              current
                                ? { ...current, portfolio: result.portfolio }
                                : current,
                            );
                            cataloguePending.current = false;
                            changeDirty(false);
                            setRetry((n) => n + 1);
                            navigate("catalogue");
                            setNotice(
                              entry.id
                                ? "Catalogue entry updated."
                                : "Catalogue entry saved.",
                            );
                            setKind(
                              entry.section === "MEDICINE"
                                ? "medicine"
                                : entry.section === "PRODUCT"
                                  ? "nonpharm"
                                  : "service",
                            );
                            setPage(0);
                          } finally {
                            cataloguePending.current = false;
                            setCatalogueSaving(false);
                          }
                        }
                  }
                />
              ) : activeTab === "inventory" ? (
                preview ? (
                  <PreviewModule
                    title="Inventory & sales"
                    description="Receive batches, record sales, track expiry and review your stock movement history."
                    columns={[
                      "Product",
                      "Batch",
                      "Expiry",
                      "Quantity",
                      "Unit cost",
                      "Movement",
                    ]}
                  />
                ) : (
                  <InventoryWorkspace initialLocationId={id} />
                )
              ) : activeTab === "availability" ? (
                preview ? (
                  <PreviewModule
                    title="Availability & operating hours"
                    description="Confirm current availability, weekly hours and offering-level stock status for the selected business."
                    columns={[
                      "Offering",
                      "Available",
                      "Stock tracking",
                      "Quantity",
                    ]}
                  />
                ) : (
                  <LocationOperations
                    key={id}
                    id={id}
                    onSaved={async () => {
                      changeDirty(false);
                      setRetry((n) => n + 1);
                    }}
                    onDirtyChange={changeDirty}
                  />
                )
              ) : activeTab === "branches" ? (
                <>
                  <section className="pw-panel">
                    <header className="pw-panel-heading">
                      <div>
                        <span className="pw-eyebrow">
                          LOCATIONS & RELATIONSHIPS
                        </span>
                        <h2>Business branches</h2>
                        <p>
                          Keep sites of one organization separate from
                          independent businesses.
                        </p>
                      </div>
                    </header>
                    {preview && (
                      <>
                        <div className="pw-branch-layout">
                          <div className="pw-branch-card">
                            <Building2 size={25} />
                            <div>
                              <h3>{p.name}</h3>
                              <p>
                                {p.address} · {p.county}
                              </p>
                              <span className="pw-tag">
                                Current registered location
                              </span>
                            </div>
                            <Link
                              className="pw-inline-link"
                              href={edit("location")}
                            >
                              Location details ↗
                            </Link>
                          </div>
                          <div className="pw-inline-note">
                            <strong>
                              Branch registration is not available yet.
                            </strong>
                            <p>
                              Your current portfolios remain separate
                              registrations. Parent/branch relationships and
                              shared organization controls will be connected in
                              the next phase.
                            </p>
                            <button className="pw-button quiet" disabled>
                              Register a branch
                            </button>
                            <Link
                              href={
                                preview
                                  ? "/preview/business?section=portfolios&create=1"
                                  : "/dashboard/portfolios?create=1"
                              }
                            >
                              Register an independent business instead →
                            </Link>
                          </div>
                        </div>
                        <details className="pw-branch-designer">
                          <summary>Preview branch registration fields</summary>
                          <p className="pw-inline-note">
                            Layout preview. Branch submission and organization
                            linking are not enabled.
                          </p>
                          <fieldset disabled className="pw-record-form">
                            <div className="pw-field-grid">
                              <label>
                                Parent organization
                                <input value={p.name} readOnly />
                              </label>
                              <label>
                                Provider category
                                <input
                                  value={categoryLabel(p.category)}
                                  readOnly
                                />
                              </label>
                              <label>
                                Branch name
                                <input placeholder="Name for this site" />
                              </label>
                              <label>
                                Branch contact phone
                                <input type="tel" />
                              </label>
                              <label>
                                Branch email
                                <input type="email" />
                              </label>
                              <label>
                                County
                                <input placeholder="Choose county" />
                              </label>
                              <label>
                                Constituency
                                <input placeholder="Choose constituency" />
                              </label>
                              <label>
                                Ward
                                <input placeholder="Choose ward" />
                              </label>
                              <label>
                                Subcounty · optional
                                <input />
                              </label>
                              <label>
                                Estate / locality
                                <input />
                              </label>
                            </div>
                            <label>
                              Physical address
                              <input />
                            </label>
                            <div className="pw-field-grid">
                              <label>
                                Latitude
                                <input type="number" step="any" />
                              </label>
                              <label>
                                Longitude
                                <input type="number" step="any" />
                              </label>
                              <label>
                                Branch permit reference
                                <input />
                              </label>
                              <label>
                                Private evidence
                                <input
                                  type="file"
                                  accept="application/pdf,image/png,image/jpeg,image/webp"
                                />
                              </label>
                            </div>
                            <label>
                              Branch description
                              <textarea rows={3} />
                            </label>
                            <button className="pw-button primary">
                              Submit branch for review
                            </button>
                          </fieldset>
                        </details>
                      </>
                    )}
                    {!preview && (
                      <BranchWorkspace portfolio={p} onDirty={branchDirty} />
                    )}
                  </section>
                  <section className="pw-panel">
                    <h2>
                      <Network size={20} />
                      Provider network
                    </h2>
                    <p>
                      Build reciprocal connections, manage invitations and
                      coordinate customer-confirmed referrals.
                    </p>
                    {preview ? (
                      <PreviewModule
                        title="Invitations & accepted connections"
                        description="Each business keeps its own provider relationships."
                        columns={[
                          "Provider",
                          "County",
                          "Invitation",
                          "Connection status",
                        ]}
                      />
                    ) : (
                      <CoordinationWorkspace
                        key={id}
                        user={user}
                        initialLocationId={id}
                      />
                    )}
                  </section>
                </>
              ) : activeTab === "profile" ? (
                <div className="pw-profile-grid">
                  <section className="pw-panel">
                    <header className="pw-panel-heading">
                      <div>
                        <span className="pw-eyebrow">DIRECTORY PROFILE</span>
                        <h2>Business details</h2>
                      </div>
                      <Link className="pw-button quiet" href={edit("details")}>
                        Edit profile <ArrowUpRight size={15} />
                      </Link>
                    </header>
                    <dl className="pw-facts">
                      {[
                        ["Business", p.name],
                        ["Category", categoryLabel(p.category)],
                        [
                          "Registration number",
                          p.registration_number || "Not supplied",
                        ],
                        ["Phone", p.phone || "Not supplied"],
                        ["Location", `${p.address}, ${p.county}`],
                        ["Last updated", providerStamp(p.updated_at)],
                      ].map(([name, value]) => (
                        <div key={name}>
                          <dt>{name}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <p>{p.description}</p>
                    {capabilities.insurance && (
                      <>
                        <h3>Accepted insurance</h3>
                        <div className="pw-tags">
                          {p.insurance.length ? (
                            p.insurance.map((name) => (
                              <span className="pw-tag" key={name}>
                                {name}
                              </span>
                            ))
                          ) : (
                            <span className="pw-muted">
                              No acceptance details listed.
                            </span>
                          )}
                        </div>
                        <Link
                          className="pw-inline-link"
                          href={edit("services")}
                        >
                          Manage accepted insurers & plans →
                        </Link>
                      </>
                    )}
                  </section>
                  <section className="pw-panel">
                    <header className="pw-panel-heading">
                      <div>
                        <span className="pw-eyebrow">PRIVATE EVIDENCE</span>
                        <h2>Profile & verification</h2>
                      </div>
                      <ShieldCheck size={24} />
                    </header>
                    <div className="pw-verification-status">
                      <span className={`pw-status ${p.status.toLowerCase()}`}>
                        <span />
                        {statusLabel[p.status]}
                      </span>
                      <p>
                        {p.verification_expires_on
                          ? `Valid through ${p.verification_expires_on}`
                          : "Validity follows the reviewed evidence."}
                      </p>
                    </div>
                    {p.review_note && (
                      <p className="pw-warning">{p.review_note}</p>
                    )}
                    <div className="pw-document-list">
                      {detail!.documents.length ? (
                        detail!.documents.map((d) => (
                          <article key={d.id}>
                            <FileCheck2 size={21} />
                            <div>
                              <strong>{d.filename}</strong>
                              <small>
                                {d.kind.replaceAll("_", " ")} ·{" "}
                                {Math.ceil(d.byte_size / 1024)} KB
                              </small>
                              <small>
                                {d.expires_on
                                  ? `Expires ${d.expires_on}`
                                  : "No expiry recorded"}
                              </small>
                            </div>
                          </article>
                        ))
                      ) : (
                        <p className="pw-muted">
                          No verification documents in this view.
                        </p>
                      )}
                    </div>
                    <Link
                      className="pw-button primary"
                      href={edit("documents")}
                    >
                      Review or update documents <ArrowUpRight size={15} />
                    </Link>
                    <button
                      className="pw-inline-link"
                      onClick={() => navigate("history")}
                    >
                      Open review trail →
                    </button>
                  </section>
                </div>
              ) : activeTab === "history" ? (
                <section className="pw-panel">
                  <header className="pw-panel-heading">
                    <div>
                      <span className="pw-eyebrow">ACCOUNTABILITY</span>
                      <h2>Business review trail</h2>
                      <p>
                        Recorded submissions, decisions and changes for {p.name}
                        . Times shown in Nairobi time.
                      </p>
                    </div>
                    <span className="pw-count">
                      {detail!.history.length} recorded events
                    </span>
                  </header>
                  <div className="pw-submission-strip">
                    {detail!.submissions.length ? (
                      detail!.submissions.map((s) => (
                        <article key={s.id}>
                          <FileCheck2 size={20} />
                          <div>
                            <strong>Submission {s.version}</strong>
                            <span>{statusLabel[s.state] ?? s.state}</span>
                            <small>{providerStamp(s.submitted_at)}</small>
                            {s.decision_note && <p>{s.decision_note}</p>}
                          </div>
                        </article>
                      ))
                    ) : (
                      <p>No submitted versions recorded.</p>
                    )}
                  </div>
                  <div className="pw-toolbar">
                    <label>
                      <Search size={17} />
                      <input
                        aria-label="Search review trail"
                        value={historyQuery}
                        onChange={(e) => setHistoryQuery(e.target.value)}
                        placeholder="Search event, actor, note or revision…"
                      />
                    </label>
                    <select
                      aria-label="Review event type"
                      value={historyType}
                      onChange={(e) => setHistoryType(e.target.value)}
                    >
                      <option value="all">All event types</option>
                      <option value="SUBMIT">Submissions</option>
                      <option value="APPROV">Approvals</option>
                      <option value="CHANG">Changes</option>
                      <option value="DOCUMENT">Documents</option>
                      <option value="ARCHIV">Archive & restore</option>
                    </select>
                  </div>
                  <div className="pw-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>When · EAT</th>
                          <th>Event</th>
                          <th>Actor</th>
                          <th>Revision</th>
                          <th>Recorded note</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {events.map((e) => (
                          <tr key={e.id}>
                            <td className="pw-nowrap">
                              {providerStamp(e.created_at)}
                            </td>
                            <td>
                              <strong>
                                {e.action
                                  .replace(/^PORTFOLIO_/, "")
                                  .replaceAll("_", " ")
                                  .toLowerCase()}
                              </strong>
                            </td>
                            <td>{e.actor_name ?? "Not recorded"}</td>
                            <td>
                              <span className="pw-tag">r{e.revision}</span>
                            </td>
                            <td className="pw-event-note">
                              {e.note || "No additional note"}
                            </td>
                            <td>
                              <button
                                className="pw-inline-link"
                                onClick={() => setEvent(e)}
                              >
                                Details
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!events.length && (
                    <div className="pw-empty">
                      <History size={29} />
                      <h3>
                        {historyQuery
                          ? "No events match this search"
                          : "No recorded review events"}
                      </h3>
                      <p>
                        Only events returned by this business’s review history
                        are shown.
                      </p>
                    </div>
                  )}
                  <footer className="pw-audit-sources">
                    <strong>Related operational histories</strong>
                    <button
                      onClick={() => navigate("inventory")}
                      disabled={!capabilities.inventory}
                    >
                      Stock movements
                    </button>
                    <Link href={href("requests")}>Request progress</Link>
                    <button onClick={() => navigate("team")}>
                      Team access
                    </button>
                    <p>
                      This view covers business review history. It does not
                      claim to include every operational action.
                    </p>
                  </footer>
                  {event && (
                    <section
                      className="pw-event-detail"
                      role="region"
                      aria-label="Review event details"
                    >
                      <button
                        className="pw-close"
                        aria-label="Close event details"
                        onClick={() => setEvent(null)}
                      >
                        <X size={18} />
                      </button>
                      <h3>{event.action.replaceAll("_", " ")}</h3>
                      <dl className="pw-facts">
                        {[
                          ["Event reference", String(event.id)],
                          ["Business", p.name],
                          ["Actor", event.actor_name ?? "Not recorded"],
                          [
                            "Recorded at",
                            providerStamp(event.created_at) + " EAT",
                          ],
                          ["Revision", String(event.revision)],
                          ["Note", event.note || "No additional note"],
                        ].map(([name, value]) => (
                          <div key={name}>
                            <dt>{name}</dt>
                            <dd>{value}</dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  )}
                </section>
              ) : activeTab === "search" ? (
                <section className="pw-panel pw-connection-panel">
                  <Search size={32} />
                  <span className="pw-eyebrow">BUSINESS TO BUSINESS</span>
                  <h2>Find & contact providers</h2>
                  <p>
                    Compare providers by service, location, distance, insurance
                    and indicative price. Keep reciprocal relationships in your
                    provider network.
                  </p>
                  <div className="pw-action-cards">
                    <Link href={href("discover")}>
                      <Search size={22} />
                      <strong>Find services & supplies</strong>
                      <span>Open the full B2B directory and matching map.</span>
                      <ArrowUpRight size={18} />
                    </Link>
                    <button onClick={() => navigate("branches")}>
                      <Network size={22} />
                      <strong>Manage provider connections</strong>
                      <span>
                        Review invitations and accepted network links.
                      </span>
                      <ArrowUpRight size={18} />
                    </button>
                    <Link href={href("messages")}>
                      <ClipboardList size={22} />
                      <strong>Continue a conversation</strong>
                      <span>
                        Follow up on pricing, availability and requirements.
                      </span>
                      <ArrowUpRight size={18} />
                    </Link>
                  </div>
                </section>
              ) : activeTab === "team" ? (
                <>
                  {preview ? (
                    <PreviewModule
                      title="Team & access"
                      description="Invite staff to a location and choose Operations, Messages or Requests permissions."
                      columns={[
                        "Team member",
                        "Business location",
                        "Permissions",
                        "Invitation / access",
                      ]}
                    />
                  ) : (
                    <ProviderTeam key={id} user={user} initialLocationId={id} />
                  )}
                  {preview ? (
                    <section className="pw-panel">
                      <h2>Custom roles & organization control</h2>
                      <p>
                        Existing staff access uses Operations, Messages and
                        Requests scopes. Expanded professional roles and
                        ownership transfer are not connected yet.
                      </p>
                      <fieldset disabled className="pw-record-form">
                        <div className="pw-field-grid">
                          <label>
                            Custom role name
                            <input placeholder="Role for a specific responsibility" />
                          </label>
                          <label>
                            Transfer ownership to
                            <input
                              type="email"
                              placeholder="Verified account email"
                            />
                          </label>
                        </div>
                        <div className="pw-inline-actions">
                          <button className="pw-button quiet">
                            Create custom role
                          </button>
                          <button className="pw-button quiet">
                            Start ownership review
                          </button>
                        </div>
                      </fieldset>
                    </section>
                  ) : (
                    <>
                      <ProviderAccessPanel portfolio={p} onDirty={roleDirty} />
                      <OwnershipRequests
                        user={user}
                        portfolio={p}
                        onDirty={ownershipDirty}
                      />
                    </>
                  )}
                </>
              ) : activeTab === "delivery" ? (
                <section className="pw-panel">
                  <header className="pw-panel-heading">
                    <div>
                      <span className="pw-eyebrow">SERVICE COORDINATION</span>
                      <h2>Delivery planning</h2>
                      <p>
                        Agree handover and collection arrangements in the
                        customer’s service case.
                      </p>
                    </div>
                    <Truck size={27} />
                  </header>
                  <div className="pw-delivery-steps">
                    {[
                      [
                        "1",
                        "Confirm requirements",
                        "Review the item, quantity and destination with the customer.",
                      ],
                      [
                        "2",
                        "Agree arrangements",
                        "Confirm collection or delivery terms through private Messages.",
                      ],
                      [
                        "3",
                        "Record progress",
                        "Keep the existing request updated through completion.",
                      ],
                    ].map(([n, title, text]) => (
                      <article key={n}>
                        <span>{n}</span>
                        <h3>{title}</h3>
                        <p>{text}</p>
                      </article>
                    ))}
                  </div>
                  <div className="pw-inline-note">
                    Delivery is coordinated directly with the provider. No
                    courier booking or live parcel tracking is connected.
                  </div>
                  <div className="pw-inline-actions">
                    <Link className="pw-button primary" href={href("requests")}>
                      Open service cases <ArrowUpRight size={16} />
                    </Link>
                    <Link className="pw-button quiet" href={href("messages")}>
                      Open Messages
                    </Link>
                  </div>
                </section>
              ) : activeTab === "prescriptions" && !preview ? (
                <PrescriptionWorkspace
                  userId={user.id}
                  portfolioId={id}
                  onDirty={prescriptionDirty}
                />
              ) : activeTab === "prescriptions" ? (
                <PendingWorkflow
                  title="Prescription inquiry inbox"
                  subtitle="PHARMACY OPERATIONS"
                  description="A dedicated queue for safety-cleared original prescriptions, pharmacist review and customer quotes."
                  Icon={Pill}
                  steps={[
                    "Assigned inquiry",
                    "Original & scan status",
                    "Pharmacist review",
                    "Quote & follow-up",
                  ]}
                  columns={[
                    "Inquiry",
                    "Original file",
                    "Safety check",
                    "Assigned reviewer",
                    "Quote status",
                  ]}
                  note="Prescription intake and review are not connected yet. Use existing Messages for general service coordination; prescription uploads and dispensing decisions are unavailable here."
                />
              ) : activeTab === "incoming" && !preview ? (
                <FacilityWorkspace facilityId={id} />
              ) : activeTab === "incoming" ? (
                <PendingWorkflow
                  title="Incoming ambulances & facility handover"
                  subtitle="RECEIVING FACILITY"
                  description="A receiving desk for destination acceptance, readiness, arrival and auditable handover."
                  Icon={Truck}
                  steps={[
                    "Destination request",
                    "Confirm readiness",
                    "Arrival & handover",
                    "Close case",
                  ]}
                  columns={[
                    "Trip reference",
                    "Vehicle",
                    "Destination status",
                    "Arrival",
                    "Handover",
                  ]}
                  note="Facility handover is not connected yet. This view does not confirm dispatch, vehicle arrival or receiving capacity."
                />
              ) : activeTab === "fleet" ? (
                <section className="pw-panel">
                  <span className="pw-eyebrow">OPTIONAL AMBULANCE SERVICE</span>
                  <h2>Vehicles & approval</h2>
                  <p>
                    Register vehicles under your ambulance business. Admin
                    approval is required before they can serve customer
                    requests.
                  </p>
                  <Link className="pw-button primary" href={edit("vehicles")}>
                    Open vehicle register <ArrowUpRight size={16} />
                  </Link>
                  <div className="pw-inline-note">
                    Vehicle registration is separate from live availability.
                    Tracking starts only through the approved ambulance
                    workflow.
                  </div>
                </section>
              ) : activeTab === "plans" && !preview ? (
                <BillingWorkspace user={user} portfolioId={id} />
              ) : activeTab === "performance" && !preview ? (
                <OversightWorkspace
                  user={user}
                  section="performance"
                  portfolioId={id}
                />
              ) : activeTab === "performance" ? (
                <section className="pw-panel">
                  <span className="pw-eyebrow">BUSINESS INSIGHTS</span>
                  <h2>Performance & coverage</h2>
                  <p>
                    Your catalogue and verification snapshot. A dated request
                    funnel and audited report exports will follow.
                  </p>
                  <div className="pw-metrics">
                    {[
                      ["Catalogue entries", p.services.length],
                      [
                        "Services",
                        p.services.filter((s) => s.kind !== "product").length,
                      ],
                      [
                        "Products",
                        p.services.filter((s) => s.kind === "product").length,
                      ],
                      ["Evidence files", detail!.documents.length],
                    ].map(([name, value]) => (
                      <article key={name}>
                        <span>{name}</span>
                        <strong>{value}</strong>
                        <small>Current selected business</small>
                      </article>
                    ))}
                  </div>
                  <PendingWorkflow
                    title="Request performance"
                    subtitle="REPORTING"
                    description="A consistent date range, status distribution and defined completion measures."
                    Icon={ClipboardList}
                    columns={[
                      "Period",
                      "Requests received",
                      "Accepted",
                      "Completed",
                      "Closed",
                    ]}
                    steps={[]}
                    note="Dated reporting is not connected yet. The numbers above are current profile counts, not activity or revenue estimates."
                  />
                </section>
              ) : (
                <PendingWorkflow
                  title="Plan & billing"
                  subtitle="BUSINESS ACCOUNT"
                  description="Review your plan, renewal dates, invoices and payment history in one place."
                  Icon={Wallet}
                  steps={[
                    "Current plan",
                    "Renewal",
                    "Invoices",
                    "Payment history",
                  ]}
                  columns={[
                    "Invoice",
                    "Period",
                    "Amount",
                    "Payment status",
                    "Receipt",
                  ]}
                  note="Plans and payment processing are not connected yet. No charges or trial expiry are invented, and no payment details are collected."
                />
              )}
            </div>
            <footer className="pw-workspace-footer">
              <ShieldCheck size={14} />
              <span>{p.name} · Business-scoped workspace</span>
              <Link href={href("provider-help")}>
                <CircleHelp size={14} />
                Provider guide
              </Link>
              {dirty && <strong>Unsaved changes</strong>}
            </footer>
          </>
        )
      )}
    </div>
  );
}
export function PreviewModule({
  title,
  description,
  columns,
}: {
  title: string;
  description: string;
  columns: string[];
}) {
  return (
    <section className="pw-panel">
      <h2>{title}</h2>
      <p>{description}</p>
      <div className="pw-table-wrap">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
        </table>
      </div>
      <div className="pw-empty">
        <ClipboardList size={30} />
        <h3>No sample records</h3>
        <p>
          Design preview. Live records load only in the signed-in workspace.
        </p>
      </div>
    </section>
  );
}
export function PendingWorkflow({
  title,
  subtitle,
  description,
  Icon,
  steps,
  columns,
  note,
}: {
  title: string;
  subtitle: string;
  description: string;
  Icon: typeof Pill;
  steps: string[];
  columns: string[];
  note: string;
}) {
  return (
    <section className="pw-panel pw-pending-workflow">
      <header className="pw-panel-heading">
        <div>
          <span className="pw-eyebrow">{subtitle}</span>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <Icon size={28} />
      </header>
      {steps.length > 0 && (
        <ol className="pw-process">
          {steps.map((s, i) => (
            <li key={s}>
              <span>{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
      )}
      <div className="pw-toolbar">
        <span className="pw-tag pending">Not connected yet</span>
        <button className="pw-button quiet" disabled>
          <ArrowDownToLine size={15} />
          Export
        </button>
      </div>
      <div className="pw-table-wrap">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
        </table>
      </div>
      <div className="pw-empty">
        <Icon size={33} />
        <h3>This workflow is being prepared</h3>
        <p>{note}</p>
      </div>
    </section>
  );
}
