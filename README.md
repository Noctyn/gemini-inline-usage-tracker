# Gemini Inline Usage Tracker

[English](README.md) | [简体中文](README.zh-CN.md)

**Native-styled inline usage & reset countdown tracker docked right below the Gemini chat input.**

[![Greasy Fork](https://img.shields.io/badge/Greasy%20Fork-v2.8.1-red?logo=greasyfork)](https://greasyfork.org/scripts/603683-gemini-inline-usage-tracker)
[![Direct Install](https://img.shields.io/badge/Direct%20Install-1--Click%20Install-37a77c?logo=tampermonkey&logoColor=white)](https://raw.githubusercontent.com/Noctyn/gemini-inline-usage-tracker/main/gemini-usage-tracker.user.js)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Gemini%20Web-4285F4?logo=google&logoColor=white)](https://gemini.google.com)
[![Support](https://img.shields.io/badge/Userscript-Tampermonkey%20%7C%20Violentmonkey%20%7C%20ScriptCat-green.svg)](#-installation)

[Preview](#-preview) • [Key Features](#-key-features) • [Installation](#-installation) • [Technical Details](#-technical-details) • [License](#-license)

---

## 📸 Preview

### 1. Idle State
Docked cleanly beneath the input container and auto-matched to its width. Displays 5-hour window usage, reset countdown, weekly quota, and an inline progress bar. Uses a borderless feathered backdrop to stay legible over scrolled messages and adapts automatically to Dark / Light theme.

<div align="center">
  <center>
    <img src="./docs/images/idle.png" alt="Idle State">
  </center>
</div>

### 2. Generating State
Switches to a flowing gradient wave animation during streaming responses, showing real-time elapsed time, clean character count, and the active model name. Automatically syncs updated quotas upon completion to report per-turn consumption (e.g. `+3%`).

<div align="center">
  <center>
    <img src="./docs/images/generating.png" alt="Generating State">
  </center>
</div>

### 3. Details Panel
Hover to preview, click the bar to keep open, or click the pin button to lock the panel in place. Displays subscription tier (`Free` / `Plus` / `Pro` / `Ultra Lite` / `Ultra`), active account email, compact two-column 5-hour & 7-day cards, elapsed-time pacing ticks, run-out estimates, exact reset timestamps, last-reply delta, and manual refresh.

<div align="center">
  <center>
    <img src="./docs/images/panel.png" alt="Details Panel">
  </center>
</div>

---

## ✨ Key Features

- **Seamless Native UI Integration**
  - Built on Gemini's native Material Design 3 CSS tokens (`--gem-sys-color--*`), matching surface colors, corner radii, and Dark / Light theme switches automatically.
  - Dynamically tracks the chat composer width via `ResizeObserver`, mounts with a smooth fade-in to avoid flicker, and applies a borderless feathered blur backdrop (`backdrop-filter` + CSS mask) so text remains readable over scrolling chats.
  - Auto-switches UI language between English and Simplified Chinese based on page/browser locale.

- **Compact Two-Column Details Panel & Flexible Controls**
  - Side-by-side cards for **5-hour session** and **7-day weekly** limits (collapsing cleanly to a single column on narrow viewports), flush-aligned above the strip with an opaque surface so composer content never bleeds through.
  - Shows your subscription tier badge (`Free`, `Plus`, `Pro`, `Ultra Lite`, `Ultra`), current account email, last-reply usage delta pill, and a direct link to Gemini's `/usage` page.
  - Supports three interaction modes: hover preview, click-to-toggle (dismisses on outside click or `Esc`), and **Pin** button to keep the panel open while chatting.

- **Dual-Window Quota & Pacing Prediction**
  - Monitors both the **5-hour rolling window** and **7-day weekly quota** with 0.1% precision below 10%.
  - **Consumption Pacing Tick**: Marks the elapsed percentage of the current window on the progress bar and highlights when consumption outpaces elapsed time.
  - **Run-Out Warning**: Estimates how soon the quota will run out at the current burn rate when it is projected to hit 100% before reset, and highlights cards resetting within 5 minutes.

- **Live Generation Timer & Per-Turn Usage Delta**
  - Detects active streaming responses to display a rainbow wave bar, pulsing status dot, live duration, clean output character count (excluding UI chrome and icons), and active model name.
  - Automatically retries quota sync after completion (`1.2s` / `2.2s` / `3.2s`) to capture upstream reporting delay, surfacing `This reply +X%` on the strip and retaining `Last +X%` in the panel footer for 15 minutes.

- **Multi-Account Isolation & Accurate Tier Detection**
  - Supports multi-account routes (`/u/0`, `/u/1`, `?authuser=`, `<base>`, and SPA route switches). Resets state and refreshes immediately on account switch with zero cross-account cache bleed.
  - Combines sidebar plan badge detection with API feature flags and recursive `getUsageInfo` parsing to accurately distinguish `Plus`, `Pro`, `Ultra`, and `Free` plans without misreporting paid accounts as Free.

- **Timezone Correction**
  - Defaults Chinese UI to `Asia/Shanghai` (UTC+8, configurable via `CFG.timeZone`) to avoid proxy or anti-fingerprint timezone drift, and automatically corrects Gemini's native Chinese quota-reset banner text to match the real reset time.

---

## 🚀 Installation

1. Install a userscript manager in your browser: [Tampermonkey](https://www.tampermonkey.net/), [Violentmonkey](https://violentmonkey.github.io/), or [ScriptCat](https://scriptcat.org/).
2. Install the userscript via **[Greasy Fork](https://greasyfork.org/scripts/603683-gemini-inline-usage-tracker)** or click **[👉 1-Click Direct Install](https://raw.githubusercontent.com/Noctyn/gemini-inline-usage-tracker/main/gemini-usage-tracker.user.js)** (or copy [`gemini-usage-tracker.user.js`](./gemini-usage-tracker.user.js) manually).
3. Open or refresh [Google Gemini](https://gemini.google.com/app). The inline tracking bar will dock directly under the prompt area.

---

## ⚙️ Technical Details

To minimize overhead and respect Google API rate limits:
- **Background Polling & Throttling**: Silently polls every 60s only when the tab is active and idle (pauses when hidden), enforces a 15s minimum fetch gap and 12s request timeout, and triggers an automatic refresh right after a quota window resets.
- **Hover & Panel Caching**: Uses a 260ms hover-open / 240ms hover-close delay and reuses local cache within 30s when opening the panel to prevent redundant requests.
- **Lightweight DOM Observation**: Runs with `@grant none` and `@noframes`; disconnects the global boot observer once mounted and scopes `MutationObserver` to the input container only.
- **Accessibility & Motion**: Full WAI-ARIA `progressbar` / `dialog` / `inert` attributes, keyboard support (`Enter` / `Space` / `Esc`), polite screen-reader threshold announcements (warn ≥ 60%, danger ≥ 80%, exhausted 100%), and `prefers-reduced-motion: reduce` support.
- **Built-in Diagnostics**: Run `__gutDebug()` in the browser DevTools console on `gemini.google.com` to inspect script version, resolved account context, fetch diagnostics, and parsed quota data when reporting issues.

---

## 📄 License

[GPL-3.0](LICENSE)
