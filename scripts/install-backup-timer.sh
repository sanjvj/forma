#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
project="$(pwd -P)"
node_bin="$(command -v node)"
if [[ "$project$node_bin" == *['"$%'\\]* ]]; then
  echo "Use a project and Node path without special systemd characters." >&2
  exit 1
fi
for program in pg_dump pg_restore createdb dropdb; do
  command -v "$program" >/dev/null
done
units="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
mkdir -p "$units"
for extension in service timer; do
  file="$units/forma-backup.$extension"
  if [[ -e "$file" ]] && ! grep -Fxq '# Managed by Forma backup installer' "$file"; then
    echo "Existing unmanaged unit at $file. Leaving it untouched." >&2
    exit 1
  fi
done
cat >"$units/forma-backup.service" <<UNIT
# Managed by Forma backup installer
[Unit]
Description=Create and verify a local Forma backup
StartLimitIntervalSec=2h
StartLimitBurst=4

[Service]
Type=oneshot
WorkingDirectory=$project
ExecStart="$node_bin" --env-file=.env scripts/database.mjs backup
UMask=0077
NoNewPrivileges=true
Restart=on-failure
RestartSec=20min
TimeoutStartSec=10min
UNIT
cat >"$units/forma-backup.timer" <<'UNIT'
# Managed by Forma backup installer
[Unit]
Description=Daily local Forma database backup

[Timer]
OnCalendar=*-*-* 09:00:00 Asia/Kolkata
Persistent=true

[Install]
WantedBy=timers.target
UNIT
systemctl --user daemon-reload
systemctl --user enable --now forma-backup.timer
systemctl --user start forma-backup.service
systemctl --user list-timers forma-backup.timer --no-pager
