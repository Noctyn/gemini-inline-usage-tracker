"""量一下 #gut / strip / panel 的实际几何，定位截图里的左右不对齐。"""

import asyncio
import pathlib

from patchright.async_api import async_playwright

from verify_usage import SCRIPT_FILE, load_cookies

APP_URL = "https://gemini.google.com/u/0/app"


async def main() -> None:
    cookies = load_cookies()
    userscript = SCRIPT_FILE.read_text(encoding="utf-8")
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        ctx = await browser.new_context(locale="zh-CN", timezone_id="Asia/Shanghai", viewport={"width": 1440, "height": 900})
        await ctx.add_cookies(cookies)
        page = await ctx.new_page()
        await page.goto(APP_URL, wait_until="domcontentloaded", timeout=60000)
        await page.wait_for_timeout(5000)
        await page.evaluate(userscript)
        try:
            await page.wait_for_function("() => !!document.getElementById('gut')", timeout=25000)
        except Exception:  # noqa: BLE001
            print("[x] #gut not mounted")
        await page.wait_for_timeout(6000)
        await page.evaluate(
            """() => {
                const el = document.getElementById('gut');
                if (!el) return;
                el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', bubbles: false }));
            }"""
        )
        await page.wait_for_timeout(1200)

        geo = await page.evaluate(
            """() => {
                const r = (sel) => {
                    const el = document.querySelector(sel);
                    if (!el) return null;
                    const b = el.getBoundingClientRect();
                    const cs = getComputedStyle(el);
                    return {
                        sel, x: Math.round(b.x), right: Math.round(b.right), w: Math.round(b.width),
                        pad: cs.padding, margin: cs.margin, radius: cs.borderRadius,
                        left: cs.left, rightCss: cs.right, transform: cs.transform,
                    };
                };
                return [r('#gut'), r('#gut .gut-strip'), r('#gut .gut-panel'), r('#gut .gut-rows')];
            }"""
        )
        for g in geo:
            print(g)
        await page.screenshot(path=str(pathlib.Path(__file__).parent / "geo.png"))
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
