# Regenerate README screenshots: from the repo root, run `python3 -m http.server 8766 &` then `python3 test/shots.py`, then resize the *-raw.png files to 1600px wide as docs/screenshots/<name>.png.
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome"); errs=[]
    pg=b.new_page(viewport={"width":1440,"height":900},device_scale_factor=2); pg.on("pageerror",lambda e: errs.append(str(e)))
    import datetime
    pg.clock.install(time=datetime.datetime(2026, 12, 2, 11, 0))  # demo data is built around Wed Dec 2; keep shots the same any day
    pg.goto("http://localhost:8766/test/demo.html"); pg.wait_for_function("window.ready"); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(500)
    pg.click("#rp-topbar-btn"); pg.wait_for_timeout(400)
    panel=lambda: pg.locator(".rp-panel")
    pg.click("[data-view=day]"); pg.wait_for_timeout(400); panel().screenshot(path="docs/screenshots/today-raw.png")
    pg.locator(".rp-dayright .rp-card", has_text="Finalize homepage wireframes").locator(".rp-ctxbtn").click(); pg.wait_for_selector(".rp-modal"); pg.wait_for_timeout(300)
    bb=panel().bounding_box(); pg.screenshot(path="docs/screenshots/context-raw.png", clip=bb)
    pg.locator(".rp-modal button", has_text="Close").first.click(); pg.wait_for_timeout(200)
    pg.click("[data-view=schedule]"); pg.wait_for_timeout(500); panel().screenshot(path="docs/screenshots/schedule-raw.png")
    pg.click("[data-view=stats]"); pg.wait_for_timeout(500); pg.locator(".rp-strow").first.click(); pg.wait_for_timeout(300); panel().screenshot(path="docs/screenshots/stats-raw.png")
    pg.locator(".rp-stats .rp-scroll").evaluate("e=>e.scrollTop=e.scrollHeight"); pg.wait_for_timeout(200); panel().screenshot(path="docs/screenshots/stats-more-raw.png")
    pg.click("[data-view=days]"); pg.wait_for_timeout(500); panel().screenshot(path="docs/screenshots/days-raw.png")
    pg.click("[data-view=weeks]"); pg.wait_for_timeout(500); panel().screenshot(path="docs/screenshots/weeks-raw.png")
    pg.set_viewport_size({"width":1800,"height":950}); pg.click("[data-view=master]"); pg.wait_for_timeout(300)
    pg.locator(".rp-mitem", has_text="Work").first.click(); pg.wait_for_timeout(200)
    pg.locator(".rp-mitem", has_text="Website redesign").first.click(); pg.wait_for_timeout(200)
    pg.locator(".rp-mcol").last.locator(".rp-mtask .rp-meta").first.click(); pg.wait_for_timeout(300)
    pg.mouse.move(1430,890); pg.evaluate("document.querySelector('.rp-miller').scrollLeft=0"); pg.wait_for_timeout(200); panel().screenshot(path="docs/screenshots/master-raw.png")
    pg.click("[data-proc='open:triage']"); pg.wait_for_timeout(400); panel().screenshot(path="docs/screenshots/triage-raw.png")
    pg.locator("[data-proc^='one:']").last.click(); pg.wait_for_timeout(400); panel().screenshot(path="docs/screenshots/triage-one-raw.png")
    print("errors:",errs or "none")
