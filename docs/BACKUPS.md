# SQLite backups

Each backup is a consistent SQLite snapshot that includes committed WAL changes. It does not contain uploaded files. Preserve the uploads volume as well when backing up an entire installation. A portable `.eboard` package can transfer one campaign and its files.

## Settings

`GET /api/settings/backup` returns `{ enabled, frequencyHours, retentionCount }`. `PUT /api/settings/backup` saves the same object. Automatic backups are disabled by default. The frequency is 1–8,760 hours and retention is 1–100 automatic copies. The scheduler checks once a minute.

Retention applies only to `eboard-automatic-*.db`. Manual, pre-migration, and pre-restore backups are retained.

## Operations

- `POST /api/backup` creates a manual backup.
- `GET /api/settings/backup/list` lists backup names, sizes, and dates.
- `POST /api/settings/backup/validate` with `{ "filename": "backup.db" }` checks SQLite integrity, foreign keys, core tables, and schema version.
- `GET /api/settings/backup/download?filename=backup.db` downloads a backup.
- `POST /api/settings/backup/restore` with `{ "filename": "backup.db", "confirm": "backup.db" }` restores it after making a precautionary copy.

Only names of backups created by the application are accepted. Backups live in `data/backups` (`/app/data/backups` in Docker).

HTTP restore is supported on a single-process production server. Nuxt development mode rejects restores because it may hold multiple database connections. Stop other instances before restoring in a multi-process deployment. The restore checkpoints and closes the database, replaces it, reopens it, and runs migrations. If migration fails, it recovers the precautionary copy.

The backup download endpoint has no built-in authentication. Restrict access to a trusted private network.
