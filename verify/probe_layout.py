"""probe_layout.py：量 #gut 与输入区/标签页的相对位置，看有没有溢出遮挡。"""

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
        try:
            await page.wait_for_function("() => !!document.getElementById('gut')", timeout=25000)
        except Exception:  # noqa: BLE001
            print("[x] not mounted")
            await browser.close()
            return
        await page.wait_for_timeout(5000)
        await page.evaluate(
            """() => document.getElementById('gut').dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', bubbles: false }))"""
        )
        await page.wait_for_timeout(1200)

        info = await page.evaluate(
            """() => {
                const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) }; };
                const gut = document.getElementById('gut');
                const parent = gut.parentElement;
                const sels = [
                  ['#gut', '#gut'],
                  ['gut-parent', null],
                  ['composer', 'rich-textarea'],
                  ['input-area', 'input-area-v2, .input-area-container, .text-input-field'],
                  ['tabs', 'bard-mode-switcher, .mode-switcher'],
                  ['textarea', 'textarea'],
                  ['contenteditable', '[contenteditable="true"]'],
                ];
                const out = {};
                for (const [name, sel] of sels) {
                    if (!sel) { out[name] = { tag: parent?.tagName, cls: parent?.className, rect: rect(parent) }; continue; }
                    const el = document.querySelector(sel);
                    out[name] = el ? { tag: el.tagName, cls: String(el.className).slice(0, 60), rect: rect(el) } : null;
                }
                out['gut-cs'] = (() => { const cs = getComputedStyle(gut); return { margin: cs.margin, zIndex: cs.zIndex }; })();
                return out;
            }"""
        )
        for k, v in info.items():
            print(k, '->', v)
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
