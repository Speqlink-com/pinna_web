## Implementation follow-up — 28 November 2026

The owner approved implementing the provider gaps while keeping identity unchanged. The original audit below remains the baseline; its open statuses describe the pre-implementation revision.

| Audit item                               | Implementation status                                                                                                                                                             |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product rename disconnects stock         | Fixed with stable offering UUIDs, zero-stock removal guard and immutable movement links; rename/remove/recreate regression passed                                                 |
| Operating drafts lost on section changes | Fixed; section drafts persist, navigation/reload/location changes are guarded; interaction regression passed                                                                      |
| Availability freshness                   | Implemented with configurable confirmation interval, unknown/stale labels and fresh-only availability filters                                                                     |
| Exact insurance matching                 | Implemented with admin-managed insurer/plan identifiers, aliases, active/retired entries and explicit exact-plan selection                                                        |
| Delegated provider staff                 | Implemented with verified-email-bound invitations and location-scoped operations/messages/requests permissions; revocation and private-evidence denial tested                     |
| Catalogue/stock controls                 | Implemented stable IDs, optional SKU/unit/threshold, offering search/12-item pages, older movement pagination and low-stock tasks                                                 |
| Service requests/appointments            | Implemented participant-only tickets, revisioned progress, cancellation/expiry/dispute states, requester-confirmed appointments and concurrent cross-location conflict protection |
| Operational alerts                       | Implemented durable recipient-scoped unread events, per-user message acknowledgements, and stock/renewal/freshness tasks                                                          |
| Specialized provider categories          | Added consultants, insurers, pharmaceutical/equipment distributors and hospice/nursing care with category-specific onboarding fields                                              |
| Operational presentation                 | Shared Pinnaa controls, compact established-business banner, actionable updates, copy-day hours and sticky save state                                                             |

Validation: 86 backend tests, 25 web tests, web TypeScript/lint/build, isolated legacy stock/insurer migration rehearsal and production-image TLS/runtime/publication smoke checks passed. Browser checks confirmed provider request acceptance, the staff layout, operational alerts, 320/390px layouts and the native unsaved-changes warning with synthetic local data. No identity policy, authentication flow or real production record was changed. Implementation details and the coordinated backend-first release procedure are in `pinna_infra/docs/PROVIDER_CONTROLS.md`.

This implements the scoped provider controls; orders/automatic sales deductions, clinical workflows, dispatch, Calendar connections, bulk imports and user artwork redesign are separate work.

---

# Pinnaa provider progress review — 28 November 2026

BT is the confirmed product, workflow and design reference. Pinnaa remains the production application and retains its own implementation and premium presentation. BT features are reference requirements, not proof that those features are ready for production reuse.

## Assessment and evidence boundary

The provider foundation is implemented: one business account owns multiple locations, each location has category-specific onboarding, private verification evidence, two-stage publication review, operating hours, availability, optional stock and customer conversations. It is not yet a complete provider operations suite against BT. Two reproducible defects should be fixed before expanding inventory use.

Reviewed revisions: web `348f4c32d759f98179bf143769d3e9f39d42e9e2`, backend `3a79c512c2c2a784c86c1ac5a54d961b8f5c1798`, reference BT `c6aed0995603c8084ac2c66732b7aa8fe3e50c0e`.

Production checks were read-only. `https://api.pinnaa.com/health/ready` returned 200/ready and reported the reviewed backend revision. The web proxy capabilities endpoint reported Google/email sign-in, OTP email verification, required privileged MFA, per-location approval and the client module enabled. The live sign-in page was visually inspected. These checks do not establish a fresh production Google OAuth, mail-delivery or provider-onboarding end-to-end pass.

Authenticated browser checks used a disposable local PostgreSQL database and synthetic business account, with outgoing email disabled. Business password sign-in and authenticator MFA reached the provider dashboard. Provider list, editor, availability form and mobile navigation were inspected. No real provider, customer or approval data was changed.

## Progress matrix

