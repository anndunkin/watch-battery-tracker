# Changelog

## Unreleased

## 1.3.3 - 2027-01-01
- Updated Electron from 45.8.2 to 45.8.3.
- Patched packages used to build and package the app: `minimatch` 11.0.31, `tar` 8.2.3 and `js-yaml` 4.3.3.
- The npm audit reports no known vulnerabilities.
- Test installers built by GitHub are uploaded only on manual runs, kept for 1 day at most, and deleted when a newer one replaces them or a release is published. Release downloads are unchanged.

## 1.3.2 - 2026-12-27
- Updated Electron from 43.x to 45.8.2. Support for Electron 43 is scheduled to end on January 4, 2027.
- Patched Electron Builder's packaging dependencies: `minimatch` 11.0.13, `tar` 8.1.8, `cross-spawn` 7.1.2 and `semver` 7.8.6.
- Updated the pinned setup-node and release-publishing GitHub Actions.

## 1.3.1 - 2026-11-29
- Updated Electron to the supported 43.8.13 line and Electron Builder to 26.18.0 to address runtime and packaging advisories.
- Applied a scoped `minimatch` override and refreshed the lockfile's vulnerable build dependencies.
- Changed Windows CI to Node.js 22 and reproducible `npm ci` installs; pinned GitHub Actions to verified release commit SHAs.
- Fixed Node.js 22 Windows test discovery to use the cross-platform default `node --test` file discovery.
- Full `npm audit` is clean; Windows CI retains its install, upgrade-over, repair, uninstall, and data-preservation lifecycle test.

## 1.3.0 - 2026-11-27
- New Power source choice for each watch: Battery, Manual winding, or Self-winding (automatic). Wound watches show N/A for the date, have no battery type, and no History button. Switching back to Battery restores the earlier history.
- Removed the Changes column and the sort-by-number-of-changes option.

## 1.2.0 - 2026-11-27
- New status option: Replaced (alongside Working, Broken and No longer have it). Searchable and sortable like the others.

## 1.1.0 - 2026-11-27
- Battery change history for each watch (History button): see every recorded change with date and battery type, add past changes, delete entries (with confirmation).
- Search across watches (name, battery, status, current and past change dates and batteries); search and sort within each history.
- Sort the watch list by watch, battery, last changed, status or number of changes, ascending or descending (also by clicking column headers).
- Last changed is now the most recent history date. Existing data is migrated automatically; each existing date becomes the first history entry.

## 1.0.1 - 2026-11-27
- Fix: custom icon now embedded in the installed executable and shown on the taskbar and window (previously the default Electron icon).

## 1.0.0 - 2026-11-27
- Initial release: list of watches with battery type, date battery last changed, and status (working, broken, no longer have it).
- Add, edit and delete watches; deletion requires confirmation.
- Windows installer (per-user, NSIS). Data is kept after uninstall.
