"""不同主题/宽度下的面板截图：python shot_variants.py"""

import asyncio
import pathlib
import sys

from patchright.async_api import async_playwright

from verify_usage import SCRIPT_FILE, load_cookies

APP_URL = "https://gemini.google.com/u/0/app"
OUT = pathlib.Path(__file__).resolve().parent


async def shot(page, name: str) -> None:
    box = await page.evaluate(
        """() => { const r = document.getElementById('gut').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }"""
    )
    await page.screenshot(
        path=str(OUT / f"{name}.png"),
        clip={"x": max(0, box["x"] - 20), "y": max(0, box["y"] - 330), "width": min(box["w"] + 40, 1280 - max(0, box["x"] - 20)), "height": min(box["h"] + 345, 860)},
    )
    print(f"[i] {name} -> {OUT / f'{name}.png'}")


async def main() -> None:
    width = int(sys.argv[1]) if len(sys.argv) > 1 else 1280
    dark = "--dark" in sys.argv
    cookies = load_cookies()
    userscript = SCRIPT_FILE.read_text(encoding="utf-8")
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        ctx = await browser.new_context(
            locale="zh-CN", timezone_id="Asia/Shanghai",
            viewport={"width": width, "height": 860}, device_scale_factor=2,
        )
        await ctx.add_cookies(cookies)
        page = await ctx.new_page()
        for _ in range(3):
            try:
                await page.goto(APP_URL, wait_until="domcontentloaded", timeout=45000)
                break
            except Exception:  # noqa: BLE001
                await page.wait_for_timeout(2500)
        await page.wait_for_timeout(4500)
        await page.evaluate(userscript)
        try:
            await page.wait_for_function("() => !!document.getElementById('gut')", timeout=25000)
        except Exception:  # noqa: BLE001
            print("[x] not mounted")
            await browser.close()
            return
        await page.wait_for_timeout(4500)
        if dark:
            await page.evaluate("""() => { document.getElementById('gut').dataset.theme = 'dark'; }""")
        await page.evaluate(
            """() => document.getElementById('gut').dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', bubbles: false }))"""
        )
        await page.wait_for_timeout(1400)
        await shot(page, f"shot-{width}{'-dark' if dark else ''}")
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
