# Forma · Acceptance plan

**Planned tests only.** Record test paths, screenshots, provider receipts and dates after implementation. Use fictional accounts and approved test recipients.

| ID | Scenario | Expected evidence |
|---|---|---|
| AUTH-01 | Create A and B. A adds a distinctive client, project, line type, draft, version and file. As B try direct IDs, search, list, metrics, edit, copy, export and send. | No A data or existence details returned. No mutation, file or send created. Repeat after logout, account switch and session expiry. |
| CONTACT-01 | Quote for a lead before conversion, convert twice, then add a direct customer. | Correct prefills, one converted contact, no detached quote, no duplicate. |
| DASH-01 | Empty account, populated account and filters. | Figures reconcile with approved version and date rules. Every shortcut opens its intended action. |
| SPACE-01 | Add Kitchen with two items, add Bedroom, rename Kitchen to Hall and reload. | Both lines and subtotal remain under Hall. Bedroom stays separate. |
| LINE-01 | Add a component and linked type inline. Start another quote, use the same component and change size. | Reusable dropdown entry, correct autofill, no photo popup, subtotal updates. Another account sees neither new entry. |
| LINE-01 | Enter 3048 × 1524 mm and 10 × 5 ft. Then enter a partial size. | Both complete sizes yield 50 sq.ft before quantity. An incomplete edit remains recoverable without an incorrect final amount. |
| MAT-01 / TOTAL-01 | Enter the owner-approved fixture with an upgrade and a reduction. Toggle percentage and fixed discounts. Apply tax. | No double discount. Verify every intermediate figure, floating amount, final amount and downloaded PDF. |
| VER-01 | Edit repeatedly, interrupt, reload and save. Then create V2. Change V1 in place. Edit V1 again and save as V3. | No official version before save. In-place save keeps two versions. V3 derives from V1. V2 is unchanged throughout. |
| VER-01 | Start fresh from a saved quote, cancel and retry. Simulate concurrent tabs and repeated save clicks. | No lost saved content, empty scope on fresh start and no duplicate numbers. |
| COPY-01 | Copy the same source with discount/tax flags off/off, on/off, off/on and on/on. | Destination client and contact details are correct. Each chosen adjustment is independent. Source remains unchanged. |
| PDF-01 | Download multi-room, multi-page proposal with long descriptions. | No print dialog. Correct version, amounts and room grouping. No room subtotals or private notes. |
| PDF-01 | Exercise both provider sandboxes, including rejection, retry and a later quote edit. | Correct attachment, recipient and version. No false success or duplicate send. |
| DESIGN | Run complete quote flow on phone and desktop with keyboard and touch. | No covered controls, missing feedback, duplicated floating total or stalled actions. |

Before handoff, run the selected stack’s lint, typecheck, automated tests and build. Link results to [requirements](PRD.md). Record unverified scenarios explicitly.

## Local verification · 24 December 2026

Chrome smoke tests used synthetic contacts. Confirmed signup, creation of a lead, prefilled quotation, room entry, 50 sq.ft arithmetic, recovery after mobile emulation reload at 390px, conversion on V1, PDF download, no room subtotal in the observed PDF, an empty second workspace, rejected mismatched-owner update and unauthenticated denial. Automated shared tests cover calculations, adjustments, copy switches, revisions and conversion. Unchecked scenarios above remain planned.
