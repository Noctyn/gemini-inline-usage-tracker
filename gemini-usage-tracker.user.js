// ==UserScript==
// @name         Gemini Inline Usage Tracker
// @name:zh-CN   Gemini 网页端用量监测与额度显示
// @namespace    usage-tracker-of-gemini
// @version      2.9.1
// @description  Native-styled inline usage & quota tracker beneath Gemini input: multi-account isolation, 5-hour/weekly usage, reset countdowns, consumption pacing, and real-time generation metrics.
// @description:zh-CN 输入框下方的原生风格额度追踪条：精准支持多账号隔离检测，动态等宽与双列紧凑面板，无闪烁平滑挂载，5 小时 / 每周用量、重置倒计时、消耗节奏预测，并在生成回复时实时反馈耗时、字数与本次消耗。
// @homepageURL  https://github.com/Noctyn/gemini-inline-usage-tracker
// @supportURL   https://github.com/Noctyn/gemini-inline-usage-tracker/issues
// @author       omp
// @icon         data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='64'%20height='64'%20viewBox='0%200%2064%2064'%3E%3Cdefs%3E%3ClinearGradient%20id='bg'%20x1='0'%20y1='0'%20x2='64'%20y2='64'%20gradientUnits='userSpaceOnUse'%3E%3Cstop%20offset='0'%20stop-color='%23191f36'/%3E%3Cstop%20offset='1'%20stop-color='%230d101c'/%3E%3C/linearGradient%3E%3CradialGradient%20id='gl'%20cx='0.5'%20cy='0.46'%20r='0.48'%3E%3Cstop%20offset='0'%20stop-color='%234285f4'%20stop-opacity='0.28'/%3E%3Cstop%20offset='0.55'%20stop-color='%239b72cb'%20stop-opacity='0.1'/%3E%3Cstop%20offset='1'%20stop-color='%230d101c'%20stop-opacity='0'/%3E%3C/radialGradient%3E%3ClinearGradient%20id='gr'%20x1='14'%20y1='48'%20x2='52'%20y2='20'%20gradientUnits='userSpaceOnUse'%3E%3Cstop%20offset='0'%20stop-color='%234285f4'/%3E%3Cstop%20offset='0.52'%20stop-color='%239b72cb'/%3E%3Cstop%20offset='1'%20stop-color='%23d96570'/%3E%3C/linearGradient%3E%3ClinearGradient%20id='sp'%20x1='20'%20y1='20'%20x2='44'%20y2='44'%20gradientUnits='userSpaceOnUse'%3E%3Cstop%20offset='0'%20stop-color='%237db4ff'/%3E%3Cstop%20offset='0.52'%20stop-color='%23b78cff'/%3E%3Cstop%20offset='1'%20stop-color='%23f28b82'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20x='2'%20y='2'%20width='60'%20height='60'%20rx='16'%20fill='url(%23bg)'/%3E%3Ccircle%20cx='32'%20cy='30'%20r='24'%20fill='url(%23gl)'/%3E%3Crect%20x='2.75'%20y='2.75'%20width='58.5'%20height='58.5'%20rx='15.25'%20fill='none'%20stroke='%23ffffff'%20stroke-opacity='0.12'%20stroke-width='1.5'/%3E%3Cpath%20d='M17.15%2046.85A21%2021%200%201%201%2046.85%2046.85'%20fill='none'%20stroke='%23ffffff'%20stroke-opacity='0.14'%20stroke-width='4.5'%20stroke-linecap='round'/%3E%3Cpath%20d='M17.15%2046.85A21%2021%200%201%201%2051.4%2023.96'%20fill='none'%20stroke='url(%23gr)'%20stroke-width='4.5'%20stroke-linecap='round'/%3E%3Ccircle%20cx='51.4'%20cy='23.96'%20r='2.8'%20fill='%23ffffff'/%3E%3Cpath%20d='M32%2019.5C32%2028%2036%2032%2044.5%2032C36%2032%2032%2036%2032%2044.5C32%2036%2028%2032%2019.5%2032C28%2032%2032%2028%2032%2019.5Z'%20fill='url(%23sp)'/%3E%3C/svg%3E
// @match        https://gemini.google.com/*
// @grant        none
// @run-at       document-idle
// @noframes
// @license      GPL-3.0
// @downloadURL  https://raw.githubusercontent.com/Noctyn/gemini-inline-usage-tracker/main/gemini-usage-tracker.user.js
// @updateURL    https://raw.githubusercontent.com/Noctyn/gemini-inline-usage-tracker/main/gemini-usage-tracker.user.js
// ==/UserScript==

