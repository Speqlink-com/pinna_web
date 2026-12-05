import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, HeartPulse, Building2, ShieldCheck } from "lucide-react";
import { PublicHeader } from "./public-header";
import { PublicFooter } from "./public-footer";
import { PremiumIcon } from "./premium-icon";
const content: Record<
  string,
  { title: string; intro: string; sections: { title: string; text: string }[] }
> = {
  privacy: {
    title: "Your privacy matters.",
    intro: "How Pinnaa handles information in this web application.",
    sections: [
      {
        title: "Your account",
        text: "We use your name, email address, and account purpose to create your account and route you to your personal, business, or administrative workspace. Passwords are hashed; session cookies cannot be read by browser scripts.",
      },
      {
        title: "Your location",
        text: "Location sharing is optional and begins only after you choose Use my location and allow your browser’s permission request. Discovery coordinates support your current search. For an ambulance request, your pickup is encrypted and shared with that operator until the request ends. Operators explicitly start foreground location sharing; nearby users see an approximate position, and an accepted customer can see exact tracking. Only the latest vehicle position is retained, with stale positions cleared. You can search by county or estate instead.",
      },
      {
        title: "Your conversations",
        text: "Messages are available to the customer, the business owner and explicitly delegated messaging staff. Share only information needed for your enquiry. Your service requests and appointments remain in your private history.",
      },
      {
        title: "Your medical documents and reminders",
        text: "Medical documents use encrypted private storage. Uploading requires your consent. Only a document that passes its security scan can be shared, and only with a provider owner you select for a stated purpose and limited time. You can revoke future access or delete stored content; downloaded copies and existing backups cannot be recalled. Admin accounts have no application access to your medical documents. Reminders are private; email reminders include the title you choose in your mailbox.",
      },
      {
        title: "Search assistance",
        text: "When AI search is enabled, your search text and previous filters go to OpenAI to interpret your service requirements. Avoid medical details in search prompts. Your documents, account identity and device coordinates are not attached to AI requests, and response storage is disabled. Matching providers, prices and insurance come from published directory listings. Mapbox processes place lookups and map coordinates when you use maps.",
      },
      {
        title: "Business information",
        text: "Business portfolios begin as private drafts. Publication requires verification and approval. You are responsible for keeping contact, service, insurance, and price information accurate.",
      },
      {
        title: "Google sign-in",
        text: "If you choose Google, we request your basic profile and verified email to identify your account. We do not request your Gmail, contacts, or Google Drive content.",
      },
      {
        title: "Professional community",
        text: "Professional access is reviewed separately from business approval. Credential references are encrypted and available only to the applicant and credential reviewers. Only current, opted-in contributor profiles appear to signed-in members. Private rooms require current personal approval and explicit membership; qualified assigned moderators review contributions. Rooms do not import medical records or accept identifiable patient/farm cases, attachments or clinical treatment requests. Credential changes, withdrawal and expiry end access immediately.",
      },
      {
        title: "Professional information retention",
        text: "Credential references are retained while an application is active. Unresolved applications expire after 90 days. References for withdrawn, expired or rejected applications are erased from active storage after a further 90 days; suspended references are erased after 365 days. Encrypted submission snapshots and review notes are erased after 365 days. Withdrawn room-discussion content and its replies are erased after 90 days. Minimal account, membership and audit metadata remain for accountability. Existing backups follow the operator's separate backup-retention policy and are not erased by active-storage cleanup.",
      },
      {
        title: "Community events and exchanges",
        text: "Published listings are visible to signed-in members after independent Admin review. A request shares your display name and encrypted coordination note only with its organizer or donor; Admin moderation does not open private request notes. Events require organizer acceptance. Free exchange lots require donor acceptance and recipient-confirmed receipt. My requests keeps a minimal status receipt after listing closure or blocking. Community does not import health records, arrange transport or process payments.",
      },
      {
        title: "Community resource retention",
        text: "Unresolved listings expire after 90 days. Events close at their stated end and exchanges within 90 days. Active listing content is erased 90 days after rejected, withdrawn, expired or completed closure; hidden listing content is retained for review up to 365 days. Closed request notes are erased after 90 days; accepted event notes are erased after the event has been closed for 90 days. Encrypted submission snapshots, report reasons and review notes are erased after 365 days. Minimal reservation, consent and audit metadata remain. Backups follow the operator’s separate retention policy.",
      },
      {
        title: "Account and data requests",
        text: "Contact info@pinnaa.com for access, correction, deletion or security enquiries concerning Pinnaa by Bismart Inc. Include only the details needed to identify your request; do not email passwords, MFA codes or medical documents. Account verification may be required before a data request is fulfilled.",
      },
    ],
  },
  terms: {
    title: "Good connections. Clear terms.",
    intro: "Terms for using this phase of Pinnaa.",
    sections: [
      {
        title: "What pinnaa does",
        text: "pinnaa helps people discover and connect with providers by service, insurance, location, and listed prices. Business clients can manage multiple independent portfolios using one account.",
      },
      {
        title: "Your account",
        text: "Provide accurate account details and keep your password and recovery codes private. Business selection creates a business account; it does not grant platform administration. Administrative access is issued by the platform owner.",
      },
      {
        title: "Before you travel",
        text: "Confirm the exact service, availability, insurance plan, coverage, and final price with the provider. A listed starting price is not a confirmed bill. Distances are straight-line estimates rather than route or arrival-time estimates.",
      },
      {
        title: "Provider publication",
        text: "Portfolio creation does not publish or verify a business. An authorised Admin can approve a submitted business directly after reviewing its required evidence. Catalogue prices, products and operating availability can be completed or updated later.",
      },
      {
        title: "Ambulance enquiries",
        text: "An ambulance listing or a request is not a confirmed dispatch. An operator must explicitly accept your request. Tracking shows the latest shared position and does not guarantee an arrival time or emergency response. For an immediate emergency, contact local emergency services.",
      },
      {
        title: "Launch status",
        text: "The application includes account services and initial dashboard and portfolio workflows. Public launch terms, support contacts, verification operations, and regulatory review remain to be finalized by Pinnaa. Design previews contain fictional data and do not represent live service providers.",
      },
    ],
  },
  help: {
    title: "A little help, right here.",
    intro: "pinnaa connects people with the services that fit their lives.",
    sections: [
      {
        title: "Find care for yourself",
        text: "Create a personal account, verify your email, and search providers by service, area, insurance plan, or budget. Choose Use my location if you want to compare distance. Save providers and start a conversation to confirm details.",
      },
      {
        title: "Bring your business to pinnaa",
        text: "Choose Pinnaa Business when creating an account and verify your email. Register each business with its location, services and required documents, then submit it for review. One provider account can manage businesses at different locations. Each is reviewed separately before publication.",
      },
      {
        title: "Sign in with Google",
        text: "Use Google to sign in or create an account. A verified matching Google identity can connect to your existing account; business and admin security checks still apply.",
      },
      {
        title: "Administrative access",
        text: "Only the Super Admin can create other admins. Invited admins receive a temporary password by email and must replace it. Administrative sign-in supports authenticator verification or a six-digit code sent to the verified account email.",
      },
      {
        title: "Email or password trouble",
        text: "Use Forgot password to request a reset link. If your email is not verified, request a new six-digit verification code from the sign-in screen. Check your spam folder. For admin email verification, choose Email OTP, request a code and enter it in the code field before selecting Verify and continue.",
      },
      {
        title: "Explore the design",
        text: "Local design previews are available for customer, business, and admin dashboards. They use synthetic data and never create accounts, send messages, email invitations, or publish providers.",
      },
    ],
  },
};
export function DocumentPage({ document }: { document: string }) {
  const entry = content[document];
  if (!entry) notFound();
  return (
    <div className="document-page public-page">
      <PublicHeader />
      <main id="public-main" className="public-scroll" tabIndex={-1}>
        <div className="document-content">
          <Link href="/sign-in" className="back-link">
            <PremiumIcon name="chevron" size={15} /> Back to pinnaa
          </Link>
          <div className="eyebrow">PINNAA</div>
          <h1>{entry.title}</h1>
          <p className="document-intro">{entry.intro}</p>
          {document !== "help" ? (
            <div className="notice">
              Pre-launch application notice · Updated 1 December 2026. Pinnaa
              must finalize its operating policies before public launch.
            </div>
          ) : null}
          {entry.sections.map((s, index) => (
            <section
              key={s.title}
              id={
                document === "help" && index === 1
                  ? "provider-help"
                  : document === "help" && index === 4
                    ? "account-help"
                    : `section-${index + 1}`
              }
            >
              <h2>{s.title}</h2>
              <p>{s.text}</p>
            </section>
          ))}
          {document === "help" && process.env.NODE_ENV !== "production" ? (
            <div className="preview-links">
              <Link href="/preview/customer">
                <HeartPulse size={19} /> Customer preview{" "}
                <ArrowUpRight size={16} />
              </Link>
              <Link href="/preview/business">
                <Building2 size={19} /> Business preview{" "}
                <ArrowUpRight size={16} />
              </Link>
              <Link href="/preview/admin">
                <ShieldCheck size={19} /> Admin preview{" "}
                <ArrowUpRight size={16} />
              </Link>
            </div>
          ) : null}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
