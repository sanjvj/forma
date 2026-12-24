# Forma · Local pilot architecture

React and Vite render the four primary pages plus owner settings. Express serves the built web app and the same-origin JSON API. Zod validates credentials and workspace payloads. Prisma persists designers and revocable sessions in PostgreSQL. See [contracts](LLD.md) and [security](SECURITY.md).

Contact, catalogue, project and version state share a per-owner JSON document. Drafts and saved versions are separate. Writes compare a workspace revision to avoid silent lost updates. A client never selects a target account. A failed write preserves in-memory edits for retry. This pilot does not merge concurrent sessions.

The shared TypeScript module defines monetary calculations and version updates. PDF rendering uses the original embedded jsPDF asset and a subset of DejaVu Sans. Test regional language glyphs before using them. Future provider delivery needs server-side revalidation, immutable delivery records, a central sender and an explicit retry policy.