| Capability                       | Current Pinnaa status                                                                                       | Remaining work against BT                                                               |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Customer/business/admin identity | Implemented and integration-tested                                                                          | Continue production monitoring; live mail and Google round trips were not retested here |
| Business owns multiple locations | Implemented; owner-scoped, up to 50 portfolios                                                              | Organization staff memberships and delegated location permissions                       |
| Category-specific onboarding     | Eight categories, conditional fields, location, services, prices and insurance                              | More specialized provider categories and deeper operational controls                    |
| Verification and publication     | Private encrypted evidence, revisioned submissions, Admin recommendation and different Super Admin approval | Resolve the deliberate review-policy difference described below                         |
| Publication safeguards           | Evidence validity, suspension, archive and ownership checks covered by tests                                | Surface actionable renewal/publication reasons consistently in operational summaries    |
| Hours and availability           | Weekly schedules, overnight/24-hour support, temporary closure and per-offering availability                | Freshness timestamps, stale states and explicit recent confirmation                     |
| Stock                            | Optional per offering, nonnegative balances, adjustment reason/history and concurrent-update checks         | Fix offering identity; add richer catalogue and stock workflows if required             |
| Discovery                        | Location, service, price and provider-entered insurance filtering; publication safeguards                   | Canonical insurer/plan IDs and richer comparable offering metadata                      |
| Messaging                        | Owner/customer conversation authorization and polling UI                                                    | Service requests/cases, appointment lifecycle, unread/delivery semantics                |
| Provider dashboard               | Real counts, business links, search and registration-status panel                                           | Operational task queues, stock alerts and broader provider workflows                    |
| Design/layout                    | Shared workspace shell, collapsible sidebar, mobile drawer, stronger readable type                          | Consistent artwork/control treatment and less scrolling for daily operations            |

Sources: `../pinna_infra/app/clients/{schemas,routes,operations}.py`, `../pinna_infra/app/identity/workspace.py`, `components/{client-workspace,location-operations,provider-overview}.tsx`; reference `../BT/docs/{PRODUCT_BRIEF,DESIGN_SYSTEM,ARCHITECTURE_GUARDRAILS}.md` and BT provider navigation/components.

## Confirmed defects

### P1 — Renaming an offering disconnects saved stock and availability

Status: open. Reproduced through the real API in an isolated integration probe.

1. Create a draft offering named `Audit product`.
2. Save inventory tracking enabled, quantity 9 and availability disabled.
3. Rename the offering to `Audit product renamed` through the portfolio editor API.
4. Read operations: availability becomes true, tracking becomes false and quantity displays 0.
5. Rename back to the original name: the previous unavailable/tracked/quantity-9 state returns.

Stock rows are retained, but their association follows the editable name. This can make a renamed unavailable product appear available and detach its balance from the active catalogue. Public discovery uses the same name association.

Evidence: backend `app/clients/operations.py:43` maps operations by `service_name`; defaults are applied at lines 61–63. `app/clients/routes.py:167` replaces catalogue JSON without reconciling those associations. `app/identity/workspace.py:29` also joins availability by name.

Acceptance: use a stable offering identifier across catalogue, operating controls and movements; preserve balance/status on rename; explicitly handle removal and historical ledger references. Add rename/remove/recreate regression coverage before closing.

### P1 — Unsaved operating changes disappear on section navigation

Status: open. Reproduced in the local browser, in addition to source inspection.

1. Open a location's **Availability & stock** section.
2. Turn off **Accept customer requests during opening hours**, without saving.
3. Open **Portfolio details**, then return to **Availability & stock**.
4. The checkbox is on again. There was no save/discard warning.

The operations component owns local state and unmounts on section changes. The enclosing editor's dirty check covers its portfolio form, not operating controls. The introductory wording also says changes apply immediately, although this form requires **Save live operations** and a reason.

Evidence: `components/location-operations.tsx:41`, `components/client-workspace.tsx:186`, section navigation at line 732 and conditional rendering at line 1098.

Acceptance: retain pending operating edits or guard all navigation/reload/close paths with save/discard handling. Explain that publication happens after saving. Cover a section switch and a location switch in an interaction test.

