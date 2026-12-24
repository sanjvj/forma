# Deployment

Only local development is configured. Follow [README](../README.md). The intended hosted database is Neon PostgreSQL. No cloud project, business mailbox, WhatsApp sender, inbound webhook or production DNS has been provisioned. Do not reuse Sweety secrets or its database. Configure new isolated environments and verify provider documentation before implementing delivery.

For production set `NODE_ENV=production` and `ORIGIN=https://your-host.example` with no trailing slash. Startup requires an explicit HTTPS origin in production. Terminate TLS at a trusted proxy on the same host and keep the application on loopback. Before accepting traffic, test origin checks, cookie flags and rate limiting behind that proxy. See [release gates](SECURITY.md).
