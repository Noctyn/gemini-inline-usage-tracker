import { CFG } from './config.js';
import { S } from './state.js';
import {
    findUsageInfo,
    inferTierFromFlags,
    parseTier,
    parseUsageChunks,
    scanTier,
} from './parser.js';

export function getCurrentUser() {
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

export function detectPlanBadge() {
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

export async function fetchUsage(force) {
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
