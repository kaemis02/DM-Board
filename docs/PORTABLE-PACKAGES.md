# Portable campaign packages (`.eboard`)

A portable package moves a campaign between installations. Export offers `.eboard` by default; Import also accepts legacy `.dmhero` packages.

Packages include campaign entities, lore, relationships, sessions, images/PDFs/audio, maps and fog, calendars and climate, encounters, notes, templates and statistics, assets, boards and tiles, and allowed campaign preferences. UUIDs and original file bytes are preserved. SQLite IDs and known references in Markdown and tile JSON are remapped on import. Thumbnails are regenerated.

Instance settings, integration credentials, environment variables, and the global music library are not exported. A GM's notes and documents are campaign content and remain in the package, including any secrets manually pasted into them.

## Use

1. Choose **Portable (.eboard)** in Export and download the file.
2. Select the file in Import on the destination installation. The server validates it and presents a preview.
3. Confirm Import. A new campaign is created with the original identity. An existing identity is rejected rather than overwritten.

Legacy packages keep their merge behavior. Portable packages do not merge. A conflicting global definition, such as a tag with the same unique name but different data, causes import to fail rather than overwriting the destination.

## Format and limits

The ZIP contains `manifest.json`, `data/campaign.json`, and `uploads/<storage_key>`. The manifest records the product, format and schema versions, campaign UUID, and a file inventory with MIME type, size, and SHA-256. `campaign.json` holds logical SQLite records and UUID references, never executable SQL or a binary database copy.

Limits: 128 MB compressed, 256 MB uncompressed, 50 MB per file, 32 MB per JSON section, 5,000 ZIP entries, and 100,000 records. Both declared sizes and actual decompressed bytes are checked. Legacy schema 73 and supported portable schemas (77 or later) are accepted.

Duplicate paths, path traversal, symlinks, unlisted files, invalid hashes or MIME types, missing references, and ownership mismatches are rejected. Remote URLs are never downloaded. Missing original files and unsupported formats must be fixed before export.

Import stages files and inserts rows in a SQLite transaction. On failure it rolls back the rows and removes only files created by that attempt. Existing identical files are retained. An uploads lock prevents concurrent imports. After an abrupt shutdown, stop the app before removing a stale `uploads/.portable-import.lock`; use the orphan-file diagnostics to inspect any files left without a committed import.
