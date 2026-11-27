# Watch Battery Tracker

A small Windows desktop app that records when you last changed each watch's battery.

## Features
- List of watches with battery type and the date the battery was last changed
- Mark a watch as Working, Broken, or No longer have it
- Custom watch icon on the installer, installed program and taskbar
- Add, edit and delete (delete asks for confirmation)
- Works offline; no network access, no accounts

## Install
Download `Watch-Battery-Tracker-Setup-<version>.exe` from the [Releases page](../../releases) and run it. It installs per user (no administrator rights needed). Installing a newer version over an old one upgrades it; running the installer again repairs a damaged install.

## Your data
Stored locally in `%APPDATA%\Watch Battery Tracker\watches.json`. Uninstalling keeps this file. Back it up by copying it. If the file is ever unreadable it is saved as `watches.json.corrupt-<timestamp>` and the app starts with an empty list.

## Development
```
npm install
npm test            # unit and security tests
xvfb-run -a npx electron --no-sandbox e2e/e2e.js   # UI end-to-end (Linux; on Windows run: npx electron test/e2e.js)
npm run dist        # builds the NSIS installer in dist/ (run on Windows)
```
Built with Electron; storage is a plain JSON file written atomically. No PHP and no native modules.

## Testing and security
- Icon configuration check (multi-size .ico, executable icon embedding, taskbar AppUserModelId).
- Unit tests: validation (names, lengths, real calendar dates, status values), persistence, corrupt and partial files, unknown IDs, prototype-pollution input.
- Security tests: context isolation, sandbox, no Node integration, strict Content-Security-Policy with no inline script, navigation and new-window blocking, no `innerHTML`/`eval`, narrow preload API. All validation is repeated in the main process.
- End-to-end test of the real app window: add, validation error, confirm-before-delete, markup shown as text, persistence.
- CI (Windows) runs the tests, `npm audit`, builds the installer, then installs, upgrades over, repairs, launches, and uninstalls it, confirming user data survives.

## Versioning
Semantic versioning; see [CHANGELOG.md](CHANGELOG.md). Increment `version` in `package.json` for every build.

## License
MIT
