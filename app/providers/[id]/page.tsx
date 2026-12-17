import type { Metadata } from "next";
import { cache } from "react";
import {
  publicMetadata,
  privateMetadata,
  siteUrl,
  structuredData,
} from "@/lib/seo";
import { categoryLabel, categoryCapabilities } from "@/lib/service-categories";
import Link from "next/link";
import { notFound } from "next/navigation";
import { backendFetch } from "@/lib/server/backend";
import { PublicHeader } from "@/components/public-header";
import { PublicFooter } from "@/components/public-footer";
import { ShareService } from "@/components/discovery-tools";
import type { Provider } from "@/lib/types";
export const dynamic = "force-dynamic";
const publishedProvider = cache(
  async (
    id: string,
  ): Promise<{ status: number; provider: Provider | null }> => {
    if (
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
        id,
      )
    )
      return { status: 404, provider: null };
    try {
      const response = await backendFetch(`directory/${id}`);
      if (!response.ok)
        return { status: response.status === 404 ? 404 : 503, provider: null };
      return {
        status: 200,
        provider: ((await response.json()) as { provider: Provider }).provider,
      };
    } catch {
      return { status: 503, provider: null };
    }
  },
);
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params,
    { provider } = await publishedProvider(id);
  if (!provider) return { ...privateMetadata, title: "Provider unavailable" };
  return publicMetadata(
    `${provider.name} – ${categoryLabel(provider.category)}`,
    (
      provider.description ||
      `${categoryLabel(provider.category)} in ${provider.county}. View listed services and prices, and contact ${provider.name} through Pinnaa.`
    ).slice(0, 180),
    `/providers/${id}`,
  );
}

export default async function ProviderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ offering?: string }>;
}) {
  const { id } = await params;
  const { status, provider: p } = await publishedProvider(id);
  if (status === 404) notFound();
  if (!p)
    return (
      <main className="public-page">
        <h1>Provider details are temporarily unavailable.</h1>
        <Link href="/explore">Explore Pinnaa</Link>
      </main>
    );
  const { offering } = await searchParams;
  return (
    <div className="public-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: structuredData({
            "@context": "https://schema.org",
            "@type": "LocalBusiness",
            name: p.name,
            url: `${siteUrl}/providers/${id}`,
            description: p.description,
            telephone: p.phone,
            address: {
              "@type": "PostalAddress",
              streetAddress: p.address,
              addressRegion: p.county,
              addressCountry: "KE",
            },
            ...(p.latitude != null && p.longitude != null
              ? {
                  geo: {
                    "@type": "GeoCoordinates",
                    latitude: p.latitude,
                    longitude: p.longitude,
                  },
                }
              : {}),
          }),
        }}
      />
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
