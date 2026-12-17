"use client";
import { KenyaLocationFields } from "./kenya-location-fields";
import { categoryLabel, categoryCapabilities } from "@/lib/service-categories";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Ambulance,
  ArrowDownUp,
  ArrowUpRight,
  Bookmark,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HeartPulse,
  Leaf,
  List,
  LoaderCircle,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Navigation,
  Pill,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { LocationMap, type Point } from "./location-map";
import { ServiceLaunchpad, featuredServices } from "./service-launchpad";
import { SearchAssistant, ShareService } from "./discovery-tools";
import { RequestComposer } from "./service-requests";
import { useInsuranceCatalogue } from "./insurance-controls";
import { api } from "@/lib/api";
import { availabilityLabel } from "@/lib/availability";
import { previewProviders } from "@/lib/preview";
import { reversePlace } from "@/lib/places";
import { portfolioTypes, type Provider } from "@/lib/types";

type Filters = {
  countyCode?: string;
  constituencyCode?: string;
  wardCode?: string;
  subcounty?: string;
  laboratoryDomain?: string;
  q: string;
  area: string;
  county: string;
  insurance: string;
  plan: string;
  maxPrice: string;
  radius: string;
  category: string;
  openNow: boolean;
  sort: string;
};
const defaults: Filters = {
  q: "",
  area: "",
  county: "",
  insurance: "",
  plan: "",
  maxPrice: "",
  radius: "",
  category: "",
  openNow: false,
  sort: "nearest",
};
const distance = (p: Provider) =>
  p.distance == null
    ? "Set location for distance"
    : p.distance < 1
      ? `${Math.round(p.distance * 1000)} m away`
      : `${p.distance.toFixed(1)} km away`;
const money = (s: Provider["services"][number]) =>
  s.price == null
    ? "Request a quote"
    : s.maximumPrice != null && s.maximumPrice > s.price
      ? `KES ${s.price.toLocaleString("en-KE")} – ${s.maximumPrice.toLocaleString("en-KE")}`
      : `${s.priceType === "from" ? "From " : ""}KES ${s.price.toLocaleString("en-KE")}`;
