"""端到端验证：带 Cookie 打开 Gemini 对话页，注入 userscript，截图并读取面板文本。"""

import asyncio
import pathlib

from patchright.async_api import async_playwright

from verify_usage import SCRIPT_FILE, load_cookies

APP_URL = "https://gemini.google.com/u/0/app"
SHOT = pathlib.Path(__file__).resolve().parent / "panel.png"


async def run() -> None:
    cookies = load_cookies()
    userscript = SCRIPT_FILE.read_text(encoding="utf-8")

    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        ctx = await browser.new_context(locale="zh-CN", timezone_id="Asia/Shanghai", viewport={"width": 1440, "height": 900})
        await ctx.add_cookies(cookies)
        page = await ctx.new_page()
        page.on("console", lambda m: print(f"[console:{m.type}] {m.text}") if "Gemini Usage" in m.text else None)

        page.on("pageerror", lambda e: print(f"[pageerror] {e}"))
        page.on("console", lambda m: print(f"[console:{m.type}] {m.text[:300]}"))

        # 页面启用了 Trusted Types，add_script_tag 会被拦；这里用 Runtime.evaluate 注入（相当于 document-idle 执行）
        await page.goto(APP_URL, wait_until="domcontentloaded", timeout=60000)
        await page.wait_for_timeout(5000)

        if "accounts.google.com" in page.url:
            print("[x] 登录态失效")
            await browser.close()
            return

        await page.evaluate(userscript)
        await page.wait_for_timeout(9000)

        mounted = await page.evaluate("() => Boolean(document.getElementById('gut'))")
        print(f"[i] #gut mounted: {mounted}")

        async def read_panel(tag: str) -> None:
            text = await page.evaluate(
                """() => {
                    const el = document.getElementById('gut');
                    if (!el) return null;
                    const badge = el.querySelector('.gut-tier');
                    return {
                        raw: (el.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 300),
                        tierText: badge?.textContent?.trim() ?? null,
                        tierHidden: badge?.hidden ?? null,
                        tierData: badge?.dataset?.tier ?? null,
                        boxText: (el.querySelector('.gut-panel')?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 300),
                        mentionsFree: /\\bFree\\b/.test(el.innerText || ''),
                    };
                }"""
            )
            print(f"[=] {tag}: {text}")

        await read_panel("strip")

        # 徽标在悬停面板里，hover 一下再读
        await page.hover("#gut")
        await page.wait_for_timeout(1500)
        await read_panel("panel")

        await page.screenshot(path=str(SHOT), full_page=False)
        print(f"[i] screenshot -> {SHOT}")
        await browser.close()


if __name__ == "__main__":
    asyncio.run(run())
