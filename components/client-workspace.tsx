"use client";
import { categoryLabel, categoryCapabilities } from "@/lib/service-categories";
import { AmbulanceWorkspace } from "./ambulance-workspace";
import { CatalogueImport } from "./catalogue-import";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { KenyaLocationFields } from "./kenya-location-fields";
import { InsuranceSelector } from "./insurance-controls";
import { LocationMap } from "./location-map";
import { LocationOperations } from "./location-operations";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Building2,
  Plus,
  ArrowLeft,
  ArrowUpRight,
  FileCheck2,
  ShieldCheck,
  Clock,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Trash2,
  Save,
  Send,
  Archive,
  RefreshCw,
  ChevronRight,
  BriefcaseBusiness,
} from "lucide-react";
import { api, ApiError, type ValidationIssue } from "@/lib/api";
import {
  preparePortfolioDraft,
  correctionSection,
} from "@/lib/portfolio-draft";
import { ActionFeedback } from "./action-feedback";
import { PremiumIcon } from "./premium-icon";
import type {
  BusinessProfile,
  ClientDetail,
  ClientOptions,
  ClientPortfolio,
  ClientWorkspaceProps,
  Evidence,
  OpeningHours,
  PortfolioForm,
} from "@/lib/client-types";
const labels: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Awaiting Admin review",
  ADMIN_RECOMMENDED: "Awaiting final approval",
  APPROVED: "Published",
  CHANGES_REQUESTED: "Changes requested",
};
const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const date = (value: string) =>
  new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium",
    timeZone: "Africa/Nairobi",
  }).format(new Date(value));
