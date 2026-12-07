# Gemini Inline Usage Tracker

[English](README.md) | [简体中文](README.zh-CN.md)

**在 Google Gemini 输入框下方直接显示额度用量与重置倒计时**

[![Greasy Fork](https://img.shields.io/badge/Greasy%20Fork-v2.8.1-red?logo=greasyfork)](https://greasyfork.org/zh-CN/scripts/603683-gemini-inline-usage-tracker)
[![Direct Install](https://img.shields.io/badge/Direct%20Install-一键安装脚本-37a77c?logo=tampermonkey&logoColor=white)](https://raw.githubusercontent.com/Noctyn/gemini-inline-usage-tracker/main/gemini-usage-tracker.user.js)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Gemini%20Web-4285F4?logo=google&logoColor=white)](https://gemini.google.com)
[![Support](https://img.shields.io/badge/Userscript-Tampermonkey%20%7C%20Violentmonkey%20%7C%20ScriptCat-green.svg)](#-安装)

[预览](#-预览) • [主要功能](#-主要功能) • [安装](#-安装) • [细节说明](#-细节说明) • [开源协议](#-开源协议)

---

## 📸 预览

### 1. 默认状态
紧贴输入框底部并自动对齐宽度，直接显示 5 小时窗口用量、重置倒计时、周限额与进度条。对话滚动时通过无边界柔雾托底保持文字清晰，自动跟随深浅色主题切换。

<div align="center">
  <center>
    <img src="./docs/images/idle.png" alt="默认状态">
  </center>
</div>

### 2. 生成状态
Gemini 输出回答时，进度条会切换为流光动画，实时显示当前响应模型、生成耗时与净字数。回答结束后后台自动同步最新配额，并反馈本次对话消耗量（如 `+3%`）。

<div align="center">
  <center>
    <img src="./docs/images/generating.png" alt="生成状态">
  </center>
</div>

### 3. 详情面板
鼠标悬停预览，点击监测条保持展开，点击右上角图钉可固定面板。集中展示订阅等级徽标（`Free` / `Plus` / `Pro` / `Ultra Lite` / `Ultra`）、当前账号邮箱、双列紧凑卡片、消耗节奏参考线、耗尽时间预估、上次消耗与手动刷新入口。

<div align="center">
  <center>
    <img src="./docs/images/panel.png" alt="详情面板">
  </center>
</div>

---

## ✨ 主要功能

- **贴合原生 UI**
  - 直接复用 Gemini 原生 Material Design 3 配色 Token（`--gem-sys-color--*`）与圆角规范，自动跟随系统或网页的深色/浅色模式。
  - 通过 `ResizeObserver` 动态跟随输入框宽度，挂载时平滑淡入无闪烁；常驻条配有羽化柔雾托底，滚动长对话时文字依然清晰，且不破坏输入框阴影。
  - 自动根据网页或浏览器语言切换中文 / 英文界面。

- **双列详情面板与灵活交互**
  - 展开面板紧贴常驻条上方且完全不透明（不透出底部输入框文字），内置 **5 小时会话** 与 **7 天周限额** 双列卡片（窄屏自动切为单列）。
  - 头部显示账号邮箱与订阅等级徽标（`Free` / `Plus` / `Pro` / `Ultra Lite` / `Ultra`），底部提供更新时间、上次消耗标签与官方 `/usage` 详情页入口。
  - 支持三种操作方式：悬停预览、点击常驻条展开（点外部或按 `Esc` 收起），以及点击图钉按钮**固定面板**。

- **双维度额度追踪与节奏预测**
  - 同时监控 **5 小时短期窗口** 和 **7 天周限额**（低于 10% 时保留一位小数）及准确重置时间。
  - **消耗节奏参考线（Tick）**：在进度条上标出当前窗口已过时间比例；消耗速度明显快于时间推进时自动标黄提示。
  - **耗尽预估**：按当前消耗速率推算若会在重置前用尽，直接给出预计耗尽时间提示；距重置不足 5 分钟时卡片边框高亮提醒。

- **生成耗时与单次消耗统计**
  - 流式输出期间显示渐变流光进度条与脉冲指示点，实时统计耗时（如 `正在生成 12s`）、净输出字数（自动剔除图标和代码块装饰）及当前响应模型。
  - 回答结束后自动按阶梯重试同步（`1.2s` / `2.2s` / `3.2s`）以适配服务端统计延迟，在常驻条显示 `本次 +X%`，并在面板底部保留 `上次 +X%` 记录 15 分钟。

- **多账号防串号 & 精准等级识别**
  - 完整支持 `/u/0`、`/u/1`、`?authuser=` 及 SPA 路由切换，不同账号状态独立隔离，切号立即清空旧数据并重新拉取。
  - 结合侧栏套餐徽标、接口特征位与递归解析 `getUsageInfo`，准确区分 `Free` / `Plus` / `Pro` / `Ultra Lite` / `Ultra`，避免付费账号误判为 Free 或 Plus 误显为 Pro。

- **时区修正**
  - 中文界面默认使用 `Asia/Shanghai`（UTC+8，可在脚本顶部 `CFG.timeZone` 调整），避免代理节点或防指纹浏览器引起的时区偏移；同时自动修正 Gemini 输入框下方的原生重置时间横幅文本。

---

## 🚀 安装

1. 确保浏览器已安装脚本管理器：[Tampermonkey](https://www.tampermonkey.net/)、[Violentmonkey](https://violentmonkey.github.io/) 或 [ScriptCat](https://scriptcat.org/)。
2. 通过 **[Greasy Fork](https://greasyfork.org/zh-CN/scripts/603683-gemini-inline-usage-tracker)** 安装，或点击 **[👉 一键安装脚本](https://raw.githubusercontent.com/Noctyn/gemini-inline-usage-tracker/main/gemini-usage-tracker.user.js)** 确认安装（也可复制 [`gemini-usage-tracker.user.js`](./gemini-usage-tracker.user.js) 手动导入）。
3. 刷新 [Google Gemini](https://gemini.google.com/app) 页面即可看到底部的监测条。

---

## ⚙️ 细节说明

为了减少页面开销并避免频繁请求触发 Google 限流：
- **后台轮询与节流**：仅在标签页激活且未生成回答时每 60 秒静默更新一次，切到后台自动暂停；内置 15 秒最小请求间隔与 12 秒超时中止，窗口到达重置时间后自动补刷。
- **悬停防抖与缓存**：悬停展开延迟 260ms、移出收起延迟 240ms；展开面板时若距上次更新不足 30 秒则直接复用缓存。
- **轻量化挂载**：声明 `@grant none` 与 `@noframes`，不申请额外权限；完成挂载后自动断开全局监听，仅观察输入区局部变动。
- **无障碍与动效**：内置 WAI-ARIA `progressbar` / `dialog` / `inert` 属性、键盘操作（`Enter` / `Space` / `Esc`）、阈值变化语音播报（60% 提醒 / 80% 警告 / 100% 用尽），并遵循系统 `prefers-reduced-motion` 设置。
- **内置排查入口**：遇到显示异常时，可在 `gemini.google.com` 控制台执行 `__gutDebug()` 导出当前版本、账号上下文、抓取诊断信息与原始配额数据，方便提交 Issue 定位。

---

## 📄 开源协议

[GPL-3.0](LICENSE)
