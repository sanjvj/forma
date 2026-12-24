# Deployment

Only local development is configured. Follow [README](../README.md). The intended hosted database is Neon PostgreSQL. No cloud project, business mailbox, WhatsApp sender, inbound webhook or production DNS has been provisioned. Do not reuse Sweety secrets or its database. Configure new isolated environments and verify provider documentation before implementing delivery.

For production set `NODE_ENV=production` and `ORIGIN=https://your-host.example` with no trailing slash. Startup requires an explicit HTTPS origin in production. Terminate TLS at a trusted proxy on the same host and keep the application on loopback. Before accepting traffic, test origin checks, cookie flags and rate limiting behind that proxy. See [release gates](SECURITY.md).

## Account email

Generate the Prisma client, deploy the additive account-link migration and rebuild before starting. The migration preserves existing passwords and workspaces and leaves prior email addresses unverified. Existing owners sign in as usual, then select **Studio settings → Verify email**. Verification requires the original password and the link. Users who previously lost their password without verifying need a separately approved ownership recovery process.

With SMTP_HOST unset in development, messages go to the private, Git-ignored `.local/outbox` folder. Only use this mode on a trusted development machine with fictional addresses. Files contain live links. Never share or serve that directory. Files older than 30 minutes are removed on the next local delivery. Follow the link from the matching file, including the fragment.

Production requires NODE_ENV=production, an exact HTTPS ORIGIN and SMTP_HOST, SMTP_USER, SMTP_PASSWORD and MAIL_FROM. Use a secret manager. SMTP_PORT defaults to 587 with STARTTLS required. Port 465 uses implicit TLS. Confirm sender authorization and test inbox delivery in staging. There is no local fallback in production. Disable link rewriting on these messages and ensure fragments survive email handling.

Links expire after 30 minutes for signup or verification and 15 minutes for reset. A resend after 60 seconds replaces the earlier link. Expired database entries are pruned on subsequent requests. Mail delivery runs in process. Monitor the generic failure log and add a durable job queue before scaling beyond one server. Signup and recovery responses are intentionally generic.
