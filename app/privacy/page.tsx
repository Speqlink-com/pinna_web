import { publicMetadata } from "@/lib/seo";
import { DocumentPage } from "@/components/document-page";
export const metadata = publicMetadata(
  "Privacy policy",
  "Learn how Pinnaa handles account data, private health records, business listings, messages and consent.",
  "/privacy",
);
export default function Page() {
  return <DocumentPage document="privacy" />;
}
