# Forma · Decision register

24 December 2026 · [PRD](PRD.md)

## Accepted from the client meeting

| ID | Decision | Effect |
|---|---|---|
| D01 | Retain the Forma Quotation visual direction. Remove quotation splitting. | Drop phase assignment, merging and combined project PDFs from the new build. |
| D02 | Four authenticated pages and public login. Private projects per account. | Keep related workflows inside those pages. No shared studio access requested. |
| D03 | Replace the photo modal with room-by-room inline editing. | Place the summary below specifications and keep a floating total during entry. |
| D04 | Allow same-version edits, branching from any version and fresh revisions. | The prototype’s immutable, latest-only save rule is superseded. |
| D05 | Direct file download plus Gmail and WhatsApp PDF delivery. | A browser print dialog or manual attachment is insufficient. |
| D06 | Reuse Sweety’s documentation and review workflow. | Keep a separate product and configuration. Sweety's providers, credentials and deployment are not inherited. |

## Owner answers · 24 December 2026

| ID | Resolution |
|---|---|
| O01–03 | Per-owner defaults page, separate unit price and amount, provisional formulas in PRICE-01, one type per component with local override, illustrative material presets and flat adjustments before discount and tax. |
| O04 | Email/password with central Gmail and WhatsApp senders. Delivery credentials pending. |
| O05 | Proposed stages accepted. Convert automatically. Project name, property type and live budget comparison. |
| O06 | Compact inline mobile layout, desktop row. Dashboard metrics pending feedback. |
| O09 | Desktop/forma, temporary name, pnpm, strict TypeScript, React/Vite, Tailwind, Express, Prisma/PostgreSQL, Zod, Vitest, Neon as eventual hosted database. Local development is separate. |

## First implementation choices for review

- Studio settings is an auxiliary page rather than another primary tab. Convert on first explicit save, not on draft creation. Billing unit presets use width for rft and a single charge for lump sum. Round money to paise per line, discount and tax. Use exact dimensions before rounding. Extra billing units require an explicit basis.
- New blank versions retain project identity and use fresh defaults. Copy preserves current scope and rates and resets unchecked adjustments. Saved lists count highest version once. Confirm behaviour after delivery, PDF branding, draft sharing, duplicate handling and pricing examples.
- Use one versioned JSON workspace per owner for the local pilot. Compared with separate tables this simplifies atomic editing but limits scale. Plan normalization before a high-volume rollout. Use Node built-in scrypt and random opaque server sessions instead of another authentication dependency. Use the existing prototype's jsPDF and font for local PDF downloads. No cloud secrets or external deliveries in the local pilot.
