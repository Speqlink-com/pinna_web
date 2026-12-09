import { categoryLabel, categoryCapabilities } from "@/lib/service-categories";
import Link from "next/link";
import { notFound } from "next/navigation";
import { backendFetch } from "@/lib/server/backend";
import { PublicHeader } from "@/components/public-header";
import { PublicFooter } from "@/components/public-footer";
import { ShareService } from "@/components/discovery-tools";
import type { Provider } from "@/lib/types";
export const dynamic = "force-dynamic";
export default async function ProviderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ offering?: string }>;
}) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const r = await backendFetch(`directory/${id}`);
  if (r.status === 404) notFound();
  if (!r.ok)
    return (
      <main className="public-page">
        <h1>Provider details are temporarily unavailable.</h1>
        <Link href="/explore">Explore Pinnaa</Link>
      </main>
    );
  const { provider: p } = (await r.json()) as { provider: Provider };
  const { offering } = await searchParams;
  return (
    <div className="public-page">
      <PublicHeader />
      <main className="shared-provider">
        <span className="eyebrow">PUBLISHED ON PINNAA</span>
        <h1>{p.name}</h1>
        <p>
          {categoryLabel(p.category)} · {p.county}
        </p>
        <p>{p.address}</p>
        <p>{p.description}</p>
        {categoryCapabilities(p.category, p.category_details).insurance && (
          <p>
            Accepted insurance: {p.insurance.join(", ") || "Ask the provider"}.
            Confirm your exact plan and coverage.
          </p>
        )}
        <div className="client-inline-actions">
          <a className="button secondary" href={`tel:${p.phone}`}>
            Call provider
          </a>
          <Link
            className="button primary"
            href={`/dashboard/discover?provider=${id}${offering ? `&offering=${offering}` : ""}`}
          >
            Enquire or book
          </Link>
          {Object.entries(p.directory_contacts ?? {})
            .filter(([, phone]) => phone && phone !== p.phone)
            .map(([label, phone]) => (
              <a className="button secondary" key={label} href={`tel:${phone}`}>
                Call {label.replaceAll("_", " ")}
              </a>
            ))}
          <ShareService portfolioId={id} />
        </div>
        <h2>Services & listed prices</h2>
        {p.services.map((s) => (
          <article
            key={s.id ?? s.name}
            id={`offering-${s.id}`}
            className={`shared-offering ${s.id === offering ? "highlighted" : ""}`}
          >
            <h3>{s.name}</h3>
            {s.description && <p>{s.description}</p>}
            {(s.strength || s.dosageForm || s.brand) && (
              <p>
                {[s.brand, s.strength, s.dosageForm]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            {s.serviceTime && <p>{s.serviceTime}</p>}
            <strong>
              {s.price == null
                ? "Request a quote"
                : `${s.maximumPrice != null && s.maximumPrice > s.price ? `KES ${s.price.toLocaleString()} – ${s.maximumPrice.toLocaleString()}` : `${s.priceType === "from" ? "From " : ""}KES ${s.price.toLocaleString()}`}`}
            </strong>
            <ShareService portfolioId={id} offeringId={s.id} />
          </article>
        ))}
      </main>
      <PublicFooter />
    </div>
  );
}
