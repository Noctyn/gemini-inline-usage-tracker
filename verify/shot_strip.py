"""常驻条特写：看进度条与文字的对齐细节。"""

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
        ctx = await browser.new_context(locale="zh-CN", timezone_id="Asia/Shanghai", viewport={"width": 1280, "height": 860}, device_scale_factor=3)
        await ctx.add_cookies(cookies)
        page = await ctx.new_page()
        for attempt in range(3):
            try:
                await page.goto(APP_URL, wait_until="domcontentloaded", timeout=45000)
                break
            except Exception as err:  # noqa: BLE001
                print(f"[!] goto attempt {attempt + 1} failed: {err.__class__.__name__}")
                await page.wait_for_timeout(3000)
        else:
            await browser.close()
            return
        await page.wait_for_timeout(5000)
        await page.evaluate(userscript)
        try:
            await page.wait_for_function("() => !!document.getElementById('gut')", timeout=25000)
        except Exception:  # noqa: BLE001
            print("[x] not mounted")
            await browser.close()
            return
        await page.wait_for_timeout(5000)
        # 分别截：未悬停 / 悬停
        for tag, hover in (("strip-idle", False), ("strip-hover", True)):
            if hover:
                await page.evaluate(
                    """() => document.getElementById('gut').dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', bubbles: false }))"""
                )
                await page.wait_for_timeout(1200)
            box = await page.evaluate(
                """() => {
                    const el = document.querySelector('#gut .gut-strip');
                    const r = el.getBoundingClientRect();
                    return { x: r.x, y: r.y, w: r.width, h: r.height };
                }"""
            )
            await page.screenshot(
                path=str(OUT / f"{tag}.png"),
                clip={"x": box["x"] - 6, "y": box["y"] - 6, "width": box["w"] + 12, "height": box["h"] + 12},
            )
            print(f"[i] {tag} box", box)
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
