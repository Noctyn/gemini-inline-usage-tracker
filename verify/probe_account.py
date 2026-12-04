"""probe_account.py：确认「页面显示哪个账号」与「/usage 返回哪个账号」，以及当前是否又变成 Free。"""

import asyncio
import json
import pathlib
import re

from patchright.async_api import async_playwright

from verify_usage import SCRIPT_FILE, build_parser_js, load_cookies

APP_URL = "https://gemini.google.com/u/0/app"


async def main() -> None:
    cookies = load_cookies()
    userscript = SCRIPT_FILE.read_text(encoding="utf-8")
    parser_js = build_parser_js()

    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        ctx = await browser.new_context(locale="zh-CN", timezone_id="Asia/Shanghai", viewport={"width": 1280, "height": 900})
        await ctx.add_cookies(cookies)
        page = await ctx.new_page()
        for _ in range(3):
            try:
                await page.goto(APP_URL, wait_until="domcontentloaded", timeout=45000)
                break
            except Exception:  # noqa: BLE001
                await page.wait_for_timeout(2500)
        await page.wait_for_timeout(5000)

        dom = await page.evaluate(
            """() => {
                const q = (s) => document.querySelector(s);
                const txt = (s) => (q(s)?.textContent || '').trim();
                return {
                    url: location.pathname + location.search,
                    base: q('base')?.getAttribute('href') || null,
                    signOutHref: q('a[href*="SignOutOptions"]')?.href || null,
                    footerEmail: txt('sidenav-mavatar-footer .mavatar-user-info, .mavatar-footer-left .mavatar-user-info'),
                    footerTier: txt('sidenav-mavatar-footer .mavatar-tier-label'),
                    footerRaw: (q('sidenav-mavatar-footer')?.innerText || '').replace(/\\s+/g, ' ').slice(0, 160),
                };
            }"""
        )
        print("[dom]", json.dumps(dom, ensure_ascii=False, indent=1))

        for path in ("/u/0/usage", "/u/1/usage", "/u/2/usage", "/usage"):
            got = await page.evaluate(
                """async (p) => {
                    try {
                        const r = await fetch(p, { credentials: 'include', cache: 'no-store' });
                        return { status: r.status, text: await r.text() };
                    } catch (e) { return { status: -1, text: String(e) }; }
                }""",
                path,
            )
            html = got["text"]
            emails = sorted(set(re.findall(r"[\\w.+-]+@[\\w-]+\\.[\\w.]+", html)))
            result = await page.evaluate(parser_js, html) if got["status"] == 200 else {"error": got["status"]}
            print(f"\n=== {path} status={got['status']} len={len(html)}")
            print("  emails in html:", emails[:6])
            print("  parse:", json.dumps({k: result.get(k) for k in ("found", "isFree", "tier", "rawSubscriptionTier", "poolsCount", "sessionPct", "weeklyPct", "oldPathFound", "viewerNull", "error")}, ensure_ascii=False))

        # 脚本自身在页面上渲染成什么
        await page.evaluate(userscript)
        await page.wait_for_timeout(7000)
        ui = await page.evaluate(
            """() => {
                const el = document.getElementById('gut');
                if (!el) return null;
                return { raw: (el.innerText || '').replace(/\\s+/g, ' ').slice(0, 120) };
            }"""
        )
        print("\n[ui]", ui)
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