## Prioritized reference gaps

| Priority | Gap                                                    | Acceptance for the next implementation                                                                                                                                                                                                                 |
| -------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P1       | Availability has no confirmation freshness             | Separate schedule-based open status from provider-confirmed availability; expose last confirmation and stale/unknown states, with configurable expiry rules. BT Product Brief explicitly requires freshness.                                           |
| P1       | Insurance is exact free-text label matching            | Use canonical insurer and plan IDs, retaining an explicit coverage confirmation step. Variants of a provider-entered label should not silently defeat the core insurance discovery use case.                                                           |
| P2       | One login controls all its businesses                  | Introduce organization membership, invitations and location-scoped staff permissions; test cross-owner and cross-location denials. Existing owner isolation must remain intact.                                                                        |
| P2       | Catalogue and inventory are basic                      | Stable offering IDs first; then scoped units/SKUs, search and pagination, movement history, low-stock handling and category-specific fields. Current stock is on-hand adjustment tracking, without orders, reservations or automatic sales deductions. |
| P2       | Connections end at chat                                | Add request/case and appointment states, conflict handling, cancellation and resolution before presenting bookings as supported. BT's wider clinical/EMS prototypes need separate readiness decisions.                                                 |
| P2       | Alerts are only registration-status summaries          | Add event/unread semantics and actionable review, renewal and stock tasks. The current bell intentionally does not represent a notification-delivery service.                                                                                          |
| P3       | Documentation no longer gives a clear current snapshot | Reconcile the older stock-out-of-scope sentence in backend `docs/CLIENTS.md:44` with its newer implemented-operations section. Keep dated historical decisions visibly historical.                                                                     |

Policy difference to resolve deliberately: BT's current brief permits Super Admin involvement in both review stages. Pinnaa restricts recommendation to `ADMIN` and requires a different `SUPER_ADMIN` for final approval (`app/clients/routes.py:443–474`). This audit does not recommend weakening the existing separation of duties or count it as a broken authorization check.

## Design and layout checks

Live desktop sign-in has the Pinnaa wordmark/emblem, One Health campus illustration, readable Inter typography, clear fields and the supplied button artwork. The local provider workspace follows BT's navigation structure with its own teal/navy/coral presentation, whitespace, stronger type and real empty states. No invented revenue or activity was shown.

Responsive checks at 320 and 390 CSS pixels showed the sidebar becoming a mobile drawer and operating controls wrapping into the available width. Mobile navigation opened and closed. At 390px, weekly hours remain readable but require substantial vertical scrolling. This was a targeted desktop/mobile review, not a complete accessibility or cross-browser certification.

Presentation improvements: unify outline and raster icon scale/weight; align the supplied auth artwork's serif lettering with the application's typography when replacement artwork is prepared; replace the browser-default-looking reload control in the editor with the shared control styling. Preserve the user's supplied assets. Once a business is established, give operational tasks more prominence than the large introductory growth banner. Make the hours editor quicker with a copy-day/apply-to-days pattern and a clearly visible save state.

## Verification completed

- Backend integration suite: **73 passed**, using isolated PostgreSQL, including migration/runtime-role checks and provider publication, evidence, inventory, discovery and ownership boundaries.
- Additional disposable rename/stock audit probe: **1 passed**, asserting the defective behavior described above; probe removed after the audit.
- Backend Ruff checks and formatting: **56 files passed**; deployment shell syntax checks passed.
- Web tests: **22 passed**. Thirteen cover retained historical Node auth code; the remaining tests cover current UI/proxy behavior. Passing totals are not full routed identity coverage by themselves.
- Web ESLint and production build/TypeScript checks passed.
- Synthetic browser: password + business MFA, provider dashboard/list/editor, unsaved-change reproduction, mobile hours layout and navigation.

No application fix, production mutation, commit or deployment was performed for this review. Existing untracked public artwork was preserved. This document is the baseline tracker; close an item only with implementation and its acceptance evidence.
