import type { Metadata } from "next";

export const siteUrl = "https://pinnaa.com";
export const privateMetadata: Metadata = {
  robots: { index: false, follow: false },
};
export function publicMetadata(
  title: string,
  description: string,
  path: string,
): Metadata {
  const index = !["preview", "development"].includes(
    process.env.VERCEL_ENV ?? "",
  );
  const url = new URL(path, siteUrl).href;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index, follow: index },
    openGraph: {
      type: "website",
      siteName: "Pinnaa",
      locale: "en_KE",
      title,
      description,
      url,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
export function structuredData(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
