"""整页截图：看面板/常驻条与下方输入框的关系。"""

import asyncio
import pathlib

from patchright.async_api import async_playwright

from verify_usage import SCRIPT_FILE, load_cookies

APP_URL = "https://gemini.google.com/u/0/app"
OUT = pathlib.Path(__file__).resolve().parent


async def main() -> None:
    cookies = load_cookies()
    userscript = SCRIPT_FILE.read_text(encoding="utf-8")
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        ctx = await browser.new_context(locale="zh-CN", timezone_id="Asia/Shanghai", viewport={"width": 1280, "height": 900}, device_scale_factor=2)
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
        try:
            await page.wait_for_function("() => !!document.getElementById('gut')", timeout=25000)
        except Exception:  # noqa: BLE001
            print("[x] not mounted")
            await browser.close()
            return
        await page.wait_for_timeout(5000)
        await page.screenshot(path=str(OUT / "page-idle.png"))

        await page.evaluate(
            """() => document.getElementById('gut').dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', bubbles: false }))"""
        )
        await page.wait_for_timeout(1400)
        await page.screenshot(path=str(OUT / "page-open.png"))

        # 底部区域特写（常驻条 + 输入框）
        box = await page.evaluate(
            """() => {
                const g = document.getElementById('gut').getBoundingClientRect();
                return { x: g.x, y: g.y, w: g.width, h: g.height };
            }"""
        )
        await page.screenshot(
            path=str(OUT / "page-bottom.png"),
            clip={"x": max(0, box["x"] - 40), "y": box["y"] - 10, "width": min(box["w"] + 80, 1200), "height": 150},
        )
        print("[i] box", box)
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
