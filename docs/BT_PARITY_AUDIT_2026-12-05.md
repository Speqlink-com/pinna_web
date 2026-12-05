# Pinnaa / BT functionality audit and implementation brief

Date: 5 December 2026, Africa/Nairobi. This is the **pre-implementation audit snapshot**. Current delivery status is tracked in [implementation progress](IMPLEMENTATION_PROGRESS_2026-12-05.md).

## 1. Outcome and scope

Pinnaa has a working identity, business-registration, discovery, messaging and operational foundation. It does **not** yet contain all BT functionality. The largest omissions are Community, structured Kenya geography, provider networks/referrals, structured personal health modules, prescription workflows, governed concern reporting, and performance/subscription tooling. Several existing controls also need category-specific presentation.

This document records the requested changes, the reference evidence, the missing work, production dependencies and observable acceptance criteria. BT supplies functional requirements; Pinnaa retains its current premium teal design, supplied artwork, circular service cards, service-first discovery and bounded desktop panels.

### Audit evidence and limits

| Check | Evidence / result |
| --- | --- |
| Supplied screenshot | Reviewed `WhatsApp Image 2026-12-05 at 08.54.48.jpeg`; its Choose a service menu matches the current category labels. |
| BT upstream | Fetched origin. Local HEAD and origin/main both `c6aed0995603c8084ac2c66732b7aa8fe3e50c0e`; ahead/behind `0/0`. Existing local edits were preserved and included in the review. No pull/merge was necessary. |
| BT runtime | Started the API and web app on localhost:4000 / localhost:5173 with a new isolated synthetic database, separate uploads directory and email delivery disabled. Signed in with BT's seeded synthetic customer and provider. |
| BT screens observed | Customer discovery and geography filters; Community entry cards, topics and sections; notification drawer; Health records sections; hospital provider catalogue/navigation; Register another business and its location choice/registration fields. |
| Pinnaa code baseline | Web `7291a62b7a556fedb95e742d5093d9164c95f1ca`; backend `7f8eadf3ca99b6050c52324fe3e5eb2fa42f15ad`. Routed Python API and Next UI reviewed; historical Node server modules were not counted as deployed features. |
| Pinnaa runtime comparison | Reviewed synthetic customer and provider design previews at localhost:3007, including the service menu and top-right controls. These are UI evidence, not production account tests. |
| Live read-only check | `https://pinnaa.com/api/v1/auth/capabilities`: Google/email enabled; email verification OTP; privileged MFA required; direct Admin approval; operational setup optional; catalogue updates, messaging, bookmarks, reminders, lot inventory, B2B and fleet tracking advertised. AI assistant disabled and document scanner unconfigured. Capability flags establish configuration, not successful end-to-end delivery. |
| Masqany reference | Executed a count of the exported location constants: 47 counties, 53 constituencies under 5 counties, 37 wards under 7 constituencies. This file explicitly contains samples below county level. |
| BT reference geography | Counted 47 counties, 290 constituencies, 1,450 wards in the checked-in versioned hierarchy. Boundary coverage limitations remain; see section 4. |
| Not performed | No live account approval, message sending, personal-record access, upload, payment, production DB write or deployment. No application regression-suite result is claimed for this documentation task. |

Current user instructions supersede older BT choices: keep Pinnaa identity; keep simple registration with optional products/hours/insurance; retain direct Admin approval; ambulance operations remain an optional, explicitly registered service. Do not restore BT's older role-selection or mandatory two-stage publication experience merely to achieve parity. Some README descriptions in both Pinnaa repositories still describe the superseded approval flow and need correction during implementation.

## 2. Requested category corrections

| Existing stored category / visible wording | Required visible wording | Required treatment |
| --- | --- | --- |
| Veterinary practice; Veterinary care shortcut | **Vet/Veterinary clinic** | Keep animal-care context; preserve veterinary officer/mobile professional support from BT as a separately identifiable subtype or category. |
| Laboratory; Laboratories shortcut | **Laboratory (agricultural/medical)** | Require a medical/agricultural/both domain choice in the relevant provider setup. Tests, applicable insurance and discovery filters follow the domain. |
| Insurance provider | **Medical insurance** | This is an insurer/intermediary service listing. It is separate from the insurers accepted by a hospital, pharmacy or other care provider. |
| Independent consultant; Specialists shortcut | **Medical consultant** | Human medical consultant forms must not absorb veterinary officers or unrelated professions. |
| Equipment / consumables distributor | **Non-pharm distributors** | Rename this category; retain Pharmaceutical distributor as a separate category. |

Acceptance: labels agree in Explore services, View all, provider registration, edit forms, provider cards, map legends, AI/category interpretation, administrative review and public service navigation. Existing approved listings remain discoverable. Since current database categories are strings, introduce stable category identifiers or an explicit compatibility mapping before changing API values; preserve old saved links, drafts, imports, filters and submission snapshots. Existing snapshots should retain their historical content.

## 3. Dynamic provider registration and operational controls

### Current gap

The backend already defines different optional category fields in `app/clients/schemas.py`, and the web renders them dynamically. However, the common catalogue tab exposes Accepted insurers & plans for every category, and Inventory is an unconditional business navigation item. The API validates products for lot movements, but category capabilities are not yet a complete, shared contract across forms, navigation, discovery and server writes. Registration readiness also uses the same registration/licence evidence pattern for every category.

### Recommended provider matrix

