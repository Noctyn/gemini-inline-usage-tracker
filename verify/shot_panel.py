"""截图：#gut 的常驻条 + 展开面板（紧贴元素裁剪，便于看设计细节）。"""

import asyncio
import pathlib
import sys

from patchright.async_api import async_playwright

from verify_usage import SCRIPT_FILE, load_cookies

APP_URL = "https://gemini.google.com/u/0/app"
OUT = pathlib.Path(__file__).resolve().parent


async def main() -> None:
    cookies = load_cookies()
    userscript = SCRIPT_FILE.read_text(encoding="utf-8")
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        ctx = await browser.new_context(locale="zh-CN", timezone_id="Asia/Shanghai", viewport={"width": 1280, "height": 860}, device_scale_factor=2)
        await ctx.add_cookies(cookies)
        page = await ctx.new_page()
        await page.goto(APP_URL, wait_until="domcontentloaded", timeout=60000)
        await page.wait_for_timeout(5000)
        await page.evaluate(userscript)
        try:
            await page.wait_for_function("() => !!document.getElementById('gut')", timeout=25000)
        except Exception:  # noqa: BLE001
            print("[x] #gut not mounted")
            await browser.close()
            return
        await page.wait_for_timeout(5000)
        await page.evaluate(
            """() => {
                const el = document.getElementById('gut');
                el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', bubbles: false }));
            }"""
        )
        await page.wait_for_timeout(1500)

        box = await page.evaluate(
            """() => {
                const r = document.getElementById('gut').getBoundingClientRect();
                return { x: r.x, y: r.y, w: r.width, h: r.height };
            }"""
        )
        clip = {
            "x": max(0, box["x"] - 28),
            "y": max(0, box["y"] - 330),
            "width": box["w"] + 56,
            "height": min(400, box["h"] + 340),
        }
        await page.screenshot(path=str(OUT / "shot.png"), clip=clip)
        print("[i] box", box)
        print(f"[i] shot -> {OUT / 'shot.png'}")
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
