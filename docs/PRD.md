# Forma · Product requirements for V1

**Baseline 0.2 · 24 December 2026 · Owner responses incorporated · Forma is a working name**

[Project](../README.md) · [Decisions](DECISIONS.md) · [Design](DESIGN.md) · [Acceptance plan](TESTING.md)

## 1. Product outcome

An independent interior designer should be able to turn an enquiry into a priced, room-by-room proposal on a phone or desktop, revise it after feedback, and deliver the chosen version to the correct person. Each designer must have private access to their own records.

**Example journey.** Create a lead, start a quotation from that lead, add Kitchen, enter two components and rename the space. Add a bedroom, adjust a material, apply a discount and tax, and save V1. Convert the lead. Reopen the quote, save a second version, then edit V1 and save the result as V3. Download V3. Copy its scope for a different customer with neither discount nor tax.

This draft supersedes conflicting prototype behaviour. The older requirements remain historical. Open decisions are explicitly unresolved. No feature in this document is claimed as shipped.

## 2. Scope and evidence

| Area | Required outcome | Acceptance evidence to collect |
|---|---|---|
| Access | Public onboarding and private accounts | Two-account API and browser tests including downloads |
| Dashboard | Bento overview and navigation | Desktop and mobile screenshots with empty and populated data |
| Leads and Customers | Capture once, convert or quote directly | Contact-to-quote integration test |
| Quotation | Room editor, reusable choices, totals and drafts | Approved reference calculation and responsive interaction recording |
| Versions and reuse | Overwrite, branch, start blank and copy | Persistence tests with independent saved versions |
| Documents | Direct PDF and delivery by Gmail and WhatsApp | Extracted PDF contents and controlled provider receipts |

Four signed-in destinations only, **Dashboard**, **Leads**, **Customers** and **Quotation**. Authentication sits outside them. Projects, saved quote search, drafts, editing, versions, copying and PDF actions live within Quotation. Exclude split, merge, phase allocation, project PDF bundling and the wider prototype’s separate CRM modules.

## 3. Functional requirements and acceptance

### AUTH-01 · Public registration and private ownership

Anyone may obtain an account and sign in. A new account starts without another designer’s data. Only the authenticated owner can list, find, read, change, copy, export or send their contacts, projects, drafts, versions, custom dropdown entries and files. The same boundary applies to charts, counts, autocomplete, generated documents and background sends.

Establish ownership on the server. Validate every referenced parent and destination, including nested records and cross-customer copies. A supplied record ID never grants authority. On logout or account switch remove private cached state. Failed or expired authentication must not expose a previous account. Do not release until isolation tests pass. Use email and password. Password recovery remains open.

### DASH-01 · Dashboard

Use a responsive bento grid with important figures, graphs, a clear new quotation action and direct access to Leads, Customers and Quotation. Graphs must agree with their source lists and expose dates and readable values. Provide a useful first action with no records. Metrics, reporting period and version-counting policy need approval.

### CONTACT-01 · Leads and Customers

Use exactly five required contact fields on both forms — name, mobile, location, email address and stage. A lead is unconverted. Give each lead row **Make quotation** and **Convert to customer**. Conversion moves the contact to Customers exactly once, preserving linked quotes. A customer can also be added directly with the same fields. Each customer row offers **Make quotation**. Automatically convert a quoted lead. Use New enquiry, Contacted, Site visit scheduled, Requirements collected, Quotation shared, Negotiation, Converted and Lost. Duplicate policy is open.

### QUOTE-01 · Start and retrieve

Starting from Quotation begins with selecting a customer. Starting from a lead or customer preselects the correct record. Prefill name, phone, location and email without retyping. Record project and property details. Capture project name, property type and budget. Display the remaining amount or “Exceeded by” against the live final total. Floor area is unnecessary for these formulas. Keep stage internal pending approval of the client document.

Retain autosaved drafts, resume, saved quotation search, inclusive date and amount filters, dynamic minimum and maximum price handles and the ₹5–10 lakh shortcut from earlier discovery. Keep them inside Quotation. Confirm the date and version basis before calculating results.

### SPACE-01 · Room workflow

