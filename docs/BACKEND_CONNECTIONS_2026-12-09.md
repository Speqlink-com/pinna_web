# Connected provider and personal workspaces — 9 December 2026

This backend phase supersedes the **pending API** columns of the earlier UI-only provider review, while retaining its BT comparison evidence and visual-review limitation. The backend must migrate and pass production readiness before the connected web release. Deployment status is tracked separately from these implementation checks.

| Workspace | Connected behavior |
| --- | --- |
| Catalogue | Typed Service / Medicine / Product descriptions, label fields, price ranges and detailed editing; preserves stable stock identifiers and legacy-editor details. Existing bulk CSV remains available. |
| Branches | Independent same-category private drafts, site-specific evidence/review and parent/branch register. |
| Team | Custom roles bounded to existing Operations / Messages / Requests; assignment to accepted colleagues; propagation stays within the business. |
| Ownership | Proposed owner acceptance and independent Admin review, with explicit private-history/branch/billing migration blocks. Eligible transfer unpublishes and revokes staff. |
| Preferences / contacts | Revision-checked preferences, public telephone contacts and optional browser-push enrollment. Language preference does not claim a fully translated application. |
| Health records | Five typed encrypted record areas, corrections/history, owner export and erasure; child guardian profiles; recipient-accepted, expiring exact-record sharing. |
| Prescriptions | Customer original file/consent, pharmacy inbox, current qualified reviewer assignment, audited original review, quote and closure/cancellation. Scanning fails closed. No OCR or automated dispensing. |
| Incoming ambulances | Customer-selected receiving facility, readiness acceptance/decline, operator arrival and facility-confirmed handover, separate from trip completion. |
| Concerns / oversight | Private submissions/withdrawals, assigned independent review, suppressed aggregate observations; scoped dated request reports, Super Admin audit/organization metadata and expiring asynchronous CSV exports. |
| Plans / payments | Super Admin configured KES plans, explicit accepted invoice, manual bank/M-Pesa reference review and verified confirmation. No gateway collection, fake prices or simulated trial. |
| Community | Independently moderated structured peer cases; quarantined resource attachments and content review; aggregate public themes excluding groups/private rooms. |
| Calendar / PWA | Participant `.ics` snapshots, optional generic browser notifications, install manifest and public-only offline shell. No authenticated offline cache or OAuth calendar synchronization. |

Actions retain pending/error/success feedback and server revision checks. Shared response state is component-local and hides previous-business data immediately on selection changes. Catalogue edits retain identity and stock thresholds. Authentication/approval rules remain server-enforced; menu presence grants no authority.

Operational requirements, privacy/retention rules, schema release order and intentionally excluded prototype/external integrations are documented in [the backend operations guide](../../pinna_infra/docs/WORKSPACE_OPERATIONS.md). This is not a claim that live SMTP, VAPID delivery, scanning or production deployment has been tested. Browser visual verification remains outstanding because access to the local origin was declined; no bypass was attempted.

## Validation

Final backend regression: **176 passed**, including migration reversal/reapply and bounded runtime grants. Final web regression: **85 passed**, including catalogue preservation/pending guards and cross-business stale-response isolation. Web TypeScript, ESLint and production build passed; backend Ruff lint/format, frozen lockfile and deployment shell checks passed. No deployment or live external delivery is included in these results.
