import { publicMetadata } from "@/lib/seo";
import { DocumentPage } from "@/components/document-page";
export const metadata = publicMetadata(
  "Terms of service",
  "Read the terms for using Pinnaa by Bismart Inc to find and connect with service providers in Kenya.",
  "/terms",
);
export default function Page() {
  return <DocumentPage document="terms" />;
}
