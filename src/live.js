import { CFG } from './config.js';
import { S, stopCache } from './state.js';
import { sleep } from './utils.js';
import { compute } from './parser.js';
import { detectPlanBadge, fetchUsage } from './account.js';
import { detectCurrentModel, paintMeta, render } from './render.js';

const STOP_SEL = [
    'button.stop',
    'button[aria-label*="停止"]',
    'button[aria-label*="Stop" i]',
    '[data-test-id="stop-button"]',
].join(',');

function isVisibleBtn(b) {
    return Boolean(b && !b.disabled && (b.offsetParent !== null || b.getClientRects().length > 0));
}

export function findStopBtn() {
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

export function getLastResponseEl() {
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

export function startLive() {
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

            const after = compute(S.data, detectPlanBadge())?.session?.pct;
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