The additional fields below are a proposed product schema, not a declaration of legal licensing requirements. Required professional/evidence types must be configured using the appropriate issuing authority and reviewed before launch. Inventory and accepted insurance are **never prerequisites for registration submission**.

| Provider type | Relevant registration / profile fields | Operational tools | Inventory | Accepted medical insurance |
| --- | --- | --- | --- | --- |
| Hospital / clinic | Facility type and level where applicable, licensed entity/contact, base location, relevant evidence; specialties can be completed later | Services and prices, hours, appointments, referral connections; receiving-facility EMS only when enabled | Optional product-selling capability; clinical services do not become stock items | Optional insurer + exact plan/network acceptance by location; service-level restrictions when supplied |
| Pharmacy / chemist | Retail/wholesale scope, relevant premises/professional evidence, location and contacts | Product catalogue, services, stock, enquiries; reviewed prescription workflow in a later increment | Relevant, but optional at onboarding | Optional where actually accepted |
| Agrovet | Product/service groups, farm/animal scope, relevant business/professional evidence and location | Farm-input products, prices, stock, customer cases; delivery only if offered | Relevant for products; service-only entries excluded | Hidden by default; do not ask for human medical covers |
| Vet/Veterinary clinic | Clinic/mobile scope, animals served, relevant professional/premises evidence, location | Animal-care services, appointments, mobile visit area; optional product sales | Optional only if products are sold | Human medical insurance hidden; future animal cover is a separate capability |
| Veterinary officer / animal-health professional | Profession, practice scope, service area, relevant personal evidence | Consultations/visits, prices, appointments and messages | Hidden unless an authorized product capability is added | Human medical insurance hidden |
| Laboratory (medical) | Medical domain, test scope, sample collection model, relevant authorisation, base | Test catalogue, prices, collection enquiries and appointments | Hidden for ordinary testing services | Optional location/plan acceptance |
| Laboratory (agricultural) | Agricultural domain, soil/crop/feed/water/animal testing scope as offered, sample submission model, relevant evidence | Test catalogue, prices, sample/service enquiries | Hidden for ordinary testing services | Hidden |
| Laboratory (both) | Both domains and their declared scopes/evidence | Domain-tagged tests; filtering must distinguish them | Optional separate product capability only | Only applicable medical offerings |
| Medical consultant | Profession, specialty, practice/registration details, consultation modes, base and service area | Consultation services/prices, schedule, appointments, messages | Hidden | Optional where actually accepted |
| Home care | Care scope, home visit area, relevant organisation/professional evidence | Service pricing, visit appointments, availability, messages | Hidden unless separately offering products | Optional for medical care; hidden for unrelated support |
| Hospice / nursing care | Care setting/scope, relevant evidence, base and service area | Care/service catalogue, availability, appointments/enquiries | Optional product capability, not compulsory | Optional where accepted |
| Ambulance service | Operator/base/contact, declared capability and relevant operator evidence | Register vehicles → Admin vehicle approval → explicitly enabled fleet operations, availability, consented tracking and accepted requests | Hidden | Optional if the ambulance provider accepts it |
| Medical insurance | Entity type (insurer / intermediary / administrator), represented insurer and verified authority, cover/service area, contacts | Cover/product information, quotation/enquiry, supported provider-network information | Hidden | Do not display “Accepted insurers”; this provider offers/distributes cover |
| Pharmaceutical distributor | Wholesale scope, human/veterinary product domain, relevant evidence, base/delivery area | B2B pharmaceutical catalogue, stock, quotations and cases | Relevant for stocked products | Hidden by default |
| Non-pharm distributors | Equipment/consumable groups, relevant evidence, base/delivery area | B2B products/prices/quotes, stock, enquiries | Relevant for stocked products | Hidden |
| Other service | Explicit scope and configurable evidence/capabilities | Only the capabilities actually configured | Off by default | Off by default |

### Registration and navigation contract

1. Preserve one business identity managing many portfolios. Determine capabilities for the selected portfolio, not from the user's email or the first business on the account.
2. The shared first steps collect trading/legal identity, service type, contacts, structured location and the evidence relevant to that type. Save draft supports incomplete fields with precise validation feedback.
3. Category-specific minimum fields appear when needed. Products/CSV, detailed prices, accepted insurance, operating hours and stock remain clearly separated post-registration setup.
4. The server publishes category/subtype capability metadata. Forms, dashboards, APIs and filter options use the same registry. Hiding a control in the browser is insufficient authorization.
5. Business navigation may show Inventory when at least one accessible portfolio has inventory capability; the location picker contains only eligible portfolios. A service-only account should not see an empty compulsory inventory module.
6. Ambulance vehicle registration belongs to the chosen ambulance portfolio. No ambulance prompts for agrovet, consultant, insurer or other unrelated providers. Vehicle approval and business publication are distinct prerequisites for serving requests.
7. Changing category must handle incompatible saved details explicitly. Preserve drafts until the user confirms conversion; reject incompatible writes server-side. Do not silently delete existing stock, grants or review history.
8. Review screens identify the provider subtype, location and required evidence without making the applicant populate later operational details. Retain the current direct Admin approval flow, MFA, revision conflict checks, reasons for adverse decisions and audit events.

## 4. Kenya geography audit and plan

### Source findings

