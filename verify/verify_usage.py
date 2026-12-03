"""用 .env 里的 Cookie + patchright 验证 /usage 解析逻辑（直接复用 userscript 里的函数）。"""

import asyncio
import json
import pathlib
import sys

from patchright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
ENV_FILE = ROOT / ".env"
SCRIPT_FILE = ROOT / "gemini-usage-tracker.user.js"
USAGE_URL = "https://gemini.google.com/u/0/usage"


def load_cookies() -> list[dict]:
    text = ENV_FILE.read_text(encoding="utf-8", errors="replace")
    idx = text.find("COOKIE=")
    if idx == -1:
        sys.exit("COOKIE not found in .env")
    raw = text[idx + len("COOKIE="):].split("\n", 1)[0].strip()
    raw = raw.strip().strip('"').strip("'")

    cookies = []
    for part in raw.split(";"):
        part = part.strip()
        if not part or "=" not in part:
            continue
        name, value = part.split("=", 1)
        name = name.strip()
        if not name or not value:
            continue
        cookies.append(
            {
                "name": name,
                "value": value,
                "domain": ".google.com",
                "path": "/",
                "secure": True,
                "httpOnly": False,
                "sameSite": "Lax",
            }
        )
    return cookies


def build_parser_js() -> str:
    """从 userscript 里切出 parseTier / findUsageInfo / scanTier，保证验证的是同一份实现。"""
    src = SCRIPT_FILE.read_text(encoding="utf-8")
    start = src.index("    function parseTier(")
    end = src.index("    function compute(")
    funcs = src[start:end]

    body = r"""
        const collectTierKeys = (root) => {
            const out = [];
            const seen = new Set();
            const walk = (n) => {
                if (!n || typeof n !== 'object' || seen.has(n)) return;
                seen.add(n);
                for (const [k, v] of Object.entries(n)) {
                    if (typeof v === 'string' && /tier|plan/i.test(k)) out.push([k, v]);
                    else if (v && typeof v === 'object') walk(v);
                }
            };
            walk(root);
            return out;
        };

        let fullChunk = '';
        for (const m of html.matchAll(/<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/gi)) {
            const content = (m[1] || '').trim();
            if (!content.startsWith('{') || !content.includes('"chunk"')) continue;
            try {
                const parsed = JSON.parse(content);
                for (const ev of parsed.events || []) if (ev.kind === 'chunk') fullChunk += ev.chunk;
            } catch { /* ignore */ }
        }
        if (!fullChunk) return { error: 'no chunk in html', htmlLen: html.length };

        const arr = JSON.parse(fullChunk);
        const oldPath = (Array.isArray(arr) ? arr : [])
            .map((i) => i?.data?.viewer?.rpcs?.getUsageInfo)
            .find(Boolean) || null;

        let info = findUsageInfo(arr);
        let tierSource = info ? 'inline' : 'none';
        if (info && !info.subscriptionTier) {
            const hint = scanTier(arr);
            const hasPools = Array.isArray(info.pools) && info.pools.length > 0;
            if (hint && (hint !== 'FREE' || !hasPools)) { info = { ...info, subscriptionTier: hint }; tierSource = 'scanTier'; }
        }

        const pools = (info && Array.isArray(info.pools)) ? info.pools : [];
        const pctOf = (type) => {
            const p = pools.find((x) => x?.poolType === type);
            return p ? Math.round((Number(p.percentageUsed) || 0) * 10000) / 100 : null;
        };
        const resetOf = (type) => pools.find((x) => x?.poolType === type)?.gxu?.windowRefreshesAt ?? null;

        const parsedTier = info ? parseTier(info.subscriptionTier) : null;
        const flagTier = inferTierFromFlags(arr);
        // 与 compute() 保持同一优先级：徽标(DOM) > 接口旗标 > subscriptionTier
        let tier = parsedTier === 'PRO' && flagTier === 'PLUS' ? 'PLUS' : parsedTier || flagTier || null;
        if (pools.length > 0 && tier === 'FREE') tier = null;
        const isFree = pools.length === 0 && (Boolean(info?.isFree) || parsedTier === 'FREE');

        return {
            htmlLen: html.length,
            chunkLen: fullChunk.length,
            oldPathFound: Boolean(oldPath),
            oldPathPoolCount: oldPath ? (oldPath.pools || []).length : null,
            found: Boolean(info),
            isFree,
            tier,
            rawSubscriptionTier: info?.subscriptionTier ?? null,
            flagTier: inferTierFromFlags(arr),
            tierSource,
            poolsCount: pools.length,
            poolTypes: pools.map((p) => p.poolType),
            sessionPct: pctOf('GXU_FIVE_HOURLY'),
            weeklyPct: pctOf('GXU_WEEKLY'),
            sessionResetsAt: resetOf('GXU_FIVE_HOURLY'),
            weeklyResetsAt: resetOf('GXU_WEEKLY'),
            useOverageAiCredits: info?.useOverageAiCredits ?? null,
            bannerInHtml: html.includes('gemini_out_of_quota_input_inline_upgrade_banner'),
            viewerNull: (Array.isArray(arr) ? arr : []).some((i) => i?.data && i.data.viewer === null),
            tierLikeFields: collectTierKeys(arr).slice(0, 20),
        };
    """
    return "(html) => {\n" + funcs + "\n" + body + "\n}"


async def run(headless: bool) -> None:
    cookies = load_cookies()
    print(f"[i] cookies parsed: {len(cookies)} (header check: {[c['name'] for c in cookies][:6]}...)")

    parser_js = build_parser_js()

    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=headless)
        ctx = await browser.new_context(locale="zh-CN", timezone_id="Asia/Shanghai")
        await ctx.add_cookies(cookies)
        page = await ctx.new_page()

        await page.goto(USAGE_URL, wait_until="domcontentloaded", timeout=60000)
        await page.wait_for_timeout(3500)

        url = page.url
        title = await page.title()
        print(f"[i] landed: {url}")
        print(f"[i] title : {title}")

        if "accounts.google.com" in url:
            print("[x] 被重定向到登录页 —— Cookie 已失效")
            await browser.close()
            return

        # 页面 DOM 的旁证：标题/正文里的套餐字样
        dom = await page.evaluate(
            """() => {
                const t = (document.body?.innerText || '').replace(/\\s+/g, ' ');
                return { head: t.slice(0, 240) };
            }"""
        )
        print(f"[i] dom head: {dom['head'][:200]}")

        # 用页面内 fetch 复现脚本的行为
        html = await page.evaluate(
            """async () => {
                const res = await fetch(location.pathname + location.search, { credentials: 'include', cache: 'no-store' });
                return { ok: res.ok, status: res.status, text: await res.text() };
            }"""
        )
        print(f"[i] in-page fetch status: {html['status']}, htmlLen={len(html['text'])}")

        result = await page.evaluate(parser_js, html["text"])
        print("[=] parse result:")
        print(json.dumps(result, ensure_ascii=False, indent=2))

        await browser.close()


if __name__ == "__main__":
    headless = "--headed" not in sys.argv
    asyncio.run(run(headless))
