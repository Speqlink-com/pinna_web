"use client";

import Link from "next/link";
import { PremiumIcon } from "./premium-icon";
import {
  Ambulance,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  FlaskConical,
  HeartPulse,
  House,
  Leaf,
  MapPin,
  PawPrint,
  Pill,
  ShieldCheck,
  Stethoscope,
  Bell,
  BriefcaseMedical,
  Package,
  Boxes,
  Accessibility,
  Users,
  FileCheck2,
  Grid2X2,
  Sprout,
} from "lucide-react";

export const featuredServices = [
  {
    name: "Hospitals & clinics",
    category: "Hospital / clinic",
    Icon: HeartPulse,
    artwork: "healthcare",
    detail: "Consultations & treatment",
  },
  {
    name: "Pharmacies",
    category: "Pharmacy / chemist",
    Icon: Pill,
    artwork: "pharmacy",
    detail: "Medicines & essentials",
  },
  {
    name: "Agrovets",
    category: "Agrovet",
    Icon: Leaf,
    artwork: "agrovet",
    detail: "Farm & animal supplies",
  },
  {
    name: "Ambulances",
    category: "Ambulance service",
    Icon: Ambulance,
    artwork: "ambulance",
    detail: "Transport & response",
  },
  {
    name: "Laboratory (agricultural/medical)",
    category: "Laboratory",
    Icon: FlaskConical,
    artwork: null,
    detail: "Tests & diagnostics",
  },
  {
    name: "Veterinary clinic",
    category: "Veterinary practice",
    Icon: PawPrint,
    artwork: "veterinary",
    detail: "Care for your animals",
  },
  {
    name: "Home care",
    category: "Home care",
    Icon: House,
    artwork: "homeCare",
    detail: "Support at home",
  },
  {
    name: "Medical consultant",
    category: "Independent consultant",
    Icon: Stethoscope,
    artwork: "specialist",
    detail: "Expert consultations",
  },
  {
    name: "Medical insurance",
    category: "Insurance provider",
    Icon: ShieldCheck,
    artwork: null,
    detail: "Cover & network support",
  },
  {
    name: "Veterinary officer",
    category: "Veterinary officer",
    Icon: BriefcaseMedical,
    artwork: "veterinary",
    detail: "Animal health & farm visits",
  },
  {
    name: "Pharmaceutical distributors",
    category: "Pharmaceutical distributor",
    Icon: Package,
    artwork: null,
    detail: "Medicine supply partners",
  },
  {
    name: "Non-pharm distributors",
    category: "Equipment / consumables distributor",
    Icon: Boxes,
    artwork: null,
    detail: "Equipment & essential supplies",
  },
  {
    name: "Traditional / herbal medicine",
    category: "Traditional / herbal medicine",
    Icon: Sprout,
    artwork: null,
    detail: "Practitioners & herbal products",
  },
  {
    name: "Hospice & nursing care",
    category: "Hospice / nursing care",
    Icon: Accessibility,
    artwork: "homeCare",
    detail: "Nursing & supportive care",
  },
] as const;

export function ServiceLaunchpad({
  selected,
  onSelect,
  map = false,
  preview,
  businessBuyer,
}: {
  selected: string;
  onSelect: (category: string) => void;
  map?: boolean;
  preview: boolean;
  businessBuyer: boolean;
}) {
  const href = (section: string) =>
    preview
      ? `/preview/${businessBuyer ? "business" : "customer"}?section=${section}`
      : `/dashboard/${section}`;
  return (
    <div
      className="service-launchpad"
      role="tabpanel"
      id={`discovery-panel-${map ? "map" : "services"}`}
      aria-labelledby={`discovery-tab-${map ? "map" : "services"}`}
      tabIndex={0}
    >
      <div className="service-launchpad-layout">
        <section className="service-launchpad-card" aria-label="Key services">
          <header>
            <div>
              <h2>
                {map ? "What service are you looking for?" : "Explore services"}
              </h2>
              <p>
                {map
                  ? "Choose a service. The map will show only matching providers."
                  : "Choose a starting point. We’ll help you find the right provider."}
              </p>
            </div>
            <span className="service-launchpad-count">
              {featuredServices.length} services
            </span>
          </header>
          <div className="service-launchpad-grid">
            {featuredServices.map(
              ({ name, category, Icon, detail, artwork }) => (
                <button
                  type="button"
                  key={category}
                  className="service-launchpad-item"
                  onClick={() => onSelect(category)}
                  aria-pressed={selected === category}
                >
                  <span className="service-launchpad-icon">
                    {artwork ? (
                      <PremiumIcon
                        name={artwork}
                        size={40}
                        className={`service-launchpad-artwork${artwork === "veterinary" ? " service-launchpad-artwork-pet" : ""}`}
                      />
                    ) : (
                      <Icon size={30} strokeWidth={1.65} />
                    )}
                  </span>
                  <strong>{name}</strong>
                  <span className="service-launchpad-detail">{detail}</span>
                </button>
              ),
            )}
          </div>
          <nav
            className="service-workspace-links"
            aria-label="Personal workspace"
          >
            <Link href={href("community")}>
              <Users size={24} />
              <span>
                <strong>Community</strong>
                <small>Connect, learn and support others</small>
              </span>
              <ArrowUpRight size={18} />
            </Link>
            <Link href={href("other-services")}>
              <Grid2X2 size={24} />
              <span>
                <strong>Other services</strong>
                <small>More ways to find the right support</small>
              </span>
              <ArrowUpRight size={18} />
            </Link>
            <Link href={href("records")}>
              <FileCheck2 size={24} />
              <span>
                <strong>Medical records</strong>
                <small>Your private records, reminders and shared care</small>
              </span>
              <ArrowUpRight size={18} />
            </Link>
          </nav>
          <footer>
            <MapPin size={16} />
            <span>
              Compare nearby providers by distance, insurance and budget.
            </span>
          </footer>
        </section>
        <aside
          className="personal-discovery-panel"
          aria-label={
            businessBuyer
              ? "Business workspace shortcuts"
              : "Your personal workspace"
          }
        >
          <div className="personal-discovery-heading">
            <span className="desk-eyebrow">
              {businessBuyer
                ? "YOUR BUSINESS WORKSPACE"
                : "YOUR PERSONAL WORKSPACE"}
            </span>
            <h2>
              {businessBuyer
                ? "Keep business moving."
                : "Your care, organised."}
            </h2>
            <p>
              {businessBuyer
                ? "Keep track of the connections that matter to your business."
                : "Keep useful connections and your next steps together."}
            </p>
          </div>
          <div className="personal-discovery-links">
            {[
              {
                label: businessBuyer ? "Saved services" : "Saved providers",
                text: "Pick up where you left off",
                section: businessBuyer ? "bookmarks" : "saved",
                Icon: Bookmark,
              },
              {
                label: "Requests & appointments",
                text: "Follow your next connection",
                section: "requests",
                Icon: CalendarDays,
              },
              {
                label: "Reminders",
                text: "Keep track of what’s next",
                section: "reminders",
                Icon: Bell,
              },
            ].map(({ label, text, section, Icon }) => (
              <Link key={section} href={href(section)}>
                <span className="personal-link-icon">
                  <Icon size={19} />
                </span>
                <span>
                  <strong>{label}</strong>
                  <small>{text}</small>
                </span>
                <ArrowUpRight size={17} />
              </Link>
            ))}
          </div>
          <div className="service-comparison-note">
            <ShieldCheck size={21} />
            <p>
              <strong>Make an informed choice.</strong> Check the listed price
              and insurance, then confirm the details with your provider.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
