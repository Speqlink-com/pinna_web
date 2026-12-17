import { publicMetadata } from "@/lib/seo";
import { DocumentPage } from "@/components/document-page";
export const metadata = publicMetadata(
  "Help & provider support",
  "Get help with Pinnaa accounts, provider registration, service discovery, messages and reporting.",
  "/help",
);
export default function Page() {
  return <DocumentPage document="help" />;
}
