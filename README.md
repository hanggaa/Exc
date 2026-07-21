# Exc

Exc is a private, offline-first drawing workspace built around the Excalidraw editor. It is a static React application: there is no backend, account system, analytics service, or remote database.

Drawings are stored in IndexedDB inside the current browser. After the first successful visit, the installable PWA can reopen and edit the local workspace without a network connection.

## Features

- Full Excalidraw canvas with shapes, free drawing, text, images, libraries, undo, and redo.
- Local dashboard with create, search, rename, duplicate, and confirmed delete.
- Debounced autosave with visible saving state and emergency export after storage failures.
- Editable `.excalidraw` import and export.
- PNG and SVG exports.
- Versioned whole-library backup with safe merge or confirmed replacement restore.
- Optional persistent-browser-storage request.
- Responsive desktop-first interface and installable offline PWA.
- GitHub Pages deployment through GitHub Actions.

## Data safety

Browser storage belongs to one browser profile on one device. It does not synchronize to another device and can disappear if site data is cleared, the browser profile is removed, or private-browsing storage expires.

Use **Export backup** regularly. The downloaded `exc-backup-YYYY-MM-DD.json` file contains every drawing and embedded local image in the workspace. Individual `.excalidraw` files are also editable backups.

When restoring a library:

- **Merge with library** keeps existing drawings and assigns safe IDs and titles to conflicts.
- **Replace entire library** removes the current library only after the backup has been completely validated.

## Local development

Requirements: Node.js 20 or newer and npm.

```bash
npm install
npm run dev
```

The development server prints its local URL. Useful checks:

```bash
npm test
npm run typecheck
npm run build
npm run test:e2e -- --project=chromium
```

The Playwright command builds and serves the production application before running browser tests.

## Deploy to GitHub Pages

1. Create a GitHub repository and push this project.
2. In the repository, open **Settings → Pages**.
3. Select **GitHub Actions** as the deployment source.
4. Push to `main`, or manually run the **Deploy Exc to GitHub Pages** workflow.

The build reads `public/CNAME` when a custom domain is configured; otherwise it detects whether it is a user site (`username.github.io`) or a project site (`username.github.io/repository`). Vite, the manifest, service worker, and self-hosted Excalidraw assets use the corresponding base path automatically.

## Architecture

- React, TypeScript, and Vite provide the static application shell.
- `@excalidraw/excalidraw` provides the drawing editor and scene utilities.
- Dexie provides the versioned IndexedDB repository and transactions.
- Zod validates library backups before any restore begins.
- Workbox via `vite-plugin-pwa` provides offline application caching and safe update prompts.
- Vitest and Testing Library cover domain and component behavior; Playwright covers production browser journeys.

Remote embeds are disabled. Accounts, share links, real-time collaboration, and cross-device synchronization are intentionally outside this static, local-only version.

## Attribution

Exc embeds the open-source [Excalidraw](https://github.com/excalidraw/excalidraw) editor, distributed under the MIT License. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