function ServiceIcon({
  category,
  size = 22,
}: {
  category: string;
  size?: number;
}) {
  const Icon = /Pharmacy/.test(category)
    ? Pill
    : /Agrovet|Veterinary/.test(category)
      ? Leaf
      : /Ambulance/.test(category)
        ? Ambulance
        : Building2;
  return <Icon size={size} strokeWidth={1.7} />;
}
function DiscoveryDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current,
      previous = document.activeElement as HTMLElement | null;
    node?.showModal();
    return () => {
      node?.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="discovery-dialog"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label={`Close ${title}`}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </header>
      <div className="discovery-dialog-content">{children}</div>
    </dialog>
  );
}
export function Discovery({
  savedOnly,
  preview,
  notify,
  onConnect,
  businessBuyer = false,
}: {
  savedOnly: boolean;
  preview: boolean;
  notify: (message: string) => void;
  onConnect: (id: string) => void;
  businessBuyer?: boolean;
}) {
  const searchParams = useSearchParams();
  const requestedProvider = searchParams.get("provider");
  const requestedCategory =
    portfolioTypes.find((c) => c === searchParams.get("category")) ?? "";
  const [filters, setFilters] = useState<Filters>(() => ({
      ...defaults,
      category: requestedCategory,
    })),
    [applied, setApplied] = useState<Filters>(() => ({
      ...defaults,
      category: requestedCategory,
    })),
    [point, setPoint] = useState<Point | null>(null),
    [providers, setProviders] = useState<Provider[]>(
      preview ? previewProviders : [],
    ),
    [saved, setSaved] = useState<string[]>([]),
    [loading, setLoading] = useState(!preview),
    [locating, setLocating] = useState(false),
    [error, setError] = useState(""),
    [modal, setModal] = useState<"filters" | "assistant" | "categories" | null>(
      null,
    ),
    [details, setDetails] = useState<Provider | null>(null),
    [pending, setPending] = useState(""),
    [detailNotice, setDetailNotice] = useState(""),
    [comparison, setComparison] = useState(false),
    [view, setView] = useState<"services" | "providers" | "map">(
      savedOnly || requestedCategory ? "providers" : "services",
    ),
    [itemPage, setItemPage] = useState(0),
    [offeringQuery, setOfferingQuery] = useState("");
  const sequence = useRef(0),
    action = useRef(false),
    locationSequence = useRef(0);
  const { catalogue: liveCatalogue, error: insuranceError } =
    useInsuranceCatalogue(!preview);
  const catalogue = preview
    ? {
        providers: [
          ...new Set(previewProviders.flatMap((p) => p.insurance)),
        ].map((name) => ({ id: name, name, active: true, aliases: [] })),
        plans: [],
      }
    : liveCatalogue;
  const invalidate = useCallback(() => {
    sequence.current++;
    locationSequence.current++;
  }, []);
  const patch = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setFilters((old) => ({ ...old, [key]: value }));
  const load = useCallback(
    async (next: Filters, origin: Point | null) => {
      const id = ++sequence.current;
      setError("");
      setApplied(next);
      setItemPage(0);
      if (next.radius && !origin) {
        setProviders([]);
        setError(
          "Choose a point on the map or use your location before applying a distance filter.",
        );
        setLoading(false);
        return;
      }
      if (preview) {
        setProviders(
          previewProviders.filter(
            (p) =>
              (!next.category || p.category === next.category) &&
              (!next.insurance ||
                p.insurance.some(
                  (i) => i.toLowerCase() === next.insurance.toLowerCase(),
                )) &&
              (!next.county ||
                p.county.toLowerCase().includes(next.county.toLowerCase())) &&
              (!next.area ||
                (p.address + " " + p.county)
                  .toLowerCase()
                  .includes(next.area.toLowerCase())) &&
              (!next.q ||
                (p.name + " " + p.services.map((s) => s.name).join(" "))
                  .toLowerCase()
                  .includes(next.q.toLowerCase())) &&
              (!next.maxPrice ||
                p.services.some(
                  (s) => s.price !== null && s.price <= Number(next.maxPrice),
                )),
          ),
        );
        setLoading(false);
        return;
      }
      setLoading(true);
      setProviders([]);
      const params = new URLSearchParams({
        q: next.q,
        area: next.area,
        county: next.county,
        ...(next.countyCode ? { countyCode: next.countyCode } : {}),
        ...(next.constituencyCode
          ? { constituencyCode: next.constituencyCode }
          : {}),
        ...(next.wardCode ? { wardCode: next.wardCode } : {}),
        ...(next.subcounty ? { subcounty: next.subcounty } : {}),
        ...(next.laboratoryDomain
          ? { laboratoryDomain: next.laboratoryDomain }
          : {}),
        category: next.category,
        insurance: next.insurance,
        ...(next.plan ? { plan: next.plan } : {}),
        sort: next.sort,
        openNow: String(next.openNow),
        ...(next.maxPrice ? { maxPrice: next.maxPrice } : {}),
        ...(next.radius ? { radius: next.radius } : {}),
        ...(origin ? { lat: String(origin.lat), lng: String(origin.lng) } : {}),
      });
      try {
        const r = await api<{ providers: Provider[] }>(
          `providers?${params}${savedOnly ? "&savedOnly=true" : ""}`,
        );
        if (id === sequence.current) setProviders(r.providers);
      } catch (e) {
        if (id === sequence.current)
          setError(
            e instanceof Error
              ? e.message
              : "Search could not load. Try again.",
          );
      } finally {
        if (id === sequence.current) setLoading(false);
      }
    },
    [preview, savedOnly],
  );
  useEffect(() => {
    let alive = true;
    void Promise.resolve().then(() => {
      if (alive) {
        const next = { ...defaults, category: requestedCategory };
        setFilters(next);
        if (requestedCategory) setView("providers");
        void load(next, null);
      }
    });
    if (!preview)
      void api<{ providers: Provider[] }>("saved")
        .then((r) => {
          if (alive) setSaved(r.providers.map((p) => p.id));
        })
        .catch(() => {});
    return () => {
      alive = false;
      invalidate();
    };
  }, [load, preview, invalidate, requestedCategory]);
  useEffect(() => {
    if (!requestedProvider || preview) return;
    let alive = true;
    void api<{ provider: Provider }>(`directory/${requestedProvider}`)
      .then((r) => {
        if (alive) {
          setDetails(r.provider);
          setView("providers");
        }
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [requestedProvider, preview]);
  async function run(key: string, work: () => Promise<void>) {
    if (action.current) return;
    action.current = true;
    setPending(key);
    setError("");
    setDetailNotice("");
    try {
      await work();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "This action could not be completed.",
      );
    } finally {
      action.current = false;
      setPending("");
    }
  }
  function changeCategory(category: string) {
    setView(view === "map" ? "map" : "providers");
    setDetails(null);
    const next = { ...filters, category };
    setFilters(next);
    setModal(null);
    void load(next, point);
  }
  function choosePoint(origin: Point) {
    locationSequence.current++;
    setPoint(origin);
    const next = {
      ...filters,
      area: "",
      county: "",
      countyCode: "",
      constituencyCode: "",
      wardCode: "",
      subcounty: "",
    };
    setFilters(next);
    void load(next, origin);
    const id = locationSequence.current;
    void reversePlace(origin)
      .then((place) => {
        if (place && id === locationSequence.current)
          setFilters((old) => ({
            ...old,
            county: place.county,
            area: place.estate,
          }));
      })
      .catch(() => {});
  }
  function locate() {
    if (!navigator.geolocation) {
      setError(
        "Location is unavailable in this browser. Enter an area or choose a point on the map.",
      );
      return;
    }
    setLocating(true);
    const id = ++locationSequence.current;
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (id !== locationSequence.current) return;
        setLocating(false);
        choosePoint({ lat: p.coords.latitude, lng: p.coords.longitude });
      },
      () => {
        if (id !== locationSequence.current) return;
        setLocating(false);
        setError(
          "Location was not shared. You can still search by county, estate or map area.",
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }
  function clearLocation() {
    locationSequence.current++;
    setLocating(false);
    setPoint(null);
    const next = { ...filters, radius: "" };
    setFilters(next);
    void load(next, null);
  }
  async function saveProvider(p: Provider) {
    if (preview) {
      setSaved((old) =>
        old.includes(p.id) ? old.filter((id) => id !== p.id) : [...old, p.id],
      );
      return;
    }
    await run(p.id, async () => {
      const save = !saved.includes(p.id);
      await api("saved", { portfolioId: p.id, save });
      setSaved((old) =>
        save ? [...old, p.id] : old.filter((id) => id !== p.id),
      );
      if (savedOnly && !save)
        setProviders((old) => old.filter((item) => item.id !== p.id));
      notify(save ? "Provider saved." : "Provider removed from saved.");
    });
  }
  async function connect(p: Provider) {
    if (preview) {
      notify("Design preview. Sign in to contact a provider.");
      return;
    }
    await run(p.id, async () => {
      const r = await api<{ id: string }>("conversations", {
        portfolioId: p.id,
      });
      onConnect(r.id);
    });
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    setView(view === "map" && filters.category ? "map" : "providers");
    void load(filters, point);
  }
  const results = (
    savedOnly && preview
      ? providers.filter((p) => saved.includes(p.id))
      : providers
  )
    .filter((p) => !applied.category || p.category === applied.category)
    .toSorted((a, b) =>
      applied.sort === "price"
        ? Math.min(...a.services.map((s) => s.price ?? Infinity)) -
          Math.min(...b.services.map((s) => s.price ?? Infinity))
        : applied.sort === "name"
          ? a.name.localeCompare(b.name)
          : (a.distance ?? Infinity) - (b.distance ?? Infinity),
    );
  const items = results.flatMap((p) =>
    p.services
      .filter(
        (s) =>
          (!applied.q ||
            (p.name + " " + s.name)
              .toLowerCase()
              .includes(applied.q.toLowerCase())) &&
          (!applied.maxPrice ||
            (s.price !== null && s.price <= Number(applied.maxPrice))),
      )
      .map((s) => ({ p, s })),
  );
  const resultCount = comparison ? items.length : results.length;
  const count = [
    applied.insurance,
    applied.plan,
    applied.maxPrice,
    applied.radius,
    applied.county,
    applied.openNow,
  ].filter(Boolean).length;
  const selectedServices =
    details?.services.filter((s) =>
      s.name.toLowerCase().includes(offeringQuery.toLowerCase()),
    ) ?? [];
  return (
    <section
      className="discovery-console"
      aria-label="Service discovery workspace"
    >
      <div className="discovery-topbar">
        <header className="discovery-heading">
          <div>
            <span className="desk-eyebrow">
              {businessBuyer ? "BUSINESS NETWORK" : "PERSONAL WORKSPACE"}
            </span>
            <h1>
              {savedOnly ? "Your saved providers" : "What do you need today?"}
            </h1>
            <p>
              {businessBuyer
                ? "Find another business by service, distance, accepted insurance and price."
                : "Find care and everyday essentials that fit your location, insurance and budget."}
            </p>
          </div>
        </header>
        <div className="discovery-heading-actions">
          <Link
            className="desk-button"
            href={
              preview
                ? `/preview/${businessBuyer ? "business" : "customer"}?section=concerns`
                : "/dashboard/concerns"
            }
          >
            Report center <ArrowUpRight size={16} />
          </Link>
          {!preview && !businessBuyer && (
            <button
              type="button"
              className="desk-button"
              onClick={() => setModal("assistant")}
            >
              <Sparkles size={17} /> Search assistant
            </button>
          )}
          <button className="desk-button" onClick={locate} disabled={locating}>
            {locating ? (
              <LoaderCircle size={17} className="spin" />
            ) : (
              <Navigation size={17} />
            )}{" "}
            {locating
              ? "Locating…"
              : point
                ? "Update location"
                : "Use my location"}
          </button>
        </div>
        <form className="discovery-searchbar" onSubmit={submit}>
          <label>
            <Search size={20} />
            <span className="sr-only">Service, provider or medicine</span>
            <input
              aria-label="Service, provider or medicine"
              value={filters.q}
              maxLength={100}
              onChange={(e) => patch("q", e.target.value)}
              placeholder="Service, provider or medicine"
            />
          </label>
          <label className="discovery-area-input">
            <MapPin size={19} />
            <span className="sr-only">County or estate</span>
            <input
              aria-label="County or estate"
              maxLength={100}
              value={filters.area}
              onChange={(e) => {
                locationSequence.current++;
                setPoint(null);
                setLocating(false);
                setFilters((old) => ({
                  ...old,
                  area: e.target.value,
                  county: "",
                  radius: "",
                }));
              }}
              placeholder="County, estate or neighbourhood"
            />
          </label>
          <button
            className={`desk-button ${count ? "is-active" : ""}`}
            type="button"
            onClick={() => setModal("filters")}
          >
            <SlidersHorizontal size={17} /> Filters{" "}
            {count > 0 && <span>{count}</span>}
          </button>
          <button className="desk-button filled" disabled={loading}>
            {loading ? (
              <LoaderCircle className="spin" size={17} />
            ) : (
              <Search size={17} />
            )}{" "}
            Search
          </button>
        </form>
      </div>
      <div className="discovery-workspace-tabs">
        <nav
          className="discovery-tablist"
          role="tablist"
          aria-label="Discovery views"
          onKeyDown={(e) => {
            const tabs = ["services", "providers", "map"] as const;
            const index = tabs.indexOf(view);
            const next =
              e.key === "ArrowRight"
                ? (index + 1) % 3
                : e.key === "ArrowLeft"
                  ? (index + 2) % 3
                  : e.key === "Home"
                    ? 0
                    : e.key === "End"
                      ? 2
                      : -1;
            if (next < 0) return;
            e.preventDefault();
            setView(tabs[next]);
            document.getElementById(`discovery-tab-${tabs[next]}`)?.focus();
          }}
        >
          {(
            [
              ["services", "Services", HeartPulse],
              ["providers", "Providers", Building2],
              ["map", "Map", MapIcon],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              type="button"
              key={key}
              id={`discovery-tab-${key}`}
              role="tab"
              aria-selected={view === key}
              aria-controls={`discovery-panel-${key}`}
              tabIndex={view === key ? 0 : -1}
              onClick={() => setView(key)}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>
        {applied.category && view !== "services" && (
          <span className="discovery-selected-service">
            <ServiceIcon category={applied.category} size={16} />
            {featuredServices.find((s) => s.category === applied.category)
              ?.name ?? categoryLabel(applied.category)}
            <button
              type="button"
              aria-label="Change selected service"
              onClick={() => setView("services")}
            >
              <ChevronDown size={15} />
            </button>
          </span>
        )}
      </div>
      {error && (
        <div className="discovery-notice" role="alert">
          <span>{error}</span>
          <button
            className="text-link"
            onClick={() => void load(applied, point)}
          >
            Retry search
          </button>
          <button
            className="icon-button"
            aria-label="Dismiss search error"
            onClick={() => setError("")}
          >
            <X size={17} />
          </button>
        </div>
      )}
      {pending && (
        <div className="discovery-notice" role="status">
          <LoaderCircle className="spin" size={16} />{" "}
          {pending.startsWith("service:")
            ? "Saving service…"
            : "Updating your connection…"}
        </div>
      )}
      {view === "services" || (view === "map" && !applied.category) ? (
        <ServiceLaunchpad
          selected={applied.category}
          onSelect={changeCategory}
          map={view === "map"}
          preview={preview}
          businessBuyer={businessBuyer}
        />
      ) : (
        <div
          className="discovery-body"
          data-view={view}
          role="tabpanel"
          id={`discovery-panel-${view}`}
          aria-labelledby={`discovery-tab-${view}`}
          tabIndex={0}
        >
          {view === "providers" && (
            <section
              className="discovery-results"
              aria-label="Matching providers and services"
            >
              <div className="discovery-results-toolbar">
                <header className="discovery-results-header">
                  <div>
                    <strong>
                      {loading
                        ? "Finding matches…"
                        : `${resultCount} ${comparison ? (resultCount === 1 ? "service" : "services") : resultCount === 1 ? "provider" : "providers"}`}
                    </strong>
                    <span>
                      {preview
                        ? "Sample directory"
                        : point
                          ? "Chosen search area"
                          : applied.area || applied.county || "Across Kenya"}
                    </span>
                  </div>
                  <label>
                    <ArrowDownUp size={15} />
                    <span className="sr-only">Sort results</span>
                    <select
                      aria-label="Sort results"
                      value={filters.sort}
                      onChange={(e) => {
                        const next = { ...filters, sort: e.target.value };
                        setFilters(next);
                        void load(next, point);
                      }}
                    >
                      <option value="nearest">Nearest first</option>
                      <option value="price">Lowest price</option>
                      <option value="name">Name A–Z</option>
                    </select>
                  </label>
                </header>
                <div className="discovery-view-controls">
                  <div role="group" aria-label="Results view">
                    <button
                      aria-pressed={!comparison}
                      onClick={() => setComparison(false)}
                    >
                      <Building2 size={15} /> Providers
                    </button>
                    <button
                      aria-pressed={comparison}
                      onClick={() => {
                        setComparison(true);
                        setItemPage(0);
                      }}
                    >
                      <List size={16} /> Services & prices
                    </button>
                  </div>
                </div>
              </div>
              <div
                className="discovery-result-scroll"
                tabIndex={0}
                aria-label="Scroll search results"
                aria-busy={loading}
              >
                {loading ? (
                  <div className="discovery-empty" role="status">
                    <LoaderCircle className="spin" size={26} />
                    <h2>Finding your matches</h2>
                    <p>Checking published services, locations and prices.</p>
                  </div>
                ) : !(comparison ? items.length : results.length) ? (
                  <div className="discovery-empty">
                    <Search size={28} />
                    <h2>
                      {savedOnly
                        ? "Your shortlist starts here"
                        : "No matches in this search"}
                    </h2>
                    <p>
                      {savedOnly
                        ? "Save a provider when you find a useful match."
                        : "Try another service, increase the distance or remove an insurance or price filter."}
                    </p>
                    <button
                      className="desk-button"
                      onClick={() => {
                        setFilters(defaults);
                        void load(defaults, point);
                      }}
                    >
                      Reset filters
                    </button>
                  </div>
                ) : comparison ? (
                  <>
                    {items
                      .slice(itemPage * 30, (itemPage + 1) * 30)
                      .map(({ p, s }) => (
                        <article
                          className="discovery-offering"
                          key={`${p.id}:${s.id ?? s.name}`}
                        >
                          <div>
                            <span className="desk-eyebrow">
                              {s.kind === "product" ? "PRODUCT" : "SERVICE"}
                            </span>
                            <h2>
                              <button
                                onClick={() => {
                                  setDetails(p);
                                  setOfferingQuery(s.name);
                                }}
                              >
                                {s.name}
                              </button>
                            </h2>
                            <button
                              className="discovery-provider-link"
                              onClick={() => {
                                setDetails(p);
                                setOfferingQuery("");
                              }}
                            >
                              {p.name} <ArrowUpRight size={14} />
                            </button>
                            <p>
                              {distance(p)} ·{" "}
                              {p.insurance.join(", ") || "Ask about insurance"}
                            </p>
                          </div>
                          <strong>{money(s)}</strong>
                          <div className="discovery-offering-actions">
                            {s.id && (
                              <button
                                className="text-link"
                                disabled={!!pending}
                                onClick={() =>
                                  void run(`service:${s.id}`, async () => {
                                    if (!preview)
                                      await api("bookmarks", {
                                        portfolioId: p.id,
                                        offeringId: s.id,
                                        save: true,
                                      });
                                    notify(
                                      preview
                                        ? "Saved in this preview."
                                        : "Service bookmarked.",
                                    );
                                  })
                                }
                              >
                                <Bookmark size={14} /> Save service
                              </button>
                            )}
                            <ShareService
                              portfolioId={p.id}
                              offeringId={s.id}
                            />
                          </div>
                        </article>
                      ))}
                    {items.length > 30 && (
                      <div className="discovery-pagination">
                        <button
                          className="desk-button"
                          disabled={itemPage === 0}
                          onClick={() => setItemPage((n) => n - 1)}
                        >
                          <ChevronLeft size={16} /> Previous
                        </button>
                        <span>
                          {itemPage + 1} / {Math.ceil(items.length / 30)}
                        </span>
                        <button
                          className="desk-button"
                          disabled={(itemPage + 1) * 30 >= items.length}
                          onClick={() => setItemPage((n) => n + 1)}
                        >
                          Next <ChevronRight size={16} />
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  results.map((p) => (
                    <article
                      className={`discovery-provider ${details?.id === p.id ? "is-selected" : ""}`}
                      key={p.id}
                    >
                      <div className="discovery-provider-top">
                        <span className="discovery-provider-symbol">
                          <ServiceIcon category={p.category} />
                        </span>
                        <span>{categoryLabel(p.category)}</span>
                        <button
                          className="icon-button"
                          aria-label={`${saved.includes(p.id) ? "Unsave" : "Save"} ${p.name}`}
                          aria-pressed={saved.includes(p.id)}
                          disabled={!!pending}
                          onClick={() => void saveProvider(p)}
                        >
                          <Bookmark
                            size={18}
                            fill={
                              saved.includes(p.id) ? "currentColor" : "none"
                            }
                          />
                        </button>
                      </div>
                      <h2>
                        <button
                          onClick={() => {
                            setDetails(p);
                            setOfferingQuery("");
                          }}
                        >
                          {p.name}
                          <ArrowUpRight size={17} />
                        </button>
                      </h2>
                      <p className="discovery-provider-location">
                        <MapPin size={14} />
                        {p.county} <span>·</span> {distance(p)}
                      </p>
                      {p.description && (
                        <p className="discovery-provider-description">
                          {p.description}
                        </p>
                      )}
                      <div className="discovery-provider-tags">
                        {p.insurance.slice(0, 3).map((i) => (
                          <span key={i}>{i}</span>
                        ))}
                        {!p.insurance.length && (
                          <span>Self-pay / ask provider</span>
                        )}
                      </div>
                      <div className="discovery-provider-bottom">
                        <div>
                          <span>{availabilityLabel(p).label}</span>
                          <strong>
                            {p.services.some((s) => s.price != null)
                              ? `From KES ${Math.min(...p.services.map((s) => s.price ?? Infinity)).toLocaleString("en-KE")}`
                              : "Ask for a quote"}
                          </strong>
                        </div>
                        <div className="discovery-card-actions">
                          <button
                            className="desk-button"
                            onClick={() => {
                              setDetails(p);
                              setOfferingQuery("");
                            }}
                          >
                            View details <ArrowUpRight size={15} />
                          </button>
                          <button
                            className="desk-button"
                            disabled={!!pending}
                            onClick={() => void connect(p)}
                          >
                            <MessageCircle size={17} /> Message
                          </button>
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>
              <footer className="discovery-results-note">
                <ShieldCheck size={15} />
                <span>
                  Provider-listed prices and insurance. Confirm your exact plan
                  and final charge.
                </span>
              </footer>
            </section>
          )}
          {view === "map" && (
            <section className="discovery-map-panel" aria-label="Map workspace">
              <div className="discovery-map-heading">
                <div>
                  <span className="map-status-dot" />
                  <strong>
                    {`${featuredServices.find((s) => s.category === applied.category)?.name ?? categoryLabel(applied.category)} · ${loading ? "Finding matches…" : `${results.length} ${results.length === 1 ? "provider" : "providers"}`}`}
                  </strong>
                </div>
                <button
                  className="desk-button"
                  onClick={() => setView("providers")}
                >
                  <List size={16} /> View providers
                </button>
                {point && (
                  <button className="text-link" onClick={clearLocation}>
                    Clear location
                  </button>
                )}
              </div>
              <LocationMap
                providers={loading ? [] : results}
                point={point}
                onProvider={(p) => {
                  setDetails(p);
                  setOfferingQuery("");
                }}
                onSearchArea={choosePoint}
                selectedProviderId={details?.id}
              />
              {!loading && !results.length && (
                <div className="discovery-map-empty" role="status">
                  <Search size={23} />
                  <strong>No matching providers in this search</strong>
                  <p>
                    Try a different area or adjust your price and insurance
                    filters.
                  </p>
                  <button
                    className="desk-button"
                    onClick={() => setModal("filters")}
                  >
                    Adjust filters
                  </button>
                </div>
              )}
              {applied.category === "Ambulance service" && !preview && (
                <Link
                  className="discovery-fleet-link"
                  href="/dashboard/ambulances?view=request"
                >
                  <Ambulance size={20} />
                  <div>
                    <strong>Looking for a nearby ambulance?</strong>
                    <span>
                      View operator-shared positions and request a response.
                    </span>
                  </div>
                  <ArrowUpRight size={19} />
                </Link>
              )}
            </section>
          )}
        </div>
      )}
      {modal === "categories" && (
        <DiscoveryDialog
          title="Choose a service"
          onClose={() => setModal(null)}
        >
          <div className="discovery-category-grid">
            {portfolioTypes.map((c) => (
              <button key={c} onClick={() => changeCategory(c)}>
                <ServiceIcon category={c} />
                <span>{categoryLabel(c)}</span>
                {filters.category === c && <Check size={17} />}
              </button>
            ))}
          </div>
        </DiscoveryDialog>
      )}
      {modal === "assistant" && (
        <DiscoveryDialog
          title="Search assistance"
          onClose={() => setModal(null)}
        >
          <SearchAssistant
            point={point}
            onResults={(matches, raw, origin) => {
              sequence.current++;
              const next: Filters = {
                ...defaults,
                q: String(raw.q ?? ""),
                area: String(raw.area ?? ""),
                category: String(raw.category ?? ""),
                insurance: String(raw.insurance ?? ""),
                maxPrice: raw.maxPrice == null ? "" : String(raw.maxPrice),
                radius: raw.radius == null ? "" : String(raw.radius),
                sort: String(raw.sort ?? "nearest"),
              };
              setFilters(next);
              setApplied(next);
              setProviders(matches);
              setPoint(origin);
              setLoading(false);
              setItemPage(0);
              setModal(null);
              setView("providers");
            }}
          />
        </DiscoveryDialog>
      )}
      {modal === "filters" && (
        <DiscoveryDialog
          title="Refine your search"
          onClose={() => setModal(null)}
        >
          <form
            className="discovery-filter-form"
            onSubmit={(e) => {
              e.preventDefault();
              setModal(null);
              setView(view === "map" && filters.category ? "map" : "providers");
              void load(filters, point);
            }}
          >
            <p>
              Combine distance, service, budget and insurance to find a
              practical match.
            </p>
            <label>
              Service category
              <select
                value={filters.category}
                onChange={(e) => patch("category", e.target.value)}
              >
                <option value="">All services</option>
                {portfolioTypes.map((c) => (
                  <option key={c} value={c}>
                    {categoryLabel(c)}
                  </option>
                ))}
              </select>
            </label>
            <div className="discovery-form-pair">
              <label>
                Insurance provider
                <select
                  value={filters.insurance}
                  onChange={(e) =>
                    setFilters((old) => ({
                      ...old,
                      insurance: e.target.value,
                      plan: "",
                    }))
                  }
                >
                  <option value="">Any / self-pay</option>
                  {catalogue.providers
                    .filter((p) => p.active)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Exact plan
                <select
                  value={filters.plan}
                  onChange={(e) => patch("plan", e.target.value)}
                >
                  <option value="">Any plan</option>
                  {catalogue.plans
                    .filter(
                      (p) =>
                        p.active &&
                        (!filters.insurance ||
                          p.provider_id === filters.insurance),
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            {insuranceError && (
              <p role="alert">
                Insurance options could not load. Close and reopen this
                workspace to retry.
              </p>
            )}
            <div className="discovery-form-pair">
              <KenyaLocationFields
                search
                value={filters}
                county={filters.county}
                onChange={(area, county) => {
                  locationSequence.current++;
                  setLocating(false);
                  setPoint(null);
                  setFilters((old) => ({
                    ...old,
                    ...area,
                    county,
                    area: "",
                    radius: "",
                  }));
                }}
              />
              {filters.category === "Laboratory" && (
                <label>
                  Laboratory domain
                  <select
                    value={filters.laboratoryDomain ?? ""}
                    onChange={(e) => patch("laboratoryDomain", e.target.value)}
                  >
                    <option value="">Any domain</option>
                    <option>Medical</option>
                    <option>Agricultural</option>
                  </select>
                </label>
              )}
              <label>
                Estate / neighbourhood
                <input
                  maxLength={100}
                  value={filters.area}
                  onChange={(e) => {
                    locationSequence.current++;
                    setPoint(null);
                    setFilters((old) => ({
                      ...old,
                      area: e.target.value,
                      radius: "",
                    }));
                  }}
                  placeholder="e.g. Umoja 1"
                />
              </label>
            </div>
            <div className="discovery-form-pair">
              <label>
                Maximum listed price · KES
                <input
                  type="number"
                  min={0}
                  max={100000000}
                  value={filters.maxPrice}
                  onChange={(e) => patch("maxPrice", e.target.value)}
                  placeholder="Any budget"
                />
              </label>
              <label>
                Distance
                <select
                  value={filters.radius}
                  onChange={(e) => patch("radius", e.target.value)}
                >
                  <option value="">Any distance</option>
                  {[0.5, 1, 2, 5, 10, 25, 50].map((n) => (
                    <option value={n} key={n}>
                      {n < 1 ? `${n * 1000} m` : `${n} km`}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="discovery-field-help">
              Distances need your location or a search point chosen on the map.
              They are straight-line estimates.
            </p>
            <label className="discovery-checkbox">
              <input
                type="checkbox"
                checked={filters.openNow}
                onChange={(e) => patch("openNow", e.target.checked)}
              />{" "}
              Open now, with recently confirmed availability
            </label>
            <div className="discovery-dialog-actions">
              <button
                className="desk-button"
                type="button"
                onClick={() => setFilters(defaults)}
              >
                Reset
              </button>
              <button className="desk-button filled">Show matches</button>
            </div>
          </form>
        </DiscoveryDialog>
      )}
      {details && (
        <DiscoveryDialog title={details.name} onClose={() => setDetails(null)}>
          <div className="discovery-detail">
            {error && (
              <p className="discovery-notice" role="alert">
                {error}
              </p>
            )}
            {pending && (
              <p className="discovery-notice" role="status">
                <LoaderCircle size={16} className="spin" />
                Updating your connection…
              </p>
            )}
            {detailNotice && (
              <p className="discovery-notice" role="status">
                {detailNotice}
              </p>
            )}
            <span className="desk-eyebrow">
              {categoryLabel(details.category)}
            </span>
            <p className="discovery-detail-description">
              {details.description ||
                "Contact this provider for details about its services and requirements."}
            </p>
            <p>
              <MapPin size={16} /> {details.address}, {details.county} ·{" "}
              {distance(details)}
            </p>
            <div className="discovery-detail-actions">
              <button
                className="desk-button filled"
                disabled={!!pending}
                onClick={() => void connect(details)}
              >
                <MessageCircle size={17} /> Message provider
              </button>
              <a className="desk-button" href={`tel:${details.phone}`}>
                Call
              </a>
              {[
                ["customerCare", "Customer care"],
                ["bookings", "Bookings"],
                ["reception", "Reception"],
                ["whatsapp", "WhatsApp"],
              ].map(([key, label]) => {
                const phone = details.directory_contacts?.[key];
                return phone && /^\+[1-9][0-9]{7,14}$/.test(phone) ? (
                  <a
                    className="desk-button"
                    key={key}
                    href={
                      key === "whatsapp"
                        ? `https://wa.me/${phone.slice(1)}`
                        : `tel:${phone}`
                    }
                    target={key === "whatsapp" ? "_blank" : undefined}
                    rel={key === "whatsapp" ? "noreferrer" : undefined}
                  >
                    {label}
                  </a>
                ) : null;
              })}
              {details.latitude != null && details.longitude != null && (
                <a
                  className="desk-button"
                  target="_blank"
                  rel="noreferrer"
                  href={`https://www.google.com/maps/dir/?api=1&destination=${details.latitude},${details.longitude}`}
                >
                  Directions <ArrowUpRight size={15} />
                </a>
              )}
              <ShareService portfolioId={details.id} />
            </div>
            <div className="discovery-detail-facts">
              {categoryCapabilities(details.category, details.category_details)
                .insurance && (
                <div>
                  <strong>Accepted insurance</strong>
                  <p>{details.insurance.join(", ") || "Ask provider"}</p>
                </div>
              )}
              <div>
                <strong>{availabilityLabel(details).label}</strong>
                <p>{availabilityLabel(details).detail}</p>
              </div>
            </div>
            <h3>Services & listed prices</h3>
            <input
              className="discovery-catalogue-search"
              aria-label="Search this provider’s catalogue"
              value={offeringQuery}
              onChange={(e) => setOfferingQuery(e.target.value)}
              placeholder="Search services or products"
            />
            {selectedServices.slice(0, 50).map((s) => (
              <div className="discovery-detail-service" key={s.id ?? s.name}>
                <div>
                  <strong>{s.name}</strong>
                  {s.description && <p>{s.description}</p>}
                  {(s.strength || s.dosageForm || s.brand) && (
                    <small>
                      {[s.brand, s.strength, s.dosageForm]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  )}
                  {s.serviceTime && <small>{s.serviceTime}</small>}
                  <span>
                    {s.inStock === false
                      ? "Out of stock"
                      : s.available
                        ? "Available"
                        : "Confirm availability"}
                  </span>
                </div>
                <strong>{money(s)}</strong>
                {s.id && (
                  <button
                    className="icon-button"
                    disabled={!!pending}
                    aria-label={`Bookmark ${s.name}`}
                    onClick={() =>
                      void run(`service:${s.id}`, async () => {
                        if (!preview)
                          await api("bookmarks", {
                            portfolioId: details.id,
                            offeringId: s.id,
                            save: true,
                          });
                        notify(
                          preview
                            ? "Saved in this preview."
                            : "Service bookmarked.",
                        );
                        setDetailNotice(
                          preview
                            ? "Saved in this preview."
                            : "Service bookmarked.",
                        );
                      })
                    }
                  >
                    <Bookmark size={17} />
                  </button>
                )}
                <ShareService portfolioId={details.id} offeringId={s.id} />
              </div>
            ))}
            {selectedServices.length > 50 && (
              <p>
                Showing the first 50 matches. Search this catalogue to narrow
                the list.
              </p>
            )}
            {!preview && (
              <RequestComposer
                key={details.id}
                portfolioId={details.id}
                offerings={details.services}
              />
            )}
          </div>
        </DiscoveryDialog>
      )}
    </section>
  );
}
