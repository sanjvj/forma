# Forma pilot on Neon and Render Free

This is one Express web service serving the React build and API from the same HTTPS origin, with PostgreSQL on Neon. The Blueprint creates a Render Free web service only. It does not sign up for a paid plan, create a database or transfer local records. Use synthetic data while reviewing [release gates](SECURITY.md).

## 1. Create a separate Neon database

1. Sign in at [Neon Console](https://console.neon.tech). Create a Free project for Forma, separate from Sweety. Use PostgreSQL 16 and the Singapore region if available, close to the web service.
2. Select **Connect** in the project dashboard. Use the same project, branch, database and role for both connection strings. For a pilot, choose a role that owns the new database so Prisma can apply migrations.
3. With connection pooling on, copy the complete PostgreSQL URL with the `-pooler` hostname. This will be `DATABASE_URL`.
4. Turn pooling off and copy the direct URL for `DIRECT_URL`. Preserve the TLS parameters on both URLs. Enter these only in Render's secret fields. Do not paste them into chat, Git, frontend variables or the local development environment.

## 2. Launch the Render Blueprint

1. In [Render Dashboard](https://dashboard.render.com), select **New → Blueprint**. Connect GitHub, grant access to `sanjvj/forma`, and choose the branch containing [render.yaml](../render.yaml). Use main after the deployment changes merge.
2. Name the Blueprint. Check that the proposed resources show only one **Free** Node web service in Singapore. Rename the service if necessary for URL availability.
3. Paste the pooled and direct URLs into their respective prompts. Confirm the preview and deploy. Render supplies PORT and RENDER_EXTERNAL_URL. No custom domain, SMTP or separate frontend service is required.
4. Watch the deploy logs. The first boot applies the pending Prisma migrations before starting Express. Open the assigned HTTPS address and check `/healthz` for `{"ok":true}`. That endpoint checks the process only. Sign up with fictional details, save a quotation, reload it and sign in again to verify database persistence.

## Manual web service alternative

Use **New → Web Service**, the same repository, Node runtime, Singapore, Free, main, and the repository root. Use the build and start commands below and set the health path to `/healthz`.

```sh
pnpm install --frozen-lockfile --prod=false && pnpm db:generate && pnpm build
```

```sh
bash scripts/render-start.sh
```

Set NODE_VERSION to 24.13.0, NODE_ENV to production and both secret URLs as above. The Render service binds to 0.0.0.0 on the supplied port. Local development remains loopback-only. For a custom domain set ORIGIN to the exact canonical HTTPS origin without a trailing slash and use only that address.

## Pilot limitations

- The [Render Free service](https://render.com/docs/free) sleeps after 15 idle minutes and can take about a minute to wake. Neon may also suspend idle compute. Review both dashboards for quotas. Render Free is for evaluation.
- Direct signup accepts unverified email and mobile numbers. They identify accounts but do not establish contact ownership. Password recovery and outgoing mail are disabled. Never use submitted contact details as proof of identity.
- The hosted database starts empty. The [local backup timer](BACKUPS.md) protects only local PostgreSQL. Before using real client data, configure independent hosted backups and test a restore. Keep credentials and any database exports off Render's ephemeral filesystem.
- Use a separate Neon branch to rehearse later migrations. Verify rollback compatibility before reverting application code. A Render rollback does not undo SQL migrations.

[Neon connection pooling](https://neon.com/docs/connect/connection-pooling) · [Render Blueprint specification](https://render.com/docs/blueprint-spec) · [Render runtime variables](https://render.com/docs/environment-variables)
