"""probe_alpha.py：面板/常驻条的实际透明度，以及它们压住了输入框哪些部分。"""

import asyncio

from patchright.async_api import async_playwright

from verify_usage import SCRIPT_FILE, load_cookies

APP_URL = "https://gemini.google.com/u/0/app"


async def main() -> None:
    cookies = load_cookies()
    userscript = SCRIPT_FILE.read_text(encoding="utf-8")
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
        await page.evaluate(userscript)
        await page.wait_for_function("() => !!document.getElementById('gut')", timeout=25000)
        await page.wait_for_timeout(5000)
        await page.evaluate(
            """() => document.getElementById('gut').dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', bubbles: false }))"""
        )
        await page.wait_for_timeout(1200)

        out = await page.evaluate(
            """() => {
                const cs = (sel) => {
                    const el = document.querySelector(sel);
                    if (!el) return null;
                    const s = getComputedStyle(el);
                    return { bg: s.backgroundColor, filter: s.backdropFilter || s.webkitBackdropFilter };
                };
                const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) }; };
                return {
                    panel: cs('#gut .gut-panel'),
                    panelRect: r('#gut .gut-panel'),
                    strip: cs('#gut .gut-strip'),
                    stripRect: r('#gut .gut-strip'),
                    composerCard: cs('.input-area-container'),
                    composerRect: r('.input-area-container'),
                    textareaRect: r('rich-textarea'),
                    placeholder: (document.querySelector('.ql-editor')?.textContent || '').slice(0, 30),
                };
            }"""
        )
        print(out)
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
