# Gemini Inline Usage Tracker

[English](README.md) | [简体中文](README.zh-CN.md)

**Shows your Gemini usage limits and reset countdown right below the chat input.**

[![Greasy Fork](https://img.shields.io/badge/Greasy%20Fork-v2.9.1-red?logo=greasyfork)](https://greasyfork.org/scripts/603683-gemini-inline-usage-tracker)
[![Direct Install](https://img.shields.io/badge/Direct%20Install-1--Click%20Install-37a77c?logo=tampermonkey&logoColor=white)](https://raw.githubusercontent.com/Noctyn/gemini-inline-usage-tracker/main/gemini-usage-tracker.user.js)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Gemini%20Web-4285F4?logo=google&logoColor=white)](https://gemini.google.com)
[![Support](https://img.shields.io/badge/Userscript-Tampermonkey%20%7C%20Violentmonkey%20%7C%20ScriptCat-green.svg)](#-installation)

[Preview](#-preview) • [Key Features](#-key-features) • [Installation](#-installation) • [Technical Details](#-technical-details) • [License](#-license)

---

## 📸 Preview

### 1. Idle State
Sits under the chat input and matches its width. Shows 5-hour usage, reset countdown, and weekly quota, following Gemini's light and dark themes.

<div align="center">
  <center>
    <img src="./docs/images/idle.png" alt="Idle State">
  </center>
</div>

### 2. Generating State
While Gemini streams a reply, the bar switches to a gradient wave and tracks elapsed time, character count, and the active model. Once the reply finishes, it fetches the updated quota and shows how much that turn used (for example, `+2%`).

<div align="center">
  <center>
    <img src="./docs/images/generating.png" alt="Generating State">
  </center>
</div>

### 3. Details Panel
Hover to preview, click the bar to keep it open, or click the pin icon to leave it open while you chat. Shows your plan tier, account email, 5-hour and 7-day breakdown cards, pacing ticks, and a manual refresh button.

<div align="center">
  <center>
    <img src="./docs/images/panel.png" alt="Details Panel">
  </center>
</div>

---

## ✨ Key Features

- **Native look and theme sync**
  - Pulls colors and radii from Gemini's Material Design 3 theme tokens, so light/dark switches and input width changes stay in sync.
  - Switches between English and Simplified Chinese based on the page or browser locale.
  - Numbers count up when they change, panel cards slide in one after another as bars grow from zero, and state changes and successful refreshes get small transitions. All of it respects your system's reduced-motion setting.

- **Expandable details panel**
  - Places 5-hour session and 7-day weekly cards side by side (stacks into one column on narrow screens) over a solid background so text behind it does not bleed through.
  - Shows your plan badge (`Free`, `Plus`, `Pro`, `Ultra Lite`, `Ultra`), current email, last-reply cost, and a link to Gemini's `/usage` page.
  - Hover to peek, click to toggle (close by clicking outside or pressing `Esc`), or pin it open.

- **Dual-window tracking and pacing**
  - Tracks both the 5-hour window and the 7-day weekly quota, with one decimal place under 10%.
  - A vertical tick on each bar marks how far along the current window is. If usage runs ahead of elapsed time, the tick turns amber and estimates when the quota will run out.

- **Reply timer and per-turn cost**
  - Displays live duration, character count, and responding model while Gemini generates.
  - Retries the quota fetch a few seconds after completion to account for reporting delay, then shows the delta on the bar and keeps it in the panel footer for 15 minutes.

- **Multi-account isolation**
  - Handles `/u/0`, `/u/1`, `?authuser=`, and in-app account switches. Switching accounts clears cached state and fetches fresh data right away.
  - Cross-checks the sidebar plan label against API data so Plus accounts aren't misread as Pro and paid accounts aren't shown as Free.

- **Timezone fix**
  - Defaults Chinese UI to `Asia/Shanghai` (editable in `CFG.timeZone`) to avoid proxy timezone drift, and fixes the native Chinese reset banner under the input so reset times match local time.

---

## 🚀 Installation

1. Install a userscript manager: [Tampermonkey](https://www.tampermonkey.net/), [Violentmonkey](https://violentmonkey.github.io/), or [ScriptCat](https://scriptcat.org/).
2. Install from **[Greasy Fork](https://greasyfork.org/scripts/603683-gemini-inline-usage-tracker)** or click **[👉 1-Click Direct Install](https://raw.githubusercontent.com/Noctyn/gemini-inline-usage-tracker/main/gemini-usage-tracker.user.js)** (or paste [`gemini-usage-tracker.user.js`](./gemini-usage-tracker.user.js) manually).
3. Open or refresh [Google Gemini](https://gemini.google.com/app). The bar appears right below the input box.

---

## ⚙️ Technical Details

To keep requests light and avoid rate limits:
- **Polling**: Refreshes every 60s only while the tab is visible and idle, with a 15s minimum gap and a 12s timeout.
- **Hover debounce and cache**: Opens after 260ms on hover and closes after 240ms on leave; reuses cached data if fetched within the last 30s.
- **Minimal footprint**: Uses `@grant none` and `@noframes`, requires no extra permissions, and limits DOM observation to the input container after mounting.
- **Keyboard and accessibility**: Supports `Enter`, `Space`, and `Esc`, standard ARIA progressbar/dialog attributes, and `prefers-reduced-motion`.
- **Debugging**: If usage fails to load or the tier looks wrong, run `__gutDebug()` in DevTools on `gemini.google.com` and include the output in an issue.

---

## 🛠️ Development

Source lives under `src/` and bundles into the root [`gemini-usage-tracker.user.js`](./gemini-usage-tracker.user.js) (unminified, readable IIFE) via `esbuild`.

```bash
npm install
npm run build   # bundle src/ -> gemini-usage-tracker.user.js
npm run watch   # rebuild on changes
npm test        # run parser unit tests (node --test)
npm run check   # build + syntax check + unit tests
```

---

## 📄 License

[GPL-3.0](LICENSE)