| Reference | Available coverage | Limitation |
| --- | --- | --- |
| Masqany `constants/kenyaLocations.ts` | All 47 county labels; sample dependent selects | 53 constituencies and 37 wards only. No nationwide subcounty reference, stable codes or administrative crosswalk. Reuse its interaction pattern, not its sample data as a complete national directory. |
| BT `apps/api/data/kenya-electoral/hierarchy.json` | 47 / 290 / 1,450 county/constituency/ward hierarchy, codes, source/version metadata | Based on the IEBC 2022 snapshot. It is an electoral reference, not a verified current national-government subcounty register. |
| BT ward boundaries | 1,415 distinct wards have accepted geometry; 35 have no accepted polygon | Historical/incomplete geometry; automatic matching must fall back to manual selection near borders, with weak accuracy or missing coverage. No nearest-centroid guesses. |
| Pinnaa current implementation | Free-text county/estate/address, map pin and Mapbox reverse geocoding | No ward/constituency/subcounty IDs or validated parent chain. County matching uses text; geocoding does not establish a verified administrative ward. |

BT's provenance and exclusions are documented in its [geography README](../../BT/apps/api/data/kenya-electoral/README.md). Administrative and electoral units must be distinguished: KNBS documents these separately, and the official planning guidance separates county administrative wards from political units. See [KNBS definitions](https://www.knbs.or.ke/wp-content/uploads/2023/09/2015-County-Statistical-Abstracts-Migori.pdf#page=18) and [County Integrated Development Plan guidance](https://www.planning.go.ke/wp-content/uploads/2022/08/3rd-Gen_CIDP_Guidelines_Final_August_2022.pdf#page=23).

### Implementation recommendation

- Seed a versioned canonical county/constituency/ward reference from BT with retained provenance. Validate counts, unique codes and parent relationships before import. Retain Masqany as an additional spelling/UI reference.
- The new request explicitly includes **subcounty**. Support it deliberately: obtain and validate an administrative subcounty reference/crosswalk against current official government/county sources. Store that geographic scheme separately; never relabel all 290 constituencies as administrative subcounties. County-government service units may align with constituencies, but the selected scheme must be explicit.
- Proposed stored location fields: county ID, constituency ID, ward ID, administrative subcounty ID when verified, estate/village, street/address, coordinates, coordinate source/accuracy/time and reference-data version. Derived labels should not be independent editable copies of the hierarchy.
- Use the same dependent selectors on provider profile, each business/branch, provider editing, customer manual discovery and relevant community-area filtering. Changing a parent clears invalid descendants; backend validation rejects inconsistent chains.
- Exact geographic filters compose with service, lab domain, price, cover/plan, availability and distance. County-only searches remain possible; wards are not compulsory for customers searching broadly. Keep the 500 m option and service-specific map behavior.
- A one-time device lookup suggests geography only where reliable. Show the proposed selection for review and preserve manual override. Provider pin location and administrative area must not silently overwrite one another; ordinary search coordinates remain transient.
- Existing providers receive a location-completion workflow. Preserve existing labels/coordinates, record verified mappings, and avoid guessed ward/subcounty backfills or an unannounced mass withdrawal of approved listings.

## 5. Insurance catalogue expansion

### Current state

The migration seeds **Jubilee and SHA only**. Admin management of insurers and exact plans already exists, and provider acceptance/filtering uses identifiers and aliases. The live authenticated catalogue was not exported, so admins may have added entries beyond those seeds. Implementation must upsert by canonical identity and preserve existing IDs, aliases, plans and acceptance links.

### Proposed catalogue candidates

