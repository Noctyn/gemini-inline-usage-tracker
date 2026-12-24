# Gemini Inline Usage Tracker

[English](README.md) | [简体中文](README.zh-CN.md)

**在 Google Gemini 输入框下方直接显示额度用量与重置倒计时**

[![Greasy Fork](https://img.shields.io/badge/Greasy%20Fork-v2.9.1-red?logo=greasyfork)](https://greasyfork.org/zh-CN/scripts/603683-gemini-inline-usage-tracker)
[![Direct Install](https://img.shields.io/badge/Direct%20Install-一键安装脚本-37a77c?logo=tampermonkey&logoColor=white)](https://raw.githubusercontent.com/Noctyn/gemini-inline-usage-tracker/main/gemini-usage-tracker.user.js)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Gemini%20Web-4285F4?logo=google&logoColor=white)](https://gemini.google.com)
[![Support](https://img.shields.io/badge/Userscript-Tampermonkey%20%7C%20Violentmonkey%20%7C%20ScriptCat-green.svg)](#-安装)

[预览](#-预览) • [主要功能](#-主要功能) • [安装](#-安装) • [细节说明](#-细节说明) • [开源协议](#-开源协议)

---

## 📸 预览

### 1. 默认状态
紧贴输入框底部，显示 5 小时用量、重置倒计时和周限额。随网页自动切换深浅色主题，长对话滚动时也能看清文字。

<div align="center">
  <center>
    <img src="./docs/images/idle.png" alt="默认状态">
  </center>
</div>

### 2. 生成状态
回答生成时进度条会变成流光动画，显示耗时、字数和当前模型。生成结束后自动同步配额，算出这一条回答消耗了多少额度（如 `+2%`）。

<div align="center">
  <center>
    <img src="./docs/images/generating.png" alt="生成状态">
  </center>
</div>

### 3. 详情面板
鼠标放上去就能预览，点一下监测条保持展开，点右上角图钉可以一直固定在页面上。里面有账号和套餐等级、5 小时与 7 天两张卡片、时间参考线和手动刷新。

<div align="center">
  <center>
    <img src="./docs/images/panel.png" alt="详情面板">
  </center>
</div>

---

## ✨ 主要功能

- **融入原生界面**
  - 直接取 Gemini 页面的主题色和圆角，深浅色切换自动同步，宽度也会跟着输入框变化。
  - 按页面或浏览器语言自动显示中文或英文。
  - 数字变化时滚动计数，展开面板时卡片依次浮现、进度条从零长到当前值；状态切换和刷新成功也有细小的过渡。都跟随系统的「减少动态效果」设置。

- **悬停详情面板**
  - 5 小时会话和 7 天周限额左右排开（窄屏自动改单列），不透明背景不会把底下的输入框透出来。
  - 顶部显示当前账号邮箱和订阅等级（Free / Plus / Pro / Ultra Lite / Ultra），底部保留上次消耗和官方 `/usage` 页面入口。
  - 支持悬停预览、点击展开（点外面或按 `Esc` 关闭），也可以用图钉固定住。

- **双周期用量与节奏参考**
  - 同时看 5 小时窗口和 7 天周限额，低于 10% 时保留一位小数。
  - 进度条上的竖线标出当前窗口已经过去的时间比例；消耗明显快于时间进度时会标黄，并按当前速率估算大概多久用完。

- **生成计时与单次消耗**
  - 输出期间显示耗时、字数和正在响应的模型。
  - 回答结束后会延迟补拉配额（服务端统计通常有延迟），算出这条回答花了多少额度，并在面板底部保留 15 分钟。

- **多账号隔离**
  - 支持 `/u/0`、`/u/1`、`?authuser=` 等多账号页面，切号后清空旧缓存重新拉取，不会串号。
  - 结合页面套餐标签和接口数据判断等级，避免把 Plus 认成 Pro，或把付费号误判成 Free。

- **时区修正**
  - 中文界面默认按北京时间（`Asia/Shanghai`，可在脚本顶部 `CFG.timeZone` 改）显示时间，同时修正输入框下方原生的重置时间提示，避免挂代理时倒计时对不上。

---

## 🚀 安装

1. 确保浏览器已安装脚本管理器：[Tampermonkey](https://www.tampermonkey.net/)、[Violentmonkey](https://violentmonkey.github.io/) 或 [ScriptCat](https://scriptcat.org/)。
2. 通过 **[Greasy Fork](https://greasyfork.org/zh-CN/scripts/603683-gemini-inline-usage-tracker)** 安装，或点击 **[👉 一键安装脚本](https://raw.githubusercontent.com/Noctyn/gemini-inline-usage-tracker/main/gemini-usage-tracker.user.js)** 确认安装（也可复制 [`gemini-usage-tracker.user.js`](./gemini-usage-tracker.user.js) 手动导入）。
3. 刷新 [Google Gemini](https://gemini.google.com/app) 页面即可看到底部的监测条。

---

## ⚙️ 细节说明

为了少发请求、不给页面添负担，脚本做了这些限制：
- **后台轮询**：只在标签页可见且空闲时每 60 秒更新一次，切走自动停；两次请求间隔不少于 15 秒，超时 12 秒自动中止。
- **悬停缓存**：悬停 260ms 后展开、移开 240ms 后收起；30 秒内刚更新过的话，展开面板直接读缓存。
- **权限与范围**：声明 `@grant none` 和 `@noframes`，不需要额外权限，挂载后只监听输入区。
- **键盘与辅助功能**：支持 `Enter` / `Space` / `Esc` 操作、ARIA 进度条属性和 `prefers-reduced-motion`。
- **排查问题**：如果数据没刷出来或等级识别不对，可以在 `gemini.google.com` 控制台运行 `__gutDebug()`，把输出贴到 Issue 里方便排查。

---

## 🛠️ 开发与构建

源码位于 `src/`，通过 `esbuild` 打包为根目录的单文件 [`gemini-usage-tracker.user.js`](./gemini-usage-tracker.user.js)（不压缩，保持可读）。改代码请直接改 `src/` 里的文件再构建。

```bash
npm install
npm run build   # 打包 src/ -> gemini-usage-tracker.user.js
npm run watch   # 监听改动自动重打
npm test        # 运行解析单测（node --test）
npm run check   # 打包 + 语法检查 + 单测
```

---

## 📄 开源协议

[GPL-3.0](LICENSE)
