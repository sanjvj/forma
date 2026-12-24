# Contracts

POST /api/signup and POST /api/login accept email and password. POST /api/logout revokes the current token. GET /api/workspace returns account, email, revision and workspace. PUT /api/workspace accepts account, revision and the complete workspace. The server compares the signed-in account, validates the payload shape and updates one record conditional on the revision. A conflict returns 409. The client must refresh before continuing. Keep early workspaces below the 3 MB body limit.

A quote references one person, retains project fields, an ordered versions array, a nullable draft and a one-based draft source (zero for new or blank). The selected version need not be latest. Pricing is calculated from line snapshots, units and material adjustments. Current totals are derived rather than stored. See packages/shared/src/domain.ts and prisma/schema.prisma.