The IRA notice dated **30 March 2026** lists the following entities with Medical class 12; these are import/revalidation candidates, not a claim of present plan availability or facility acceptance: AAR, APA, Britam General, Bupa Global, CIC General, Definite, Equity General, Equity Health, Fidelity Shield, First Assurance, GA, ICEA LION General, Jubilee Health, Kenindia, Madison General, MUA, Old Mutual General, Pacis, Pioneer General, Sanlam Allianz General, Star Discover, Takaful Insurance of Africa, Tausi, Heritage and Kenyan Alliance. Verify current status and exact legal/brand mappings before activation. [IRA licensed entities notice, page 1](https://www.ira.go.ke/assets/file/c6d2ff66-licensed-entities-2026.pdf#page=1).

Keep SHA as a separate public coverage entry. Insurers, brokers, administrators, networks and schemes need distinct entity types; do not turn every intermediary into an underwriting insurer. IRA also maintains a separate [Medical Insurance Providers register](https://www.ira.go.ke/licensed-mips/), including a newer August 2026 listing.

Prioritize Britam and APA as explicitly requested. Add actual plans/networks only from provider/insurer evidence. Britam's official pages describe [Milele Corporate](https://ke.britam.com/home/business/protect-your-employee/medical-insurance-cover); APA publishes an [Afya Nafuu brochure](https://apainsuranceke.org/pdf/brochure/Afya%20Nafuu%20Brochure.pdf). Product presence does not establish that a particular Pinnaa location accepts it.

Acceptance: searchable insurer/plan selection; source and last-reviewed dates; active/retired state; verified aliases; no automatic plan population on behalf of a provider; insurer-only and exact-plan searches visibly distinct. A customer choosing a cover must see only declared matching providers, with no inferred coverage from brand similarity. Insurance controls remain absent for unrelated provider categories and agricultural-only tests.

## 6. Persistent messages and notifications

### Verified findings

- BT exposes a top-right notification control throughout the signed-in shell, unread count and an opt-in inbox sound. This was observed in its customer and provider workspaces.
- Pinnaa providers **already have** a top-right message shortcut and business-notification drawer. Customers lack the equivalent header controls. These are not entirely missing provider features.
- Pinnaa's message badges use `data.conversations.length`, which counts loaded conversations rather than unread messages. The API already returns `unread_count` per conversation. The dashboard polls generally for business users; customers outside Messages do not get the same dashboard refresh.
- The notifications API supplies a separate owner-scoped unread total. Its drawer is presently exposed through a business-only component.

### Required behavior

Expose a persistent Messages shortcut and Notifications control for customers and providers, visible on desktop and mobile even when navigation is collapsed. Use actual unread totals, not conversation totals; counts must not be limited to the first inbox page. Open the exact conversation/request/review from an alert. A new message updates the badge while the user is elsewhere in the app; reading one conversation must not clear later arrivals or another staff member's unread state.

Reuse existing APIs and notification storage. Define whether the envelope count means unread messages or unread conversations and use that definition consistently. Notifications have their own count, pagination, read state and failure/retry behavior. Refresh while visible and on window focus, with bounded polling or a deliberate server-event transport; don't label polling as instantaneous delivery. Sound is optional and off by default. Admins get appropriate administrative alerts without gaining access to private customer/provider conversations.

Acceptance: two synthetic users exchange messages; badges update from Discovery and provider operations; duplicate delivery is prevented; read acknowledgements clear only authorized incoming messages; revoked staff lose access immediately; keyboard focus/Escape, screen-reader labels and mobile touch targets work. Loading, sending, sent and failed states remain visible.

## 7. Community: full reference inventory

Pinnaa currently has no Community route, component, database tables or API. Every row below remains visible in the backlog. BT's production-disabled prototypes are explicitly distinguished from its ordinary discussion features.

| ID | BT capability | Pinnaa gap / proposed increment |
| --- | --- | --- |
| C01 | Healthcare and Agriculture entry cards, 16 stable topics | Add Community navigation and two topic-scoped feeds using Pinnaa's current card language. |
| C02 | Distinct Parents & caregiver journey | Own selected state, parenting topic default, heading/search/composer; no copying private health records. |
| C03 | Questions, experiences, research/source links, myth-busting posts | Create/edit/withdraw, pending/rejected/published states, pagination and source links. Edits return to review. |
| C04 | Search, author profile/My posts, saved posts | Owner-visible drafts/moderation state; saved entries must recheck current visibility and blocking. |
| C05 | Comments and reactions | Authorized scoped interactions, notifications and moderation; withdrawn/blocked/private material cannot leak by direct URL. |
| C06 | Member blocking, reports, guidelines | Author/member controls and actionable moderator queue, reasons, reversible hide/restore and auditable decisions; no self-approval. |
| C07 | Moderated local groups and join/leave | Explicit membership and area/topic scope, shared permission check across feeds/comments/reactions/bookmarks. |
| C08 | Professional contributor profiles | Separate personal credentials, profession/specialty/affiliation/languages; business approval is not personal professional approval. BT implementation is a testing prototype. |
| C09 | Professional rooms: healthcare, veterinary/animal health, research/One Health | Separate application, review, expiry/revocation and room membership. BT blocks professional access in production; production credential/moderator operations must be implemented before enabling. |
| C10 | Structured peer cases | Bounded synthetic concern/history/findings/investigations/actions/peer-question and animal context in approved rooms. BT prototype only; no automatic exposure of patient records or diagnostic generation. |
| C11 | Get help | Link to existing discovery, appointments, service cases, ambulance and concern reporting; no second disconnected enquiry system. |
| C12 | Give & Exchange | Moderated free-item lots, request/accept/reserve/transfer/decline/cancel/withdraw; prevent simultaneous acceptance. BT supports synthetic permitted items only and blocks live use. |
| C13 | Donation attachments | Up to three bounded files in BT; private encrypted access, moderation, expiry/withdrawal cleanup. Production scanner/storage/retention must be in place; no public uploads or regulated goods by accident. |
| C14 | Learn & Events | Moderated future events, venue/link, capacity and organizer-accepted attendance; duplicate/capacity races handled. BT synthetic prototype, not ticketing, streaming or event-calendar sync. |
| C15 | Community support/professional review | Role-scoped queues and decision notifications; room membership checks also apply to moderators. |
| C16 | Admin-only theme insights | Privacy-preserving aggregate activity; BT suppresses fewer than five contributors and excludes private/group posts. Never label discussion counts as disease prevalence. |

Sources: [BT Community UI](../../BT/apps/web/src/components/Community.tsx), [support UI](../../BT/apps/web/src/components/CommunitySupport.tsx), [discussion API](../../BT/apps/api/src/routes/community.ts), [support API](../../BT/apps/api/src/routes/community-support.ts), [structure specification](../../BT/docs/COMMUNITY_STRUCTURE_2026-10-28.md), [attachment specification](../../BT/docs/COMMUNITY_DONATION_ATTACHMENTS_2026-10-30.md).

BT itself does **not** implement anonymous identity, general-post/professional-room media, polls, live webinars, mentorship, vetted volunteer matching, institution-only invitations, donation chat or public outbreak alerts. Keep these as explicit later requirements from its documentation, not completed BT features or completed Pinnaa parity.

## 8. Remaining BT-to-Pinnaa coverage register

Status means source-supported implementation, not a blanket production acceptance certificate. **Present** = comparable foundation; **Partial** = a material part is absent; **Missing** = no routed counterpart found; **Different by decision** = intentionally retained user-approved Pinnaa behavior. Community is tracked separately above.

| ID | Capability and BT evidence | Pinnaa state | Work to retain / complete |
| --- | --- | --- | --- |
| F01 | Identity, email recovery, MFA, sessions (`routes/auth.ts`) | Present / different by decision | Retain deployed identity and Google/email OTP flows; no identity rewrite or public privileged-role selector. |
| F02 | Multi-business selection and separate branches (`OrganizationSwitcher.tsx`, `Branches.tsx`) | Partial | Multiple portfolios and location-scoped staff exist. Assess explicit organisation parent/branch relationships, safe location reuse and workspace context; do not merge unrelated tenants. |
| F03 | Verification, document expiry, material-location re-review (`routes/provider.ts`, `provider-validity.ts`) | Present / different by decision | Retain direct Admin publication, evidence/revision/expiry checks and review history. Add category/subtype-specific evidence. Update stale two-stage documentation. |
| F04 | Entity freeze/deregistration/restoration (`routes/entity-lifecycle.ts`) | Partial | Portfolio withdraw/archive/reopen and identity restrictions exist; formal organisation lifecycle/reversal history and restoration semantics need comparison. |
| F05 | Geography and device ward resolution (`routes/geography.ts`) | Missing structured layer | Section 4; source/versioned IDs, manual fallback, verified administrative subcounty mapping. |
| F06 | Service, price, distance, insurance and availability discovery (`routes/public.ts`) | Present / partial | Keep current service-first tabs and matching-service map; add structured geography, lab subtype, ratings/accessibility where supported, and explicit saved-search preferences. Current provider query caps results at 60 without directory pagination. |
| F07 | Separate products/services result lists and paginated catalogue (`OfferingResults.tsx`, `ProviderCatalogue.tsx`) | Partial | Current list/catalogue and comparison foundations exist; verify server-side item sorting/pagination rather than treating a capped provider batch as a complete national result list. |
| F08 | Nearby hospital/pharmacy/agrovet suggestions across workspaces (`NearbyProviders.tsx`) | Partial | General discovery exists; BT's cross-workspace nearby panel, explicit search-for-someone-else and manual distance origin need parity. Never assume device location. |
| F09 | Saved providers, service sharing/bookmarks and saved search (`routes/user.ts`) | Present / partial | Retain Pinnaa provider/service bookmarks and sharing; add durable search preferences without storing precise coordinates. |
| F10 | Ratings tied to fulfilled connections (`routes/user.ts` ratings) | Missing | Eligible completed-case review, one-per-eligible-event rules, moderation/reporting, verified count and rating filters; do not invent seeded review scores. |
| F11 | Customer/provider messages, read state and notifications (`routes/messages.ts`) | Present / partial | Keep delivery/idempotency/pagination; implement section 6 counts and persistent visibility. Validate per-staff read behavior. |
| F12 | Service cases and appointment proposals (`routes/user.ts`, `routes/appointments.ts`) | Present / partial | Current acceptance/progress/cancel/dispute and time proposal/conflict checks exist. Preserve requester confirmation; add any missing BT case types and typed referral links. |
| F13 | Appointment Google Calendar, email and opt-in push (`appointment-integrations.ts`) | Partial | Calendar OAuth/sync and browser push absent; Pinnaa manual reminders are not the same as automatic appointment lifecycle notifications. Test reschedule/cancel/revocation and delivery retries. |
| F14 | Provider network invitations / accepted reciprocal links (`routes/network.ts`) | Missing | B2B search/chat exists, but no explicit reciprocal network graph/invitation workflow. Add accept/decline/revoke and tenant-scoped network filters. |
| F15 | Hospital referral workflow (`provider.ts` referral-network) | Missing dedicated workflow | Use existing cases/messages for traceable source/destination referrals; add receiving acceptance, status and scoped access rather than copying free-text clinical data. |
| F16 | Catalogue: medicines, non-pharms, services; medicine label metadata (`CatalogueEntryForm.tsx`, domain medicine catalogue) | Partial | Pinnaa has service/product kind, SKU/unit/pricing/CSV. Add domain/type-specific metadata, forms, prescription/OTC and original-review rules as appropriate; no inferred doses. |
| F17 | Inventory, sales provenance and demand counts (`RecordSale.tsx`, `routes/provider.ts`) | Present / partial | Pinnaa has lot receipts, FEFO sales, expiry/write-offs, replay protection and immutable history. Add category gating and compare BT provenance/reporting. Preserve stronger existing ledger behavior. |
| F18 | Prescriptions, protected original, OCR candidates and pharmacist quote (`PrescriptionTools.tsx`, `routes/extraction.ts`) | Missing | Document upload is not prescription review. Add a dedicated consented workflow, source review and qualified tenant access; OCR candidates never authorize supply. |
| F19 | Consultant/staff professional profiles (`ConsultantProfile.tsx`, `StaffProfile.tsx`) | Partial | Generic category details and location scopes exist; individual profession/specialty/languages/credential profile and category-specific scheduling need parity. |
| F20 | Custom staff access levels and ownership transfer (`routes/team.ts`) | Partial | Pinnaa supports operations/messages/requests invitations per location. No equivalent custom permission groups or explicit ownership-transfer workflow found. Preserve least privilege. |
| F21 | Ambulance registration, request, live position (`AmbulanceRegister.tsx`, `routes/fleet.ts`) | Present / partial | Keep optional selected-portfolio vehicles, independent Admin approval and consented tracking. Compare actual vehicle/crew evidence fields and operator capabilities; do not unlock dispatch from a bare label/plate. |
| F22 | EMS destination readiness, condition handoff, handover and closure (`routes/ems.ts`) | Missing beyond basic trips | Current trip states stop at arrival/completion. Add destination facility participation and auditable handoff; BT's cash-confirmation prototype needs separate operational review before production adoption. |
| F23 | Delivery planning (`App.tsx` delivery panel) | Coordination only | BT itself uses cases/messages and says no courier is booked/tracked. Pinnaa has delivery flags/enquiries; add a coherent provider workflow, not a false courier integration. |
| F24 | Subscriptions/plans/renewal/expiry (`provider.ts`, `subscription-plans`) | Missing | Model plans separately from roles/categories. BT selection includes pending-payment simulation; production billing, renewals and entitlements are not already solved. |
| F25 | Payment preparation / M-Pesa sandbox (`TESTER_FEEDBACK_OCTOBER_2026.md`) | Missing; BT prototype | Preserve roadmap; real callbacks, reconciliation, receipts/refunds and provider contracts are separate deliverables. No claim that BT has production payment processing. |
| F26 | Provider performance, platform analytics/audit (`App.tsx`, `routes/admin.ts`) | Partial | Overview counts and identity audit exist. Dedicated scoped performance dashboards, definitions, freshness, export and audited report jobs need implementation. |
| F27 | Report a concern: Human/Livestock/Crops (`Intelligence.tsx`, `routes/intelligence.ts`) | Missing | Own submission/withdrawal, bounded observable descriptors, consent, optional protected image; Admin-only disposition with reason/version/history. |
| F28 | Admin intelligence / surveillance (`domain/surveillance.ts`, `routes/admin.ts`) | Missing | Deduplication, provenance, small-cell suppression and accountable reviewer workflow. Search, sales and self-reports are not confirmed disease cases; no automatic public alerts. |
| F29 | Personal medical history, tests and vaccinations (`PersonalRecords.tsx`) | Partial | Pinnaa keeps enquiry/appointment history and encrypted attachment documents, not BT's structured medical store. Model these separately and retain consent/access controls. |
| F30 | Medication/supplement manager (`personal-health` modules) | Missing | Instructions and owner-entered records/reminders, correction/history; not automatic prescription or dose generation. |
| F31 | Menstrual/reproductive records and cycle calendar (`CycleTracker.tsx`) | Missing; BT synthetic prototype | Keep evidence/uncertainty, opt-in estimates, observation/check-in distinction and owner privacy. No fertility/contraception or pregnancy inference. |
| F32 | Pregnancy/ANC tracker and learning (`pregnancy-learning.ts`, `health-automation.ts`) | Missing; BT synthetic prototype | Owner records, educational view, consented learning/reminder logic; no automatic clinical care schedule. |
| F33 | Partner/family care and guardian child profiles (`FamilyProfiles.tsx`) | Missing; BT synthetic prototype | Explicit owner/guardian and recipient consent model; organisation/admin roles do not grant health-record access. |
| F34 | Field/date-scoped sharing, acceptance, live grants, export/withdrawal (`RecordSharing.tsx`, `personal-sharing.ts`) | Partial | Pinnaa document-to-provider-owner grants/revocation are narrower; implement chosen fields/records, recipient acceptance, date scope and correction semantics without weakening existing protection. |
| F35 | Local file-assisted entry (`FileAssistance.tsx`, `routes/file-assistance.ts`) | Missing; BT synthetic prototype | Transient candidate extraction and explicit field review; not automatic save or a replacement for document scanning. |
| F36 | Reminders inbox and workflow-generated reminders (`ReminderInbox.tsx`, `reminder-delivery.ts`) | Present / partial | Pinnaa has in-app/email reminders. Add automatic appointment/compliance/admin-work reconciliation, cancel/expiry retirement, preferences and delivery status where absent. |
| F37 | Search, catalogue and curated product-help assistance (`SearchAssistant.tsx`, `HelpAssistant.tsx`) | Partial / configuration | Pinnaa's grounded search endpoint exists; live AI mode is disabled. No equivalent catalogue assistant or role-aware curated FAQ retrieval was found. Keep normal filters working without AI. |
| F38 | Account language/contact/search/notification preferences (`routes/user.ts`) | Partial | Identity/security settings exist; broader durable preferences and BT's partial Kiswahili navigation need parity. Do not advertise full translation from a partial label map. |
| F39 | PWA install/offline safety shell (`public/sw.js`, manifest) | Missing | No corresponding web manifest/service worker/offline page found. Installable shell must never cache protected APIs, messages, documents or clinical data. |
| F40 | Public About/Services/Guidance/Contact (`PublicNavigation.tsx`, `ContactUs.tsx`) | Partial | Pinnaa has public/help/policy pages; verify One Health content and all service groups. BT Contact Us is a local preview, not delivered support. Use verified destinations and real delivery before promising support. |
| F41 | Accessibility, deep links, loading/offline/recovery (`InteractionDialog.tsx`, routing tests) | Partial / cross-cutting | Retain Pinnaa routes, premium visuals and component scrolling; audit every new dialog/table on keyboard and narrow screens, preserve drafts, and expose pending/success/error feedback. |

## 9. Data ownership, notifications and audit contracts

These are proposed shared contracts for implementation. Each feature above inherits its relevant row, reducing inconsistent permission decisions across screens.

| Domain | Actors and preconditions | Data and permission boundary | Notification / audit / measurable event |
| --- | --- | --- | --- |
| Provider registration/geography | Owner or authorized staff; appropriate published capability for operations | Tenant + portfolio-scoped reference IDs, contacts and private evidence; Admin review is separate | Application/location/capability revision and review decision audited; owner notified; measure draft-to-submission and return reasons |
| Messaging | Customer and authorized business recipients | Existing conversations/messages; private content never becomes notification analytics | Transactional send/read events; generic unread notification; measure send failure/response latency without copying message bodies |
| Community | Signed-in member; scope/membership checked at every access | Posts/comments/groups/resources; separate professional credentials; never imported health records | Submission/moderation/block/resource decision audits; generic reply/decision alerts; measure publication delay and unresolved reports |
| Network/referral | Approved source/destination organisations and delegated members | Explicit invitation/referral identifiers and purpose; no implicit clinical sharing | Accept/decline/revoke/referral transition audits and recipient alerts; measure accepted connections and completed referrals separately |
| Appointment/reminder | Requester + assigned provider resource; current confirmation/consent | Existing case schedule and private reminder data; calendar credentials kept encrypted | Proposed/confirmed/rescheduled/cancelled events; jobs recheck revision and consent; measure actual delivery/failure, not merely queued count |
| Inventory/prescriptions | Eligible product portfolio and qualified authorized staff where required | Tenant/location product/lot ledger; separate protected original prescription and review evidence | Immutable movement, review and quote audit; low-stock/expiry alerts; measure recorded stock/sales, not inferred disease demand |
| EMS | Approved ambulance operator/vehicle; requester acceptance; destination participants for handoff | Trip-scoped location and protected handoff with explicit access/retention | Vehicle review, consent/start/stop, state/readiness/handover audits; measure accepted/closed trips without promising guaranteed dispatch |
| Personal health | Owner, explicitly consented recipient or configured guardian scope | Encrypted structured records, attachments, grants and dates; no Admin/tenant override | Consent/revision/share/read/revoke/export audits; generic reminders; analytics exclude personal content |
| Concern/intelligence | Author owns reports; only designated Admin reviewers see others | Protected observations/media with lineage and approved retention | Submit/withdraw/review/escalation audits; author notified generically; suppression and false-alert workload measured |
| Billing/reporting | Tenant billing owner or authorized platform operator | Financial entitlements distinct from roles; exports scoped and audited | Reconciled payment/renewal/expiry events, receipts and failure notifications; reporting definitions and freshness included |

All writes need current role/membership/capability checks, validation, revision/race handling and visible pending/success/failure states. Empty, pending, rejected, expired, cancelled, archived, stale, revoked, offline and retry states belong in acceptance checks, not only the happy path. Analytics must not store private search text, coordinates, message bodies or health-record content merely to measure feature usage.

## 10. Implementation sequence after audit review

| Increment | Scope | Completion evidence |
| --- | --- | --- |
| 1 — Consistent discovery and onboarding | Five labels and compatibility mappings; category/subtype registry; capability-based forms/navigation/API validation; insurer expansion; canonical geography and administrative-source/crosswalk work | All service groups selectable; no existing listings lost; category-specific forms and exact location/filter round trips; optional catalogue/hours/insurance preserved |
| 2 — Accessible inbox | Shared customer/provider top-right messages/notifications, accurate unread totals, deep links, focus refresh and visible delivery states | Two-party/staff read-state tests and desktop/mobile demonstrations from outside Messages; no private-chat access added for admins |
| 3 — Community foundation | C01–C07 and C11; moderation console and notification integration | Owner/pending/published/blocked/group-isolation journeys, independent moderation, no direct-URL leaks and accessible bounded layout |
| 4 — Provider coordination | F02/F04 refinements; network/referrals; typed catalogue/stock controls, consultant/staff capabilities, appointment integrations | Two isolated businesses exercise invitation/referral/appointment and revoked-staff scenarios; no cross-tenant data leakage |
| 5 — Community support and professional layer | C08–C10 and C12–C16 | Real credential/moderator operations, safe attachment pipeline, reservation/capacity race checks, expiry/revocation and private aggregates; prototypes remain gated until these are met |
| 6 — Records, pharmacy and EMS parity | F18 and F22; F29–F35; automatic reminders | Dedicated module/data/permission migrations; scanner acceptance; purpose/consent/retention and recipient tests; qualified review and operational handoff acceptance |
| 7 — Reporting, commercial and complete experience | Concern/intelligence, scoped reports, subscriptions/payment integration, preferences/help/PWA/public completeness | Defined metrics and export scope; reconciled billing tests; offline cache isolation; end-to-end role matrix and complete F/C register disposition |

This is sequencing, not removal of requirements. Each ID must end as implemented with evidence, deliberately different under a recorded user decision, or explicitly awaiting a named integration/operational dependency. A menu item or a backend flag alone does not close it. Do not deploy the entire reference prototype as one unreviewed migration.

## 11. Acceptance checklist for the next implementation

- [ ] Five requested category labels agree everywhere; pharmaceutical and non-pharm distributors remain separate.
- [ ] Medical/agricultural laboratory scope and medical/veterinary professionals remain distinguishable in onboarding and search.
- [ ] An insurer, consultant, agrovet and ambulance operator see appropriate forms and tools; unrelated inventory/medical-insurance/fleet controls are absent.
- [ ] Existing approved portfolios survive category/reference-data migration; legacy drafts, CSV imports and filters remain usable.
- [ ] Provider locations and customer filters use the same validated hierarchy; parent changes clear descendants; invalid chains fail server-side with a named field error.
- [ ] Administrative subcounty provenance/crosswalk is explicit; no silent constituency relabel or guessed ward from a map pin.
- [ ] County/ward/service/domain/distance/price/insurance filters intersect correctly; the map shows only matching service providers. Nationwide results paginate.
- [ ] Britam/APA and the reviewed expanded insurer catalogue are searchable; exact plan acceptance remains provider/location-declared.
- [ ] Customer and provider top-right badges show accurate unread information while using other screens, with accessible deep links and feedback.
- [ ] Community supports scoped topics, personal/saved posts, moderation, replies, reports, blocks and groups before support prototypes are enabled.
- [ ] Every C01–C16 and F01–F41 row has a tracked implementation or explicitly recorded dependency/decision; no prototype is described as production-ready solely because BT contains it.
- [ ] Production document scanning is configured and tested before provider document sharing is presented as usable. Current live flag is false; the existing API correctly refuses sharing without CLEAN scan state.
- [ ] Normal search remains available before AI keys are added; provider matching continues to use published data.
- [ ] Preserve direct Admin approval, current identity/MFA policy, optional registration setup, one identity/multiple portfolios and ambulance-only vehicle approval.
- [ ] Keep Pinnaa teal navigation, premium artwork and circular launchpad; desktop scrolling occurs inside content panels, with usable narrow-screen layouts and keyboard controls.

## 12. Implementation source map

| Area | Current Pinnaa | BT reference |
| --- | --- | --- |
| Shell, messages and notifications | [dashboard](../components/dashboard.tsx), [messages](../components/messages.tsx), [business drawer](../components/business-notifications.tsx), [activity](../components/workspace-activity.tsx), [API](../../pinna_infra/app/identity/workspace.py) | [App shell](../../BT/apps/web/src/App.tsx), [message API](../../BT/apps/api/src/routes/messages.ts), [notifications](../../BT/apps/api/src/notifications.ts) |
| Categories/forms/location | [client forms](../components/client-workspace.tsx), [launchpad](../components/service-launchpad.tsx), [schema](../../pinna_infra/app/clients/schemas.py), [readiness](../../pinna_infra/app/clients/service.py), [geocoding](../lib/places.ts) | [registration](../../BT/apps/web/src/components/ProviderRegistrationFields.tsx), [location fields](../../BT/apps/web/src/components/KenyaLocationFields.tsx), [geography API](../../BT/apps/api/src/routes/geography.ts), [Masqany constants](../../../masqany/constants/kenyaLocations.ts) |
| Discovery and insurance | [discovery](../components/discovery-workspace.tsx), [insurance UI](../components/insurance-controls.tsx), [catalogue API](../../pinna_infra/app/clients/catalogue.py), [seed](../../pinna_infra/alembic/versions/0005_provider_controls.py) | [search/list](../../BT/apps/web/src/components/OfferingResults.tsx), [insurance](../../BT/apps/web/src/components/AcceptedInsurance.tsx), [public search API](../../BT/apps/api/src/routes/public.ts) |
| Requests/team/stock/fleet | [cases](../../pinna_infra/app/clients/cases.py), [team](../../pinna_infra/app/clients/team.py), [stock](../../pinna_infra/app/marketplace/inventory.py), [fleet](../../pinna_infra/app/marketplace/fleet.py) | [network](../../BT/apps/api/src/routes/network.ts), [appointments](../../BT/apps/api/src/routes/appointments.ts), [provider operations](../../BT/apps/api/src/routes/provider.ts), [EMS](../../BT/apps/api/src/routes/ems.ts) |
| Personal records/reminders | [personal UI](../components/personal-workspace.tsx), [history/reminders](../../pinna_infra/app/marketplace/personal.py), [documents](../../pinna_infra/app/marketplace/documents.py) | [records](../../BT/apps/web/src/components/PersonalRecords.tsx), [sharing](../../BT/apps/web/src/components/RecordSharing.tsx), [health extensions](../../BT/apps/api/src/routes/personal-health-extensions.ts), [reminders](../../BT/apps/api/src/reminder-delivery.ts) |
| Governing reference | [current registration decisions](../../pinna_infra/docs/REGISTRATION_SIMPLIFICATION.md), [marketplace implementation notes](../../pinna_infra/docs/MARKETPLACE_EXPANSION.md) | [product brief](../../BT/docs/PRODUCT_BRIEF.md), [architecture constraints](../../BT/docs/ARCHITECTURE_GUARDRAILS.md), [open questions](../../BT/docs/OPEN_QUESTIONS.md), [production-readiness checklist](../../BT/docs/PRODUCTION_READINESS.md) |

Audit review can now determine the implementation increments using this register. No application code, identity settings or production configuration was changed for this audit.
