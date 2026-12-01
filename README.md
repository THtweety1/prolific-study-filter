# Prolific Study Filter (Chrome Extension)

A Manifest V3 Chrome Extension that automatically evaluates studies on the Prolific participant dashboard, highlights high-paying and keyword-matched opportunities, dims low-value tasks, and triggers toggleable audio + desktop notifications when new matches appear.

## Features
- **Hourly Rate Calculation & Currency Conversion:** Automatically computes effective hourly rates (`Reward ÷ Minutes × 60`), converts British Pound (`£`) rewards/rates to USD (`$`) for consistent filtering, and checks minimum hourly rate, minimum base reward, and maximum completion time.
- **Keyword Boosting & Exclusion:** Highlights studies matching custom boost keywords (e.g., `AI`, `LLM`, `evaluation`, `writing`) and dims studies containing excluded requirements (e.g., `webcam`, `microphone`, `download`).
- **Live React DOM Monitoring:** Uses a debounced `MutationObserver` to scan dynamically injected study cards without requiring manual page refreshes.
- **Toggleable Audio & Desktop Alerts:** Plays a subtle Web Audio API chime and sends a clickable Chrome desktop notification via a background service worker—with a one-click checkbox in the popup to mute or enable alerts anytime.
- **Synced Settings Popup:** Configure thresholds, keywords, and alert preferences anytime from the toolbar popup (`chrome.storage.sync`), applying changes live to open Prolific tabs.

## Project Structure
- `manifest.json` — Manifest V3 configuration (`v1.2.1`), permissions (`storage`, `notifications`, `tabs`), and service worker registration.
- `content.js` — DOM scanner, GBP-to-USD hourly rate parser, badge injector, and `MutationObserver`.
- `background.js` — Service worker handling `chrome.notifications` alerts and focusing the Prolific tab on click.
- `popup.html` & `popup.js` — Toolbar settings UI backed by `chrome.storage.sync`.
- `styles.css` — Non-destructive highlight, badge, and hover-reversible dim styles.
- `icon.png` — Extension and desktop notification icon.

## Local Installation (Developer Mode)
1. Download the latest `.zip` from **Releases** (or clone this repository).
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the `prolific-study-filter` folder.
5. Open `https://app.prolific.com/studies` and click the extension icon in your toolbar to customize your filters.
