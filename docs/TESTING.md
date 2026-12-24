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
| PDF-01 | Download multi-room, multi-page proposal with long descriptions. | No print dialog. Correct version, amounts and room grouping. Include room subtotals and exclude private notes. Verify dedicated pages for pricing, payments, materials and terms. |
| PDF-01 | Exercise both provider sandboxes, including rejection, retry and a later quote edit. | Correct attachment, recipient and version. No false success or duplicate send. |
| DESIGN | Run complete quote flow on phone and desktop with keyboard and touch. | No covered controls, missing feedback, duplicated floating total or stalled actions. |

Before handoff, run the selected stack’s lint, typecheck, automated tests and build. Link results to [requirements](PRD.md). Record unverified scenarios explicitly.

## Local verification · 24 December 2026

Chrome smoke tests used synthetic contacts. Confirmed signup, creation of a lead, prefilled quotation, room entry, 50 sq.ft arithmetic, recovery after mobile emulation reload at 390px, conversion on V1, PDF download, no room subtotal in the observed PDF, an empty second workspace, rejected mismatched-owner update and unauthenticated denial. Automated shared tests cover calculations, adjustments, copy switches, revisions and conversion. Unchecked scenarios above remain planned.

## Quotation workflow review

Use a fictional contact. Reload the app before starting so older tabs do not use the previous schema.

1. Add two named rooms with distinct components. Check the green ruled subtotal against quantity and price. Apply 10% discount and verify a negative deduction before tax.
2. Duplicate one room and one line. Move both using arrows, edit the copies and reload. Expect independent amounts, stable order and unchanged totals after moving.
3. Edit the project name, property type and budget. Confirm the budget warning and shared project details across versions.
4. Save V1 and V2 with different prices. Compare both directions. The delta reverses. Highlighting compares rows by position, so reordering can highlight more than one row.
5. Change status, filter the register and archive the quotation. Confirm dashboard totals exclude it, then expand Archived quotations and restore it. Discard a revision draft and verify V1 and V2 remain. Discarding a never-saved draft removes it entirely.
6. Search a stage, contact, type, billing unit and discount method. Check Enter, Escape, Add new, and phone touch input.
7. In the editor simulate a network loss, edit, then reconnect. Wait for Saved and reload. In a separate test load two tabs, save in one and edit the stale tab. Expect a conflict. Download the private recovery JSON before discarding local changes. The file contains the entire account workspace. There is no automatic merge or JSON import.

## Routing and version review

Refresh dashboard, contacts, settings, archive, a draft and V2. Confirm both Back controls return to the previous page. On a phone open Type and Stage, search, choose an entry, dismiss outside and reopen. Check Component opens a modal. Toggle the ₹5–10 lakh preset twice. Archive and restore a synthetic quote. Compare versions with a deleted component, new item, changed quantity and reordered space. Reverse the comparison. Reordering alone should show no difference. Check notification countdown and manual dismissal.

## Direct signup acceptance

Create a fictional studio from a phone-sized screen. Confirm blank names and invalid mobile numbers show actionable errors and that a valid signup opens a new dashboard with the first name. No email or SMTP configuration is required. Edit the profile, refresh and sign in again. A previously registered account should still work without profile fields. Check the greeting in morning, afternoon, evening and late-night time zones. Verify production startup with Render variables on an empty test database and no email credentials.

## Studio settings regression

Apply a unique series ending in 042 and refresh. Reapply without changing it, then change the starting number twice. Verify the button returns to its enabled state after each save. Check V1 and V2 share 042 and that the next copied project receives 043.

Edit and cancel a clause, then save two clauses and refresh. Check the preview on an existing saved version and export that version again. The PDF must contain only the latest saved terms, numbered once. A blank set cannot be saved.

For payment terms, change the first share to 15% and confirm the 105% schedule cannot be saved. Set the second share to 45%, save and repeat without editing. The action should remain available with a confirmation. Cancel an unsaved due-condition edit, then reload. Save a different due condition and re-export an existing version. Verify its PDF uses the updated shares and due condition.

## Payments and studio insights

1. Save a ₹1,10,000 quotation. Open Payments and try ₹1,10,001. Check that no entry is added. Record ₹18,000 via UPI and reload. The default schedule should show ₹11,000 against onboarding, ₹7,000 against design signoff and ₹92,000 outstanding.
2. From Dashboard → Payments, search by project, filter Due and record the remaining ₹92,000 in cash. Check Paid in full. Void the cash entry, reload and verify that ₹18,000 remains and the voided row is still visible.
3. Save a lower V2 worth ₹15,000. Check for ₹3,000 credit, a single quotation in the outcomes graph and no repeated receipts. Copying to another project must start without payments.
4. Check 3M, 6M and 12M on a phone. Select a month. Confirm that receipts follow the date received and quotations follow the latest active version date. Archive a quotation and confirm receipts remain in the tracker.
5. Convert a lead and create a direct customer. Only the converted lead contributes to the conversion rate. Try opening another account and verify it cannot see these transactions.
