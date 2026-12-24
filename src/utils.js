import { CFG, LOCALE, lang, t } from './config.js';
import { S } from './state.js';

/* ───────────────────────── 缓存时间格式化器 ───────────────────────── */

const TZ_OPT = CFG.timeZone ? { timeZone: CFG.timeZone } : {};
const HOUR_CYCLE = lang === 'zh' ? 'h23' : undefined;
const FMT_CLOCK = new Intl.DateTimeFormat(LOCALE, { ...TZ_OPT, hour: '2-digit', minute: '2-digit', hourCycle: HOUR_CYCLE });
const FMT_DATETIME = new Intl.DateTimeFormat(LOCALE, {
    ...TZ_OPT, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: HOUR_CYCLE,
});
const FMT_ZH_CLOCK = new Intl.DateTimeFormat('zh-CN', { ...TZ_OPT, hour: '2-digit', minute: '2-digit', hour12: false });
const FMT_ZH_DATE = new Intl.DateTimeFormat('zh-CN', { ...TZ_OPT, month: 'numeric', day: 'numeric' });
export const TZ_SUFFIX = CFG.timeZone === 'Asia/Shanghai' ? ' (UTC+8)' : '';

/* ───────────────────────── 通用工具 ───────────────────────── */

export const $ = (sel, root = document) => root.querySelector(sel);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const clamp = (v, min = 0, max = 100) => Math.min(max, Math.max(min, Number(v) || 0));
export const levelOf = (p) => (p >= CFG.danger ? 'danger' : p >= CFG.warn ? 'warn' : 'ok');

export const fmtPct = (v) => {
    v = clamp(v);
    if (v < 0.05) return '0';
    return v < 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v));
};

export const setText = (el, v) => {
    if (!el) return;
    v = String(v ?? '');
    if (el.textContent !== v) el.textContent = v;
};

export function fmtDuration(ms) {
    const m = Math.round(ms / 60_000);
    if (!Number.isFinite(m) || m < 1) return '';
    if (m < 60) return t('dur_m', m);
    const h = Math.floor(m / 60);
    if (h < 24) return m % 60 ? t('dur_hm', h, m % 60) : t('dur_h', h);
    const d = Math.floor(h / 24);
    return h % 24 ? t('dur_dh', d, h % 24) : t('dur_d', d);
}

export const fmtElapsed = (sec) => (sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m ${sec % 60}s`);
export const fmtClock = (ts) => FMT_CLOCK.format(ts);
export const fmtDateTime = (ts) => FMT_DATETIME.format(ts);

export function fmtBannerClock(ts) {
    if (!ts || !Number.isFinite(ts)) return '';
    const d = new Date(ts);
    const timeStr = FMT_ZH_CLOCK.format(d);
    if (FMT_ZH_DATE.format(d) !== FMT_ZH_DATE.format(new Date())) {
        return `${FMT_ZH_DATE.format(d)} ${timeStr}${TZ_SUFFIX}`;
    }
    return `${timeStr}${TZ_SUFFIX}`;
}

export function resetText(ts) {
    const d = fmtDuration(ts - Date.now());
    return d ? t('resetIn', d) : t('resetSoon');
}

/* ───────────────────────── 动效工具 ───────────────────────── */

const REDUCED_MOTION = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : null;
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
export const motionOK = () => !REDUCED_MOTION?.matches && typeof document !== 'undefined' && !document.hidden;
const easeOutQuart = (x) => 1 - (1 - x) ** 4;
export const noop = () => {};

/* 数值缓动：state = { v, to, raf }。起点为 null 时从 0 起跳；目标为 null 时立即清空 */
export function tweenValue(state, to, onFrame, { dur = 580, delay = 0 } = {}) {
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
export function play(el, keyframes, opts = {}) {
    if (!el || !motionOK() || typeof el.animate !== 'function') return null;
    try {
        return el.animate(keyframes, { duration: 240, easing: EASE_OUT, ...opts });
    } catch {
        return null;
    }
}

export const KF_POP_IN = [
    { opacity: 0, transform: 'scale(0.92)' },
    { opacity: 1, transform: 'none' },
];
export const KF_SWAP_IN = [
    { opacity: 0, transform: 'translateY(4px)', filter: 'blur(3px)' },
    { opacity: 1, transform: 'none', filter: 'blur(0)' },
];

/* 显隐切换：面板展开时由隐藏变为显示会轻微弹出 */
export function setShown(el, show, kf = KF_POP_IN) {
    if (!el) return;
    const wasHidden = el.hidden;
    el.hidden = !show;
    if (show && wasHidden && S.open) play(el, kf, { duration: 220 });
}

/* 进度条无过渡归零，下一次设置宽度时从 0 生长 */
export function resetFill(el) {
    if (!el) return;
    el.style.transition = 'none';
    el.style.width = '0%';
    el.style.minWidth = '0';
    void el.offsetWidth;
    el.style.transition = '';
}

/* ───────────────────────── DOM 构建 ───────────────────────── */

const SVG_NS = 'http://www.w3.org/2000/svg';

export function h(tag, props = {}, ...children) {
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

export function s(tag, attrs = {}, ...children) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    for (const c of children) node.append(c);
    return node;
}

export const ICON = {
    refresh: 'M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
    open: 'M14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7zm5 16H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7z',
    chevron: 'M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z',
    pin: 'M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z',
    warn: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
    sparkle: 'M12 2c.4 5.2 4.8 9.6 10 10-5.2.4-9.6 4.8-10 10-.4-5.2-4.8-9.6-10-10 5.2-.4 9.6-4.8 10-10z',
};

export const PANEL_ICON_URI = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 64 64"><defs><linearGradient id="gr" x1="12" y1="50" x2="54" y2="18" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4285f4"/><stop offset="0.52" stop-color="#9b72cb"/><stop offset="1" stop-color="#d96570"/></linearGradient></defs><path d="M15.03 48.97A24 24 0 1 1 48.97 48.97" fill="none" stroke="#80868b" stroke-opacity="0.22" stroke-width="6.5" stroke-linecap="round"/><path d="M15.03 48.97A24 24 0 1 1 54.17 22.82" fill="none" stroke="url(#gr)" stroke-width="6.5" stroke-linecap="round"/><circle cx="54.17" cy="22.82" r="3.8" fill="#d96570"/><path d="M32 18C32 27.5 36.5 32 46 32C36.5 32 32 36.5 32 46C32 36.5 27.5 32 18 32C27.5 32 32 27.5 32 18Z" fill="url(#gr)"/></svg>',
);

export const icon = (d, size, cls) =>
    s('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'currentColor', 'aria-hidden': 'true', ...(cls ? { class: cls } : {}) }, s('path', { d }));
