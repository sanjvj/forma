# Forma security review

24 December 2026 · Local application and repository · Release decision **hold public rollout**

## Scope and evidence

Reviewed Express routes and middleware, Prisma models and conditional writes, shared validation and pricing, React session state and recovery, local PDF generation, tracked configuration and package inventory. Checked against [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [Express production guidance](https://expressjs.com/en/advanced/best-practice-security.html).

The environment is a single local process and PostgreSQL. The review used synthetic accounts. It does not cover live infrastructure, external integrations, adversarial testing, or an independent assessment. No production environment was supplied.

## Findings and changes

| Area | What changed or was verified | Evidence |
| --- | --- | --- |
| Account isolation | Session owner selects the workspace. Writes require matching account and revision with a conditional database update. Session reads omit password hashes. | Two separate browser profiles retained distinct numbering settings through reload. A second tab of the first profile saw only its own changes. |
| Session lifecycle | Sign-in replaces the presented session and clears expired sessions. Sign-out revokes the current session. Other open tabs lock on account changes. Focus and page restoration recheck the account and a timer uses server expiry. Pending save timers stop when the studio unmounts. | Logging out in one tab locked the other tab. The second account stayed signed in. Full 24-hour timeout not elapsed in testing. |
| Credentials | Scrypt, per-account random salts, digest-only stored tokens and HttpOnly SameSite Strict cookies retained. Exact cookie parsing added. Two concurrent password derivations per process and smaller login request bodies limit local resource use. | Source review and session policy tests. |
| Deployment | Production startup requires an explicit HTTPS origin. Secure cookies and HSTS apply in production. API requests require the custom header and production writes require the configured origin. | Origin policy tests. Public TLS and proxy unverified. |
| Browser | Same-origin script policy, blocked framing and objects, referrer restrictions, resource policy and MIME protections installed. The local PDF script has a pinned integrity digest. Inline styles remain enabled for UI rendering. | Checked response headers, browser login, save and PDF download. |
| Business data | Schema and reference checks, recalculation, unique identifiers and version checks retained. Previously assigned quotation numbers must persist. | Shared domain tests, synthetic V1, V2 and copy workflow. |
| Customer exports | Explicit document fields exclude internal notes. Local fonts and PDF generation require no external customer-data service. | Extracted text and rendered synthetic PDFs, including a 36-component continuation. No private-note marker appeared. |
| Dependencies | Package audit reported zero advisories in 306 dependencies at review time. The separate vendored jsPDF 4.2.1 and font files are outside that result. | pnpm audit, inventory and script integrity pin. |
| Secrets | Local environment file is ignored and owner-readable only. Tracked environment example uses placeholders. | Current checkout only. No full Git history or provider-side secret review. |

## Open release gates

1. **High — hosting and backups.** Verify TLS termination, proxy trust, database access boundaries, encrypted storage and secret rotation in staging. Establish backup frequency, retention and a successful restore drill using an isolated database. Never restore over the live database.
2. **High — account lifecycle and abuse protection.** Verify live email delivery and recovery, define a support path for unverified legacy accounts, and add session management and an idle timeout. The current per-process sign-in throttle uses the socket address. Behind a proxy it can group all users together. Configure trusted edge limits before enabling public registration. Review registration responses for account privacy.
3. **High — shared devices and recovery.** Pending saves can store the entire private workspace in session storage. Manual recovery downloads contain contacts and internal notes. Avoid shared devices, define retention and replace these copies with a scoped recovery design before production. A downloaded PDF or JSON file cannot be revoked by signing out.
4. **Medium — data and operations.** Set studio size limits and alert before the 3 MB save limit. The workspace remains one owner-controlled JSON document. There is no independent approval ledger or granular employee authorization. Add privacy-safe operational logging, alerting, deletion policy, incident response and independently tested restore procedures.
5. **Medium — ongoing assurance.** Automate cross-account browser regression checks in CI, review vendored assets on every update, schedule dependency checks and commission independent testing before accepting real customer data. Reassess Gmail and WhatsApp permissions separately when those integrations exist.

## Reproduction

Run pnpm typecheck, pnpm lint, pnpm test, pnpm build and pnpm audit. For browser checks use two isolated profiles, fictional addresses and different studio series. Confirm persistence and separation, sign out from a second tab, then reload the independent profile. Verify a new quotation, an edited revision and a copied project with a private-note marker. Inspect the exported PDF and its extracted text. Keep recovery files and test credentials out of Git.

## Local recovery follow-up

The [backup drill](BACKUPS.md) now covers isolated PostgreSQL restore, retained row hashes, excluded login state and damaged archive rejection. Production release still requires independent storage, key escrow, a cross-host recovery exercise and operational alerts.

## Direct signup pilot

Verification and recovery endpoints are disabled. Treat every new email and mobile number as unverified. Review existing accounts for email ownership before re-enabling recovery. The Render configuration expects a trusted final proxy hop. Confirm client address behavior on the deployed service and add edge protection before broad public use. The local backup timer does not cover Neon.
