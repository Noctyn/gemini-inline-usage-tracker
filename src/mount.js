import { CFG, lang } from './config.js';
import { S } from './state.js';
import { $, TZ_SUFFIX, fmtBannerClock } from './utils.js';
import { getCurrentUser } from './account.js';
import { buildUI, closePanel } from './ui.js';
import { refresh, render, renderPanel } from './render.js';
import { findStopBtn, startLive } from './live.js';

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

function getBgLuminance(el) {
    if (!el) return null;
    const bg = getComputedStyle(el).backgroundColor;
    const m = bg && bg.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
    if (!m) return null;
    const alpha = m[4] === undefined ? 1 : Number(m[4]);
    if (alpha < 0.1) return null;
    return 0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3]);
}

export function syncTheme() {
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

export function ensureBootObserver() {
    if (S.bootObserver || !document.body) return;
    S.bootObserver = new MutationObserver(() => {
        scheduleAttach();
    });
    S.bootObserver.observe(document.body, { childList: true, subtree: true });
}

export function setupThemeObserver() {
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

export function scheduleAttach() {
    if (S.schedHandle) return;
    const run = () => {
        S.schedHandle = 0;
        attach();
    };
    S.schedHandle = window.requestIdleCallback
        ? requestIdleCallback(run, { timeout: 600 })
        : setTimeout(run, 50);
}

export function healthTick() {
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

export function slowTick() {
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

export function setupHooks() {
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
