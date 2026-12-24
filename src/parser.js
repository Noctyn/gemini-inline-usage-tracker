import { CFG } from './config.js';
import { clamp, levelOf } from './utils.js';

export function repairAndParseJson(text) {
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

export function extractBalancedObjects(text) {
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

export function extractObjectAroundKey(text, keyToken) {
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

export function parseChunkStream(text, chunks) {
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

export function parseUsageChunks(html) {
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

export function predictRunOut(pct, elapsedMs, resetAt, windowMs, now = Date.now()) {
    if (pct < 3 || pct >= 100) return null;
    const minRatio = windowMs <= CFG.sessionWindowMs ? 0.05 : 0.02;
    if (elapsedMs < windowMs * minRatio) return null;
    const rate = pct / elapsedMs;
    if (rate <= 0) return null;
    const remainMs = (100 - pct) / rate;
    const resetRemain = resetAt - now;
    if (remainMs >= resetRemain) return null;
    return remainMs;
}

export function parseTier(rawTier) {
    const raw = String(rawTier || '').trim().toUpperCase();
    if (!raw) return null;
    if (/ULTRA_?LITE|TIER_?NEON|(?:^|_)NEON(?:_|$)/.test(raw)) return 'ULTRA_LITE';
    if (/TIER_?2|ULTRA/.test(raw)) return 'ULTRA';
    if (/TIER_?1|PRO/.test(raw)) return 'PRO';
    if (/(?:^|_)LITE(?:_|$)|PLUS/.test(raw)) return 'PLUS';
    if (/FREE|BASIC(?:_?USER)?|TIER_?0/.test(raw)) return 'FREE';
    return null;
}

export function findUsageInfo(root) {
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

export function scanTier(root) {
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

export function inferTierFromFlags(root) {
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

export function compute(data, planHint = null, now = Date.now()) {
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
            const elapsedMs = Math.max(0, now - (resetAt - windowMs));
            elapsed = clamp(elapsedMs / windowMs, 0, 1);
            runOutMs = predictRunOut(pct, elapsedMs, resetAt, windowMs, now);
        }
        return { pct, level: levelOf(pct), resetAt: hasReset ? resetAt : null, elapsed, runOutMs };
    };

    return {
        tier,
        session: pool('GXU_FIVE_HOURLY', CFG.sessionWindowMs),
        weekly: pool('GXU_WEEKLY', CFG.weeklyWindowMs),
    };
}
