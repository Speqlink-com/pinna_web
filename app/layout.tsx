import type { Metadata, Viewport } from "next";
import { siteUrl } from "@/lib/seo";
import { WorkspaceInstall } from "@/components/workspace-install";
import localFont from "next/font/local";
import "./globals.css";
import "./premium.css";
import "./system.css";
import "./provider-controls.css";
import "./workspace-desktop.css";
import "./discovery-services.css";
import "./workspace-brand.css";
import "./community.css";
import "./coordination.css";
import "./professional-community.css";
import "./community-resources.css";
import "./provider-workbench.css";
import "./service-refinements.css";
const inter = localFont({
  src: [
    {
      path: "../public/fonts/Inter_400Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/fonts/Inter_600SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../public/fonts/Inter_700Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-inter",
  display: "swap",
});
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Pinnaa",
  creator: "Bismart Inc",
  publisher: "Bismart Inc",
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
  title: {
    default: "pinnaa — The right care. Closer to you.",
    template: "%s | pinnaa",
  },
  description:
    "Find providers that fit your insurance, budget, and location. Connect to healthcare, pharmacies, agrovets, and more with Pinnaa.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#047b90",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        {children}
        <WorkspaceInstall />
      </body>
    </html>
  );
}