function empty(profile: BusinessProfile | null): PortfolioForm {
  return {
    name: "",
    category: "Hospital / clinic",
    county: profile?.county ?? "",
    address: profile?.address ?? "",
    phone: profile?.contactPhone ?? "",
    registrationNumber: profile?.registrationNumber ?? "",
    description: "",
    licensingAuthority: "",
    licenseNumber: "",
    insurance: [],
    insuranceProviderIds: [],
    insurancePlanIds: [],
    services: [],
    latitude: null,
    longitude: null,
    categoryDetails: {},
    openingHours: [],
    revision: 0,
  };
}
function normalize(p: ClientPortfolio): PortfolioForm {
  return {
    name: p.name,
    category: p.category,
    county: p.county,
    estate: p.estate ?? "",
    countyCode: p.county_code ?? "",
    constituencyCode: p.constituency_code ?? "",
    wardCode: p.ward_code ?? "",
    subcounty: p.subcounty ?? "",
    address: p.address,
    phone: p.phone,
    registrationNumber: p.registration_number,
    description: p.description,
    licensingAuthority: p.licensing_authority,
    licenseNumber: p.license_number,
    insurance: p.insurance,
    insuranceProviderIds: p.insurance_provider_ids ?? [],
    insurancePlanIds: p.insurance_plan_ids ?? [],
    services: p.services.map((s) => ({
      ...s,
      price: s.price === null ? null : Number(s.price),
      priceType: s.priceType ?? (s.price === null ? "quote" : "fixed"),
    })),
    latitude: p.latitude,
    longitude: p.longitude,
    categoryDetails: p.category_details,
    openingHours: p.opening_hours,
    revision: p.revision,
  };
}
function Status({ p }: { p: ClientPortfolio }) {
  return (
    <span
      className={`client-status ${p.archived_at ? "archived" : p.status.toLowerCase()}`}
    >
      {p.archived_at ? "Archived" : labels[p.status]}
    </span>
  );
}
function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="client-field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function ClientWorkspace({ user }: ClientWorkspaceProps) {
  const business = user.role === "BUSINESS";
  const router = useRouter();
  const params = useSearchParams();
  const create = params.get("create") === "1";
  const rawPortfolio = params.get("portfolio") ?? "";
  const requestedPortfolio = /^[a-f0-9-]{36}$/i.test(rawPortfolio)
    ? rawPortfolio
    : "";
  const requestedTab = params.get("tab") ?? "details";
  const initialQuery = (params.get("q") ?? "").slice(0, 100);
  const [options, setOptions] = useState<ClientOptions | null>(null),
    [profile, setProfile] = useState<BusinessProfile | null>(null),
    [list, setList] = useState<ClientPortfolio[]>([]),
    [counts, setCounts] = useState<Record<string, number>>({}),
    [offset, setOffset] = useState(0),
    [next, setNext] = useState<number | null>(null),
    [status, setStatus] = useState(
      [
        "DRAFT",
        "SUBMITTED",
        "ADMIN_RECOMMENDED",
        "APPROVED",
        "CHANGES_REQUESTED",
      ].includes(params.get("status") ?? "")
        ? params.get("status")!
        : business
          ? ""
          : "SUBMITTED",
    ),
    [archived, setArchived] = useState(false),
    [search, setSearch] = useState(initialQuery),
    [query, setQuery] = useState(initialQuery),
    [pane, setPane] = useState(
      params.get("view") === "profile" ? "profile" : "portfolios",
    ),
    [tab, setTab] = useState("details"),
    [detail, setDetail] = useState<ClientDetail | null>(null),
    [form, setForm] = useState<PortfolioForm | null>(null),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [reviewNote, setReviewNote] = useState(""),
    [registrationChecked, setRegistrationChecked] = useState(false),
    [pending, setPending] = useState("");
  const [catalogueSearch, setCatalogueSearch] = useState("");
  const [corrections, setCorrections] = useState<ValidationIssue[]>([]);
  const [busyLabel, setBusyLabel] = useState("Processing request…");
  const actionInFlight = useRef(false);
  const [cataloguePage, setCataloguePage] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const [operationsDirty, setOperationsDirty] = useState(false);
  const dirty =
    operationsDirty ||
    Boolean(
      form &&
      (detail
        ? JSON.stringify(form) !== JSON.stringify(normalize(detail.portfolio))
        : form.name.trim()),
    );
  useUnsavedChanges(dirty);
  function leaveEditor() {
    if (
      dirty &&
      !window.confirm("Leave this portfolio without saving your changes?")
    )
      return;
    setOperationsDirty(false);
    setForm(null);
    setDetail(null);
    if (business && requestedPortfolio)
      router.replace("/dashboard/portfolios", { scroll: false });
    setPending("");
    setError("");
    setCorrections([]);
  }
  const path = () =>
    `portfolios?offset=${offset}&archived=${archived}${status ? `&status=${status}` : ""}${query ? `&q=${encodeURIComponent(query)}` : ""}`;
  useEffect(() => {
    let active = true;
    Promise.all([
      api<ClientOptions>("portfolios/options"),
      business
        ? api<{ profile: BusinessProfile | null }>("client/profile")
        : Promise.resolve({ profile: null }),
      requestedPortfolio
        ? api<ClientDetail>(`portfolios/${requestedPortfolio}`)
        : Promise.resolve(null),
    ])
      .then(([o, p, selected]) => {
        if (active) {
          setOptions(o);
          setProfile(p.profile);
          if (selected && !create) {
            setDetail(selected);
            setForm(normalize(selected.portfolio));
            const tabs = [
              "details",
              "services",
              "location",
              "documents",
              "history",
              ...(business
                ? [
                    "operations",
                    ...(selected.portfolio.category === "Ambulance service"
                      ? ["vehicles"]
                      : []),
                  ]
                : []),
            ];
            setTab(
              !business
                ? "documents"
                : tabs.includes(requestedTab)
                  ? requestedTab
                  : "details",
            );
          }
          if (business && create) {
            setDetail(null);
            setForm(empty(p.profile));
            setTab("details");
            router.replace("/dashboard/portfolios", { scroll: false });
          }
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [business, create, router, requestedPortfolio, requestedTab]);
  useEffect(() => {
    let active = true;
    const url = `portfolios?offset=${offset}&archived=${archived}${status ? `&status=${status}` : ""}${query ? `&q=${encodeURIComponent(query)}` : ""}`;
    api<{
      portfolios: ClientPortfolio[];
      counts: Record<string, number>;
      nextOffset: number | null;
    }>(url)
      .then((r) => {
        if (active) {
          setList(r.portfolios);
          setCounts(r.counts);
          setNext(r.nextOffset);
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
  }, [offset, status, archived, query]);
  async function refresh() {
    const r = await api<{
      portfolios: ClientPortfolio[];
      counts: Record<string, number>;
      nextOffset: number | null;
    }>(path());
    setList(r.portfolios);
    setCounts(r.counts);
    setNext(r.nextOffset);
  }
  async function run(work: () => Promise<void>, label = "Processing request…") {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setBusyLabel(label);
    setBusy(true);
    setError("");
    setMessage("");
    setCorrections([]);
    try {
      await work();
    } catch (e) {
      if (e instanceof ApiError && e.issues.length && form) {
        setCorrections(e.issues);
        showCorrection(e.issues[0]);
      }
      setError(
        e instanceof Error ? e.message : "The request could not be completed.",
      );
    } finally {
      actionInFlight.current = false;
      setBusy(false);
    }
  }
  function showCorrection(issue: ValidationIssue) {
    setTab(correctionSection(issue.field, issue.message));
    const offering = /^services\.(\d+)/.exec(issue.field);
    if (offering) {
      setCatalogueSearch("");
      setCataloguePage(Math.floor(Number(offering[1]) / 12));
    }
  }
  async function open(id: string) {
    const result = await api<ClientDetail>(`portfolios/${id}`);
    setDetail(result);
    setForm(normalize(result.portfolio));
    if (!business) setTab("documents");
    setReviewNote("");
    setRegistrationChecked(false);
    setPending("");
    setCorrections([]);
  }
  async function persist() {
    if (!form) throw new Error("Choose a portfolio.");
    const revision = form.revision;
    const draft = preparePortfolioDraft(form);
    const catalogueOnly =
      detail?.portfolio.status === "APPROVED" && tab === "services";
    const result = await api<{ portfolio: ClientPortfolio; message: string }>(
      catalogueOnly
        ? `portfolios/${detail!.portfolio.id}/catalogue`
        : detail
          ? `portfolios/${detail.portfolio.id}`
          : "portfolios",
      catalogueOnly
        ? {
            revision,
            services: draft.services,
            insurance: draft.insurance,
            insuranceProviderIds: draft.insuranceProviderIds,
            insurancePlanIds: draft.insurancePlanIds,
          }
        : detail
          ? { ...draft, revision }
          : draft,
    );
    // The write has committed. Retain its ID even when a subsequent read fails.
    setDetail((previous) =>
      previous
        ? { ...previous, portfolio: result.portfolio }
        : {
            portfolio: result.portfolio,
            businessProfile: profile,
            documents: [],
            requirements: [
              "Refresh the saved draft before submitting it for review.",
            ],
            submissions: [],
            history: [],
            submissionSnapshot: null,
          },
    );
    setForm(normalize(result.portfolio));
    try {
      await open(result.portfolio.id);
      await refresh();
    } catch {
      setError(
        "Your changes were saved successfully. The latest view could not be loaded. Use Reload saved version to refresh; you do not need to create another draft.",
      );
    }
    return result.portfolio;
  }
  function patch<K extends keyof PortfolioForm>(
    key: K,
    value: PortfolioForm[K],
  ) {
    setForm((previous) => (previous ? { ...previous, [key]: value } : null));
  }
  const editable =
    business &&
    !detail?.portfolio.archived_at &&
    (!detail ||
      ["DRAFT", "CHANGES_REQUESTED"].includes(detail.portfolio.status));
  const catalogueEditable =
    editable ||
    Boolean(
      business &&
      detail?.portfolio.status === "APPROVED" &&
      !detail.portfolio.archived_at,
    );
  async function download(doc: Evidence) {
    const response = await fetch(
      `/api/v1/portfolios/${detail!.portfolio.id}/documents/${doc.id}/download`,
      {
        cache: "no-store",
        credentials: "same-origin",
        signal: AbortSignal.timeout(30000),
      },
    );
    if (!response.ok) {
      const data = await response
        .json()
        .catch(() => ({ error: "Download failed." }));
      throw new Error(data.error);
    }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = doc.filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function action(actionName: string) {
    if (!detail) return;
    await api(`portfolios/${detail.portfolio.id}/action/${actionName}`, {
      revision: detail.portfolio.revision,
      note: reviewNote,
    });
    await open(detail.portfolio.id);
    await refresh();
    setMessage("Portfolio access updated.");
  }
  async function approveRegistration() {
    if (!detail) return;
    const result = await api<{ revision: number }>(
      `portfolios/${detail.portfolio.id}/review/approve`,
      {
        revision: detail.portfolio.revision,
        note:
          reviewNote.trim() ||
          "Business registration details and verification documents reviewed.",
        checked: registrationChecked,
        reviewedDocumentIds: detail.documents.map((d) => d.id),
      },
    );
    // The decision is committed. A failed read afterwards must not invite another approval.
    const approved = {
      ...detail.portfolio,
      status: "APPROVED" as const,
      revision: result.revision,
    };
    setDetail({ ...detail, portfolio: approved });
    setForm(normalize(approved));
    setMessage(
      "Registration approved. The listing is published and the owner’s notification is queued.",
    );
    try {
      await open(detail.portfolio.id);
      await refresh();
    } catch {
      setError(
        "Registration approved successfully. The latest view could not be loaded. Reopen the registration to refresh it; do not submit the decision again.",
      );
    }
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return (
    <div className="client-module">
      <div className="client-page-heading">
        <div>
          <span className="eyebrow">
            {business ? "YOUR BUSINESS NETWORK" : "PROVIDER VERIFICATION"}
          </span>
          <h1>
            {form
              ? detail
                ? detail.portfolio.name
                : "Register a business location"
              : business
                ? "Your businesses."
                : "Review the provider network."}
          </h1>
          <p>
            {form
              ? "Keep each service location, offering and verification record in one place."
              : business
                ? "Register each business or branch with its own location. Complete the profile and evidence, then submit it for pinnaa approval."
                : "Check the evidence, record your decision, and keep listings current."}
          </p>
        </div>
        {!form && business && pane === "portfolios" && (
          <button
            className="button primary"
            disabled={!options || busy}
            onClick={() => {
              setForm(empty(profile));
              setDetail(null);
              setTab("details");
              setMessage("");
              setError("");
            }}
          >
            <PremiumIcon name="add" size={23} /> Register business location
          </button>
        )}
        {form && (
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => {
              leaveEditor();
            }}
          >
            <ArrowLeft size={17} /> All portfolios
          </button>
        )}
      </div>
      <ActionFeedback
        busy={busy}
        pending={busyLabel}
        error={error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
        }}
        onRetry={
          !business
            ? () =>
                void run(async () => {
                  if (detail) await open(detail.portfolio.id);
                  await refresh();
                  setMessage("Registration view refreshed.");
                }, "Refreshing registration…")
            : undefined
        }
      />
      {!form && (
        <>
          <div className="client-metrics">
            {[
              ["Portfolios", total],
              ["Published", counts.APPROVED ?? 0],
              [
                "In review",
                (counts.SUBMITTED ?? 0) + (counts.ADMIN_RECOMMENDED ?? 0),
              ],
              [
                "Need attention",
                (counts.CHANGES_REQUESTED ?? 0) + (counts.DRAFT ?? 0),
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          {business && (
            <div className="client-primary-tabs">
              <button
                className={pane === "portfolios" ? "active" : ""}
                onClick={() => setPane("portfolios")}
              >
                <Building2 size={17} /> Business locations
              </button>
              <button
                className={pane === "profile" ? "active" : ""}
                onClick={() => setPane("profile")}
              >
                <BriefcaseBusiness size={17} /> Business profile{" "}
                {!profile && <span className="client-dot" />}
              </button>
            </div>
          )}
          {business && pane === "profile" ? (
            <BusinessProfileForm
              key={profile?.revision ?? 0}
              initial={profile}
              userName={user.name}
              email={user.email}
              onSave={(value) =>
                run(async () => {
                  const result = await api<{
                    profile: BusinessProfile;
                    message: string;
                  }>("client/profile", value);
                  setProfile(result.profile);
                  setMessage(result.message);
                })
              }
              busy={busy}
            />
          ) : (
            <>
              {business && !profile && (
                <div className="client-onboarding-callout">
                  <ShieldCheck size={24} />
                  <div>
                    <strong>Start with your business identity.</strong>
                    <p>
                      Complete your owner profile, register each business
                      location, add its map pin and verification documents, then
                      submit it for pinnaa review. Each location is approved
                      separately.
                    </p>
                  </div>
                  <button
                    className="button secondary"
                    onClick={() => setPane("profile")}
                  >
                    Complete profile <ChevronRight size={16} />
                  </button>
                </div>
              )}
              <section className="panel client-list-panel">
                <div className="client-list-toolbar">
                  <div className="client-filters">
                    <label>
                      <span className="sr-only">Portfolio status</span>
                      <select
                        value={archived ? "ARCHIVED" : status}
                        onChange={(e) => {
                          setArchived(e.target.value === "ARCHIVED");
                          setStatus(
                            e.target.value === "ARCHIVED" ? "" : e.target.value,
                          );
                          setOffset(0);
                          setLoading(true);
                        }}
                      >
                        <option value="">All portfolios</option>
                        {Object.entries(labels).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                        <option value="ARCHIVED">Archived</option>
                      </select>
                    </label>
                  </div>
                  <form
                    className="client-search"
                    onSubmit={(e) => {
                      e.preventDefault();
                      setQuery(search);
                      setOffset(0);
                      setLoading(true);
                    }}
                  >
                    <PremiumIcon name="search" size={19} />
                    <input
                      aria-label="Search portfolios"
                      placeholder="Search name or county"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      maxLength={100}
                    />
                    <button className="button secondary" type="submit">
                      Search
                    </button>
                  </form>
                </div>
                {loading ? (
                  <div className="client-empty">
                    <LoaderCircle className="spin" /> Loading portfolios…
                  </div>
                ) : list.length ? (
                  <div className="client-portfolio-grid">
                    {list.map((p) => (
                      <article className="client-portfolio-card" key={p.id}>
                        <div className="client-card-top">
                          <span className="client-category-icon">
                            <Building2 size={24} />
                          </span>
                          <Status p={p} />
                        </div>
                        <span className="client-category">
                          {categoryLabel(p.category)}
                        </span>
                        <h2>{p.name}</h2>
                        <p className="client-card-location">
                          <PremiumIcon name="location" size={19} />
                          {p.county || "Location needed"}
                          {p.address && ` · ${p.address}`}
                        </p>
                        {!business && (
                          <p className="client-owner">
                            {p.owner_name} · {p.owner_email}
                          </p>
                        )}
                        <p className="client-card-description">
                          {p.description ||
                            "Add the services, location and documents for this portfolio."}
                        </p>
                        <div className="client-card-facts">
                          <span>{p.services.length} services</span>
                          <span>
                            {p.insurance.length
                              ? `${p.insurance.length} insurance plans`
                              : "Self-pay / no plans listed"}
                          </span>
                        </div>
                        {p.review_note && (
                          <div className="client-review-note">
                            <FileCheck2 size={16} />
                            <span>{p.review_note}</span>
                          </div>
                        )}
                        {p.verification_expires_on && (
                          <p className="client-expiry">
                            <Clock size={14} /> Verified through{" "}
                            {date(p.verification_expires_on)}
                          </p>
                        )}
                        <button
                          className="button secondary full-width"
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              await open(p.id);
                              setTab(business ? "details" : "documents");
                            })
                          }
                        >
                          {business ? "Manage business" : "Review portfolio"}
                          <ArrowUpRight size={17} />
                        </button>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="client-empty">
                    <Building2 size={32} />
                    <h2>
                      {business
                        ? "Your next connection starts here."
                        : "No portfolios in this queue."}
                    </h2>
                    <p>
                      {business
                        ? "Add your business details, location and verification documents. Products, prices and hours can wait."
                        : "Submitted portfolios will appear when a business is ready for review."}
                    </p>
                  </div>
                )}
                <div className="client-pagination">
                  <span>
                    {list.length
                      ? `${offset + 1}–${offset + list.length}`
                      : "0"}{" "}
                    shown
                  </span>
                  <div>
                    {offset > 0 && (
                      <button
                        className="button secondary"
                        onClick={() => {
                          setOffset(offset - 50);
                          setLoading(true);
                        }}
                      >
                        Previous
                      </button>
                    )}
                    {next !== null && (
                      <button
                        className="button secondary"
                        onClick={() => {
                          setOffset(next);
                          setLoading(true);
                        }}
                      >
                        Next
                      </button>
                    )}
                  </div>
                </div>
              </section>
            </>
          )}
        </>
      )}
      {form && (
        <>
          {detail && (
            <div className="client-editor-summary">
              <Status p={detail.portfolio} />
              <span>Revision {detail.portfolio.revision}</span>
              {detail.portfolio.verification_expires_on && (
                <span>
                  Verification expires{" "}
                  {date(detail.portfolio.verification_expires_on)}
                </span>
              )}
              <button
                className="button secondary"
                type="button"
                disabled={busy}
                onClick={() => {
                  if (
                    !dirty ||
                    window.confirm("Discard unsaved changes and reload?")
                  ) {
                    setOperationsDirty(false);
                    void run(() => open(detail.portfolio.id));
                  }
                }}
              >
                <RefreshCw size={14} /> Reload saved version
              </button>
            </div>
          )}
          {detail?.portfolio.review_note && (
            <div className="notice client-latest-note">
              <strong>Latest review note</strong>
              <p>{detail.portfolio.review_note}</p>
            </div>
          )}
          <div className="client-editor-layout">
            <nav className="client-editor-nav" aria-label="Portfolio sections">
              {[
                ["details", "Portfolio details"],
                [
                  "services",
                  categoryCapabilities(form.category, form.categoryDetails)
                    .insurance
                    ? "Catalogue & insurance (optional)"
                    : "Catalogue (optional)",
                ],
                ["location", "Location & optional hours"],
                ["documents", "Verification documents"],
                ["history", "Review history"],
                ...(business &&
                detail?.portfolio.category === "Ambulance service"
                  ? [["vehicles", "Vehicles & approval"]]
                  : []),
                ...(business && detail
                  ? [
                      [
                        "operations",
                        categoryCapabilities(
                          form.category,
                          form.categoryDetails,
                        ).inventory
                          ? "Availability & stock"
                          : "Availability",
                      ],
                    ]
                  : []),
              ].map(([key, label], index) => (
                <button
                  key={key}
                  className={tab === key ? "active" : ""}
                  onClick={() => setTab(key)}
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  {label}
                </button>
              ))}
            </nav>
            <div className="client-editor-content">
              {corrections.length > 0 && (
                <section
                  className="registration-corrections"
                  aria-label="Registration corrections"
                >
                  <h2>Check these entries</h2>
                  <p>
                    Your changes are still here. Select an entry to open its
                    section.
                  </p>
                  <ul>
                    {corrections.map((issue, index) => (
                      <li key={`${issue.field}:${index}`}>
                        <button
                          type="button"
                          onClick={() => showCorrection(issue)}
                        >
                          <strong>{issue.label}</strong>: {issue.message}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <form
                ref={formRef}
                className="panel client-editor-panel"
                hidden={tab === "vehicles"}
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    const saved = await persist();
                    setMessage(
                      saved.status === "APPROVED"
                        ? "Catalogue saved. Your registration stays approved."
                        : "Business draft saved. Your catalogue changes have been saved with it.",
                    );
                  });
                }}
              >
                {tab === "details" && (
                  <>
                    <SectionTitle
                      eyebrow="01 / IDENTITY"
                      title="Introduce this portfolio"
                      description="Use the trading name and registration details for this service location."
                    />
                    <fieldset
                      disabled={!editable || busy}
                      className="client-fields"
                    >
                      <Field label="Portfolio name">
                        <input
                          value={form.name}
                          onChange={(e) => patch("name", e.target.value)}
                          minLength={2}
                          maxLength={150}
                          required
                          placeholder="e.g. Westlands Care Clinic"
                        />
                      </Field>
                      <Field label="Service category">
                        <select
                          value={form.category}
                          onChange={(e) => {
                            if (
                              form.services.some((s) => s.kind === "product") &&
                              !categoryCapabilities(e.target.value).inventory
                            ) {
                              setError(
                                "This category does not support product inventory. Remove or transfer existing products before changing the category.",
                              );
                              return;
                            }
                            if (
                              (form.insurance.length ||
                                form.insuranceProviderIds?.length) &&
                              !categoryCapabilities(e.target.value).insurance
                            ) {
                              if (
                                !window.confirm(
                                  "This service does not accept human medical insurance. Clear the selected cover declarations and change category?",
                                )
                              )
                                return;
                              patch("insurance", []);
                              patch("insuranceProviderIds", []);
                              patch("insurancePlanIds", []);
                            }
                            patch("category", e.target.value);
                            patch("categoryDetails", {});
                          }}
                        >
                          {Object.keys(options?.categories ?? {})
                            .filter(
                              (c) =>
                                c !== "Other service" ||
                                form.category === "Other service",
                            )
                            .map((c) => (
                              <option key={c} value={c}>
                                {categoryLabel(c)}
                              </option>
                            ))}
                        </select>
                      </Field>
                      <Field label="Registration number">
                        <input
                          value={form.registrationNumber}
                          maxLength={100}
                          onChange={(e) =>
                            patch("registrationNumber", e.target.value)
                          }
                        />
                      </Field>
                      <Field
                        label="Contact phone"
                        hint="Use international format, for example +254712345678."
                      >
                        <input
                          type="tel"
                          value={form.phone}
                          maxLength={30}
                          onChange={(e) => patch("phone", e.target.value)}
                        />
                      </Field>
                      <Field label="Licensing / authorising body">
                        <input
                          value={form.licensingAuthority}
                          maxLength={150}
                          onChange={(e) =>
                            patch("licensingAuthority", e.target.value)
                          }
                          placeholder="Name of the issuing authority"
                        />
                      </Field>
                      <Field label="Licence / authorisation number">
                        <input
                          value={form.licenseNumber}
                          maxLength={100}
                          onChange={(e) =>
                            patch("licenseNumber", e.target.value)
                          }
                        />
                      </Field>
                      <div className="client-field-wide">
                        <Field
                          label="About this portfolio"
                          hint="Optional. You can add more about your services later."
                        >
                          <textarea
                            value={form.description}
                            onChange={(e) =>
                              patch("description", e.target.value)
                            }
                            maxLength={2000}
                            rows={4}
                            placeholder="Describe your services, facilities and who you serve."
                          />
                        </Field>
                      </div>
                    </fieldset>
                    {form.category === "Laboratory" && (
                      <label className="laboratory-domain">
                        Laboratory domain
                        <select
                          value={String(
                            form.categoryDetails.laboratoryDomain ?? "",
                          )}
                          onChange={(e) =>
                            patch("categoryDetails", {
                              ...form.categoryDetails,
                              laboratoryDomain: e.target.value,
                            })
                          }
                        >
                          <option value="">
                            Choose before submitting for approval
                          </option>
                          <option>Medical</option>
                          <option>Agricultural</option>
                          <option>Medical and agricultural</option>
                        </select>
                      </label>
                    )}
                    <details className="ops-hours">
                      <summary>Additional service details — optional</summary>
                      <h3 className="client-subheading">
                        {categoryLabel(form.category)} details
                      </h3>
                      <fieldset
                        disabled={!editable || busy}
                        className="client-fields"
                      >
                        {options?.categories[form.category]
                          ?.filter((field) => field.key !== "laboratoryDomain")
                          .map((field) => (
                            <Field
                              key={field.key}
                              label={field.label}
                              hint={
                                field.type === "list"
                                  ? "Separate items with commas."
                                  : undefined
                              }
                            >
                              {field.type === "boolean" ? (
                                <select
                                  value={
                                    form.categoryDetails[field.key] ===
                                    undefined
                                      ? ""
                                      : String(form.categoryDetails[field.key])
                                  }
                                  onChange={(e) =>
                                    patch("categoryDetails", {
                                      ...form.categoryDetails,
                                      [field.key]: e.target.value === "true",
                                    })
                                  }
                                >
                                  <option value="" disabled>
                                    Choose an option
                                  </option>
                                  <option value="true">Yes</option>
                                  <option value="false">No</option>
                                </select>
                              ) : field.type === "select" ? (
                                <select
                                  value={String(
                                    form.categoryDetails[field.key] ?? "",
                                  )}
                                  onChange={(e) =>
                                    patch("categoryDetails", {
                                      ...form.categoryDetails,
                                      [field.key]: e.target.value,
                                    })
                                  }
                                >
                                  <option value="" disabled>
                                    Choose an option
                                  </option>
                                  {field.options?.map((o) => (
                                    <option key={o}>{o}</option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type={
                                    field.type === "number" ? "number" : "text"
                                  }
                                  min={field.type === "number" ? 1 : undefined}
                                  max={
                                    field.type === "number" ? 500 : undefined
                                  }
                                  value={
                                    Array.isArray(
                                      form.categoryDetails[field.key],
                                    )
                                      ? (
                                          form.categoryDetails[
                                            field.key
                                          ] as string[]
                                        ).join(", ")
                                      : String(
                                          form.categoryDetails[field.key] ?? "",
                                        )
                                  }
                                  maxLength={field.type === "list" ? 2000 : 500}
                                  onChange={(e) =>
                                    patch("categoryDetails", {
                                      ...form.categoryDetails,
                                      [field.key]:
                                        field.type === "list"
                                          ? e.target.value
                                              .split(",")
                                              .map((v) => v.trim())
                                          : field.type === "number"
                                            ? Number(e.target.value)
                                            : e.target.value,
                                    })
                                  }
                                />
                              )}
                            </Field>
                          ))}
                      </fieldset>{" "}
                    </details>
                  </>
                )}
                {tab === "services" && (
                  <>
                    <SectionTitle
                      eyebrow="02 / OFFERINGS"
                      title="Help customers compare"
                      description={
                        form.category === "Insurance provider"
                          ? "Describe the medical covers and enquiry services you offer. Use On request when a customer needs an individual quote."
                          : categoryCapabilities(
                                form.category,
                                form.categoryDetails,
                              ).inventory
                            ? "List the services or products available at this location. Prices are in Kenyan shillings."
                            : "List the services available at this location and their charges in Kenyan shillings."
                      }
                    />
                    <fieldset disabled={!catalogueEditable || busy}>
                      <label className="client-field">
                        Find an offering
                        <input
                          type="search"
                          value={catalogueSearch}
                          maxLength={100}
                          placeholder={
                            categoryCapabilities(
                              form.category,
                              form.categoryDetails,
                            ).inventory
                              ? "Search name or SKU"
                              : "Search service name"
                          }
                          onChange={(e) => {
                            setCatalogueSearch(e.target.value);
                            setCataloguePage(0);
                          }}
                        />
                      </label>
                      {catalogueEditable && (
                        <CatalogueImport
                          services={form.services}
                          onImport={(items) => {
                            patch("services", items);
                            setCatalogueSearch("");
                            setCataloguePage(0);
                          }}
                        />
                      )}
                      <div className="client-services">
                        {form.services
                          .map((service, index) => ({ service, index }))
                          .filter(({ service }) =>
                            `${service.name} ${service.sku ?? ""}`
                              .toLowerCase()
                              .includes(catalogueSearch.toLowerCase()),
                          )
                          .slice(cataloguePage * 12, (cataloguePage + 1) * 12)
                          .map(({ service, index }) => (
                            <div
                              className="client-service-row"
                              key={service.id ?? index}
                            >
                              <Field label={`Service ${index + 1}`}>
                                <input
                                  value={service.name}
                                  minLength={2}
                                  maxLength={100}
                                  placeholder="e.g. Consultation or medicine name"
                                  onChange={(e) =>
                                    patch(
                                      "services",
                                      form.services.map((s, i) =>
                                        i === index
                                          ? { ...s, name: e.target.value }
                                          : s,
                                      ),
                                    )
                                  }
                                />
                              </Field>
                              {service.kind === "product" && (
                                <>
                                  <Field label="SKU / reference">
                                    <input
                                      maxLength={60}
                                      value={service.sku ?? ""}
                                      onChange={(e) =>
                                        patch(
                                          "services",
                                          form.services.map((s, i) =>
                                            i === index
                                              ? { ...s, sku: e.target.value }
                                              : s,
                                          ),
                                        )
                                      }
                                    />
                                  </Field>
                                  <Field label="Stock unit">
                                    <input
                                      maxLength={40}
                                      placeholder="e.g. pack, item"
                                      value={service.unit ?? ""}
                                      onChange={(e) =>
                                        patch(
                                          "services",
                                          form.services.map((s, i) =>
                                            i === index
                                              ? { ...s, unit: e.target.value }
                                              : s,
                                          ),
                                        )
                                      }
                                    />
                                  </Field>
                                  <Field label="Low-stock alert level">
                                    <input
                                      type="number"
                                      min={0}
                                      max={1000000000}
                                      step={1}
                                      value={service.lowStockThreshold ?? 0}
                                      onChange={(e) =>
                                        patch(
                                          "services",
                                          form.services.map((s, i) =>
                                            i === index
                                              ? {
                                                  ...s,
                                                  lowStockThreshold: Number(
                                                    e.target.value,
                                                  ),
                                                }
                                              : s,
                                          ),
                                        )
                                      }
                                    />
                                  </Field>
                                </>
                              )}
                              {(categoryCapabilities(
                                form.category,
                                form.categoryDetails,
                              ).inventory ||
                                service.kind === "product") && (
                                <Field label="Offering type">
                                  <select
                                    value={service.kind ?? "service"}
                                    onChange={(e) =>
                                      patch(
                                        "services",
                                        form.services.map((s, i) =>
                                          i === index
                                            ? {
                                                ...s,
                                                kind: e.target.value as
                                                  "service" | "product",
                                              }
                                            : s,
                                        ),
                                      )
                                    }
                                  >
                                    <option value="service">Service</option>
                                    {(categoryCapabilities(
                                      form.category,
                                      form.categoryDetails,
                                    ).inventory ||
                                      service.kind === "product") && (
                                      <option value="product">Product</option>
                                    )}
                                  </select>
                                </Field>
                              )}
                              <Field label="Price basis">
                                <select
                                  value={service.priceType}
                                  onChange={(e) =>
                                    patch(
                                      "services",
                                      form.services.map((s, i) =>
                                        i === index
                                          ? {
                                              ...s,
                                              priceType: e.target
                                                .value as typeof s.priceType,
                                              price:
                                                e.target.value === "quote"
                                                  ? null
                                                  : s.price,
                                            }
                                          : s,
                                      ),
                                    )
                                  }
                                >
                                  <option value="fixed">Fixed price</option>
                                  <option value="from">From</option>
                                  <option value="quote">On request</option>
                                </select>
                              </Field>
                              <Field label="KES">
                                <input
                                  type="number"
                                  min={0}
                                  max={100000000}
                                  step="0.01"
                                  disabled={
                                    service.priceType === "quote" ||
                                    !catalogueEditable ||
                                    busy
                                  }
                                  value={service.price ?? ""}
                                  onChange={(e) =>
                                    patch(
                                      "services",
                                      form.services.map((s, i) =>
                                        i === index
                                          ? {
                                              ...s,
                                              price:
                                                e.target.value === ""
                                                  ? null
                                                  : Number(e.target.value),
                                            }
                                          : s,
                                      ),
                                    )
                                  }
                                />
                              </Field>
                              {catalogueEditable && (
                                <button
                                  className="icon-button"
                                  type="button"
                                  aria-label={`Remove service ${index + 1}`}
                                  onClick={() =>
                                    patch(
                                      "services",
                                      form.services.filter(
                                        (_, i) => i !== index,
                                      ),
                                    )
                                  }
                                >
                                  <Trash2 size={17} />
                                </button>
                              )}
                            </div>
                          ))}
                      </div>
                      <div className="ops-pagination">
                        <button
                          type="button"
                          className="button secondary"
                          disabled={cataloguePage === 0}
                          onClick={() => setCataloguePage((p) => p - 1)}
                        >
                          Previous offerings
                        </button>
                        <span>Page {cataloguePage + 1}</span>
                        <button
                          type="button"
                          className="button secondary"
                          disabled={
                            (cataloguePage + 1) * 12 >=
                            form.services.filter((s) =>
                              `${s.name} ${s.sku ?? ""}`
                                .toLowerCase()
                                .includes(catalogueSearch.toLowerCase()),
                            ).length
                          }
                          onClick={() => setCataloguePage((p) => p + 1)}
                        >
                          Next offerings
                        </button>
                      </div>
                      {catalogueEditable && (
                        <button
                          className="button secondary"
                          type="button"
                          disabled={form.services.length >= 1000}
                          onClick={() => {
                            setCatalogueSearch("");
                            setCataloguePage(
                              Math.floor(form.services.length / 12),
                            );
                            patch("services", [
                              ...form.services,
                              { name: "", price: null, priceType: "quote" },
                            ]);
                          }}
                        >
                          <Plus size={16} />{" "}
                          {categoryCapabilities(
                            form.category,
                            form.categoryDetails,
                          ).inventory
                            ? "Add service or product"
                            : form.category === "Insurance provider"
                              ? "Add cover or enquiry service"
                              : "Add service"}
                        </button>
                      )}
                      {categoryCapabilities(form.category, form.categoryDetails)
                        .insurance && (
                        <div className="client-subsection">
                          <InsuranceSelector
                            providerIds={form.insuranceProviderIds ?? []}
                            planIds={form.insurancePlanIds ?? []}
                            onChange={(providers, plans) => {
                              patch("insuranceProviderIds", providers);
                              patch("insurancePlanIds", plans);
                            }}
                          />
                          <Field
                            label="Other insurance labels (legacy)"
                            hint="For an unlisted insurer, add its name here. Select known insurers and exact plans above. Leave empty for self-pay."
                          >
                            <textarea
                              rows={3}
                              value={form.insurance.join(", ")}
                              maxLength={5000}
                              onChange={(e) =>
                                patch(
                                  "insurance",
                                  e.target.value
                                    .split(",")
                                    .map((s) => s.trim()),
                                )
                              }
                              placeholder="e.g. Jubilee, SHA"
                            />
                          </Field>
                        </div>
                      )}
                    </fieldset>
                  </>
                )}
                {detail && business && (
                  <div hidden={tab !== "operations"}>
                    <LocationOperations
                      key={detail.portfolio.id}
                      onDirtyChange={setOperationsDirty}
                      catalogueVersion={JSON.stringify(
                        detail.portfolio.services,
                      )}
                      id={detail.portfolio.id}
                      onSaved={async () => {
                        await open(detail.portfolio.id);
                        await refresh();
                      }}
                    />
                  </div>
                )}
                {tab === "location" && (
                  <>
                    <SectionTitle
                      eyebrow="03 / FINDABILITY"
                      title="Make it easy to find you"
                      description="Use the actual service location so customers can compare distance and price."
                    />
                    <LocationMap
                      picking
                      disabled={!editable || busy}
                      point={
                        form.latitude !== null && form.longitude !== null
                          ? { lat: form.latitude, lng: form.longitude }
                          : null
                      }
                      onPick={(point, address, place) => {
                        setForm((previous) =>
                          previous
                            ? {
                                ...previous,
                                latitude: point.lat,
                                longitude: point.lng,
                                ...(place?.county && !previous.countyCode
                                  ? { county: place.county }
                                  : {}),
                                ...(place?.estate
                                  ? { estate: place.estate }
                                  : {}),
                                ...(address
                                  ? { address: address.slice(0, 300) }
                                  : {}),
                              }
                            : null,
                        );
                      }}
                    />
                    <fieldset disabled={!editable || busy}>
                      <div className="client-fields">
                        <Field label="Estate / neighbourhood">
                          <input
                            value={form.estate ?? ""}
                            maxLength={100}
                            onChange={(e) => patch("estate", e.target.value)}
                          />
                        </Field>
                        <KenyaLocationFields
                          value={form}
                          county={form.county}
                          onChange={(area, county) =>
                            setForm((previous) =>
                              previous
                                ? { ...previous, ...area, county }
                                : null,
                            )
                          }
                        />
                        <Field label="Physical address">
                          <input
                            value={form.address}
                            maxLength={300}
                            onChange={(e) => patch("address", e.target.value)}
                            placeholder="Building, road and area"
                          />
                        </Field>
                        <Field label="Latitude">
                          <input
                            type="number"
                            min={-90}
                            max={90}
                            step="any"
                            value={form.latitude ?? ""}
                            onChange={(e) =>
                              patch(
                                "latitude",
                                e.target.value === ""
                                  ? null
                                  : Number(e.target.value),
                              )
                            }
                          />
                        </Field>
                        <Field label="Longitude">
                          <input
                            type="number"
                            min={-180}
                            max={180}
                            step="any"
                            value={form.longitude ?? ""}
                            onChange={(e) =>
                              patch(
                                "longitude",
                                e.target.value === ""
                                  ? null
                                  : Number(e.target.value),
                              )
                            }
                          />
                        </Field>
                      </div>
                      {editable && (
                        <button
                          className="button secondary"
                          type="button"
                          onClick={() => {
                            setError("");
                            navigator.geolocation.getCurrentPosition(
                              (p) => {
                                patch(
                                  "latitude",
                                  Number(p.coords.latitude.toFixed(6)),
                                );
                                patch(
                                  "longitude",
                                  Number(p.coords.longitude.toFixed(6)),
                                );
                                setMessage(
                                  "Location filled. Confirm it is the provider's actual service location before saving.",
                                );
                              },
                              () =>
                                setError(
                                  "Location could not be accessed. Enter the coordinates manually.",
                                ),
                              { enableHighAccuracy: true, timeout: 12000 },
                            );
                          }}
                        >
                          <PremiumIcon name="location" size={21} /> Use my
                          current location
                        </button>
                      )}
                      <details className="ops-hours">
                        <summary>
                          Opening hours — optional, set up later
                        </summary>
                        {!form.openingHours.length && editable && (
                          <button
                            type="button"
                            className="button secondary"
                            onClick={() =>
                              patch(
                                "openingHours",
                                days.map((_, day) => ({
                                  day,
                                  closed: day === 6,
                                  allDay: false,
                                  opens: "09:00",
                                  closes: "17:00",
                                  overnight: false,
                                })),
                              )
                            }
                          >
                            Add weekly hours
                          </button>
                        )}
                        <h3 className="client-subheading">Opening hours</h3>
                        <div className="client-hours">
                          {form.openingHours.map((hours, index) => (
                            <HoursRow
                              key={hours.day}
                              hours={hours}
                              disabled={!editable || busy}
                              onChange={(value) =>
                                patch(
                                  "openingHours",
                                  form.openingHours.map((h, i) =>
                                    i === index ? value : h,
                                  ),
                                )
                              }
                            />
                          ))}
                        </div>
                      </details>
                    </fieldset>
                  </>
                )}
                {tab === "documents" && (
                  <>
                    <SectionTitle
                      eyebrow="04 / VERIFICATION"
                      title="Evidence stays private"
                      description="Upload a registration certificate and a current operating licence or service authorisation. Only your business and pinnaa reviewers can download these documents."
                    />
                    {detail ? (
                      <>
                        <div className="client-evidence-list">
                          {detail.documents.map((doc) => (
                            <article key={doc.id} className="client-evidence">
                              <div className="client-evidence-heading">
                                <FileCheck2 size={22} />
                                <div>
                                  <strong>{doc.filename}</strong>
                                  <p>
                                    {doc.kind} ·{" "}
                                    {(doc.byte_size / 1024).toFixed(0)} KB
                                  </p>
                                </div>
                              </div>
                              <dl>
                                <div>
                                  <dt>Document no.</dt>
                                  <dd>{doc.document_number}</dd>
                                </div>
                                <div>
                                  <dt>Issued by</dt>
                                  <dd>{doc.issuing_authority}</dd>
                                </div>
                                <div>
                                  <dt>Expiry</dt>
                                  <dd>
                                    {doc.expires_on
                                      ? date(doc.expires_on)
                                      : "Not specified"}
                                  </dd>
                                </div>
                              </dl>
                              <div className="client-inline-actions">
                                <button
                                  className="button secondary"
                                  type="button"
                                  disabled={busy}
                                  onClick={() => run(() => download(doc))}
                                >
                                  <Download size={15} /> Download
                                </button>
                                {editable && (
                                  <button
                                    className="button secondary"
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      run(async () => {
                                        await api(
                                          `portfolios/${detail.portfolio.id}/documents/${doc.id}/remove`,
                                          {
                                            revision: detail.portfolio.revision,
                                          },
                                        );
                                        await open(detail.portfolio.id);
                                        setMessage(
                                          "Document removed from the draft.",
                                        );
                                      })
                                    }
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </article>
                          ))}
                        </div>
                        {editable && (
                          <EvidenceUpload
                            options={options}
                            portfolio={detail.portfolio}
                            disabled={busy}
                            upload={(file, metadata) =>
                              run(async () => {
                                const saved = await persist();
                                const response = await fetch(
                                  `/api/v1/portfolios/${saved.id}/documents/upload`,
                                  {
                                    method: "POST",
                                    credentials: "same-origin",
                                    headers: {
                                      "Content-Type":
                                        "application/octet-stream",
                                      "X-Pinna-Evidence": encodeURIComponent(
                                        JSON.stringify({
                                          ...metadata,
                                          revision: saved.revision,
                                          filename: file.name,
                                        }),
                                      ),
                                    },
                                    body: file,
                                    signal: AbortSignal.timeout(45000),
                                  },
                                );
                                const result = await response.json();
                                if (!response.ok)
                                  throw new Error(
                                    result.error ?? "Upload failed.",
                                  );
                                await open(saved.id);
                                setMessage("Document uploaded privately.");
                              })
                            }
                          />
                        )}
                      </>
                    ) : (
                      <div className="client-empty">
                        <Save size={25} />
                        <p>
                          Save your portfolio draft before uploading its
                          verification documents.
                        </p>
                      </div>
                    )}
                  </>
                )}
                {tab === "history" && (
                  <>
                    <SectionTitle
                      eyebrow="05 / ACCOUNTABILITY"
                      title="Every step, recorded"
                      description="Submissions keep a fixed copy of the portfolio and its evidence. Decisions and changes stay in this portfolio’s history."
                    />
                    {detail?.submissions.length ? (
                      <div className="client-submissions">
                        {detail.submissions.map((s) => (
                          <div key={s.id}>
                            <strong>Submission {s.version}</strong>
                            <span>{labels[s.state] ?? s.state}</span>
                            <small>{date(s.submitted_at)}</small>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p>No submissions yet.</p>
                    )}
                    <ol className="client-timeline">
                      {detail?.history.map((event) => (
                        <li key={event.id}>
                          <span className="client-timeline-dot" />
                          <div>
                            <strong>
                              {event.action
                                .replace(/^PORTFOLIO_/, "")
                                .replaceAll("_", " ")
                                .toLowerCase()}
                            </strong>
                            <p>{event.note}</p>
                            <small>
                              {event.actor_name ?? "pinnaa"} ·{" "}
                              {date(event.created_at)} · revision{" "}
                              {event.revision}
                            </small>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </>
                )}
                {((editable && tab !== "operations") ||
                  (catalogueEditable && tab === "services")) && (
                  <div className="client-editor-footer">
                    <span>
                      <ShieldCheck size={15} />{" "}
                      {detail?.portfolio.status === "APPROVED"
                        ? "Registration stays approved"
                        : "Private until registration is approved"}
                    </span>
                    {editable && ["details", "location"].includes(tab) && (
                      <button
                        type="button"
                        className="button primary"
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            const next =
                              tab === "details" ? "location" : "documents";
                            await persist();
                            setTab(next);
                          })
                        }
                      >
                        Save & continue to{" "}
                        {tab === "details" ? "location" : "documents"}
                        <ChevronRight size={16} />
                      </button>
                    )}
                    <button
                      type="submit"
                      className="button primary"
                      disabled={busy}
                    >
                      {busy ? (
                        <LoaderCircle size={17} className="spin" />
                      ) : (
                        <Save size={17} />
                      )}{" "}
                      {detail?.portfolio.status === "APPROVED" &&
                      tab === "services"
                        ? "Save catalogue"
                        : "Save draft"}
                    </button>
                  </div>
                )}
              </form>
              {tab === "vehicles" &&
                detail &&
                business &&
                detail.portfolio.category === "Ambulance service" && (
                  <AmbulanceWorkspace
                    key={detail.portfolio.id}
                    user={user}
                    mode="operator"
                    portfolioId={detail.portfolio.id}
                  />
                )}
              {detail && tab !== "vehicles" && (
                <section className="panel client-submission-panel">
                  <div>
                    <h2>
                      {business
                        ? "Ready for the next step?"
                        : "Review decision"}
                    </h2>
                    <p>
                      {business
                        ? "An Admin or Super Admin reviews and approves your registration."
                        : "Check the business identity, service location and verification documents. Operational setup is optional."}
                    </p>
                  </div>
                  {!business && (
                    <div className="client-business-summary">
                      <span className="eyebrow">
                        SUBMITTED BUSINESS IDENTITY
                      </span>
                      <h3>
                        {(
                          detail.submissionSnapshot?.businessProfile ??
                          detail.businessProfile
                        )?.tradingName ?? "Business profile incomplete"}
                      </h3>
                      <p>
                        Registration:{" "}
                        {(
                          detail.submissionSnapshot?.businessProfile ??
                          detail.businessProfile
                        )?.registrationNumber ?? "—"}
                      </p>
                      <p>
                        {detail.businessProfile?.contactName} ·{" "}
                        {detail.businessProfile?.contactEmail}
                      </p>
                    </div>
                  )}
                  {business && editable && (
                    <>
                      <ul className="client-requirements">
                        {detail.requirements.length ? (
                          detail.requirements.map((requirement) => (
                            <li key={requirement}>
                              <AlertCircle size={15} />
                              {requirement}
                            </li>
                          ))
                        ) : (
                          <li>
                            <CheckCircle2 size={16} /> The saved portfolio is
                            ready to submit.
                          </li>
                        )}
                      </ul>
                      <button
                        className="button primary"
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            const saved = await persist();
                            await api(`portfolios/${saved.id}/submit`, {
                              revision: saved.revision,
                            });
                            await open(saved.id);
                            await refresh();
                            setMessage(
                              "Registration submitted for Admin approval.",
                            );
                          })
                        }
                      >
                        <Send size={16} /> Submit registration
                      </button>
                    </>
                  )}
                  {!business &&
                    ["SUBMITTED", "ADMIN_RECOMMENDED", "APPROVED"].includes(
                      detail.portfolio.status,
                    ) && (
                      <>
                        <Field label="Decision note (optional for approval)">
                          <textarea
                            value={reviewNote}
                            onChange={(e) => setReviewNote(e.target.value)}
                            minLength={10}
                            maxLength={2000}
                            rows={3}
                            placeholder="Record your checks and explain this decision to the business."
                          />
                        </Field>
                        {detail.portfolio.status !== "APPROVED" && (
                          <label className="registration-attestation">
                            <input
                              type="checkbox"
                              checked={registrationChecked}
                              onChange={(e) =>
                                setRegistrationChecked(e.target.checked)
                              }
                            />
                            I have checked the business registration, location
                            and current verification documents.
                          </label>
                        )}
                        <p className="client-review-check-hint">
                          Approve the registration here. Products, prices,
                          insurance and availability can be set up later by the
                          provider.
                        </p>
                        <div className="client-inline-actions">
                          {["SUBMITTED", "ADMIN_RECOMMENDED"].includes(
                            detail.portfolio.status,
                          ) && (
                            <button
                              className="button primary"
                              disabled={busy || !registrationChecked}
                              onClick={() =>
                                run(
                                  approveRegistration,
                                  "Approving registration…",
                                )
                              }
                            >
                              {busy &&
                              busyLabel === "Approving registration…" ? (
                                <>
                                  <LoaderCircle size={16} className="spin" />{" "}
                                  Approving…
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 size={16} /> Approve
                                  registration
                                </>
                              )}
                            </button>
                          )}
                          {detail.portfolio.status !== "APPROVED" ? (
                            <button
                              className="button secondary"
                              disabled={busy || reviewNote.trim().length < 10}
                              onClick={() =>
                                run(
                                  () => action("request-changes"),
                                  "Returning registration for changes…",
                                )
                              }
                            >
                              Return for changes
                            </button>
                          ) : (
                            <button
                              className="button secondary"
                              disabled={busy || reviewNote.trim().length < 10}
                              onClick={() =>
                                run(
                                  () => action("suspend"),
                                  "Suspending listing…",
                                )
                              }
                            >
                              Suspend listing
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  {business && (
                    <div className="client-inline-actions">
                      {!detail.portfolio.archived_at &&
                        ["SUBMITTED", "ADMIN_RECOMMENDED"].includes(
                          detail.portfolio.status,
                        ) && (
                          <button
                            className="button secondary"
                            disabled={busy}
                            onClick={() => {
                              setPending("withdraw");
                              setReviewNote("");
                            }}
                          >
                            Withdraw submission
                          </button>
                        )}
                      {!detail.portfolio.archived_at &&
                        detail.portfolio.status === "APPROVED" && (
                          <button
                            className="button secondary"
                            disabled={busy}
                            onClick={() => {
                              setPending("reopen");
                              setReviewNote("");
                            }}
                          >
                            Unpublish & edit
                          </button>
                        )}
                      {!detail.portfolio.archived_at ? (
                        <button
                          className="button secondary"
                          disabled={busy}
                          onClick={() => {
                            setPending("archive");
                            setReviewNote("");
                          }}
                        >
                          <Archive size={15} /> Archive portfolio
                        </button>
                      ) : (
                        <button
                          className="button secondary"
                          disabled={busy}
                          onClick={() => {
                            setPending("restore");
                            setReviewNote("");
                          }}
                        >
                          Restore as draft
                        </button>
                      )}
                    </div>
                  )}
                  {pending && (
                    <div className="client-action-confirmation">
                      <h3>
                        Confirm{" "}
                        {pending === "reopen" ? "unpublish and edit" : pending}
                      </h3>
                      <p>
                        This portfolio will be private. A new review is required
                        before it can appear in discovery again. Existing
                        conversation history is kept.
                      </p>
                      <Field label="Reason">
                        <textarea
                          rows={2}
                          value={reviewNote}
                          maxLength={2000}
                          minLength={10}
                          onChange={(e) => setReviewNote(e.target.value)}
                        />
                      </Field>
                      <div className="client-inline-actions">
                        <button
                          className="button primary"
                          disabled={busy || reviewNote.trim().length < 10}
                          onClick={() => run(() => action(pending))}
                        >
                          Confirm
                        </button>
                        <button
                          className="button secondary"
                          disabled={busy}
                          onClick={() => setPending("")}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
function SectionTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="client-section-title">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}
function HoursRow({
  hours,
  disabled,
  onChange,
}: {
  hours: OpeningHours;
  disabled: boolean;
  onChange: (value: OpeningHours) => void;
}) {
  return (
    <div className="client-hours-row">
      <strong>{days[hours.day]}</strong>
      <label className="client-check">
        <input
          type="checkbox"
          checked={hours.closed}
          disabled={disabled}
          onChange={(e) => onChange({ ...hours, closed: e.target.checked })}
        />
        Closed
      </label>
      <label className="client-check">
        <input
          type="checkbox"
          checked={hours.allDay}
          disabled={disabled || hours.closed}
          onChange={(e) => onChange({ ...hours, allDay: e.target.checked })}
        />
        24 hours
      </label>
      <input
        aria-label={`${days[hours.day]} opens`}
        type="time"
        disabled={disabled || hours.closed || hours.allDay}
        value={hours.opens}
        onChange={(e) => onChange({ ...hours, opens: e.target.value })}
      />
      <span>to</span>
      <input
        aria-label={`${days[hours.day]} closes`}
        type="time"
        disabled={disabled || hours.closed || hours.allDay}
        value={hours.closes}
        onChange={(e) => onChange({ ...hours, closes: e.target.value })}
      />
      <label className="client-check">
        <input
          type="checkbox"
          checked={hours.overnight}
          disabled={disabled || hours.closed || hours.allDay}
          onChange={(e) => onChange({ ...hours, overnight: e.target.checked })}
        />
        Next day
      </label>
    </div>
  );
}
function EvidenceUpload({
  options,
  portfolio,
  disabled,
  upload,
}: {
  options: ClientOptions | null;
  portfolio: ClientPortfolio;
  disabled: boolean;
  upload: (file: File, metadata: object) => Promise<void>;
}) {
  const [kind, setKind] = useState("registration"),
    [file, setFile] = useState<File | null>(null),
    [error, setError] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="client-upload" ref={ref}>
      <h3>Upload a verification document</h3>
      <p>
        PDF, PNG, JPEG or WebP · maximum 3 MB. Documents are private
        attachments, never public listing images.
      </p>
      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}
      <div className="client-fields">
        <Field label="Document type">
          <select
            disabled={disabled}
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            {options?.documentKinds.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Document number">
          <input
            disabled={disabled}
            name="documentNumber"
            data-evidence="number"
            key={kind}
            defaultValue={
              kind === "licence"
                ? portfolio.license_number
                : portfolio.registration_number
            }
            maxLength={100}
          />
        </Field>
        <Field label="Issuing authority">
          <input
            disabled={disabled}
            name="issuingAuthority"
            data-evidence="issuer"
            maxLength={150}
            defaultValue={portfolio.licensing_authority}
          />
        </Field>
        <Field
          label={
            kind === "licence"
              ? "Expiry date (required)"
              : "Expiry date (if applicable)"
          }
        >
          <input disabled={disabled} type="date" data-evidence="expiry" />
        </Field>
        <div className="client-field-wide">
          <Field label="Choose document">
            <input
              disabled={disabled}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
                setError(
                  f && f.size > 3 * 1024 * 1024
                    ? "Choose a file up to 3 MB."
                    : "",
                );
              }}
            />
          </Field>
        </div>
      </div>
      <button
        className="button secondary"
        type="button"
        disabled={disabled || !file || file.size > 3 * 1024 * 1024}
        onClick={async () => {
          const number = (
            ref.current?.querySelector(
              '[data-evidence="number"]',
            ) as HTMLInputElement
          ).value;
          const issuer = (
            ref.current?.querySelector(
              '[data-evidence="issuer"]',
            ) as HTMLInputElement
          ).value;
          const expiry = (
            ref.current?.querySelector(
              '[data-evidence="expiry"]',
            ) as HTMLInputElement
          ).value;
          if (
            number.trim().length < 2 ||
            issuer.trim().length < 2 ||
            (!expiry && kind === "licence")
          ) {
            setError(
              "Add the document number, issuing authority and licence expiry date.",
            );
            return;
          }
          setError("");
          if (file)
            await upload(file, {
              kind,
              documentNumber: number,
              issuingAuthority: issuer,
              expiresOn: expiry || null,
            });
        }}
      >
        <Upload size={16} /> Upload privately
      </button>
    </div>
  );
}
function BusinessProfileForm({
  initial,
  userName,
  email,
  busy,
  onSave,
}: {
  initial: BusinessProfile | null;
  userName: string;
  email: string;
  busy: boolean;
  onSave: (value: BusinessProfile) => Promise<void>;
}) {
  const [value, setValue] = useState<BusinessProfile>(
    initial ?? {
      tradingName: "",
      registrationNumber: "",
      contactName: userName,
      contactEmail: email,
      contactPhone: "",
      county: "",
      address: "",
      website: "",
      description: "",
      revision: 0,
    },
  );
  function submit(e: FormEvent) {
    e.preventDefault();
    void onSave(value);
  }
  const fields: [keyof BusinessProfile, string, string][] = [
    ["tradingName", "Business / trading name", "text"],
    ["registrationNumber", "Business registration number", "text"],
    ["contactName", "Primary contact name", "text"],
    ["contactPhone", "Contact phone (+254…)", "tel"],
    ["contactEmail", "Business contact email", "email"],
    ["county", "County", "text"],
    ["address", "Registered / business address", "text"],
    ["website", "Website (optional, HTTPS)", "url"],
  ];
  return (
    <form className="panel client-profile-panel" onSubmit={submit}>
      <SectionTitle
        eyebrow="YOUR BUSINESS IDENTITY"
        title="The business behind your portfolios"
        description="These details identify the account that manages your service locations. Each portfolio keeps its own licence and verification record."
      />
      <fieldset disabled={busy} className="client-fields">
        {fields.map(([key, label, type]) => (
          <Field label={label} key={key}>
            <input
              type={type}
              required={key !== "website"}
              value={String(value[key])}
              minLength={key === "website" ? undefined : 2}
              maxLength={key === "address" || key === "website" ? 300 : 150}
              pattern={
                key === "contactPhone" ? "\\+[1-9][0-9]{7,14}" : undefined
              }
              onChange={(e) => setValue({ ...value, [key]: e.target.value })}
            />
          </Field>
        ))}
        <div className="client-field-wide">
          <Field label="About your business (optional)">
            <textarea
              rows={4}
              maxLength={2000}
              value={value.description}
              onChange={(e) =>
                setValue({ ...value, description: e.target.value })
              }
            />
          </Field>
        </div>
      </fieldset>
      <div className="client-editor-footer">
        <p>
          Registered identity changes require any submitted or published
          portfolios to be withdrawn first.
        </p>
        <button className="button primary" disabled={busy}>
          <Save size={16} /> Save business profile
        </button>
      </div>
    </form>
  );
}
