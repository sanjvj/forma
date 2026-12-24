# Security and release conditions

The local pilot uses scrypt with random salts, random 24-hour session tokens, database-side session digests, HttpOnly SameSite cookies, request-origin checks, login attempt limits and owner-conditioned writes. API responses are marked no-store. Local HTTP is restricted to loopback.

Before public rollout, review HTTPS and secure cookie configuration, server-side financial and referential checks, account recovery and verification, stale tabs, idle sessions, deployment secrets, abuse limits, backup and restore, monitoring, sender authorization, customer consent and data retention. Local checks do not establish production readiness.