**Add space** creates a clearly separated room. Finish one room before moving on or revisit it later. Renaming Kitchen to Hall after entering components changes the label everywhere in the working version without losing lines, references or pricing. Show a live subtotal in the editor and a section total under each room in the PDF.

### LINE-01 · Inline entry

Within the active space, **+ Add item** inserts the next editable row immediately below existing entries. Focus the first field. No photo, product card or component-entry popup. Keep these fields on a single desktop line in order. Use compact stacked inline rows on mobile.

| Field | Contract |
|---|---|
| Component | Search, type or add a reusable component with a title and description. Offer connection to a type during creation. |
| Type | Search, type or add. Offer an optional parent component connection. Selecting a component fills its linked type. Seed Cabinet and Open cabinet. A component has at most one default type. Allow manual line overrides. |
| Size | One height × width entry and measurement unit beside it. Parse height and width separately. Start with mm and ft. Preserve entered text while editing. |
| Value | Compute from dimensions and selected units. Default billing unit is sq.ft. Area uses height and width. Other formulas require approval. |
| Qty | Numeric quantity separate from Value. Confirm fractional quantities and valid bounds. |
| Unit | Reusable billing unit. Seed sq.ft, pcs, lump sum, number and rft. New units need a defined pricing basis. |
| Rate | Prefill editable unit price from the selected component. Show a separate calculated final amount. |

For item dropdowns put **Add new** before options. Newly created entries apply to the current line and remain available to that owner in future quotes. Confirm whether additional measurement units require a conversion factor. Incomplete or invalid numbers cannot silently produce a final payable total.

### DEFAULT-01 · Studio settings

A dedicated owner-only settings page accessed separately from the four main tabs manages component names, descriptions, default types, prices, new choices and default specifications. Copy defaults into the quotation at creation or line selection. Local overrides never mutate settings. Editing settings cannot retroactively change existing drafts or versions.

### PRICE-01 · Provisional pricing

Area value = height × width in feet. Convert mm by dividing each dimension by 304.8. Running feet uses width. Multiply value by quantity and unit price for measured units. Count-based lines use quantity × price. Lump sum uses the fixed price once. Reconfirm these rules before live client use. Example acceptance case — ₹5,00,000 + ₹20,000 − ₹5,000 = ₹5,15,000. Deduct 10% to get ₹4,63,500. Apply 18% to reach ₹5,46,930. These percentages are examples.

### MAT-01 · Materials and specifications

Below spaces, start with predefined specifications. Allow the designer to add, remove and edit material text, select an increase or decrease and enter the adjustment price. Suggested wording is **Upgrade (+)** and **Cost reduction (−)**. Display the direction and amount clearly. Apply each adjustment once. Use editable sample specifications until the client supplies replacements. Adjustments are flat quote-level amounts. Confirm client visibility.

### TOTAL-01 · Price breakdown

Put the full summary below materials. Display the base scope, signed material changes, adjusted subtotal, discount amount, discounted subtotal, tax amount and final payable total. Discount takes either a percentage or a fixed amount, mutually exclusive. Tax uses one percentage field. Show each intermediate result as values change. Apply materials first, then the selected discount, then tax on the discounted amount. Confirm precision and limits against a real example.

Show a compact floating total in the bottom-right while editing. It updates immediately, moves to the summary on activation and merges into the visible summary without a duplicate amount or layout jump. The editor, floating total, saved record and PDF must agree.

### VER-01 · Autosave and explicit saves

Autosave work in progress, including selected source version and incomplete rows. Show pending, saved and failure states. Recover unfinished work on return. Autosave must never create a numbered version or overwrite a saved one.

| Starting point | User action | Required result |
|---|---|---|
| Initial draft | Save quotation | V1, with only one primary save option |
| Editing any saved Vn | Save changes to Vn | Replace only Vn. Do not create an extra user-visible revision or retain a prior editable copy of Vn. |
| Editing any saved Vn | Save as new version | Allocate the next unused number for this quotation. Preserve all existing versions. |
| V1 and V2 exist | Edit V1, save as new | V3 derives from edited V1. V2 remains unchanged. |
| Saved quote | Start blank version | Start fresh under the same quotation. Save as the next version. Preserve earlier versions. |

