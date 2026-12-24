import { CFG, TIER_LABEL, t } from './config.js';
import { S } from './state.js';
import {
    $,
    KF_POP_IN,
    KF_SWAP_IN,
    fmtClock,
    fmtDateTime,
    fmtDuration,
    fmtElapsed,
    fmtPct,
    noop,
    play,
    resetFill,
    resetText,
    setShown,
    setText,
    tweenValue,
} from './utils.js';
import { compute } from './parser.js';
import { detectPlanBadge, fetchUsage } from './account.js';

export function extractCleanText(el) {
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

export function detectCurrentModel(force = false) {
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

export function renderRow(row, p, kind, view) {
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

export function renderStrip() {
    const u = S.ui;
    if (!u) return;

    const v = (S.view = compute(S.data, detectPlanBadge()));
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

export function renderPanel() {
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

export function render(forcePanel = false) {
    renderStrip();
    if (S.open || forcePanel) renderPanel();
}

export function paintMeta() {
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

export async function refresh(force = false) {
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
