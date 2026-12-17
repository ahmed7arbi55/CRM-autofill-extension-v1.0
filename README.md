# CRM Autofill (v1.4.0)

Chrome / Edge Manifest V3 extension that autofills **New Opportunity** and **New Lead** forms in Salesforce Lightning from cloud-synced presets.

## Features
- **Clean Light/Dark UI**: Compact card-based popup with live Salesforce tab detection and clear per-field fill feedback.
- **Cloudflare Pages Live Sync**: Fetches updated presets from `presets.json` automatically (with 5-minute local cache and offline bundled fallback).
- **Zero-Friction Editing**: All presets, fees, term dates, and description templates live in a single [`presets.json`](./presets.json) file.

## Install (Developer Mode)
1. Clone or download this repository as a ZIP and unzip it to a permanent folder.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge) and enable **Developer mode**.
3. Click **Load unpacked** and select the project folder.

## Use
1. Open the **New Opportunity** or **New Lead** form in Salesforce Lightning.
2. Click the **CRM Autofill** icon and choose a preset.
3. Review the filled fields (for Leads, enter the customer's Last Name manually), then click **Save**.

## Updating Presets Continuously via Cloudflare (Workers or Pages)
### Option A: Cloudflare Workers Builds (`npx wrangler deploy` — Default on Workers & Pages)
1. Connect this GitHub repository in **Cloudflare Workers & Pages** (Build command: empty or `npx wrangler deploy`).
2. [`wrangler.jsonc`](./wrangler.jsonc), [`worker.js`](./worker.js), and [`.assetsignore`](./.assetsignore) serve `index.html`, `icons/`, and `/presets.json` with CORS and no-cache headers automatically on every push to `main`.
3. Copy your deployed `https://<worker-name>.<subdomain>.workers.dev/presets.json` URL into the extension's **Settings (⚙️)** (or set `defaultRemotePresetsUrl` in [`config.js`](./config.js)).

### Option B: Cloudflare Pages
1. Connect this GitHub repository to **Cloudflare Pages** (Framework preset: `None`, Build command: empty, Build output directory: `/`).
2. Every commit to `presets.json` on `main` automatically deploys to `https://<your-project>.pages.dev/presets.json` with CORS enabled via [`functions/presets.json.js`](./functions/presets.json.js).
3. Open the extension popup, click the **Settings (⚙️)** button, paste your `https://<your-project>.pages.dev/presets.json` URL (or update `defaultRemotePresetsUrl` in [`config.js`](./config.js)), and click **Save & Sync**.

## Permissions & Privacy
- `activeTab` & `scripting`: Runs only when you click a preset on the active Salesforce Lightning tab.
- `storage`: Caches presets and your sync URL locally in the browser.
- Does not collect or send customer data anywhere.
