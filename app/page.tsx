import ExplorePage from "./explore/page";
import { publicMetadata, siteUrl, structuredData } from "@/lib/seo";

export const metadata = publicMetadata(
  "Find healthcare, veterinary and farm services in Kenya",
  "Pinnaa by Bismart Inc connects you to hospitals, pharmacies, agrovets, veterinary clinics, ambulances and herbal medicine services. Compare location, listed prices and accepted insurance.",
  "/",
);
export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: structuredData({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Organization",
                "@id": `${siteUrl}/#organization`,
                name: "Pinnaa",
                url: siteUrl,
                parentOrganization: {
                  "@type": "Organization",
                  name: "Bismart Inc",
                },
              },
              {
                "@type": "WebSite",
                "@id": `${siteUrl}/#website`,
                name: "Pinnaa",
                url: siteUrl,
                inLanguage: "en-KE",
                publisher: { "@id": `${siteUrl}/#organization` },
              },
            ],
          }),
        }}
      />
      <ExplorePage />
    </>
  );
}
