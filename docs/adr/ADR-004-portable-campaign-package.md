# ADR-004: Portable campaign package v1

Status: implemented and verified, 2026-11-17.

## Format

An `.eboard` ZIP contains `manifest.json`, `data/campaign.json`, and `uploads/<storage_key>`. The manifest identifies `product`, `formatVersion`, `schemaVersion`, `campaignUuid`, `createdAt`, and `files[{path,sizeBytes,sha256,mimeType}]`. Absolute paths, symlinks, duplicate entries, and parent-directory segments are rejected. Checksums describe original file bytes; regenerated thumbnails never replace originals.

`campaign.json` is a logical SQLite representation, not a binary database copy. It contains only the selected campaign and its entities, relationships, folders, tags, lore, documents, maps, areas, markers, fog, sessions, audio, calendars, climate, encounters, notes, statistics, templates, assets, boards, tiles, and allowed content preferences. Portable references use UUIDs; SQLite IDs are remapped on import. Required global reference resources are included explicitly without copying other campaigns.

## Secrets

Never serialize instance settings, environment variables, HTTP headers, integration tokens, OAuth credentials, provider keys, confirmation history, or network configuration. Campaign preferences are exported from an allowlist of content domains: stats, dashboard, boards, game system, system configuration, and scheduling. Sensitive keys are rejected recursively, including in arrays and serialized JSON. Unknown preferences are omitted by default. GM-authored notes and documents are deliberately included; the exporter cannot detect credentials pasted into free text.

## Import and recovery

Validate format, version, decompression limits, MIME, size, hashes, paths, UUIDs, ownership, and references before writing. Reject missing references. Create a new campaign instead of silently replacing one. Stage files in a temporary directory and insert logical records in a transaction. On failure, remove only files created by that import and preserve all previous data. Deduplicated existing files remain even during rollback. Import does not restore global configuration or enable integrations.

## Compatibility

The existing `.dmhero` import/export remains a legacy format. `.eboard` adds boards, assets, preferences, and current campaign domains. Round-trip checks cover populated fixtures, UUID and file preservation, secret exclusion, and rollback. Limits, global-definition conflicts, supported schemas, and import-lock recovery are documented in [Portable packages](../PORTABLE-PACKAGES.md). Future migrations that change portable domains must update the portable format before release.
