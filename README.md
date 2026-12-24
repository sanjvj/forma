# Forma · Interior design CRM

[Open Forma](https://forma-studio-pni4.onrender.com/) · [Try a quotation](#try-a-quotation) · [Run locally](#run-locally) · [Deployment guide](docs/DEPLOYMENT.md)

**Room-by-room quotations for independent interior designers.** Forma helps a designer take an enquiry, estimate work against a budget, revise the proposal with the client and download a PDF. It keeps contacts, studio rates and quotation versions together in a private workspace for each account.

**Live pilot** · Create a free account with your name, mobile number, email and password. Use fictional client details while evaluating the app. The first visit after inactivity can take about a minute on Render’s free plan.

Built with TypeScript, React, Express, Prisma and PostgreSQL. The hosted pilot runs on Render and Neon.

![Quotation summary with material adjustments, project budget, discount, tax and final amount](docs/screenshots/quotation-total.png)

## Why we’re building it

A client might approve the kitchen, change the wardrobe finish and then ask to revisit the first proposal. Recreating the entire quote for each conversation takes time and makes it easy to lose track of prices. In Forma, the designer can reopen any version, edit just the affected space and decide whether to update that version or save the changes as a new one.

## What works today

| Area | What a designer can do |
| --- | --- |
| Dashboard | Compare recent project values, see contact counts and resume drafts. |
| Studio insights | Explore monthly quotation and receipt values over 3, 6 or 12 months, approval rates, lead conversion and open proposals. |
| Payment tracker | Record partial payments, review milestone progress and void mistakes without erasing history. Search by customer, project or number. |
| Leads and customers | Record contact details, start a prefilled quotation and convert a lead manually or on the first quotation save. |
| Quotation editor | Add and rename rooms, enter components inline, calculate area from mm or ft, and price by area, running width, quantity or lump sum. |
| Pricing | Apply upgrades or cost reductions, percentage or fixed discounts and tax. Track the total against the project budget. |
| Revisions | Autosave work in progress, edit an existing version, branch from any version, start blank or copy a quote to another customer with optional discount and tax. |
| Studio settings | Set automatic quotation numbers, payment milestones, terms, component prices, units and material defaults. Override a rate on a quote without changing the catalogue. |
| Client documents | Download a saved version as a PDF with room details and the final breakdown. Pricing, GST-inclusive payment schedules, material specifications and terms have separate pages. Internal notes stay in the studio. |

## Run locally

Use Node.js 24.13.0, pnpm 9.15.9 and PostgreSQL 16 to match the tested development setup. Start PostgreSQL and create an empty database owned by a dedicated development user with permission to apply migrations.

1. Clone and install the workspace.

   ```sh
   git clone https://github.com/sanjvj/forma.git
   cd forma
   pnpm install --frozen-lockfile
   cp .env.example .env
   ```

2. Set `DATABASE_URL` in `.env` to the development database connection string. Replace the example credentials. Leave `PORT=4317` for the default local address. Keep the real environment file out of Git.

3. Generate the database client, apply migrations and build both apps.

   ```sh
   pnpm db:generate
   pnpm db:migrate
   pnpm build
   pnpm start
   ```

4. Open [Forma on localhost](http://127.0.0.1:4317) and choose **Create account**. Enter a name, mobile number, email and password (10–128 characters), then confirm the password. Signup opens the dashboard immediately. Existing users can complete their profile in Studio settings. Password recovery is paused.

For the free hosted pilot, follow [Neon and Render setup](docs/DEPLOYMENT.md).

## Try a quotation

1. Add a lead and choose **Make quotation**. Enter a project name, property type and ₹1,50,000 budget.
2. Add a space called Kitchen. Choose Base cabinet, enter `3048 × 1524` in mm and leave quantity at 1. At the sample rate of ₹2,200 per sq.ft, the 50 sq.ft line totals ₹1,10,000. The remaining budget is ₹40,000 before adjustments.
3. Change the unit price, add a material upgrade and inspect the breakdown. Save V1. Check that the lead is now a customer.
4. Edit V1 and save as V2. Reopen V1 and save another change as V3. V2 remains unchanged. **Save changes to V1** instead replaces V1 in place.
5. Choose **Save as PDF** on a saved version. Wait for **Saved** before closing the tab.

## How revisions work

The first save assigns a number such as `FRM-2026-001`. Each revision keeps that number. Compare versions to see which items changed and how much the total moved. The next project receives `FRM-2026-002`.

Studio payment terms and conditions apply when you export a PDF, including an older revision. Keep a copy of each PDF you send to a client.

## Tracking collections

Open **Payments** on a saved quotation or use the dashboard shortcut. Record money already received. Forma does not charge clients or initiate transfers. Payment dates use India time.

Receipts stay with the quotation across revisions. The tracker applies them in milestone order using the schedule captured at the first payment and the latest saved total. A lower revision can create a visible credit. The PDF continues to use the current studio payment schedule and excludes receipt history.

Outstanding balances include approved or partially paid projects, even after archiving. Proposal values and approval rates use active quotations only. Lead conversion excludes direct customers and older customers whose origin was never recorded.

## Engineering guide

| Path | Responsibility |
| --- | --- |
| [apps/web](apps/web) | React, Vite and Tailwind UI, responsive forms and PDF rendering |
| [apps/api](apps/api) | Express API, password authentication, server sessions and account-scoped reads and writes |
| [packages/shared](packages/shared) | TypeScript domain logic, Zod schemas, pricing, revisions and Vitest tests |
| [prisma](prisma) | PostgreSQL schema and migration history |
| [docs](docs) | Product decisions, architecture, design, testing and deployment notes |

Run these checks before review.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The automated suite covers shared business rules. Browser and account-isolation scenarios are documented separately in the [acceptance plan](docs/TESTING.md).

## Pilot limits and next steps

- The server stores a revision-checked JSON workspace per designer. Concurrent edits can conflict. Wait for saves and avoid editing the same workspace in multiple tabs.
- Pricing conventions, sample materials and client document formatting still need studio validation.
- Email verification and password recovery are paused. Quotation sharing through Gmail and WhatsApp remains pending.
- Review server-side validation, backups and the [security checklist](docs/SECURITY.md) before using real client information in the hosted pilot.

## Project documentation

[Product requirements](docs/PRD.md) · [Design rules](docs/DESIGN.md) · [Decision log](docs/DECISIONS.md) · [Architecture](docs/HLD.md) · [API and data contracts](docs/LLD.md) · [Deployment](docs/DEPLOYMENT.md)

The files in [design references](docs/references) document the earlier HTML prototype. Its split-quotation workflow and browser-only storage are historical. Use the application in `apps/` for current behaviour.

## Database backups

Run `pnpm db:backup` to create a local encrypted PostgreSQL snapshot and verify it in a fresh scratch database. See the [backup and recovery guide](docs/BACKUPS.md) for key storage, daily scheduling, verification and recovery. Both archives and the key need independently protected storage before real client use.
