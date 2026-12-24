# Local Forma backups and recovery

## What is protected

The local pilot captures the public Designer and Prisma migration tables, including password hashes, contacts, all projects, archived quotes, versions, drafts, notes, studio settings and verification status. Session and AccountLink definitions are included with zero rows so users sign in again and request fresh email links. Unsynced browser work, downloaded files, roles, database configuration, mail credentials and the outbox are outside this backup.

Each archive uses one PostgreSQL repeatable-read snapshot for both the manifest and custom-format dump. Ordered SHA-256 row digests cover every column of every retained row. A new nonce and AES-256-GCM protect the archive and manifest together. A backup gets its final filename only after a successful restore into an isolated database, matching hashes and counts, and checks for empty session and email-link tables. No plaintext dump file is created. PostgreSQL still writes the temporary database to disk. Protect the database volume.

## Requirements and limits

Use Linux, Node 24, a generated Prisma client, the migrated local schema, PostgreSQL 16 client tools on PATH and a simple loopback DATABASE_URL in the project environment file. The role needs permission to read the source and create scratch databases. Use a dedicated backup role in a hosted environment. The script rejects remote databases, unrecognized public tables and archives over 256 MiB. It buffers data in memory and targets only the current four-table schema. Revisit coverage when introducing sequences, functions, extra schemas or custom types. Use the matching code and migration version for recovery.

## Operate

Run from the repository root.

| Command | Effect |
| --- | --- |
| `pnpm db:backup` | Create and verify an encrypted archive |
| `pnpm db:list` | Show archive paths, newest first |
| `pnpm db:verify "/path/to/file.forma"` | Check a trusted archive and remove the scratch database |
| `pnpm db:restore "/path/to/file.forma"` | Keep a verified copy under a new random database name |
| `pnpm db:check` | Create a backup, verify it again and check rejection of a damaged copy |

Archives are in `~/.local/share/forma/backups/`. The separately stored key is `~/.config/forma/backup.key`. Both are private to the current OS user. Never commit, email or paste the key. Keep a separate protected copy in an approved secret vault and copy encrypted archives to independent storage. Losing the key makes recovery impossible. A missing key with existing archives stops backup creation. This installation has no external copy or automatic deletion policy. Review available disk space and retention regularly.

## Daily schedule

Run `bash scripts/install-backup-timer.sh` from a trusted checkout with Node 24 active. It installs a user-level systemd timer for 09:00 Asia/Kolkata, enables missed-run catch-up and runs a backup immediately. The user manager and database must be available. Failed starts retry every 20 minutes, limited to four starts per two hours. The job reads the project checkout and environment on each run. Keep the scripts on the active branch and reinstall after moving the checkout or Node executable.

- Check the next run with `systemctl --user list-timers forma-backup.timer`.
- Check outcomes with `journalctl --user -u forma-backup.service -n 20` and confirm a recent archive exists. Run a manual backup after fixing a failure.
- Pause with `systemctl --user disable --now forma-backup.timer`.
- A killed job may leave a partial archive or scratch database. Investigate manually. Only a verified final archive is eligible for recovery.

## Recovery drill and cutover

1. Select a trusted archive from `pnpm db:list`. Use a compatible local PostgreSQL installation and the original protected key. On a replacement machine, configure DATABASE_URL to a local maintenance database accessible to the recovery role.
2. Run `pnpm db:verify "/path/to/file.forma"` and check the timestamp, studio, quotation and contact counts. Stop on any error.
3. Run `pnpm db:restore "/path/to/file.forma"`. Record the generated forma_recovery database name. The command cannot be given an existing target.
4. Use a separate local app instance pointed at this copy, with outbound mail disabled. Check a known workspace, latest quotation, archived entry, material rates and PDF export. Restored credentials are sensitive. Restrict access to the copy.
5. A live cutover requires an explicit decision. Pause writes, take a fresh recovery point, check the expected loss window and change the deployment database only after review. Keep the previous database for rollback. No script overwrites or promotes a database automatically.

The automated drill is local recovery evidence only. Before production, define recovery time and data loss targets, set up independent backups, key escrow, monitoring and retention, and demonstrate a restore on a separate host.

PostgreSQL references include [pg_dump snapshot and table options](https://www.postgresql.org/docs/16/app-pgdump.html) and [pg_restore transaction handling](https://www.postgresql.org/docs/16/app-pgrestore.html).
