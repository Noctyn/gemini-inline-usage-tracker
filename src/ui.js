import { CFG, ID, SID, t } from './config.js';
import { S } from './state.js';
import {
    ICON,
    KF_SWAP_IN,
    PANEL_ICON_URI,
    h,
    icon,
    motionOK,
    play,
    resetFill,
    setText,
} from './utils.js';
import { getCurrentUser } from './account.js';
import { detectCurrentModel, refresh, render } from './render.js';
import cssText from './styles.css';

export function injectStyle() {
    if (document.getElementById(SID)) return;
    const style = document.createElement('style');
    style.id = SID;
    style.textContent = cssText;
    (document.head || document.documentElement).appendChild(style);
}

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

export function buildUI() {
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

export async function triggerManualRefresh() {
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

export function setPinned(val) {
    S.pinned = Boolean(val);
    if (!S.ui) return;
    S.ui.root.classList.toggle('is-pinned', S.pinned);
    S.ui.pinBtn.setAttribute('aria-pressed', String(S.pinned));
    const label = S.pinned ? t('unpin') : t('pin');
    S.ui.pinBtn.setAttribute('title', label);
    S.ui.pinBtn.setAttribute('aria-label', label);
}

export function openPanel() {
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

export function closePanel(restoreFocus = false) {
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

export function toggleStrip() {
    if (S.open && (S.sticky || S.pinned)) {
        closePanel();
    } else {
        S.sticky = true;
        openPanel();
    }
}
