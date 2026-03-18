"""Automated screenshot capture for README.
Requires: pip install playwright && python -m playwright install chromium
Requires: server running on localhost:8000 with a model loaded.
"""

import asyncio
import json
import time
import httpx
from playwright.async_api import async_playwright

BASE = "http://localhost:8000"
OUT = "docs"

CHAT_MSGS = [
    {"role": "system", "content": "You are a helpful assistant."},
    {"role": "user", "content": "Explain the concept of entropy in information theory in simple terms."},
]


async def wait_for_analysis(page, timeout=30_000):
    """Wait until analyzing is done (button re-enables)."""
    await page.wait_for_function(
        "() => !document.querySelector('.btn-primary')?.disabled",
        timeout=timeout,
    )
    await page.wait_for_timeout(600)


async def main():
    # --- Pre-load analysis data via API so the page has something to show ---
    async with httpx.AsyncClient(base_url=BASE, timeout=60) as client:
        status = (await client.get("/api/status")).json()
        if not status["loaded"]:
            print("No model loaded! Load a model first.")
            return
        print(f"Model: {status['model_id']}")

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        ctx = await browser.new_context(
            viewport={"width": 1440, "height": 900},
            device_scale_factor=2,
        )
        page = await ctx.new_page()

        # ----- Load app -----
        await page.goto(BASE, wait_until="networkidle")
        await page.wait_for_timeout(1000)

        # ----- Fill in chat messages -----
        # Clear default and type new ones
        # System message
        system_ta = page.locator("textarea").first
        await system_ta.fill(CHAT_MSGS[0]["content"])

        # User message
        user_ta = page.locator("textarea").nth(1)
        await user_ta.fill(CHAT_MSGS[1]["content"])

        await page.wait_for_timeout(300)

        # ----- 1. Click Analyze -----
        analyze_btn = page.locator("button.btn-primary", has_text="Analyze")
        await analyze_btn.click()
        await wait_for_analysis(page)
        await page.wait_for_timeout(800)

        # ----- HERO: Full app screenshot -----
        await page.screenshot(path=f"{OUT}/hero.png", full_page=False)
        print("Captured: hero.png")

        # ----- 2. Heatmap tab (should already be active) -----
        # Click on a mid-sequence token to show probability chart
        tokens = page.locator(".heatmap-token")
        count = await tokens.count()
        if count > 5:
            await tokens.nth(5).click()
            await page.wait_for_timeout(400)
        await page.screenshot(path=f"{OUT}/heatmap.png", full_page=True)
        print("Captured: heatmap.png")

        # ----- 3. Token Tree tab -----
        tree_tab = page.locator(".tab-btn", has_text="Token Tree")
        await tree_tab.click()
        await page.wait_for_timeout(300)

        # Click "Tree 탐색" button
        tree_btn = page.locator("button.btn-ghost", has_text="Tree")
        if await tree_btn.count() > 0:
            await tree_btn.click()
            await page.wait_for_timeout(3000)  # wait for tree data

        await page.screenshot(path=f"{OUT}/tree.png", full_page=True)
        print("Captured: tree.png")

        # ----- 4. Step Player tab -----
        step_tab = page.locator(".tab-btn", has_text="Step Player")
        await step_tab.click()
        await page.wait_for_timeout(300)

        # Advance the player a few steps
        step_fwd = page.locator(".step-controls button", has_text="▶").first
        for _ in range(8):
            await step_fwd.click()
            await page.wait_for_timeout(150)

        await page.wait_for_timeout(400)
        await page.screenshot(path=f"{OUT}/step_player.png", full_page=True)
        print("Captured: step_player.png")

        # ----- 5. Rollout tab -----
        rollout_tab = page.locator(".tab-btn", has_text="Rollout")
        await rollout_tab.click()
        await page.wait_for_timeout(300)

        # Start rollout
        start_btn = page.locator("button.btn-primary", has_text="Start Rollout")
        if await start_btn.count() > 0:
            await start_btn.click()
            await page.wait_for_timeout(3000)

        # Pick a few tokens manually
        for _ in range(5):
            candidates = page.locator(".rollout-candidate")
            if await candidates.count() > 0:
                await candidates.first.click()
                await page.wait_for_timeout(1500)

        await page.screenshot(path=f"{OUT}/rollout.png", full_page=True)
        print("Captured: rollout.png")

        # ----- 6. Go back to heatmap for chat template view -----
        heatmap_tab = page.locator(".tab-btn", has_text="Heatmap")
        await heatmap_tab.click()
        await page.wait_for_timeout(300)

        # Scroll to chat template comparison
        template = page.locator(".template-compare")
        if await template.count() > 0:
            await template.scroll_into_view_if_needed()
            await page.wait_for_timeout(300)
            await template.screenshot(path=f"{OUT}/chat_template.png")
            print("Captured: chat_template.png")

        await browser.close()

    print(f"\nAll screenshots saved to {OUT}/")


if __name__ == "__main__":
    asyncio.run(main())
