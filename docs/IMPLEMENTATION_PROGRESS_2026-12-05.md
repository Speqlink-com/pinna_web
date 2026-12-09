# BT parity implementation progress — 5 December 2026

This release implements the discovery/onboarding and inbox foundations plus moderated Community discussions, provider coordination and professional community and Community events/free exchange from [the audit](BT_PARITY_AUDIT_2026-12-05.md). The complete BT backlog is not closed by this release.

## Implemented in web and API

- Stable existing category keys with the five requested display labels, plus a distinct veterinary-officer category. Published listings and old category filters retain their identities.
- Category-specific optional details, a medical/agricultural/both laboratory domain, insurer/intermediary/administrator distinctions, relevant catalogue/insurance controls and inventory navigation. Ambulance registration remains exclusive to ambulance portfolios.
- Shared county → constituency → ward selectors and server validation using 47 counties, 290 constituencies and 1,450 wards from BT's versioned IEBC reference. New submissions require the full location; existing listings are grandfathered and receive completion controls. Administrative subcounty is a separate optional manual field, **not** a relabelled constituency or a claimed complete authoritative subcounty register.
- Expanded insurer reference catalogue including Britam and APA, preserving pre-existing identifiers and acceptance links. No made-up exact plans and no automatic provider acceptance. Source dates refer to the IRA reference snapshot, not a live coverage check.
- Persistent customer/provider header messages and notifications, actual unread-message totals across the inbox, focus/event refresh and generic deep-linked updates. Administrator notifications do not unlock private messages.
- Community Healthcare/Agriculture/Parents & caregivers, 16 topics, posts, search, own posts, saved posts, reactions, moderated replies, reporting, blocking/unblocking, local group proposals/membership and an independent Admin moderation queue. Editing published content returns it to pending review. Direct URL access obeys group membership and blocks. All writes use current identities, validation and audit events.

## Rollout

Deploy backend migration `0008_discovery_community` and its runtime grants before publishing the web build. No new secret or AI key is required. The release does not alter Google login, email verification, MFA or direct Admin business approval.

Reference geography contains electoral facts from the 2022 IEBC snapshot; it does not promise current automatic administrative ward matching. Existing map pins and reverse address lookup remain available alongside manual reference selection. Structured filters deliberately exclude legacy locations without the selected recorded area; those providers can still appear through their existing area text and map coordinates until completed.

## Provider coordination increment

Implemented F14's reciprocal provider network and F15's customer-confirmed service-referral workflow in web and API. Business owners manage location-to-location invitations; Requests-scoped staff can coordinate referrals. Customers explicitly confirm the destination, offering/price snapshot and exact note before a destination service request is created. Provider progress and appointment confirmation use the existing Requests & appointments module. Source and destination cannot open each other's private cases. Network revocation stops new referrals and pending suggestions while preserving customer-confirmed requests. This does not add clinical-document transfer or automatic Calendar sync.

Backend migration `0009_provider_coordination` must be deployed before this web increment. Full module rules and limits are in [provider coordination](../../pinna_infra/docs/PROVIDER_COORDINATION.md).

## Professional community increment

C08 contributor profiles, C09 approved/joined rooms, and the credential/discussion part of C15 are implemented. Credentials have private encrypted references, independent Admin review, correction/renewal, expiry and withdrawal. The directory is opt-in. Healthcare, Veterinary & animal health, and Research & One Health have separate permissions. Room moderation is explicitly assigned to an individually approved, MFA-protected business or Admin contributor; it does not confer platform Admin authority. General professional workflow/research/learning discussions and replies require independent qualified moderation. Saving, reactions, reports, two-way blocks, direct URLs and pagination share the access gates.

Credential changes invalidate old membership/moderator approval revisions. Active room content and evidence are encrypted, with recorded consent, audited reads and enforced retention/redaction. The public Community composer is absent from the professional tab. No fake professional approval or automatic reviewer is seeded.

Deploy `0010_professional_community` before the web. No new secret is required. Operator setup and limits are documented in [professional community](../../pinna_infra/docs/PROFESSIONAL_COMMUNITY.md). Live posting requires a real qualified reviewer to be approved, joined and assigned by Super Admin.

## Community resources increment

C12 text listings/request coordination, C14 free learning events, and the corresponding C15 Admin resource review are implemented in web and API. Give & exchange accepts only free mobility aids, farm hand tools and non-powered equipment, with condition notes, a one-recipient lot reservation and recipient-confirmed receipt. Events have explicit EAT dates, capacity, organizer acceptance and cancellation. Independent Admin review, corrections, reporting, blocking, expiry, saved listings, private request notes, pagination and exact notification links apply to both.

Runtime permissions protect encrypted submission/review lineage; private notes do not become Admin inbox access. My requests preserves only the member's minimal status receipt after a listing closes or becomes inaccessible. Deploy `0011_community_resources` before the web. No new secret is needed for text listings. [Module rules, retention and operator dependencies](../../pinna_infra/docs/COMMUNITY_RESOURCES.md) cover the implementation and C13 attachment gate.

## Remaining audit items

- C10, C13 and C16: structured peer cases, resource attachments and aggregate insights; the corresponding C15 clinical/file/analytics support work remains open. Professional rooms in this release are limited to workflows, research and learning. Clinical cases, record imports and room attachments remain unavailable.
- Further branch/organisation modelling, expanded professional/team permissions, appointment Calendar/push, medicine/prescription workflows and full EMS facility handoff. F14/F15 coordination is implemented as described above; the broader increment 4 remains open.
- Structured personal health/family/cycle/ANC modules, concern/intelligence reporting, performance/export, billing/payments, broad preferences/help and PWA work.
- A current administrative-subcounty source/crosswalk and comprehensive location-to-ward boundary matching; those must not be fabricated from electoral constituency names.
- Production medical-document scanning remains an independent operator integration. This release does not bypass fail-closed document-sharing checks or enable AI search without its configured key.

The audit's individual C/F identifiers remain the reference for subsequent increments. Module completion requires observed behavior and authorization/integration tests, not merely navigation or capability flags.

## Provider UI review — 9 December 2026

The follow-up [provider UI parity review](PROVIDER_UI_PARITY_2026-12-09.md) records the BT dashboard traversal, per-module mapping, category controls and remaining backend contracts. The local web changes introduce a coherent selected-business workbench, detailed review history, additional section layouts and all 14 Explore services without View all. Existing editors and delegated staff routes are retained. No backend or deployment change belongs to this increment. New layouts without existing backend contracts are explicitly gated. Pinnaa browser verification remains outstanding because access to its local preview origin was declined; no pixel-level parity sign-off is claimed.
