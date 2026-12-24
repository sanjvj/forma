#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?Set the pooled Neon URL in Render}"
: "${DIRECT_URL:?Set the direct Neon URL in Render}"
# On Free web services run pending migrations before accepting traffic.
DATABASE_URL="$DIRECT_URL" pnpm exec prisma migrate deploy
unset DIRECT_URL
exec node dist/apps/api/src/index.js
