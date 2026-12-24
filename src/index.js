import { CFG, VERSION } from './config.js';
import { S } from './state.js';
import { injectStyle } from './ui.js';
import { refresh } from './render.js';
import {
    ensureBootObserver,
    healthTick,
    scheduleAttach,
    setupHooks,
    setupThemeObserver,
    slowTick,
} from './mount.js';

function init() {
    if (window.__geminiUsageTrackerLoaded) return;
    window.__geminiUsageTrackerLoaded = true;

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

init();
