"""探查：Plus/Pro 到底在哪儿能区分出来（DOM 徽标 + /usage chunk 里的全部相关字段 + 账号页数据）。"""

import asyncio
import json
import pathlib

from patchright.async_api import async_playwright

from verify_usage import SCRIPT_FILE, load_cookies

APP_URL = "https://gemini.google.com/u/0/app"
USAGE_URL = "https://gemini.google.com/u/0/usage"


async def main() -> None:
    cookies = load_cookies()
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        ctx = await browser.new_context(locale="zh-CN", timezone_id="Asia/Shanghai", viewport={"width": 1440, "height": 900})
        await ctx.add_cookies(cookies)

        page = await ctx.new_page()
        await page.goto(USAGE_URL, wait_until="domcontentloaded", timeout=60000)
        await page.wait_for_timeout(3500)

        html = await page.evaluate(
            """async () => (await (await fetch(location.pathname + location.search, {credentials:'include'})).text())"""
        )
        chunk = await page.evaluate(
            """(html) => {
                let out = '';
                for (const m of html.matchAll(/<script(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/script>/gi)) {
                    const c = (m[1] || '').trim();
                    if (!c.startsWith('{') || !c.includes('"chunk"')) continue;
                    try { const j = JSON.parse(c); for (const e of j.events || []) if (e.kind === 'chunk') out += e.chunk; } catch {}
                }
                return out;
            }""",
            html,
        )
        print("=== chunk (pretty, first 6000) ===")
        try:
            print(json.dumps(json.loads(chunk), ensure_ascii=False, indent=1)[:6000])
        except Exception as e:  # noqa: BLE001
            print("parse fail", e, chunk[:2000])

        # 顺手看看 chunk 里所有跟 plus/pro/tier/one 有关的字段
        data = json.loads(chunk)
        hits = []
        seen = set()

        def walk(n, path=""):
            if not n or not isinstance(n, (dict, list)) or id(n) in seen:
                return
            seen.add(id(n))
            if isinstance(n, dict):
                for k, v in n.items():
                    p = f"{path}.{k}"
                    if isinstance(v, (str, int, bool)) and any(t in k.lower() for t in ("tier", "plan", "subscri", "one", "plus", "prod", "entitle")):
                        hits.append((p, v))
                    walk(v, p)
            else:
                for i, v in enumerate(n):
                    walk(v, f"{path}[{i}]")

        walk(data)
        print("=== tier-ish fields ===")
        for h in hits[:40]:
            print(" ", h)

        # 账号页/应用页 DOM 里的 Plus 徽标
        await page.goto(APP_URL, wait_until="domcontentloaded", timeout=60000)
        await page.wait_for_timeout(4500)
        dom = await page.evaluate(
            """() => {
                const out = [];
                const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
                while (walker.nextNode()) {
                    const t = (walker.currentNode.nodeValue || '').trim();
                    if (!/^(Plus|Pro|Ultra|Free|Google AI Plus|Google AI Pro|Google AI Ultra)$/i.test(t)) continue;
                    const el = walker.currentNode.parentElement;
                    if (!el) continue;
                    const r = el.getBoundingClientRect();
                    const chain = [];
                    let n = el;
                    for (let i = 0; i < 6 && n; i++, n = n.parentElement) {
                        chain.push(n.tagName.toLowerCase() + (n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\\s+/).slice(0, 3).join('.') : ''));
                    }
                    out.push({
                        text: t, rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
                        font: getComputedStyle(el).fontSize, chain,
                    });
                }
                return out.slice(0, 20);
            }"""
        )
        print("=== DOM plan labels ===")
        for d in dom:
            print(" ", json.dumps(d, ensure_ascii=False))

        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