(() => {
    'use strict';

    if (window.__geminiUsageTrackerLoaded) return;
    window.__geminiUsageTrackerLoaded = true;

    /* ───────────────────────── 多语言与配置 ───────────────────────── */

    const lang = /^zh/i.test(document.documentElement.lang || navigator.language || '') ? 'zh' : 'en';
    const LOCALE = lang === 'zh' ? 'zh-CN' : undefined;

    const VERSION = '2.9.1';
    const ID = 'gut';
    const SID = 'gut-style';
    const CFG = {
        maxWidth: 760,
        // 中文界面默认采用 Asia/Shanghai（避免代理节点/防指纹时区偏移）；改为 undefined 则跟随系统本地时区
        timeZone: lang === 'zh' ? 'Asia/Shanghai' : undefined,
        pollInterval: 60_000,
        hoverRefreshGap: 30_000,
        minFetchGap: 15_000,
        fetchTimeout: 12_000,
        warn: 60,
        danger: 80,
        hoverOpenDelay: 260,
        hoverCloseDelay: 240,
        // 面板关闭超过该时长后再打开，播放完整入场（进度条从 0 生长 + 数字计数）；频繁悬停只做轻量淡入
        introGap: 20_000,
        doneHold: 5_500,
        lastReplyTtl: 15 * 60_000,
        tickDelay: 150,
        sessionWindowMs: 5 * 3_600_000,
        weeklyWindowMs: 7 * 86_400_000,
    };

    const I18N = {
        zh: {
            tip: 'Gemini 额度用量',
            panelTitle: '额度用量',
            refresh: '刷新用量',
            pin: '固定面板',
            unpin: '取消固定',
            sessionTitle: '当前会话',
            sessionWin: '5 小时窗口',
            weeklyTitle: '每周限额',
            weeklyWin: '7 天窗口',
            elapsedShort: (p) => `已过 ${p}%`,
            s5h: '5小时用量',
            week: '周限额',
            resetIn: (d) => `${d}后重置`,
            resetAtClock: (c) => `重置于 ${c}`,
            resetSoon: '即将重置',
            resetUnknown: '重置时间未知',
            exhausted: '额度已用尽',
            runOut: (d) => `按当前速度约 ${d}后耗尽`,
            elapsedTip: (p) => `当前时间窗口已过去 ${p}%`,
            justNow: '刚刚更新',
            agoS: (n) => `${n} 秒前`,
            agoM: (n) => `${n} 分钟前`,
            agoH: (n) => `${n} 小时前`,
            failed: '更新失败，点击重试',
            failedShort: '更新失败',
            loading: '同步中…',
            details: '用量详情',
            generating: '正在生成',
            done: '生成完成',
            syncing: '同步用量…',
            chars: (n) => `${n} 字`,
            thisReply: (p) => `本次 +${p}%`,
            lastReply: (p) => `上次 +${p}%`,
            responding: (m) => `${m} 响应中`,
            freePlan: 'Free 方案',
            freeSub: '动态配额',
            freeCap: '标准容量',
            freeSessionDesc: '动态容量 · 按需分配',
            freeWeeklyDesc: '可升级以获取高级模型配额',
            dur_m: (m) => `${m} 分钟`,
            dur_h: (h) => `${h} 小时`,
            dur_hm: (h, m) => `${h} 小时 ${m} 分钟`,
            dur_d: (d) => `${d} 天`,
            dur_dh: (d, h) => `${d} 天 ${h} 小时`,
            announceWarn: (p) => `5小时用量 ${p}%`,
            announceDanger: (p) => `额度紧张，已用 ${p}%`,
            announceExhausted: '5小时额度已用尽',
        },
        en: {
            tip: 'Gemini usage',
            panelTitle: 'Usage limits',
            refresh: 'Refresh usage',
            pin: 'Pin panel',
            unpin: 'Unpin panel',
            sessionTitle: 'Current session',
            sessionWin: '5-hour window',
            weeklyTitle: 'Weekly limit',
            weeklyWin: '7-day window',
            elapsedShort: (p) => `${p}% elapsed`,
            s5h: '5h usage',
            week: 'Weekly',
            resetIn: (d) => `Resets in ${d}`,
            resetAtClock: (c) => `Resets at ${c}`,
            resetSoon: 'Resetting soon',
            resetUnknown: 'Reset time unknown',
            exhausted: 'Limit reached',
            runOut: (d) => `At this pace, runs out in ~${d}`,
            elapsedTip: (p) => `${p}% of this window has elapsed`,
            justNow: 'Updated just now',
            agoS: (n) => `Updated ${n}s ago`,
            agoM: (n) => `Updated ${n}m ago`,
            agoH: (n) => `Updated ${n}h ago`,
            failed: 'Update failed, click to retry',
            failedShort: 'Update failed',
            loading: 'Syncing…',
            details: 'Details',
            generating: 'Generating',
            done: 'Done',
            syncing: 'Syncing usage…',
            chars: (n) => `${n} chars`,
            thisReply: (p) => `This reply +${p}%`,
            lastReply: (p) => `Last +${p}%`,
            responding: (m) => `${m} is responding`,
            freePlan: 'Free plan',
            freeSub: 'Dynamic quota',
            freeCap: 'Standard',
            freeSessionDesc: 'Dynamic capacity · As available',
            freeWeeklyDesc: 'Upgrade for higher model quotas',
            dur_m: (m) => `${m}m`,
            dur_h: (h) => `${h}h`,
            dur_hm: (h, m) => `${h}h ${m}m`,
            dur_d: (d) => `${d}d`,
            dur_dh: (d, h) => `${d}d ${h}h`,
            announceWarn: (p) => `5h usage ${p}%`,
            announceDanger: (p) => `Usage high, ${p}% used`,
            announceExhausted: '5h limit reached',
        },
    };

    const t = (key, ...args) => {
        const v = I18N[lang][key] ?? I18N.en[key] ?? key;
        return typeof v === 'function' ? v(...args) : v;
    };

    /* ───────────────────────── 缓存时间格式化器 ───────────────────────── */

    const TZ_OPT = CFG.timeZone ? { timeZone: CFG.timeZone } : {};
    const HOUR_CYCLE = lang === 'zh' ? 'h23' : undefined;
    const FMT_CLOCK = new Intl.DateTimeFormat(LOCALE, { ...TZ_OPT, hour: '2-digit', minute: '2-digit', hourCycle: HOUR_CYCLE });
    const FMT_DATETIME = new Intl.DateTimeFormat(LOCALE, {
        ...TZ_OPT, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: HOUR_CYCLE,
    });
    const FMT_ZH_CLOCK = new Intl.DateTimeFormat('zh-CN', { ...TZ_OPT, hour: '2-digit', minute: '2-digit', hour12: false });
    const FMT_ZH_DATE = new Intl.DateTimeFormat('zh-CN', { ...TZ_OPT, month: 'numeric', day: 'numeric' });
    const TZ_SUFFIX = CFG.timeZone === 'Asia/Shanghai' ? ' (UTC+8)' : '';

    /* ───────────────────────── 工具函数 ───────────────────────── */

    const $ = (sel, root = document) => root.querySelector(sel);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const clamp = (v, min = 0, max = 100) => Math.min(max, Math.max(min, Number(v) || 0));
    const levelOf = (p) => (p >= CFG.danger ? 'danger' : p >= CFG.warn ? 'warn' : 'ok');

    const fmtPct = (v) => {
        v = clamp(v);
        if (v < 0.05) return '0';
        return v < 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v));
    };

    const setText = (el, v) => {
        if (!el) return;
        v = String(v ?? '');
        if (el.textContent !== v) el.textContent = v;
    };

    /* ───────────────────────── 动效工具 ───────────────────────── */

    const REDUCED_MOTION = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
    const motionOK = () => !REDUCED_MOTION?.matches && !document.hidden;
    const easeOutQuart = (x) => 1 - (1 - x) ** 4;
    const noop = () => {};

    /* 数值缓动：state = { v, to, raf }。起点为 null 时从 0 起跳；目标为 null 时立即清空 */
    function tweenValue(state, to, onFrame, { dur = 580, delay = 0 } = {}) {
        if (to != null && state.raf && state.to === to) return;
        cancelAnimationFrame(state.raf);
        state.raf = 0;
        state.to = to;
        const from = state.v ?? 0;
        if (to == null || !motionOK() || Math.abs(to - from) < 0.05) {
            state.v = to;
            onFrame(to);
            return;
        }
        state.v = from;
        const t0 = performance.now() + delay;
        const step = (now) => {
            const k = Math.min(1, Math.max(0, (now - t0) / dur));
            state.v = k >= 1 ? to : from + (to - from) * easeOutQuart(k);
            onFrame(state.v);
            state.raf = k < 1 ? requestAnimationFrame(step) : 0;
        };
        state.raf = requestAnimationFrame(step);
    }

    /* WAAPI 一次性动画：只动 transform / opacity / filter，减弱动效或标签页隐藏时跳过 */
    function play(el, keyframes, opts = {}) {
        if (!el || !motionOK() || typeof el.animate !== 'function') return null;
        try {
            return el.animate(keyframes, { duration: 240, easing: EASE_OUT, ...opts });
        } catch {
            return null;
        }
    }

    const KF_POP_IN = [
        { opacity: 0, transform: 'scale(0.92)' },
        { opacity: 1, transform: 'none' },
    ];
    const KF_SWAP_IN = [
        { opacity: 0, transform: 'translateY(4px)', filter: 'blur(3px)' },
        { opacity: 1, transform: 'none', filter: 'blur(0)' },
    ];

    /* 显隐切换：面板展开时由隐藏变为显示会轻微弹出 */
    function setShown(el, show, kf = KF_POP_IN) {
        if (!el) return;
        const wasHidden = el.hidden;
        el.hidden = !show;
        if (show && wasHidden && S.open) play(el, kf, { duration: 220 });
    }

    /* 进度条无过渡归零，下一次设置宽度时从 0 生长 */
    function resetFill(el) {
        if (!el) return;
        el.style.transition = 'none';
        el.style.width = '0%';
        el.style.minWidth = '0';
        void el.offsetWidth;
        el.style.transition = '';
    }

    function fmtDuration(ms) {
        const m = Math.round(ms / 60_000);
        if (!Number.isFinite(m) || m < 1) return '';
        if (m < 60) return t('dur_m', m);
        const h = Math.floor(m / 60);
        if (h < 24) return m % 60 ? t('dur_hm', h, m % 60) : t('dur_h', h);
        const d = Math.floor(h / 24);
        return h % 24 ? t('dur_dh', d, h % 24) : t('dur_d', d);
    }

    const fmtElapsed = (sec) => (sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m ${sec % 60}s`);
    const fmtClock = (ts) => FMT_CLOCK.format(ts);
    const fmtDateTime = (ts) => FMT_DATETIME.format(ts);

    function fmtBannerClock(ts) {
        if (!ts || !Number.isFinite(ts)) return '';
        const d = new Date(ts);
        const timeStr = FMT_ZH_CLOCK.format(d);
        if (FMT_ZH_DATE.format(d) !== FMT_ZH_DATE.format(new Date())) {
            return `${FMT_ZH_DATE.format(d)} ${timeStr}${TZ_SUFFIX}`;
        }
        return `${timeStr}${TZ_SUFFIX}`;
    }

    function resetText(ts) {
        const d = fmtDuration(ts - Date.now());
        return d ? t('resetIn', d) : t('resetSoon');
    }

    let lastBannerCheckAt = 0;
    let lastBannerRefreshAt = 0;
    function fixQuotaBannerTimezone() {
        if (lang !== 'zh' || !CFG.timeZone) return;
        const now = Date.now();
        if (now - lastBannerCheckAt < 400) return;
        lastBannerCheckAt = now;

        const container = S.areaContainer?.isConnected ? S.areaContainer : $('.input-area-container');
        if (!container) return;

        const resetAt = S.view?.session?.resetAt ||
            Date.parse(S.data?.pools?.find((p) => p.poolType === 'GXU_FIVE_HOURLY')?.gxu?.windowRefreshesAt || '');
        const targetStr = resetAt ? fmtBannerClock(resetAt) : '';

        const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT, {
            acceptNode(el) {
                if (el.matches('#gut, rich-textarea, [contenteditable="true"], textarea')) {
                    return NodeFilter.FILTER_REJECT;
                }
                return el.children.length === 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
            },
        });

        let el;
        while ((el = walker.nextNode())) {
            const txt = el.textContent?.trim();
            if (!txt || !txt.endsWith('重置')) continue;
            if (/^(?:用量)?限额将在.+重置$/.test(txt) && (!TZ_SUFFIX || !txt.includes(TZ_SUFFIX.trim()))) {
                if (targetStr) {
                    const nextTxt = `用量限额将在 ${targetStr} 重置`;
                    if (txt !== nextTxt) el.textContent = nextTxt;
                } else if (!S.inflight && !S.view?.isFree && now - lastBannerRefreshAt > 10_000) {
                    lastBannerRefreshAt = now;
                    refresh(true);
                }
            }
        }
    }

    /* ───────────────────────── DOM 构建 ───────────────────────── */

    const SVG_NS = 'http://www.w3.org/2000/svg';

    function h(tag, props = {}, ...children) {
        const node = document.createElement(tag);
        for (const [k, v] of Object.entries(props)) {
            if (v == null || v === false) continue;
            if (k === 'class') node.className = v;
            else if (k === 'text') node.textContent = v;
            else node.setAttribute(k, v === true ? '' : v);
        }
        for (const c of children.flat()) {
            if (c != null && c !== false) node.append(c);
        }
        return node;
    }

    function s(tag, attrs = {}, ...children) {
        const node = document.createElementNS(SVG_NS, tag);
        for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
        for (const c of children) node.append(c);
        return node;
    }

    const ICON = {
        refresh: 'M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
        open: 'M14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7zm5 16H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7z',
        chevron: 'M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z',
        pin: 'M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z',
        warn: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
        sparkle: 'M12 2c.4 5.2 4.8 9.6 10 10-5.2.4-9.6 4.8-10 10-.4-5.2-4.8-9.6-10-10 5.2-.4 9.6-4.8 10-10z',
    };

    const PANEL_ICON_URI = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 64 64"><defs><linearGradient id="gr" x1="12" y1="50" x2="54" y2="18" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4285f4"/><stop offset="0.52" stop-color="#9b72cb"/><stop offset="1" stop-color="#d96570"/></linearGradient></defs><path d="M15.03 48.97A24 24 0 1 1 48.97 48.97" fill="none" stroke="#80868b" stroke-opacity="0.22" stroke-width="6.5" stroke-linecap="round"/><path d="M15.03 48.97A24 24 0 1 1 54.17 22.82" fill="none" stroke="url(#gr)" stroke-width="6.5" stroke-linecap="round"/><circle cx="54.17" cy="22.82" r="3.8" fill="#d96570"/><path d="M32 18C32 27.5 36.5 32 46 32C36.5 32 32 36.5 32 46C32 36.5 27.5 32 18 32C27.5 32 32 27.5 32 18Z" fill="url(#gr)"/></svg>`
    );

    const icon = (d, size, cls) =>
        s('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'currentColor', 'aria-hidden': 'true', ...(cls ? { class: cls } : {}) }, s('path', { d }));

    /* ───────────────────────── 状态 ───────────────────────── */

    const S = {
        data: null,
        view: null,
        user: null,
        emailTries: 0,
        lastFetchAt: 0,
        error: null,
        inflight: null,
        fetchGen: 0,
        manualGen: 0,
        manualBusy: false,

        anchor: null,
        areaContainer: null,
        ui: null,
        currentModel: 'Gemini',
        modelCheckAt: 0,

        mode: 'idle',
        gen: null,
        lastReply: null,
        liveTimer: 0,
        doneTimer: 0,
        doneClassTimer: 0,

        open: false,
        sticky: false,
        pinned: false,
        hovered: false,
        openTimer: 0,
        closeTimer: 0,
        closedAt: 0,
        syncedTimer: 0,

        num: {
            ses: { v: null, to: null, raf: 0 },
            wk: { v: null, to: null, raf: 0 },
        },

        themeObserver: null,
        bootObserver: null,
        areaObserver: null,
        areaObsTarget: null,
        resizeObs: null,
        resizeObsTarget: null,
        lastAnchorW: 0,

        areaTickTimer: 0,
        schedHandle: 0,
    };

    const stopCache = { el: null, at: 0 };

    /* ───────────────────────── 账号上下文 ───────────────────────── */

    function getCurrentUser() {
        const signOutLink = document.querySelector('a[href*="SignOutOptions"]');
        const href = signOutLink?.href || '';

        let index = '0';
        let match = location.pathname.match(/^\/u\/(\d+)/);

        if (!match) {
            const base = document.querySelector('base');
            match = (base?.getAttribute('href') || '').match(/\/u\/(\d+)\/?/);
        }
        if (!match) {
            const authuser = new URLSearchParams(location.search).get('authuser');
            if (authuser && /^\d+$/.test(authuser)) match = [null, authuser];
        }
        if (!match) match = href.match(/\/u\/(\d+)/);
        if (match) index = match[1];

        const pathPrefix = index === '0' && !match ? '' : `/u/${index}`;
        const usagePath = pathPrefix ? `${pathPrefix}/usage` : '/usage';

        const aria = signOutLink?.getAttribute('aria-label') ||
            document.querySelector('a[aria-label*="Google"][aria-label*="@"]')?.getAttribute('aria-label') || '';
        let email = '';
        let name = '';
        const emailMatch = aria.match(/\(([^)]+@[^)]+)\)/);
        if (emailMatch) email = emailMatch[1].trim();
        const nameMatch = aria.match(/Google (?:账号|Account)[：:]\s*([^\n(]+)/);
        if (nameMatch) name = nameMatch[1].trim();
        if (!email) {
            const footerInfo = document.querySelector('sidenav-mavatar-footer .mavatar-user-info, .mavatar-footer-left .mavatar-user-info');
            const fMatch = (footerInfo?.textContent || '').match(/([\w.+-]+@[\w-]+\.[\w.-]+)/);
            if (fMatch) email = fMatch[1].trim();
        }

        return { index, pathPrefix, usagePath, name, email };
    }

    function detectPlanBadge() {
        const parseBadge = (txt) => {
            const s = String(txt || '').replace(/\s+/g, ' ').trim();
            if (!s || s.length > 24) return null;
            return parseTier(s);
        };

        const scoped =
            document.querySelector('sidenav-mavatar-footer .mavatar-tier-label') ||
            document.querySelector('.mavatar-footer-left .mavatar-tier-label') ||
            document.querySelector('sidenav-mavatar [class*="tier-label"]');
        const scopedTier = parseBadge(scoped?.textContent);
        if (scopedTier) return scopedTier;

        const fallback = [...document.querySelectorAll('[class*="mavatar-tier-label"]')].find(
            (n) => !n.closest('[role="dialog"], .cdk-overlay-container'),
        );
        return parseBadge(fallback?.textContent);
    }

    /* ───────────────────────── 数据获取 ───────────────────────── */

    async function fetchUsage(force) {
        const currentUser = getCurrentUser();
        const userSwitched = !S.user || S.user.usagePath !== currentUser.usagePath;
        S.user = currentUser;

        if (userSwitched) {
            S.data = null;
            S.view = null;
            S.lastReply = null;
            S.lastFetchAt = 0;
            S.error = null;
            S.emailTries = 0;
            force = true;
            S.inflight = null;
            S.fetchGen++;
        }

        if (!force && S.data && Date.now() - S.lastFetchAt < CFG.minFetchGap) return S.data;
        if (S.inflight) return S.inflight;

        const myGen = S.fetchGen;
        const targetUrl = S.user?.usagePath || '/usage';

        S.inflight = (async () => {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), CFG.fetchTimeout);
            try {
                const res = await fetch(targetUrl, { credentials: 'include', cache: 'no-store', signal: ctrl.signal });
                if (myGen !== S.fetchGen) return S.data;
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const html = await res.text();
                if (myGen !== S.fetchGen) return S.data;

                const { items: arr, chunkLen, streamIds } = parseUsageChunks(html);
                if (!chunkLen) throw new Error(`No chunk found in ${targetUrl}`);
                if (!arr.length) throw new Error(`Failed to parse chunk JSON from ${targetUrl}`);
                if (myGen !== S.fetchGen) return S.data;

                let info = findUsageInfo(arr);

                if (info && !info.subscriptionTier) {
                    const tierHint = scanTier(arr);
                    const hasPools = Array.isArray(info.pools) && info.pools.length > 0;
                    if (tierHint && (tierHint !== 'FREE' || !hasPools)) info = { ...info, subscriptionTier: tierHint };
                }
                if (info) {
                    const flagTier = inferTierFromFlags(arr);
                    if (flagTier) info = { ...info, tierHint: flagTier };
                }

                if (!info) {
                    const list = Array.isArray(arr) ? arr : [];
                    const hasNullViewer = list.some((i) => i?.data && i.data.viewer === null);
                    const badge = detectPlanBadge();
                    const badgePaid = badge && badge !== 'FREE';

                    S.diag = {
                        at: new Date().toISOString(),
                        url: targetUrl,
                        pagePath: location.pathname,
                        status: res.status,
                        htmlLen: html.length,
                        chunkLen,
                        streamIds,
                        foundInfo: false,
                        viewerNull: hasNullViewer,
                        badge,
                        items: list.length,
                        keys: list.map((i) => Object.keys(i?.data?.viewer || {}).slice(0, 8)).slice(0, 3),
                    };

                    if (hasNullViewer && badgePaid) {
                        // 付费徽标却拿到匿名数据：多半是查错了账号，绝不能再假装 Free
                        throw new Error(`Account mismatch: ${targetUrl} viewer=null while badge is ${badge}`);
                    }
                    if (hasNullViewer) {
                        info = {
                            subscriptionTier: 'FREE',
                            isFree: true,
                            pools: [],
                            advancedSettings: null,
                            useOverageAiCredits: false,
                        };
                    } else {
                        throw new Error('getUsageInfo not present in response');
                    }
                }
                if (info) {
                    S.diag = {
                        at: new Date().toISOString(),
                        url: targetUrl,
                        pagePath: location.pathname,
                        status: res.status,
                        htmlLen: html.length,
                        chunkLen,
                        streamIds,
                        foundInfo: true,
                        viewerNull: false,
                        badge: detectPlanBadge(),
                        pools: Array.isArray(info.pools) ? info.pools.length : 0,
                        subscriptionTier: info.subscriptionTier ?? null,
                    };
                }
                S.data = info;
                S.lastFetchAt = Date.now();
                S.error = null;
            } catch (err) {
                if (myGen !== S.fetchGen) return S.data;
                S.error = err?.name === 'AbortError' ? 'Timeout' : String(err?.message || err);
                S.diag = { ...(S.diag || {}), at: new Date().toISOString(), error: S.error };
                console.warn('[Gemini Usage Tracker] fetchUsage error:', err, S.diag);
            } finally {
                clearTimeout(timer);
                if (myGen === S.fetchGen) S.inflight = null;
            }
            return S.data;
        })();

        return S.inflight;
    }

    function repairAndParseJson(text) {
        let cur = text;
        for (let attempt = 0; attempt < 8; attempt++) {
            try {
                return JSON.parse(cur);
            } catch (err) {
                const m = String(err?.message || '').match(/Expected ',' or '\]' after array element in JSON at position (\d+)/);
                if (!m) return null;
                const pos = Number(m[1]);
                if (!Number.isFinite(pos) || pos <= 0 || pos >= cur.length) return null;
                cur = `${cur.slice(0, pos)},${cur.slice(pos)}`;
            }
        }
        return null;
    }

    function extractBalancedObjects(text) {
        const out = [];
        let inStr = false;
        let escaped = false;
        let depth = 0;
        let start = -1;

        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (inStr) {
                if (escaped) escaped = false;
                else if (ch === '\\') escaped = true;
                else if (ch === '"') inStr = false;
                continue;
            }
            if (ch === '"') {
                inStr = true;
                continue;
            }
            if (ch === '{') {
                if (depth === 0) start = i;
                depth++;
            } else if (ch === '}') {
                if (depth > 0) {
                    depth--;
                    if (depth === 0 && start !== -1) {
                        const slice = text.slice(start, i + 1);
                        const parsed = repairAndParseJson(slice);
                        if (parsed && typeof parsed === 'object') out.push(parsed);
                        start = -1;
                    }
                }
            }
        }
        return out;
    }

    function extractObjectAroundKey(text, keyToken) {
        const out = [];
        let from = 0;
        while (from < text.length) {
            const idx = text.indexOf(keyToken, from);
            if (idx === -1) break;
            from = idx + keyToken.length;
            let open = -1;
            let depth = 0;
            for (let i = idx - 1; i >= 0; i--) {
                const ch = text[i];
                if (ch === '}') depth++;
                else if (ch === '{') {
                    if (depth === 0) { open = i; break; }
                    depth--;
                }
            }
            if (open === -1) continue;
            let inStr = false;
            let escaped = false;
            let d = 0;
            for (let i = open; i < text.length; i++) {
                const ch = text[i];
                if (inStr) {
                    if (escaped) escaped = false;
                    else if (ch === '\\') escaped = true;
                    else if (ch === '"') inStr = false;
                    continue;
                }
                if (ch === '"') { inStr = true; continue; }
                if (ch === '{') d++;
                else if (ch === '}') {
                    d--;
                    if (d === 0) {
                        const parsed = repairAndParseJson(text.slice(open, i + 1));
                        if (parsed && typeof parsed === 'object') out.push(parsed);
                        break;
                    }
                }
            }
        }
        return out;
    }

    function parseChunkStream(text, chunks) {
        const direct = repairAndParseJson(text);
        if (direct != null) return Array.isArray(direct) ? direct : [direct];

        const balanced = extractBalancedObjects(text);
        if (balanced.length) return balanced;

        const perChunk = [];
        for (const c of chunks) {
            const trimmed = c.replace(/^[\s,\[]+/, '').replace(/[\s,\]]+$/, '');
            if (!trimmed) continue;
            const p = repairAndParseJson(trimmed);
            if (p != null) {
                if (Array.isArray(p)) perChunk.push(...p);
                else perChunk.push(p);
            } else {
                perChunk.push(...extractBalancedObjects(c));
            }
        }
        if (perChunk.length) return perChunk;

        return [
            ...extractObjectAroundKey(text, '"pools"'),
            ...extractObjectAroundKey(text, '"subscriptionTier"'),
        ];
    }

    function parseUsageChunks(html) {
        const streams = new Map();
        let chunkLen = 0;

        for (const m of html.matchAll(/<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/gi)) {
            const content = (m[1] || '').trim();
            if (!content.startsWith('{') || !content.includes('"chunk"')) continue;
            try {
                const parsed = JSON.parse(content);
                for (const ev of parsed.events || []) {
                    if (ev.kind === 'chunk' && typeof ev.chunk === 'string') {
                        const sid = typeof ev.id === 'string' && ev.id ? ev.id : '__default__';
                        let list = streams.get(sid);
                        if (!list) {
                            list = [];
                            streams.set(sid, list);
                        }
                        list.push(ev.chunk);
                        chunkLen += ev.chunk.length;
                    }
                }
            } catch { /* 忽略非目标脚本 */ }
        }

        const streamIds = [...streams.keys()].sort((a, b) => {
            const au = /usage/i.test(a) ? 0 : 1;
            const bu = /usage/i.test(b) ? 0 : 1;
            return au - bu;
        });

        const items = [];
        for (const sid of streamIds) {
            const chunks = streams.get(sid);
            items.push(...parseChunkStream(chunks.join(''), chunks));
        }
        return { items, chunkLen, streamIds };
    }

    function predictRunOut(pct, elapsedMs, resetAt, windowMs) {
        if (pct < 3 || pct >= 100) return null;
        const minRatio = windowMs <= CFG.sessionWindowMs ? 0.05 : 0.02;
        if (elapsedMs < windowMs * minRatio) return null;
        const rate = pct / elapsedMs;
        if (rate <= 0) return null;
        const remainMs = (100 - pct) / rate;
        const resetRemain = resetAt - Date.now();
        if (remainMs >= resetRemain) return null;
        return remainMs;
    }

    function parseTier(rawTier) {
        const raw = String(rawTier || '').trim().toUpperCase();
        if (!raw) return null;
        if (/ULTRA_?LITE|TIER_?NEON|(?:^|_)NEON(?:_|$)/.test(raw)) return 'ULTRA_LITE';
        if (/TIER_?2|ULTRA/.test(raw)) return 'ULTRA';
        if (/TIER_?1|PRO/.test(raw)) return 'PRO';
        if (/(?:^|_)LITE(?:_|$)|PLUS/.test(raw)) return 'PLUS';
        if (/FREE|BASIC(?:_?USER)?|TIER_?0/.test(raw)) return 'FREE';
        return null;
    }

    function findUsageInfo(root) {
        const visited = new Set();
        const parentOf = new Map();

        const search = (node, mode) => {
            if (!node || typeof node !== 'object' || visited.has(node)) return null;
            visited.add(node);
            if (Array.isArray(node.pools)) {
                const ok = mode === 'metrics'
                    ? node.pools.some((p) => p && typeof p.percentageUsed === 'number')
                    : mode === 'nonempty'
                        ? node.pools.length > 0
                        : ('subscriptionTier' in node || 'advancedSettings' in node);
                if (ok) return node;
            }
            for (const val of Object.values(node)) {
                if (val && typeof val === 'object') parentOf.set(val, node);
                const found = search(val, mode);
                if (found) return found;
            }
            return null;
        };

        let found = null;
        for (const mode of ['metrics', 'nonempty', 'any']) {
            visited.clear();
            parentOf.clear();
            found = search(root, mode);
            if (found) break;
        }
        if (!found) return null;

        if (typeof found.subscriptionTier === 'string' && found.subscriptionTier) return found;
        for (let p = parentOf.get(found); p; p = parentOf.get(p)) {
            if (typeof p.subscriptionTier === 'string' && p.subscriptionTier) {
                return { ...found, subscriptionTier: p.subscriptionTier };
            }
        }
        return found;
    }

    function scanTier(root) {
        const visited = new Set();
        const KEY_RE = /^(?:subscription_?tier|user_?tier|tier|plan|plan_?name|subscription_?plan)$/i;
        let best = null;

        const walk = (node) => {
            if (!node || typeof node !== 'object' || visited.has(node)) return;
            visited.add(node);
            for (const [k, v] of Object.entries(node)) {
                if (typeof v === 'string' && v) {
                    if (KEY_RE.test(k)) {
                        const tier = parseTier(v);
                        if (tier && (tier !== 'FREE' || !best)) best = tier;
                    }
                } else if (v && typeof v === 'object') {
                    walk(v);
                }
            }
        };

        walk(root);
        return best;
    }

    function inferTierFromFlags(root) {
        const seen = new Set();
        let hit = null;

        const walk = (node) => {
            if (hit || !node || typeof node !== 'object' || seen.has(node)) return;
            seen.add(node);
            const attrs = node.accountAttributes;
            if (attrs) {
                const gates = node.featureGates || {};
                const isPro = Boolean(attrs.isTier1ConsumerAccount);
                const isUltra = Boolean(attrs.isTier2ConsumerAccount);
                const isNeon = Boolean(attrs.isTierNeonConsumerAccount);
                if (!isPro && !isUltra && !isNeon && (gates.canSeeHeliumToTier1Upsell || gates.canSeeTierHeliumLogo)) {
                    hit = 'PLUS';
                }
            }
            for (const v of Object.values(node)) {
                if (v && typeof v === 'object') walk(v);
            }
        };

        walk(root);
        return hit;
    }

    function compute(data, planHint = detectPlanBadge()) {
        if (!data) return null;
        const pools = Array.isArray(data.pools) ? data.pools : [];
        const parsedTier = parseTier(data.subscriptionTier);
        // 侧栏徽标显示付费档时，绝不允许再渲染成 Free —— 那说明取数失败或账号没对齐
        const planIsPaid = planHint === 'PLUS' || planHint === 'PRO' || planHint === 'ULTRA' || planHint === 'ULTRA_LITE';
        // 只要拿到了配额池数据，就一定不是免费账号（免费账号的 pools 始终为空）
        const isFreeAccount = !planIsPaid && pools.length === 0 && (Boolean(data.isFree) || parsedTier === 'FREE' || planHint === 'FREE');

        if (isFreeAccount) {
            return {
                tier: 'FREE',
                isFree: true,
                session: { pct: 0, level: 'ok', isFree: true },
                weekly: { pct: 0, level: 'ok', isFree: true },
            };
        }

        let tier = planHint;
        if (!tier) {
            tier = parsedTier === 'PRO' && data.tierHint === 'PLUS' ? 'PLUS' : parsedTier || data.tierHint || null;
        }
        if (pools.length > 0 && tier === 'FREE' && !/^TIER_?0$/i.test(String(data.subscriptionTier || ''))) tier = null;

        const pool = (type, windowMs) => {
            const p = pools.find((x) => x?.poolType === type);
            if (!p) return null;

            const pct = clamp((Number(p.percentageUsed) || 0) * 100);
            const resetAt = Date.parse(p.gxu?.windowRefreshesAt || '');
            const hasReset = Number.isFinite(resetAt);

            let elapsed = null;
            let runOutMs = null;
            if (hasReset) {
                const elapsedMs = Math.max(0, Date.now() - (resetAt - windowMs));
                elapsed = clamp(elapsedMs / windowMs, 0, 1);
                runOutMs = predictRunOut(pct, elapsedMs, resetAt, windowMs);
            }
            return { pct, level: levelOf(pct), resetAt: hasReset ? resetAt : null, elapsed, runOutMs };
        };

        return {
            tier,
            session: pool('GXU_FIVE_HOURLY', CFG.sessionWindowMs),
            weekly: pool('GXU_WEEKLY', CFG.weeklyWindowMs),
        };
    }

    /* ───────────────────────── 样式 ───────────────────────── */

    function injectStyle() {
        if (document.getElementById(SID)) return;
        const style = document.createElement('style');
        style.id = SID;
        style.textContent = `
#gut, #gut * { box-sizing: border-box; }
#gut {
    --gut-text: var(--gem-sys-color--on-surface, var(--gem-sys-color-on-surface, #1f1f1f));
    --gut-text-2: var(--gem-sys-color--on-surface-variant, var(--gem-sys-color-on-surface-variant, #444746));
    --gut-text-3: var(--gem-sys-color--outline, var(--gem-sys-color-outline, #747775));
    --gut-panel-bg: var(--gem-sys-color--surface-container-lowest, var(--gem-sys-color-surface-container-lowest, #ffffff));
    --gut-surface: var(--gem-sys-color--surface-container, var(--gem-sys-color-surface-container, #f0f4f9));
    --gut-surface-high: var(--gem-sys-color--surface-container-low, var(--gem-sys-color-surface-container-low, #f8fafd));
    --gut-track: rgba(31, 31, 31, 0.085);
    --gut-state: rgba(31, 31, 31, 0.055);
    --gut-state-press: rgba(31, 31, 31, 0.105);
    --gut-border: rgba(15, 23, 42, 0.09);
    --gut-card-border: rgba(15, 23, 42, 0.065);
    --gut-card-border-hover: rgba(15, 23, 42, 0.12);
    --gut-shadow: 0 12px 34px -6px rgba(15, 23, 42, 0.14), 0 4px 12px -2px rgba(15, 23, 42, 0.06);
    --gut-primary: var(--gem-sys-color--primary, var(--gem-sys-color-primary, #0b57d0));
    --gut-primary-end: #4285f4;
    --gut-primary-bg: var(--gem-sys-color--primary-container, var(--gem-sys-color-primary-container, #d3e3fd));
    --gut-primary-on-bg: var(--gem-sys-color--on-primary-container, var(--gem-sys-color-on-primary-container, #0842a0));
    --gut-ok-dot: #188038;
    --gut-warn: #e37400;   --gut-warn-end: #f9ab00;   --gut-warn-t: #b06000;   --gut-warn-bg: rgba(249, 171, 0, 0.14);
    --gut-danger: #d93025; --gut-danger-end: #ea4335; --gut-danger-t: #b3261e; --gut-danger-bg: rgba(217, 48, 37, 0.12);

    --gut-card: #f6f8fc;
    --gut-card: color-mix(in srgb, var(--gut-primary) 3.5%, var(--gut-surface-high));
    --gut-strip-bg: var(--lumi-sys-color--surface, var(--gem-sys-color--surface, #faf9f9));
    --gut-strip-sub: #5f6368;

    width: 100%;
    max-width: var(--gut-w, ${CFG.maxWidth}px);
    margin: 6px auto 2px;
    padding: 0;
    position: relative;
    z-index: 50;
    text-align: left;
    font-family: 'Google Sans Flex', 'Google Sans Text', 'Google Sans', 'Segoe UI', Roboto, 'Microsoft YaHei', sans-serif;
    font-variant-numeric: tabular-nums;
    text-rendering: optimizeLegibility;
    -webkit-font-smoothing: antialiased;
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transform: translateY(4px);
    transition: opacity 0.25s cubic-bezier(0.2, 0, 0, 1), transform 0.25s cubic-bezier(0.2, 0, 0, 1), visibility 0s linear 0.25s;
}
#gut.is-ready {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: none;
    transition: opacity 0.25s cubic-bezier(0.05, 0.7, 0.1, 1), transform 0.25s cubic-bezier(0.05, 0.7, 0.1, 1), visibility 0s;
}
#gut.is-open {
    z-index: 1000 !important;
}
#gut[data-theme="dark"] {
    --gut-text: var(--gem-sys-color--on-surface, var(--gem-sys-color-on-surface, #e3e3e3));
    --gut-text-2: var(--gem-sys-color--on-surface-variant, var(--gem-sys-color-on-surface-variant, #c4c7c5));
    --gut-text-3: var(--gem-sys-color--outline, var(--gem-sys-color-outline, #8e918f));
    --gut-surface: var(--gem-sys-color--surface-container, var(--gem-sys-color-surface-container, #1e1f20));
    --gut-surface-high: var(--gem-sys-color--surface-container-high, var(--gem-sys-color-surface-container-high, #282a2c));
    --gut-panel-bg: #232528;
    --gut-panel-bg: color-mix(in srgb, var(--gut-surface) 45%, var(--gut-surface-high));
    --gut-track: rgba(255, 255, 255, 0.10);
    --gut-state: rgba(255, 255, 255, 0.065);
    --gut-state-press: rgba(255, 255, 255, 0.12);
    --gut-border: rgba(255, 255, 255, 0.10);
    --gut-card-border: rgba(255, 255, 255, 0.07);
    --gut-card-border-hover: rgba(255, 255, 255, 0.13);
    --gut-shadow: 0 16px 42px rgba(0, 0, 0, 0.60), 0 4px 12px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.06);
    --gut-primary: var(--gem-sys-color--primary, var(--gem-sys-color-primary, #a8c7fa));
    --gut-primary-end: #8ab4f8;
    --gut-primary-bg: var(--gem-sys-color--primary-container, var(--gem-sys-color-primary-container, #1f3760));
    --gut-primary-on-bg: var(--gem-sys-color--on-primary-container, var(--gem-sys-color-on-primary-container, #d3e3fd));
    --gut-ok-dot: #81c995;
    --gut-warn: #fbbc04;   --gut-warn-end: #fde293;   --gut-warn-t: #fdd663;   --gut-warn-bg: rgba(253, 214, 99, 0.14);
    --gut-danger: #ea4335; --gut-danger-end: #f6aea9; --gut-danger-t: #f28b82; --gut-danger-bg: rgba(242, 139, 130, 0.15);
    --gut-card: #2b2d31;
    --gut-card: color-mix(in srgb, var(--gut-primary) 5%, var(--gut-surface-high));
    --gut-strip-bg: var(--lumi-sys-color--surface, var(--gem-sys-color--surface, #131314));
    --gut-strip-sub: #a8acab;
}

#gut [data-level="ok"]     { --lv: var(--gut-primary); --lv-end: var(--gut-primary-end); --lv-t: var(--gut-text);     --lv-bg: transparent; }
#gut [data-level="warn"]   { --lv: var(--gut-warn);    --lv-end: var(--gut-warn-end);    --lv-t: var(--gut-warn-t);   --lv-bg: var(--gut-warn-bg); }
#gut [data-level="danger"] { --lv: var(--gut-danger);  --lv-end: var(--gut-danger-end);  --lv-t: var(--gut-danger-t); --lv-bg: var(--gut-danger-bg); }

#gut button { appearance: none; background: transparent; border: 0; padding: 0; font: inherit; color: inherit; cursor: pointer; }
#gut svg { display: block; flex-shrink: 0; }
#gut [hidden] { display: none !important; }
#gut button:focus-visible, #gut a:focus-visible, #gut .gut-strip:focus-visible {
    outline: 2px solid var(--gut-primary);
    outline-offset: 2px;
}

#gut .gut-sr-only {
    position: absolute; width: 1px; height: 1px;
    padding: 0; margin: -1px; overflow: hidden;
    clip: rect(0,0,0,0); white-space: nowrap; border: 0;
}

/* ── 常驻条 ── */
#gut .gut-strip {
    position: relative;
    isolation: isolate;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 7px 17px 8px;
    margin: 0;
    border-radius: 14px;
    background-color: transparent;
    cursor: pointer;
    user-select: none;
    outline: none;
    -webkit-tap-highlight-color: transparent;
    transition: background-color 0.2s cubic-bezier(0.2, 0, 0, 1);
}
/* 无边界柔雾托底：保留原生渐隐与输入框阴影，仅在文字与进度条区域羽化柔化底层正文 */
#gut .gut-strip::before {
    content: '';
    position: absolute;
    inset: -2px -14px -6px;
    z-index: -1;
    pointer-events: none;
    background-color: color-mix(in srgb, var(--gut-strip-bg) 76%, transparent);
    -webkit-backdrop-filter: blur(6px);
    backdrop-filter: blur(6px);
    -webkit-mask-image:
        linear-gradient(to bottom, transparent 0%, #000 26%, #000 76%, transparent 100%),
        linear-gradient(to right, transparent 0%, #000 6%, #000 94%, transparent 100%);
    -webkit-mask-composite: source-in;
    mask-image:
        linear-gradient(to bottom, transparent 0%, #000 26%, #000 76%, transparent 100%),
        linear-gradient(to right, transparent 0%, #000 6%, #000 94%, transparent 100%);
    mask-composite: intersect;
}
#gut:not(.is-open) .gut-strip:hover { background-color: var(--gut-state); }
#gut:not(.is-open) .gut-strip:active { background-color: var(--gut-state-press); }
#gut.is-open .gut-strip { background-color: transparent; }

.input-area-container.is-zero-state #gut .gut-strip::before,
body.zero-state-theme #gut .gut-strip::before { display: none; }

/* 整数像素 scaleY(0.75 -> 1) 避免 3px/4px 切换导致的布局抖动与亚像素模糊 */
#gut .gut-bar {
    order: 2;
    height: 4px;
    margin: 0;
    border-radius: 999px;
    background: rgba(31, 31, 31, 0.12);
    box-shadow: 0 0 8px 2px color-mix(in srgb, var(--gut-strip-bg) 70%, transparent);
    overflow: hidden;
    position: relative;
    transform: scaleY(0.75);
    transform-origin: center;
    transition: transform 0.2s cubic-bezier(0.2, 0, 0, 1), background-color 0.2s ease, box-shadow 0.3s ease;
}
#gut[data-theme="dark"] .gut-bar { background: rgba(255, 255, 255, 0.15); }
.input-area-container.is-zero-state #gut:not(.is-generating) .gut-bar,
body.zero-state-theme #gut:not(.is-generating) .gut-bar { box-shadow: none; }
#gut .gut-strip:hover .gut-bar,
#gut.is-open .gut-bar,
#gut.is-generating .gut-bar {
    transform: scaleY(1);
}
#gut.is-generating .gut-bar {
    box-shadow: 0 0 10px rgba(155, 114, 203, 0.35);
}

#gut .gut-fill {
    height: 100%;
    width: 0;
    border-radius: 999px;
    position: relative;
    overflow: hidden;
    background: linear-gradient(90deg, var(--lv, var(--gut-primary)), var(--lv-end, var(--gut-primary)));
    transition: width 0.55s cubic-bezier(0.2, 0, 0, 1), min-width 0.3s ease, opacity 0.25s ease, background-color 0.3s ease;
}

#gut:not(.is-generating):not(.is-loading) .gut-fill[data-level="danger"] {
    animation: gut-danger-pulse 2.2s ease-in-out infinite;
}
@keyframes gut-danger-pulse {
    0%, 100% { opacity: 1; }
    50%      { opacity: 0.66; }
}

#gut.is-generating .gut-fill {
    width: 100% !important;
    min-width: 0 !important;
    opacity: 1 !important;
    background: transparent;
}
#gut.is-generating .gut-fill::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 200%;
    background: linear-gradient(90deg, #4285f4 0%, #9b72cb 17.5%, #d96570 34%, #4285f4 50%, #9b72cb 67.5%, #d96570 84%, #4285f4 100%);
    will-change: transform;
    animation: gut-flow 1.6s linear infinite, gut-fade-in 0.35s cubic-bezier(0.23, 1, 0.32, 1);
}
@keyframes gut-fade-in {
    from { opacity: 0; }
}
@keyframes gut-flow {
    from { transform: translateX(0); }
    to   { transform: translateX(-50%); }
}

#gut.is-done .gut-fill {
    animation: gut-done-flash 0.7s cubic-bezier(0.2, 0, 0, 1);
}
@keyframes gut-done-flash {
    0%   { filter: brightness(1); }
    40%  { filter: brightness(1.45); }
    100% { filter: brightness(1); }
}

#gut.is-loading:not(.is-generating) .gut-fill,
#gut.is-loading .gut-row-fill {
    width: 100% !important;
    min-width: 0 !important;
    opacity: 0.45 !important;
    background: transparent;
}
#gut.is-loading:not(.is-generating) .gut-fill::after,
#gut.is-loading .gut-row-fill::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 200%;
    background: linear-gradient(90deg, var(--gut-track) 0%, var(--gut-text-3) 25%, var(--gut-track) 50%, var(--gut-text-3) 75%, var(--gut-track) 100%);
    will-change: transform;
    animation: gut-flow 1.5s linear infinite;
}

#gut .gut-meta {
    order: 1;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    font-size: 12px;
    line-height: 16px;
    letter-spacing: 0.1px;
    color: var(--gut-strip-sub);
    text-shadow: 0 0 6px var(--gut-strip-bg), 0 0 12px var(--gut-strip-bg);
    white-space: nowrap;
}
.input-area-container.is-zero-state #gut .gut-meta,
body.zero-state-theme #gut .gut-meta { text-shadow: none; }
#gut .gut-meta-left { display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1; }
#gut .gut-meta-right { display: flex; align-items: center; gap: 5px; flex-shrink: 0; max-width: 45%; }

#gut .gut-dot {
    width: 3px; height: 3px; border-radius: 50%;
    background: currentColor; opacity: 0.6; flex-shrink: 0;
}

#gut .gut-live-dot {
    display: none;
    width: 6px; height: 6px; border-radius: 50%;
    background: linear-gradient(135deg, #4285f4, #d96570);
    flex-shrink: 0;
    animation: gut-live-ring 1.3s ease-in-out infinite;
}
#gut.is-generating .gut-live-dot { display: inline-block; }
@keyframes gut-live-ring {
    0%, 100% { transform: scale(0.9); box-shadow: 0 0 0 0 rgba(155, 114, 203, 0.5); }
    50%      { transform: scale(1.1); box-shadow: 0 0 0 4px rgba(155, 114, 203, 0); }
}
@keyframes gut-pulse {
    0%, 100% { transform: scale(0.85); opacity: 0.65; }
    50%      { transform: scale(1.15); opacity: 1; }
}

#gut .gut-main {
    color: var(--gut-text-2);
    font-weight: 500;
    flex-shrink: 0;
    transition: color 0.15s ease;
}
#gut .gut-strip:hover .gut-main, #gut.is-open .gut-main, #gut.is-generating .gut-main { color: var(--gut-text); }

#gut .gut-main[data-level="warn"]   { color: var(--gut-warn-t); }
#gut .gut-main[data-level="danger"] { color: var(--gut-danger-t); font-weight: 600; }

#gut .gut-sub { overflow: hidden; text-overflow: ellipsis; min-width: 0; flex-shrink: 1; }
#gut .gut-sub[data-tone="error"] { color: var(--gut-danger-t); font-weight: 500; }
#gut .gut-sub[data-tone="delta"] { color: var(--gut-primary); font-weight: 500; }

#gut .gut-plan {
    color: var(--gut-text-2);
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
    transition: color 0.15s ease;
}
#gut .gut-strip:hover .gut-plan, #gut.is-open .gut-plan { color: var(--gut-text); }
#gut .gut-plan[data-level="warn"]   { color: var(--gut-warn-t); font-weight: 500; }
#gut .gut-plan[data-level="danger"] { color: var(--gut-danger-t); font-weight: 600; }

#gut .gut-chevron {
    color: var(--gut-strip-sub);
    opacity: 0.85;
    transition: transform 0.24s cubic-bezier(0.2, 0, 0, 1), opacity 0.15s ease, color 0.15s ease;
}
#gut .gut-strip:hover .gut-chevron { opacity: 1; color: var(--gut-text-2); }
#gut.is-open .gut-chevron { transform: rotate(180deg); opacity: 1; color: var(--gut-text); }
#gut.is-pinned .gut-chevron { color: var(--gut-primary); }

/* ── 悬浮面板：紧贴常驻条上方完全遮住输入框底边圆角，同时保持弹性浮出动效 ── */
#gut .gut-panel {
    position: absolute;
    left: 0; right: 0; width: auto;
    bottom: 100%;
    overflow: visible;
    padding: 15px 16px 13px;
    display: flex;
    flex-direction: column;
    gap: 13px;
    background: var(--gut-panel-bg);
    border: 1px solid var(--gut-border);
    border-radius: 20px;
    box-shadow: var(--gut-shadow);
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transform-origin: bottom center;
    transform: translateY(6px) scale(0.985);
    transition: opacity 0.16s cubic-bezier(0.2, 0, 0, 1), transform 0.22s cubic-bezier(0.2, 0, 0, 1), visibility 0s linear 0.22s;
    z-index: 1001;
}
#gut.is-open .gut-panel {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translateY(0) scale(1);
    transition: opacity 0.18s cubic-bezier(0.05, 0.7, 0.1, 1), transform 0.24s cubic-bezier(0.05, 0.7, 0.1, 1), visibility 0s;
}
#gut:not(.is-open) .gut-panel, #gut:not(.is-open) .gut-panel * {
    pointer-events: none !important;
}
#gut .gut-panel::after {
    content: '';
    position: absolute;
    left: 0; right: 0; top: 100%;
    height: 16px;
}

#gut .gut-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin: 0;
}
#gut .gut-head-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    flex: 1;
}
#gut .gut-head-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px; height: 32px;
    border-radius: 10px;
    background: rgba(66, 133, 244, 0.08);
    background: linear-gradient(135deg, rgba(66, 133, 244, 0.10), rgba(155, 114, 203, 0.10));
    flex-shrink: 0;
}
#gut[data-theme="dark"] .gut-head-icon {
    background: linear-gradient(135deg, rgba(168, 199, 250, 0.12), rgba(155, 114, 203, 0.14));
}
#gut .gut-gemini-logo { width: 20px; height: 20px; display: block; object-fit: contain; }
#gut .gut-sparkle-fallback { color: var(--gut-primary); }
#gut .gut-head-text { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; min-width: 0; }
#gut .gut-head-line { display: flex; align-items: center; gap: 7px; min-width: 0; }
#gut .gut-title { font-size: 14.5px; line-height: 19px; font-weight: 600; letter-spacing: -0.15px; color: var(--gut-text); flex-shrink: 0; }

#gut .gut-tier {
    display: inline-flex;
    align-items: center;
    height: 19px;
    padding: 0 8px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: 0.25px;
    flex-shrink: 0;
    background: var(--gut-state);
    border: 1px solid var(--gut-card-border);
    color: var(--gut-text-2);
}
#gut .gut-tier[data-tier="PLUS"] {
    background: rgba(0, 123, 131, 0.10);
    border-color: rgba(0, 123, 131, 0.20);
    color: #007b83;
}
#gut[data-theme="dark"] .gut-tier[data-tier="PLUS"] {
    background: rgba(120, 217, 236, 0.14);
    border-color: rgba(120, 217, 236, 0.22);
    color: #78d9ec;
}
#gut .gut-tier[data-tier="PRO"] {
    background: var(--gut-primary-bg);
    border-color: rgba(11, 87, 208, 0.14);
    color: var(--gut-primary-on-bg);
}
#gut[data-theme="dark"] .gut-tier[data-tier="PRO"] {
    border-color: rgba(138, 180, 248, 0.22);
}
#gut .gut-tier[data-tier="ULTRA"],
#gut .gut-tier[data-tier="ULTRA_LITE"] {
    background: linear-gradient(135deg, rgba(66, 133, 244, 0.12), rgba(155, 114, 203, 0.16), rgba(217, 101, 112, 0.12));
    border-color: rgba(155, 114, 203, 0.25);
    color: #6b4aa8;
}
#gut[data-theme="dark"] .gut-tier[data-tier="ULTRA"],
#gut[data-theme="dark"] .gut-tier[data-tier="ULTRA_LITE"] {
    background: linear-gradient(135deg, rgba(138, 180, 248, 0.16), rgba(155, 114, 203, 0.24), rgba(242, 139, 130, 0.14));
    border-color: rgba(203, 182, 240, 0.26);
    color: #d7c7f7;
}

#gut .gut-account {
    max-width: 100%;
    font-size: 11.5px;
    line-height: 14px;
    color: var(--gut-text-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

#gut .gut-head-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; margin-right: -5px; }

#gut .gut-icon-btn {
    width: 30px; height: 30px; border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--gut-text-2);
    transition: background-color 0.15s ease, color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
}
#gut .gut-icon-btn:hover { background: var(--gut-state); color: var(--gut-text); }
#gut .gut-icon-btn:active { background: var(--gut-state-press); transform: scale(0.93); }

#gut .gut-pin svg { transform: rotate(35deg); transition: transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1); }
#gut .gut-pin[aria-pressed="true"] {
    background: var(--gut-primary-bg);
    color: var(--gut-primary-on-bg);
    box-shadow: inset 0 0 0 1px rgba(11, 87, 208, 0.15);
}
#gut[data-theme="dark"] .gut-pin[aria-pressed="true"] {
    box-shadow: inset 0 0 0 1px rgba(138, 180, 248, 0.24);
}
#gut .gut-pin[aria-pressed="true"] svg { transform: rotate(0deg); }

#gut .gut-refresh[aria-busy="true"] { opacity: 0.8; }
#gut .gut-refresh[aria-busy="true"] svg { animation: gut-spin 0.75s cubic-bezier(0.4, 0, 0.2, 1) infinite; }
@keyframes gut-spin { to { transform: rotate(360deg); } }

/* ── 用量卡片：双列紧凑网格 + 精致边框与层级 ── */
#gut .gut-rows {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    max-height: max(120px, calc(100dvh - 220px));
    overflow-y: auto;
    scrollbar-width: none;
}
#gut .gut-rows::-webkit-scrollbar {
    display: none;
}
#gut .gut-row {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 13px 14px 12px;
    border-radius: 15px;
    background: var(--gut-card);
    border: 1px solid var(--gut-card-border);
    transition: border-color 0.25s ease, background-color 0.25s ease;
}
#gut .gut-row:hover {
    border-color: var(--gut-card-border-hover);
}
#gut .gut-row:only-child {
    grid-column: 1 / -1;
}
#gut .gut-row[data-level="warn"] {
    background: color-mix(in srgb, var(--gut-warn) 4%, var(--gut-card));
    border-color: color-mix(in srgb, var(--gut-warn) 26%, var(--gut-card-border));
}
#gut .gut-row[data-level="danger"] {
    background: color-mix(in srgb, var(--gut-danger) 5%, var(--gut-card));
    border-color: color-mix(in srgb, var(--gut-danger) 30%, var(--gut-card-border));
}
#gut .gut-row[data-reset="soon"] {
    border-color: var(--gut-warn);
}
@supports (border-color: color-mix(in srgb, orange 55%, transparent)) {
    #gut .gut-row[data-reset="soon"] {
        border-color: color-mix(in srgb, var(--gut-warn) 58%, transparent);
    }
}

#gut .gut-row-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
}
#gut .gut-row-title-wrap {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    min-width: 0;
}
#gut .gut-row-title {
    font-size: 13px;
    font-weight: 600;
    line-height: 17px;
    color: var(--gut-text);
}
#gut .gut-row-sub-wrap {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0 5px;
    font-size: 11px;
    line-height: 14px;
    color: var(--gut-text-3);
}
#gut .gut-row-win { font-weight: 400; }
#gut .gut-row-elapsed {
    font-weight: 400;
    opacity: 0.9;
    transition: color 0.2s ease;
}
#gut .gut-row[data-pace="fast"] .gut-row-elapsed {
    color: var(--gut-warn-t);
    font-weight: 500;
    opacity: 1;
}

#gut .gut-row-pct {
    display: inline-flex;
    align-items: baseline;
    gap: 1px;
    padding: 2px 8px;
    margin: -2px -8px -2px 0;
    border-radius: 8px;
    background: var(--lv-bg, transparent);
    color: var(--lv-t, var(--gut-text));
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
    transition: color 0.3s, background-color 0.3s;
}
#gut .gut-row-pct-num {
    font-size: 22px;
    line-height: 24px;
    font-weight: 600;
    letter-spacing: -0.5px;
}
#gut .gut-row[data-free="1"] .gut-row-pct-num {
    font-size: 15px;
    line-height: 20px;
    font-weight: 600;
    letter-spacing: 0;
    color: var(--gut-primary);
}
#gut .gut-row-pct-unit {
    font-size: 12px;
    line-height: 14px;
    font-weight: 500;
    opacity: 0.65;
}

#gut .gut-row-track {
    position: relative;
    height: 8px;
    border-radius: 999px;
    background: var(--gut-track);
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.05);
}
#gut[data-theme="dark"] .gut-row-track {
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.24);
}
#gut .gut-row-fill {
    height: 100%;
    width: 0;
    max-width: 100%;
    border-radius: 999px;
    position: relative;
    overflow: hidden;
    background: linear-gradient(90deg, var(--lv, var(--gut-primary)), var(--lv-end, var(--gut-primary)));
    transition: width 0.55s cubic-bezier(0.2, 0, 0, 1), min-width 0.3s ease, opacity 0.25s ease, background-color 0.3s;
}
#gut .gut-row-tick {
    position: absolute;
    top: -3px; bottom: -3px;
    width: 2.5px;
    border-radius: 999px;
    background: var(--gut-text-2);
    box-shadow: 0 0 0 2px var(--gut-card);
    opacity: 0.75;
    transform: translateX(-1.25px);
    transition: left 0.55s cubic-bezier(0.2, 0, 0, 1), width 0.15s ease, opacity 0.15s ease, background-color 0.2s ease;
}
#gut .gut-row[data-pace="fast"] .gut-row-tick {
    background: var(--gut-warn);
    opacity: 1;
}
#gut .gut-row-tick::after {
    content: '';
    position: absolute;
    top: -4px; bottom: -4px;
    left: -6px; right: -6px;
}
#gut .gut-row-tick:hover {
    width: 3.5px;
    transform: translateX(-1.75px);
    opacity: 1;
}

#gut .gut-row-foot {
    display: flex;
    flex-direction: column;
    gap: 7px;
    font-size: 11.5px;
    line-height: 16px;
    color: var(--gut-text-3);
}
#gut .gut-row-reset {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    min-height: 16px;
}
#gut .gut-row-reset span:first-child {
    color: var(--gut-text-2);
    font-weight: 500;
}
#gut .gut-row[data-reset="soon"] .gut-row-reset span:first-child {
    color: var(--gut-warn-t);
}

#gut .gut-row-hint {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    align-self: flex-start;
    padding: 4px 9px;
    border-radius: 8px;
    font-size: 11px;
    line-height: 15px;
    font-weight: 500;
    background: var(--gut-warn-bg);
    border: 1px solid rgba(227, 116, 0, 0.18);
    color: var(--gut-warn-t);
}
#gut .gut-row-hint[data-tone="danger"] {
    background: var(--gut-danger-bg);
    border-color: rgba(217, 48, 37, 0.22);
    color: var(--gut-danger-t);
}

/* ── 面板底部 ── */
#gut .gut-foot {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    margin-top: -2px;
    padding-top: 11px;
    border-top: 1px solid var(--gut-card-border);
    font-size: 12px;
    line-height: 16px;
    color: var(--gut-text-3);
}
#gut .gut-foot-left { display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1; }

#gut .gut-status, #gut .gut-link {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 10px;
    border-radius: 999px;
    white-space: nowrap;
    text-decoration: none;
    transition: background-color 0.15s ease, color 0.15s ease, transform 0.12s ease;
}
#gut .gut-status {
    margin-left: -10px;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
}
#gut .gut-status:hover { background: var(--gut-state); color: var(--gut-text); }
#gut .gut-status:active, #gut .gut-link:active { transform: scale(0.97); }

#gut .gut-status-dot {
    width: 6px; height: 6px; border-radius: 50%;
    background: var(--gut-ok-dot);
    flex-shrink: 0;
    transition: background-color 0.2s ease;
}
#gut.is-loading .gut-status-dot {
    background: var(--gut-primary);
    animation: gut-pulse 1.2s ease-in-out infinite;
}
#gut .gut-status[data-error="1"] { color: var(--gut-danger-t); }
#gut .gut-status[data-error="1"] .gut-status-dot { background: var(--gut-danger); animation: none; }
#gut .gut-status[data-synced="1"] .gut-status-dot { animation: gut-synced 0.7s cubic-bezier(0.23, 1, 0.32, 1); }
@keyframes gut-synced {
    0%   { box-shadow: 0 0 0 0 color-mix(in srgb, var(--gut-ok-dot) 55%, transparent); transform: scale(1.35); }
    100% { box-shadow: 0 0 0 7px color-mix(in srgb, var(--gut-ok-dot) 0%, transparent); transform: scale(1); }
}

#gut .gut-last-reply {
    display: inline-flex;
    align-items: center;
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 500;
    background: var(--gut-primary-bg);
    color: var(--gut-primary-on-bg);
    white-space: nowrap;
    flex-shrink: 0;
}

#gut .gut-link {
    margin-right: 0;
    color: var(--gut-primary);
    background: rgba(11, 87, 208, 0.06);
    background: color-mix(in srgb, var(--gut-primary) 8%, transparent);
    font-weight: 500;
    flex-shrink: 0;
}
#gut .gut-link svg {
    transition: transform 0.18s cubic-bezier(0.23, 1, 0.32, 1);
}
#gut .gut-link:hover {
    background: var(--gut-primary-bg);
    color: var(--gut-primary-on-bg);
}
@media (hover: hover) and (pointer: fine) {
    #gut .gut-link:hover svg { transform: translate(1.5px, -1.5px); }
}

@media (max-width: 580px) {
    #gut .gut-rows { grid-template-columns: 1fr; }
}
@media (max-width: 520px) {
    #gut .gut-strip { padding: 7px 15px 8px; }
    #gut .gut-panel { left: 0; right: 0; padding: 14px 14px 12px; border-radius: 18px; }
}
@media (max-width: 460px) {
    #gut .gut-sub, #gut .gut-sub-dot { display: none !important; }
    #gut .gut-meta-right { max-width: 52%; }
}
@media (max-width: 360px) {
    #gut .gut-account, #gut .gut-last-reply { display: none !important; }
}
@media (prefers-reduced-motion: reduce) {
    #gut *, #gut *::before, #gut *::after { transition-duration: 0.001s !important; }
    #gut.is-generating .gut-fill::after,
    #gut.is-generating .gut-live-dot,
    #gut.is-loading .gut-fill::after,
    #gut.is-loading .gut-row-fill::after,
    #gut.is-loading .gut-status-dot,
    #gut:not(.is-generating):not(.is-loading) .gut-fill[data-level="danger"],
    #gut .gut-status[data-synced="1"] .gut-status-dot,
    #gut.is-done .gut-fill { animation: none !important; }
}
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    /* ───────────────────────── UI 构建 ───────────────────────── */

    const TIER_LABEL = { PLUS: 'Plus', PRO: 'Pro', ULTRA: 'Ultra', ULTRA_LITE: 'Ultra Lite', FREE: 'Free' };

    function buildRow(titleKey, winKey) {
        const r = {};
        r.pctNum = h('span', { class: 'gut-row-pct-num', text: '--' });
        r.pctUnit = h('span', { class: 'gut-row-pct-unit', text: '%', hidden: true });
        r.pct = h('div', { class: 'gut-row-pct' }, r.pctNum, r.pctUnit);

        r.root = h('div', { class: 'gut-row', 'data-level': 'ok' },
            h('div', { class: 'gut-row-head' },
                h('div', { class: 'gut-row-title-wrap' },
                    h('span', { class: 'gut-row-title', text: t(titleKey) }),
                    h('div', { class: 'gut-row-sub-wrap' },
                        h('span', { class: 'gut-row-win', text: t(winKey) }),
                        (r.elapsed = h('span', { class: 'gut-row-elapsed', hidden: true })))),
                r.pct),
            h('div', { class: 'gut-row-track', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0', 'aria-label': t(titleKey) },
                (r.fill = h('div', { class: 'gut-row-fill' })),
                (r.tick = h('div', { class: 'gut-row-tick' }))),
            h('div', { class: 'gut-row-foot' },
                h('div', { class: 'gut-row-reset' },
                    (r.resetLeft = h('span')),
                    (r.resetRight = h('span'))),
                (r.hint = h('div', { class: 'gut-row-hint', hidden: true },
                    icon(ICON.warn, 13),
                    (r.hintText = h('span'))))));
        r.track = r.root.querySelector('.gut-row-track');
        r.tick.style.display = 'none';
        r.num = { v: null, to: null, raf: 0 };
        return r;
    }

    function buildUI() {
        const u = {};

        u.bar = h('div', {
            class: 'gut-bar',
            role: 'progressbar',
            'aria-valuemin': '0',
            'aria-valuemax': '100',
            'aria-valuenow': '0',
            'aria-label': t('s5h'),
        }, (u.fill = h('div', { class: 'gut-fill', 'data-level': 'ok' })));

        u.strip = h('div', {
            class: 'gut-strip',
            role: 'button',
            tabindex: '0',
            'aria-haspopup': 'dialog',
            'aria-expanded': 'false',
            'aria-controls': 'gut-panel',
            'aria-label': t('tip'),
        },
            u.bar,
            h('div', { class: 'gut-meta' },
                (u.metaLeft = h('div', { class: 'gut-meta-left' },
                    h('span', { class: 'gut-live-dot' }),
                    (u.main = h('span', { class: 'gut-main' })),
                    (u.subDot = h('span', { class: 'gut-dot gut-sub-dot' })),
                    (u.sub = h('span', { class: 'gut-sub' })))),
                (u.metaRight = h('div', { class: 'gut-meta-right' },
                    (u.plan = h('span', { class: 'gut-plan', 'data-level': 'ok' })),
                    icon(ICON.chevron, 14, 'gut-chevron')))));

        u.rows = {
            session: buildRow('sessionTitle', 'sessionWin'),
            weekly: buildRow('weeklyTitle', 'weeklyWin'),
        };

        u.pinBtn = h('button', {
            class: 'gut-icon-btn gut-pin',
            type: 'button',
            title: t('pin'),
            'aria-label': t('pin'),
            'aria-pressed': 'false',
        }, icon(ICON.pin, 16));

        u.refreshBtn = h('button', {
            class: 'gut-icon-btn gut-refresh',
            type: 'button',
            title: t('refresh'),
            'aria-label': t('refresh'),
            'aria-busy': 'false',
        }, icon(ICON.refresh, 18));

        const logoImg = h('img', {
            class: 'gut-gemini-logo',
            src: PANEL_ICON_URI,
            width: 20, height: 20, alt: 'Gemini',
        });
        const logoFallback = icon(ICON.sparkle, 18, 'gut-sparkle-fallback');
        logoFallback.setAttribute('hidden', '');
        logoImg.addEventListener('error', () => {
            logoImg.setAttribute('hidden', '');
            logoFallback.removeAttribute('hidden');
        }, { once: true });

        u.panel = h('div', { id: 'gut-panel', class: 'gut-panel', role: 'dialog', 'aria-hidden': 'true', inert: true, 'aria-label': t('panelTitle') },
            (u.head = h('div', { class: 'gut-head' },
                h('div', { class: 'gut-head-left' },
                    h('span', { class: 'gut-head-icon' }, logoImg, logoFallback),
                    h('div', { class: 'gut-head-text' },
                        h('div', { class: 'gut-head-line' },
                            h('span', { class: 'gut-title', text: t('panelTitle') }),
                            (u.tierBadge = h('span', { class: 'gut-tier', hidden: true }))),
                        (u.account = h('span', { class: 'gut-account', hidden: true })))),
                h('div', { class: 'gut-head-actions' }, u.pinBtn, u.refreshBtn))),
            h('div', { class: 'gut-rows' }, u.rows.session.root, u.rows.weekly.root),
            (u.foot = h('div', { class: 'gut-foot' },
                h('div', { class: 'gut-foot-left' },
                    (u.status = h('button', { class: 'gut-status', type: 'button', title: t('refresh') },
                        (u.statusDot = h('span', { class: 'gut-status-dot' })),
                        (u.statusText = h('span')))),
                    (u.lastReplyEl = h('span', { class: 'gut-last-reply', hidden: true }))),
                (u.link = h('a', { class: 'gut-link', href: '/usage', target: '_blank', rel: 'noopener' },
                    h('span', { text: t('details') }), icon(ICON.open, 12))))));

        u.live = h('div', { class: 'gut-sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });

        u.root = h('div', { id: ID, class: 'is-loading' }, u.strip, u.panel, u.live);

        /* 交互：悬停预览 / 点击常驻条切换展开 / 图钉按钮真正固定 */
        u.root.addEventListener('pointerenter', (e) => {
            if (e.pointerType === 'touch') return;
            S.hovered = true;
            clearTimeout(S.closeTimer);
            if (!S.open && !e.buttons) {
                clearTimeout(S.openTimer);
                S.openTimer = setTimeout(openPanel, CFG.hoverOpenDelay);
            }
        });
        u.root.addEventListener('pointerleave', (e) => {
            if (e.pointerType === 'touch') return;
            S.hovered = false;
            clearTimeout(S.openTimer);
            if (S.open && !S.pinned && !S.sticky) {
                S.closeTimer = setTimeout(() => closePanel(), CFG.hoverCloseDelay);
            }
        });
        u.strip.addEventListener('click', toggleStrip);
        u.strip.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleStrip();
            }
        });
        u.pinBtn.addEventListener('click', () => {
            if (!S.pinned) {
                S.sticky = true;
                setPinned(true);
            } else {
                setPinned(false);
                S.sticky = false;
                if (!S.hovered) closePanel();
            }
        });
        u.refreshBtn.addEventListener('click', triggerManualRefresh);
        u.status.addEventListener('click', triggerManualRefresh);

        return u;
    }

    async function triggerManualRefresh() {
        const u = S.ui;
        if (!u || S.manualBusy) return;
        S.manualBusy = true;
        const myGen = ++S.manualGen;
        const t0 = Date.now();
        u.refreshBtn.setAttribute('aria-busy', 'true');
        if (S.error || !S.data) setText(u.statusText, t('loading'));
        try {
            await refresh(true);
        } finally {
            const left = Math.max(0, 550 - (Date.now() - t0));
            setTimeout(() => {
                if (myGen !== S.manualGen) return;
                S.manualBusy = false;
                stopRefreshSpin();
                if (!S.error) flashSynced();
            }, left);
        }
    }

    /* 刷新图标从当前角度顺势转完一圈再停，而不是瞬间弹回 0° */
    function stopRefreshSpin() {
        const btn = S.ui?.refreshBtn;
        if (!btn) return;
        const svg = btn.querySelector('svg');
        let angle = 0;
        try {
            const m = svg && getComputedStyle(svg).transform;
            if (m && m !== 'none') {
                const mx = new DOMMatrixReadOnly(m);
                angle = (Math.atan2(mx.b, mx.a) * 180 / Math.PI + 360) % 360;
            }
        } catch { /* 读不到角度就直接停 */ }
        btn.setAttribute('aria-busy', 'false');
        if (angle > 1) {
            play(svg, [{ transform: `rotate(${angle}deg)` }, { transform: 'rotate(360deg)' }],
                { duration: Math.round(180 + (360 - angle) / 360 * 360) });
        }
    }

    /* 刷新成功：状态点泛起一圈波纹，状态文字轻切换 */
    function flashSynced() {
        const u = S.ui;
        if (!u) return;
        clearTimeout(S.syncedTimer);
        delete u.status.dataset.synced;
        void u.status.offsetWidth;
        u.status.dataset.synced = '1';
        S.syncedTimer = setTimeout(() => { if (S.ui) delete S.ui.status.dataset.synced; }, 800);
        if (S.open) play(u.statusText, KF_SWAP_IN, { duration: 260 });
    }

    function setPinned(val) {
        S.pinned = Boolean(val);
        if (!S.ui) return;
        S.ui.root.classList.toggle('is-pinned', S.pinned);
        S.ui.pinBtn.setAttribute('aria-pressed', String(S.pinned));
        const label = S.pinned ? t('unpin') : t('pin');
        S.ui.pinBtn.setAttribute('title', label);
        S.ui.pinBtn.setAttribute('aria-label', label);
    }

    function openPanel() {
        clearTimeout(S.openTimer);
        clearTimeout(S.closeTimer);
        if (S.open || !S.ui) return;
        S.open = true;
        S.ui.root.classList.add('is-open');
        S.ui.strip.setAttribute('aria-expanded', 'true');
        S.ui.panel.setAttribute('aria-hidden', 'false');
        S.ui.panel.inert = false;
        detectCurrentModel(true);
        const freshUser = getCurrentUser();
        const switched = S.user && freshUser.usagePath !== S.user.usagePath;
        if (!S.user || switched || (freshUser.email && !S.user.email)) {
            S.user = freshUser;
        }
        /* 隔一段时间再打开才播完整入场（进度条从 0 生长 + 数字计数），频繁悬停只保留轻量错落淡入 */
        const full = motionOK() && S.data && Date.now() - S.closedAt > CFG.introGap;
        if (full) {
            for (const row of Object.values(S.ui.rows)) {
                resetFill(row.fill);
                cancelAnimationFrame(row.num.raf);
                row.num.raf = 0;
                if (row.num.v != null) row.num.v = 0;
            }
        }
        render(true);
        playPanelIntro(full);
        if (switched || S.error || Date.now() - S.lastFetchAt > CFG.hoverRefreshGap) refresh(true);
    }

    function playPanelIntro(full) {
        const u = S.ui;
        if (!u || !motionOK()) return;
        const parts = [u.head, ...Object.values(u.rows).filter((r) => !r.root.hidden).map((r) => r.root), u.foot];
        const delays = [0, 35, 70, 100];
        parts.forEach((el, i) => {
            play(el, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
                { duration: 240, delay: delays[Math.min(i, delays.length - 1)], fill: 'backwards' });
        });
        if (!full) return;
        for (const row of Object.values(u.rows)) {
            if (row.root.hidden || row.tick.style.display === 'none') continue;
            play(row.tick, [{ opacity: 0, transform: 'translateX(-1.25px) scaleY(0.2)', offset: 0 }],
                { duration: 280, delay: 260, fill: 'backwards' });
        }
    }

    function closePanel(restoreFocus = false) {
        clearTimeout(S.openTimer);
        clearTimeout(S.closeTimer);
        if (S.open) S.closedAt = Date.now();
        S.open = false;
        S.sticky = false;
        setPinned(false);
        if (!S.ui) return;
        S.ui.root.classList.remove('is-open');
        S.ui.strip.setAttribute('aria-expanded', 'false');
        S.ui.panel.setAttribute('aria-hidden', 'true');
        S.ui.panel.inert = true;
        if (restoreFocus) S.ui.strip.focus({ preventScroll: true });
    }

    function toggleStrip() {
        if (S.open && (S.sticky || S.pinned)) {
            closePanel();
        } else {
            S.sticky = true;
            openPanel();
        }
    }

    /* ───────────────────────── 渲染（拆分为常驻条与面板按需渲染） ───────────────────────── */

    function extractCleanText(el) {
        if (!el) return '';
        const clone = el.cloneNode(true);
        for (const trash of clone.querySelectorAll('mat-icon, svg, [aria-hidden="true"], .mat-mdc-button-touch-target')) {
            trash.remove();
        }
        return (clone.textContent || '')
            .replace(/\b(?:keyboard_arrow_down|expand_more|arrow_drop_down)\b/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function detectCurrentModel(force = false) {
        const now = Date.now();
        if (!force && now - S.modelCheckAt < 2000) return;
        S.modelCheckAt = now;
        const btn = $([
            'button.input-area-switch',
            '[data-test-id="bard-mode-menu-button"]',
            'bard-mode-switcher button',
            '[data-test-id="model-selector"]',
            'button[aria-label*="已选模型"]',
            'button[aria-label*="模式选择器"]',
            'button[aria-label*="Selected model" i]',
            'button[aria-label*="mode picker" i]',
        ].join(', '));
        const txt = extractCleanText(btn) || (btn?.innerText ?? btn?.textContent)?.replace(/\s+/g, ' ').trim();
        if (txt && txt.length <= 32 && txt !== S.currentModel) S.currentModel = txt;
    }

    function renderRow(row, p, kind, view) {
        if (view && !view.isFree && !p) {
            row.root.hidden = true;
            return;
        }
        row.root.hidden = false;

        if (p?.isFree) {
            row.root.dataset.level = 'ok';
            row.root.dataset.pace = '';
            row.root.dataset.free = '1';
            tweenValue(row.num, null, noop);
            setText(row.pctNum, 'Free');
            row.pctUnit.hidden = true;
            row.fill.style.width = '0%';
            row.fill.style.minWidth = '0';
            row.fill.style.opacity = '0';
            row.track.hidden = true;
            row.track.setAttribute('aria-valuenow', '0');
            row.elapsed.hidden = true;
            row.tick.style.display = 'none';
            row.root.dataset.reset = '';
            setText(row.resetLeft, kind === 'session' ? t('freeSessionDesc') : t('freeWeeklyDesc'));
            setText(row.resetRight, '');
            row.hint.hidden = true;
            return;
        }

        row.root.dataset.free = '';
        row.track.hidden = false;
        const pctVal = p ? p.pct : 0;
        const prevLevel = row.root.dataset.level;
        row.root.dataset.level = p ? p.level : 'ok';
        if (p) {
            tweenValue(row.num, pctVal, (v) => setText(row.pctNum, fmtPct(v)));
            setText(row.pctNum, fmtPct(row.num.v ?? pctVal));
            row.pctUnit.hidden = false;
            /* 等级升高（ok→warn→danger）时百分比胶囊轻弹一下，提示状态变化 */
            const rank = { ok: 0, warn: 1, danger: 2 };
            if (S.open && (rank[p.level] ?? 0) > (rank[prevLevel] ?? 0)) {
                play(row.pct, [{ transform: 'none' }, { transform: 'scale(1.12)', offset: 0.35 }, { transform: 'none' }],
                    { duration: 420, delay: 250 });
            }
        } else {
            tweenValue(row.num, null, noop);
            setText(row.pctNum, '--');
            row.pctUnit.hidden = true;
        }
        row.fill.style.width = `${pctVal}%`;
        row.fill.style.minWidth = pctVal > 0 ? '8px' : '0';
        row.fill.style.opacity = pctVal > 0 ? '' : '0';
        row.track.setAttribute('aria-valuenow', String(Math.round(pctVal)));

        if (p && p.elapsed != null) {
            const elapsedPct = Math.round(p.elapsed * 100);
            const fastPace = pctVal >= 10 && pctVal > elapsedPct + 5;
            row.root.dataset.pace = fastPace ? 'fast' : '';
            row.tick.style.display = '';
            row.tick.style.left = `${Math.min(98.5, Math.max(1.5, p.elapsed * 100))}%`;
            row.tick.title = t('elapsedTip', elapsedPct);
            row.elapsed.hidden = false;
            setText(row.elapsed, `· ${t('elapsedShort', elapsedPct)}`);
        } else {
            row.root.dataset.pace = '';
            row.tick.style.display = 'none';
            row.elapsed.hidden = true;
        }

        const soon = p?.resetAt && (p.resetAt - Date.now()) < 5 * 60 * 1000 && p.resetAt > Date.now();
        row.root.dataset.reset = soon ? 'soon' : '';

        if (p?.resetAt) {
            const at = kind === 'session' ? fmtClock(p.resetAt) : fmtDateTime(p.resetAt);
            setText(row.resetLeft, resetText(p.resetAt));
            setText(row.resetRight, t('resetAtClock', at));
        } else if (p) {
            setText(row.resetLeft, t('resetUnknown'));
            setText(row.resetRight, '');
        } else {
            setText(row.resetLeft, S.error ? t('failedShort') : t('loading'));
            setText(row.resetRight, '');
        }

        let hint = '';
        let urgent = false;
        if (p) {
            if (p.pct >= 100) {
                hint = t('exhausted');
                urgent = true;
            } else if (p.runOutMs) {
                const d = fmtDuration(p.runOutMs);
                if (d) hint = t('runOut', d);
                urgent = p.runOutMs < 30 * 60 * 1000;
            }
        }
        if (hint) {
            setShown(row.hint, true);
            row.hint.dataset.tone = urgent ? 'danger' : 'warn';
            setText(row.hintText, hint);
        } else {
            row.hint.hidden = true;
        }
    }

    let lastAnnouncedKey = '';
    function announceLevel(kind, pct) {
        if (!S.ui?.live) return;
        const key = kind === 'error' ? 'error' : `${kind}:${pct >= 100 ? 'full' : ''}`;
        if (key === lastAnnouncedKey) return;
        lastAnnouncedKey = key;
        if (kind === 'error') {
            setText(S.ui.live, t('failedShort'));
            return;
        }
        const p = Math.round(pct);
        if (pct >= 100) setText(S.ui.live, t('announceExhausted'));
        else if (kind === 'danger') setText(S.ui.live, t('announceDanger', p));
        else if (kind === 'warn') setText(S.ui.live, t('announceWarn', p));
        else setText(S.ui.live, `${t('s5h')} ${p}%`);
    }

    function renderStrip() {
        const u = S.ui;
        if (!u) return;

        const v = (S.view = compute(S.data));
        const ses = v?.session;
        const wk = v?.weekly;

        const isLoading = !S.data && !S.error;
        const wasLoading = u.root.classList.contains('is-loading');
        u.root.classList.toggle('is-loading', isLoading);
        /* 加载态的流光条强制 100% 宽，结束后先归零再生长，而不是从满格缩回去 */
        if (wasLoading && !isLoading) {
            resetFill(u.fill);
            for (const row of Object.values(u.rows)) resetFill(row.fill);
        }

        const sesPct = ses ? ses.pct : 0;
        u.fill.style.width = `${sesPct}%`;
        u.fill.style.minWidth = sesPct > 0 ? '6px' : '0';
        u.fill.style.opacity = sesPct > 0 ? '' : '0';
        u.fill.dataset.level = ses?.level || 'ok';
        u.bar.setAttribute('aria-valuenow', String(Math.round(sesPct)));

        u.strip.setAttribute('aria-label',
            `${t('tip')}: ${t('s5h')} ${ses ? fmtPct(ses.pct) : '--'}%, ${t('week')} ${wk ? fmtPct(wk.pct) : '--'}%`);

        if (u.link && S.user?.usagePath) u.link.href = S.user.usagePath;

        tweenValue(S.num.ses, ses && !v.isFree ? ses.pct : null, paintMeta);
        tweenValue(S.num.wk, wk && !v.isFree ? wk.pct : null, paintMeta);
        paintMeta();

        if (S.error) announceLevel('error', 0);
        else if (ses) announceLevel(ses.pct >= 100 ? 'danger' : ses.level, ses.pct);
    }

    function renderPanel() {
        const u = S.ui;
        if (!u) return;

        const v = S.view;
        const ses = v?.session;
        const wk = v?.weekly;

        if (v?.tier && TIER_LABEL[v.tier]) {
            const changed = !u.tierBadge.hidden && u.tierBadge.dataset.tier !== v.tier;
            setShown(u.tierBadge, true);
            u.tierBadge.dataset.tier = v.tier;
            setText(u.tierBadge, TIER_LABEL[v.tier]);
            if (changed && S.open) play(u.tierBadge, KF_POP_IN, { duration: 220 });
        } else {
            u.tierBadge.hidden = true;
        }

        if (S.user?.email) {
            u.account.hidden = false;
            setText(u.account, S.user.email);
            u.account.title = S.user.email;
        } else {
            u.account.hidden = true;
        }

        renderRow(u.rows.session, ses, 'session', v);
        renderRow(u.rows.weekly, wk, 'weekly', v);

        if (u.link && S.user?.usagePath) u.link.href = S.user.usagePath;

        const ago = Date.now() - S.lastFetchAt;
        let status;
        if (S.error) status = t('failed');
        else if (!S.lastFetchAt) status = t('loading');
        else if (ago < 10_000) status = t('justNow');
        else if (ago < 60_000) status = t('agoS', Math.round(ago / 1000));
        else if (ago < 3_600_000) status = t('agoM', Math.round(ago / 60_000));
        else status = t('agoH', Math.round(ago / 3_600_000));
        setText(u.statusText, status);
        u.status.dataset.error = S.error ? '1' : '';

        const showLastReply = S.lastReply && S.lastReply.delta > 0.04 && (Date.now() - S.lastReply.at < CFG.lastReplyTtl);
        if (showLastReply) {
            setShown(u.lastReplyEl, true);
            setText(u.lastReplyEl, t('lastReply', fmtPct(S.lastReply.delta)));
        } else {
            u.lastReplyEl.hidden = true;
        }
    }

    function render(forcePanel = false) {
        renderStrip();
        if (S.open || forcePanel) renderPanel();
    }

    function paintMeta() {
        const u = S.ui;
        if (!u) return;
        const v = S.view;
        const ses = v?.session;
        const wk = v?.weekly;
        const g = S.gen;
        /* 文字里的百分比跟随计数动画（未在动画中时就是真实值） */
        const sesPctTxt = ses ? fmtPct(S.num.ses.v ?? ses.pct) : '--';
        const wkPctTxt = wk ? fmtPct(S.num.wk.v ?? wk.pct) : '--';

        let main, sub = '', plan = '', tone = '', mainLevel = '', planLevel = 'ok';

        if (S.mode === 'live' && g) {
            const sec = Math.floor((Date.now() - g.start) / 1000);
            main = `${t('generating')} ${fmtElapsed(sec)}`;
            sub = g.chars ? t('chars', g.chars.toLocaleString()) : '';
            plan = t('responding', S.currentModel);
        } else if (S.mode === 'done' && g) {
            const sec = Math.max(1, Math.round((g.end - g.start) / 1000));
            const charsStr = g.chars ? t('chars', g.chars.toLocaleString()) : '';
            main = `${t('done')} ${fmtElapsed(sec)}`;
            if (g.syncing) {
                sub = charsStr ? `${charsStr} · ${t('syncing')}` : t('syncing');
            } else if (g.delta > 0.04) {
                sub = charsStr ? `${charsStr} · ${t('thisReply', fmtPct(g.delta))}` : t('thisReply', fmtPct(g.delta));
                tone = 'delta';
            } else {
                sub = charsStr;
            }
            if (v?.isFree) {
                plan = t('freeCap');
            } else if (ses) {
                plan = `${t('s5h')} ${sesPctTxt}%`;
                planLevel = ses.level || 'ok';
            } else if (wk) {
                plan = `${t('week')} ${wkPctTxt}%`;
                planLevel = wk.level || 'ok';
            }
        } else if (!S.data && !S.error) {
            main = t('loading');
            sub = '';
            plan = '';
        } else if (v?.isFree) {
            main = t('freePlan');
            sub = S.error ? t('failedShort') : t('freeSub');
            if (S.error) { tone = 'error'; mainLevel = 'danger'; }
            plan = t('freeCap');
        } else {
            main = `${t('s5h')} ${sesPctTxt}%`;
            if (S.error) {
                sub = t('failedShort');
                tone = 'error';
            } else {
                sub = ses?.resetAt ? resetText(ses.resetAt) : '';
            }
            mainLevel = S.error ? 'danger' : (ses?.level || 'ok');
            if (wk) {
                plan = `${t('week')} ${wkPctTxt}%`;
                planLevel = wk.level || 'ok';
            } else if (v?.tier && TIER_LABEL[v.tier]) {
                plan = TIER_LABEL[v.tier];
            } else {
                plan = `${t('week')} --%`;
            }
        }

        /* 状态切换（空闲 / 生成中 / 完成 / 加载 / 出错）时文字带轻微模糊上浮交替；计时、计数等同状态更新不动 */
        const phase = `${S.mode}|${!S.data && !S.error ? 'L' : ''}|${S.error ? 'E' : ''}|${v?.isFree ? 'F' : ''}`;
        const phaseChanged = Boolean(u.phase) && u.phase !== phase;
        u.phase = phase;
        if (phaseChanged) {
            play(u.metaLeft, KF_SWAP_IN, { duration: 280 });
            play(u.metaRight, KF_SWAP_IN, { duration: 280, delay: 40, fill: 'backwards' });
        } else if (tone === 'delta' && u.sub.dataset.tone !== 'delta') {
            play(u.sub, KF_SWAP_IN, { duration: 300 });
        }

        setText(u.main, main);
        setText(u.sub, sub);
        setText(u.plan, plan);
        u.main.dataset.level = mainLevel;
        u.plan.dataset.level = planLevel;
        u.sub.hidden = !sub;
        u.subDot.hidden = !sub;
        if (u.sub.dataset.tone !== tone) u.sub.dataset.tone = tone;
    }

    async function refresh(force = false) {
        if (!S.ui || (!force && document.hidden)) return S.data;
        S.ui.root.setAttribute('aria-busy', 'true');
        try {
            const data = await fetchUsage(Boolean(force));
            render();
            return data;
        } finally {
            S.ui.root.setAttribute('aria-busy', 'false');
        }
    }

    /* ───────────────────────── 生成状态监测 ───────────────────────── */

    const STOP_SEL = [
        'button.stop',
        'button[aria-label*="停止"]',
        'button[aria-label*="Stop" i]',
        '[data-test-id="stop-button"]',
    ].join(',');

    function isVisibleBtn(b) {
        return Boolean(b && !b.disabled && (b.offsetParent !== null || b.getClientRects().length > 0));
    }

    function findStopBtn() {
        const now = Date.now();
        if (now - stopCache.at < 250) return stopCache.el;
        let found = null;
        const scope = S.areaContainer?.isConnected ? S.areaContainer : S.anchor?.isConnected ? S.anchor : null;
        if (scope) {
            for (const b of scope.querySelectorAll(STOP_SEL)) {
                if (isVisibleBtn(b)) { found = b; break; }
            }
        } else {
            for (const b of document.querySelectorAll(STOP_SEL)) {
                if (!b.closest('model-response, response-container, message-content') && isVisibleBtn(b)) {
                    found = b;
                    break;
                }
            }
        }
        stopCache.el = found;
        stopCache.at = now;
        return found;
    }

    function getLastResponseEl() {
        const resps = document.querySelectorAll('model-response');
        if (resps.length) {
            const lastResp = resps[resps.length - 1];
            const msgs = lastResp.querySelectorAll('message-content');
            return msgs.length ? msgs[msgs.length - 1] : null;
        }
        const nodes = document.querySelectorAll('message-content');
        if (nodes.length) return nodes[nodes.length - 1];
        const fallback = [...document.querySelectorAll('[data-test-id*="model-response"], [data-message-author-role="model"], .markdown-main-panel')]
            .filter((el) => !el.closest('#gut, form'));
        return fallback.length ? fallback[fallback.length - 1] : null;
    }

    function getTextSig(txt) {
        const len = txt.length;
        return len <= 64 ? `${len}:${txt}` : `${len}:${txt.slice(0, 32)}:${txt.slice(-32)}`;
    }

    function countCleanChars(root) {
        if (!root) return 0;
        let total = 0;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                if (node.nodeType === 1) {
                    return node.matches('mat-icon, svg, button, [aria-hidden="true"], .code-block-decoration')
                        ? NodeFilter.FILTER_REJECT
                        : NodeFilter.FILTER_SKIP;
                }
                return NodeFilter.FILTER_ACCEPT;
            },
        });
        let n;
        while ((n = walker.nextNode())) {
            const val = n.nodeValue;
            if (val && val.trim()) total += val.length;
        }
        return total;
    }

    function countLastResponse(g, clean = false) {
        const last = getLastResponseEl();
        if (!last) return 0;
        if (g && last === g.prevLastEl && !g.inPlaceChanged) {
            const raw = last.textContent;
            if (getTextSig(raw) === g.prevLastSig) return 0;
            g.inPlaceChanged = true;
            return clean ? countCleanChars(last) : raw.length;
        }
        return clean ? countCleanChars(last) : last.textContent.length;
    }

    function startLive() {
        if (!S.ui) return;
        clearTimeout(S.doneTimer);
        clearTimeout(S.doneClassTimer);
        clearInterval(S.liveTimer);
        detectCurrentModel(true);

        const prevLast = getLastResponseEl();
        const prevTxt = prevLast ? prevLast.textContent : '';

        S.mode = 'live';
        S.gen = {
            start: Date.now(),
            end: 0,
            chars: 0,
            basePct: S.view?.session?.pct ?? null,
            idleSince: 0,
            syncing: false,
            delta: null,
            prevLastEl: prevLast,
            prevLastSig: getTextSig(prevTxt),
            inPlaceChanged: false,
        };
        S.ui.root.classList.add('is-generating');
        S.ui.root.classList.remove('is-done');
        S.liveTimer = setInterval(liveTick, 500);
        liveTick();
    }

    function liveTick() {
        const g = S.gen;
        if (S.mode !== 'live' || !g) return clearInterval(S.liveTimer);

        if (findStopBtn()) {
            g.idleSince = 0;
            g.chars = countLastResponse(g, true);
            paintMeta();
        } else if (!g.idleSince) {
            g.idleSince = Date.now();
        } else if (Date.now() - g.idleSince > 600) {
            endLive();
        }
    }

    function endLive() {
        clearInterval(S.liveTimer);
        const g = S.gen;
        if (!g) return;
        g.end = Date.now();
        const cleanChars = countLastResponse(g, true);
        if (cleanChars > 0) g.chars = cleanChars;

        g.prevLastEl = null;
        g.prevLastSig = '';

        g.syncing = !S.view?.isFree;
        S.mode = 'done';
        S.ui.root.classList.remove('is-generating');
        S.ui.root.classList.add('is-done');
        clearTimeout(S.doneClassTimer);
        S.doneClassTimer = setTimeout(() => S.ui?.root.classList.remove('is-done'), 800);
        paintMeta();
        syncAfterReply(g);
    }

    async function syncAfterReply(g) {
        const alive = () => S.gen === g && S.mode === 'done';

        if (!S.view?.isFree) {
            const before = g.basePct;
            const waits = [1200, 2200, 3200];

            for (const wait of waits) {
                await sleep(wait);
                if (!alive()) return;

                await fetchUsage(true);
                if (!alive()) return;

                const after = compute(S.data)?.session?.pct;
                if (before != null && after != null && after > before + 0.04) {
                    g.delta = after - before;
                    break;
                }
            }
        }

        g.syncing = false;
        if (g.delta > 0.04) {
            S.lastReply = { delta: g.delta, chars: g.chars, at: Date.now() };
        }
        render();

        clearTimeout(S.doneTimer);
        S.doneTimer = setTimeout(() => {
            if (S.gen === g && S.mode === 'done') {
                S.mode = 'idle';
                S.gen = null;
                paintMeta();
            }
        }, CFG.doneHold);
    }

    /* ───────────────────────── 挂载与轻量化监听 ───────────────────────── */

    function getBgLuminance(el) {
        if (!el) return null;
        const bg = getComputedStyle(el).backgroundColor;
        const m = bg && bg.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
        if (!m) return null;
        const alpha = m[4] === undefined ? 1 : Number(m[4]);
        if (alpha < 0.1) return null;
        return 0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3]);
    }

    function syncTheme() {
        if (!S.ui) return;
        const html = document.documentElement;
        const body = document.body;
        const attrTheme = (html?.getAttribute('data-theme') || body?.getAttribute('data-theme') || '').toLowerCase();
        const has = (c) => body?.classList.contains(c) || html?.classList.contains(c);

        let dark = null;
        if (attrTheme === 'dark' || attrTheme === 'light') {
            dark = attrTheme === 'dark';
        } else if (has('dark-theme')) {
            dark = true;
        } else if (has('light-theme')) {
            dark = false;
        } else {
            const lum = getBgLuminance(body) ?? getBgLuminance(html);
            if (lum != null) {
                dark = lum < 128;
            } else {
                const scheme = (getComputedStyle(html).colorScheme || (body ? getComputedStyle(body).colorScheme : '') || '').toLowerCase();
                if (scheme === 'dark' || scheme === 'light') dark = scheme === 'dark';
                else dark = matchMedia('(prefers-color-scheme: dark)').matches;
            }
        }

        const v = dark ? 'dark' : 'light';
        if (S.ui.root.dataset.theme !== v) S.ui.root.dataset.theme = v;
    }

    function observeAnchorSize(anchor) {
        if (!window.ResizeObserver || !anchor || S.resizeObsTarget === anchor) return;
        S.resizeObs?.disconnect();
        S.resizeObsTarget = anchor;
        S.resizeObs = new ResizeObserver((entries) => {
            const entry = entries[0];
            const w = Math.round(entry?.borderBoxSize?.[0]?.inlineSize || entry?.contentRect?.width || 0);
            if (w >= 240 && Math.abs(w - S.lastAnchorW) >= 2) {
                S.lastAnchorW = w;
                S.ui?.root.style.setProperty('--gut-w', `${w}px`);
            }
        });
        S.resizeObs.observe(anchor);
    }

    function areaTick() {
        fixQuotaBannerTimezone();
        if (S.ui && S.mode !== 'live' && findStopBtn()) startLive();
    }

    function setupAreaObserver(container) {
        if (!container || S.areaObsTarget === container) return;
        S.areaObserver?.disconnect();
        S.areaObsTarget = container;
        S.areaObserver = new MutationObserver((records) => {
            if (S.ui && records.every((r) => S.ui.root.contains(r.target))) return;
            if (S.areaTickTimer) return;
            S.areaTickTimer = setTimeout(() => {
                S.areaTickTimer = 0;
                areaTick();
            }, CFG.tickDelay);
        });
        S.areaObserver.observe(container, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['aria-label'],
        });
    }

    function stopBootObserver() {
        if (S.bootObserver) {
            S.bootObserver.disconnect();
            S.bootObserver = null;
        }
    }

    function ensureBootObserver() {
        if (S.bootObserver || !document.body) return;
        S.bootObserver = new MutationObserver(() => {
            scheduleAttach();
        });
        S.bootObserver.observe(document.body, { childList: true, subtree: true });
    }

    function setupThemeObserver() {
        if (S.themeObserver) return;
        S.themeObserver = new MutationObserver(syncTheme);
        const opts = { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] };
        S.themeObserver.observe(document.documentElement, opts);
        if (document.body) {
            S.themeObserver.observe(document.body, opts);
        }
    }

    function findAnchor() {
        // 1. 兼容旧版 Angular 架构（如 Notebooks 或未灰度页面）
        const v2 = $('input-area-v2');
        if (v2 && v2.isConnected) {
            const editor = v2.querySelector('rich-textarea, .ql-editor, [contenteditable="true"]');
            const rect = v2.getBoundingClientRect();
            if (editor && rect.width >= 200 && rect.height >= 20) return v2;
        }

        // 2. 适配新版 React/StyleX 架构（<form> + [contenteditable="true"]）
        const editors = [...document.querySelectorAll('[data-test-id="prompt-input"], rich-textarea, .ql-editor, [contenteditable="true"]')].filter(
            (el) => el.isConnected && !el.closest('#gut, [role="dialog"], [aria-modal="true"]'),
        );
        if (!editors.length) return null;

        const editor =
            editors.find((el) => el.matches('[data-test-id="prompt-input"]')) ||
            editors.find((el) => el.closest('form')) ||
            editors[0];
        const maxH = Math.max(260, window.innerHeight * 0.55);
        const candidates = [];
        const form = editor.closest('form');
        if (form) {
            candidates.push(form);
            if (form.parentElement) candidates.push(form.parentElement);
        }
        let p = editor.parentElement;
        for (let i = 0; i < 6 && p && p !== document.body; i++) {
            if (!candidates.includes(p)) candidates.push(p);
            p = p.parentElement;
        }
        for (const el of candidates) {
            const rect = el.getBoundingClientRect();
            if (rect.width >= 200 && rect.height >= 20 && rect.height <= maxH) return el;
        }
        return null;
    }

    function place() {
        const a = S.anchor;
        const root = S.ui?.root;
        if (!a?.isConnected || !root) return;

        const rect = a.getBoundingClientRect();
        if (rect.width < 200 || rect.height < 20) return;

        let insertAfter = a;
        const maxH = Math.max(300, window.innerHeight * 0.6);
        while (insertAfter.parentElement && insertAfter.parentElement !== document.body) {
            const parent = insertAfter.parentElement;
            const cs = getComputedStyle(parent);
            const isRowFlex = cs.display.includes('flex') && cs.flexDirection.startsWith('row');
            if (!isRowFlex) break;
            const pr = parent.getBoundingClientRect();
            if (pr.height > maxH) break;
            insertAfter = parent;
        }

        const container = a.closest('.input-area-container') || insertAfter.parentElement;
        if (!container) return;

        S.areaContainer = container;
        const w = Math.round(rect.width);
        if (w >= 240) {
            S.lastAnchorW = w;
            root.style.setProperty('--gut-w', `${w}px`);
        }

        const toggle = container.querySelector('chat-spark-toggle');
        if (toggle?.parentNode === container) {
            if (toggle.previousElementSibling !== root) container.insertBefore(root, toggle);
        } else if (insertAfter.nextElementSibling !== root) {
            insertAfter.insertAdjacentElement('afterend', root);
        }

        root.classList.add('is-ready');
        stopBootObserver();
        observeAnchorSize(a);
        setupAreaObserver(container);
    }

    function attach() {
        const anchor = S.anchor?.isConnected ? S.anchor : findAnchor();
        if (!anchor) {
            ensureBootObserver();
            return;
        }
        S.anchor = anchor;

        if (!S.ui) {
            S.ui = buildUI();
            syncTheme();
            place();
            render(true);
            refresh(true);
            return;
        }
        place();
        syncTheme();
    }

    function scheduleAttach() {
        if (S.schedHandle) return;
        const run = () => {
            S.schedHandle = 0;
            attach();
        };
        S.schedHandle = window.requestIdleCallback
            ? requestIdleCallback(run, { timeout: 600 })
            : setTimeout(run, 50);
    }

    function healthTick() {
        if (document.hidden) return;
        if (!S.anchor?.isConnected || !S.ui?.root.isConnected) {
            S.ui?.root.classList.remove('is-ready');
            S.areaObserver?.disconnect();
            S.areaObsTarget = null;
            S.resizeObs?.disconnect();
            S.resizeObsTarget = null;
            ensureBootObserver();
            scheduleAttach();
            return;
        }

        if (S.user && !S.user.email && S.emailTries < 8) {
            S.emailTries++;
            const fresh = getCurrentUser();
            if (fresh.usagePath !== S.user.usagePath) {
                refresh(true);
            } else if (fresh.email) {
                S.user = fresh;
                if (S.open) renderPanel();
            }
        }

        if (S.ui && S.mode !== 'live' && findStopBtn()) startLive();
    }

    function slowTick() {
        if (document.hidden || !S.ui || S.mode === 'live') return;
        render();
        const now = Date.now();
        const stale = [S.view?.session, S.view?.weekly].some(
            (p) => p?.resetAt && now > p.resetAt + 2000 && S.lastFetchAt < p.resetAt);
        if (stale) refresh(true);
    }

    function onRouteChange() {
        S.emailTries = 0;
        scheduleAttach();
        const newUser = getCurrentUser();
        if (S.user && S.user.usagePath !== newUser.usagePath) refresh(true);
    }

    function setupHooks() {
        if (!history.__gutPatched) {
            history.__gutPatched = true;
            for (const method of ['pushState', 'replaceState']) {
                const original = history[method];
                history[method] = function (...args) {
                    const res = original.apply(this, args);
                    onRouteChange();
                    return res;
                };
            }
        }
        window.addEventListener('popstate', onRouteChange, { passive: true });
        window.addEventListener('hashchange', scheduleAttach, { passive: true });

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) return;
            scheduleAttach();
            refresh(false);
        }, { passive: true });
        window.addEventListener('focus', () => refresh(false), { passive: true });
        window.addEventListener('blur', () => {
            S.hovered = false;
            if (S.open && !S.pinned && !S.sticky) closePanel();
        }, { passive: true });

        const closeIfOutside = (e) => {
            if (!S.open || !S.ui || S.pinned) return;
            const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
            if (!path.includes(S.ui.root) && !S.ui.root.contains(e.target)) closePanel();
        };
        document.addEventListener('pointerdown', closeIfOutside, true);
        document.addEventListener('focusin', closeIfOutside, true);
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && S.open) {
                const focusInside = S.ui?.root.contains(document.activeElement);
                closePanel(focusInside);
            }
        }, true);

        matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', syncTheme);
    }

    function init() {
        const start = () => {
            injectStyle();
            setupHooks();
            setupThemeObserver();
            ensureBootObserver();
            scheduleAttach();

            setInterval(() => {
                if (!document.hidden && S.mode !== 'live') refresh(false);
            }, CFG.pollInterval);
            setInterval(slowTick, 15_000);
            setInterval(healthTick, 1500);
        };

        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
        else start();
    }

    /* 诊断入口：在 gemini.google.com 的控制台执行 __gutDebug() 可导出当前抓取状态 */
    window.__gutDebug = () => ({
        version: VERSION,
        page: location.pathname + location.search,
        user: S.user,
        error: S.error,
        diag: S.diag,
        view: S.view,
        data: S.data,
    });

    init();
})();