Show the selected version and destination number before saving. Reopening any version must always be possible. Prevent duplicate saves on repeated taps. Handle concurrent changes without silently dropping work. Confirm what blank retains and how previously sent files are treated after an overwrite.

### COPY-01 · Reuse for another customer

Select a source quotation and version and a destination customer. Provide independent options to carry over discount and tax. Support all four combinations. Create a separate quotation with independent edits and versions. Prefill the destination contact, exclude source contact data and prevent accidental reuse of source recipients. Confirm scope, prices, property details, materials, terms and defaults for the copy.

### PDF-01 · Download and send

**Save as PDF** downloads a file directly without opening print. No print action. Preserve room names and component details, include room subtotals and show the approved quotation breakdown. Confirm branding, legal text, currency, columns and version label. Keep private information out of the file.

**WhatsApp** and **Gmail** must deliver the selected PDF to the intended contact’s number and email respectively. A compose link or prefilled text alone does not satisfy this requirement. Bind each delivery to the chosen content and recipient. Report failure, pending and confirmed state accurately. Avoid duplicate messages on retry. Use a central business account for each channel. Provider onboarding, confirmation, draft eligibility and delivery evidence remain open. Do not send live test messages without approval.

## 4. Non-functional acceptance

- A user must be able to complete the core journey on desktop and phone. Verify keyboard, touch, focus order, scrolling, text scaling, slow connections and interrupted saves.
- Every visible control responds and communicates its state. Provide empty, loading, invalid, failed and recovery states. No dead buttons or unexplained disabled actions.
- Use one set of tested pricing rules with server verification. Preserve entered values during validation. Changing a library entry must not silently reprice saved history.
- Verify privacy across account changes, forms, lists, metrics, downloads and delivery. Use synthetic fixtures for demonstrations.
- Keep the chosen Forma styling and visual hierarchy. Follow the design contract for screen review.

## 5. Release and later work

Close the [decision register](DECISIONS.md) with the owner, then attach tests and implementation evidence to each ID. Pricing, account separation, responsive entry, revision integrity and real PDF delivery are release gates. Additional CRM pages and team access require a separate decision.

## Studio numbering, payment terms and internal notes

- Studio settings accepts a starting reference such as `FRM-2026-042`. The rightmost digits increment, retaining leading zeroes. Change the year in the prefix to start a new annual series. Existing and archived references in each series stay reserved.
- A first successful V1 save assigns the number. Drafts consume none. Revisions and overwrites keep it. A copied quotation receives its own number on V1. Old saved quotations can be numbered individually. The number appears on PDFs and is searchable.
- Internal notes autosave at quotation level across versions. Exclude them from copies and all customer documents. Private workspace backups still contain them.
- Edit milestones, percentage shares and due conditions only in Studio settings. Require a total of 100%. Start with 10%, 50%, 35%, 5% and 0%. Apply the current studio terms to each PDF export, including re-exports of old versions. Calculate amounts from the final discounted total including tax, reconciling cumulative shares in paise. Keep this schedule out of the quotation editor and comparison.

## A4 customer document

Use a fresh page for each major section even when the preceding page has space. Order the cover, room pricing, pricing overview, payment schedule, material specifications and conditions with signature and date. Repeat column headings on overflow and number all pages. The supplied format supersedes the earlier PDF subtotal exclusion. Keep the quote number, version and editable payment schedule. Review the studio's sample commercial wording before customer use. Existing project materials remain unchanged.

## Direct signup and greetings

Require full name, mobile, email and password at registration. Start a private studio and open its dashboard immediately. Email verification and password recovery are deferred. Existing accounts retain their credentials and can add missing details in Studio settings. Use first name, local time and day for a friendly rotating greeting without inferring emotional state. Never display an email address as a name.

## Studio-wide terms and numbering feedback

Studio settings previews the next number, distinguishes an unapplied starting number and explains issued numbers. Allow reapplying a valid series without advancing the counter. Report success after the workspace saves.

Edit terms in a separate draft. Cancel discards those edits. Save requires at least one clause. Display the same ordered clauses in Studio settings, every quotation preview and every subsequent PDF export, including re-exports of older versions. Existing downloaded files remain unchanged.
