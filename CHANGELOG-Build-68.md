# Build 68 — Durable Setlist score references and non-destructive migration

- Added a versioned, additive `scoreRelativePaths` field to `.setlist` documents. New builds resolve score references relative to the app's `Documents/MeloScore` library, so the app-container UUID is no longer part of the primary reference.
- Retained the legacy absolute `scorePaths` and `savedTranspositions` fields as compatibility fallbacks for older builds. New relative Saved Key offsets are stored separately and are keyed by stable library-relative paths.
- Added automatic migration for existing setlist documents, including nested folders and Setlist Trash. Migration resolves old absolute paths in the current container, recovers paths after the legacy Chinese-filename correction, adds stable references, and keeps the original compatibility fields.
- Added recovery for old absolute paths whose app-container prefix changed, for paths affected by the previous CP437-to-UTF-8 Chinese filename repair, and for uniquely identifiable files moved to another MeloScore folder.
- Changed Setlist Save so it never silently drops an item merely because its old path cannot currently be found. Unresolved references remain in the document and remain visible in Edit; Setlist details now mark unavailable source files as MISSING.
- Added stable relative references to loose `.scorelink` entries while preserving their old absolute-path field.
- Preserved per-track Saved Key offsets through the reference migration.
- Updated Setlist and `.scorelink` references when MeloScore files or folders are renamed, moved, placed in MeloScore Trash, or restored from Trash.

Version: 1.4.0 (68)
