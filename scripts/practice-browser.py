"""Run against a production preview with Python Playwright and Chromium."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as tools:
    browser = tools.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(
        locale="en-US", viewport={"width": 320, "height": 568},
        has_touch=True, is_mobile=True, reduced_motion="reduce",
    )
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""
        crypto.getRandomValues = a => a.fill(18)
        window.port = {}
        navigator.requestMIDIAccess = async () => ({inputs:new Map([['test',port]])})
        const Base = window.AudioContext
        window.AudioContext = class extends Base {
          constructor(...args) { super(...args); window.ac = this }
        }
    """)
    page.goto(os.getenv("BASE_URL", "http://localhost:4173/"))
    def tap(name):
        page.get_by_role("button", name=name, exact=True).tap()

    def fits():
        assert page.evaluate("""() => {
            const buttons = [...document.querySelectorAll('.instrument button')]
            return document.body.scrollHeight<=innerHeight && document.body.scrollWidth<=innerWidth &&
              buttons.every(b=>b.offsetHeight>=44 && b.offsetWidth>=44)
        }"""), page.locator(".instrument").inner_text()

    def hear():
        tap("Play")
        page.get_by_role("button", name="Replay", exact=True).wait_for()
        fits()

    def snapshot(name):
        folder = os.getenv("CAPTURES")
        if folder:
            page.screenshot(path=f"{folder}/{name}.png")

    tap("Drills")
    for i in range(19):
        if i:
            page.locator(".level").tap()
            page.locator(".lesson").nth(i).tap()
        for width, height in [(320,568),(375,667),(390,844),(667,375),(1250,800)]:
            page.set_viewport_size(dict(width=width, height=height))
            fits()
    print("95 layout checks passed", flush=True)
    page.set_viewport_size(dict(width=320,height=568))
    tap("Tone")
    hear()
    tap("3 Mi")
    tap("Settings and classic trainers")
    assert "First listen 1/1" in page.locator("footer").inner_text()
    tap("Close")
    tap("Next")
    page.wait_for_timeout(260)
    tap("Stop")
    assert page.locator(".pads button").first.is_disabled()
    hear()
    page.locator(".pads button").first.tap()
    tap("Settings and classic trainers")
    assert "First listen 1/1" in page.locator("footer").inner_text()
    assert page.locator("footer").inner_text().endswith("/1")
    tap("Close")
    assert page.locator("h1").inner_text()=="C major"
    tap("Melody")
    hear()
    pads = page.locator(".pads button")
    pads.first.tap()
    tap("Undo")
    for n in range(3):
        pads.nth(n).tap()
    tap("Check")
    fits()
    snapshot("echo")
    tap("Listen closer")
    tap("Target")
    page.wait_for_timeout(200)
    tap("Your answer")
    page.locator("dialog").get_by_role("button",name="Stop").tap()
    tap("Close")
    tap("Rhythm")
    hear()
    for n in [0,2,4,6]:
        pads.nth(n).tap()
    tap("Check")
    fits()
    snapshot("rhythm")
    tap("Chord")
    tap("Play")
    page.wait_for_timeout(300)
    page.evaluate("ac.suspend()")
    page.wait_for_function("document.querySelector('.eyebrow').textContent.includes('Interrupted')")
    hear()
    pads.first.tap()
    fits()
    snapshot("chord-new")
    tap("Phrase")
    hear()
    pads.first.tap()
    fits()
    tap("Listen closer")
    tap("C – G – C / D – G – D")
    page.wait_for_timeout(4700)
    tap("Close")
    page.locator(".level").tap()
    page.locator(".lesson").nth(17).tap()
    hear()
    for name in ["I", "Vsus4", "V7", "I"]:
        tap(name)
    tap("Check")
    fits()
    snapshot("suspension")
    tap("Tone")
    tap("Settings and classic trainers")
    page.get_by_role("combobox", name="Key reference").select_option("once")
    page.get_by_role("combobox", name="Fixed key").select_option("1")
    assert page.locator("h1").inner_text()=="G major"
    tap("How to practice")
    tap("Sing along · assisted")
    page.locator(".signal .reference.sounding").first.wait_for()
    assert page.locator(".signal .playhead").get_attribute("style").find("opacity: 0")>=0
    page.locator(".syllable").wait_for()
    assert "Assisted" in page.locator(".eyebrow").text_content()
    assert "visually-hidden" in page.locator(".eyebrow").get_attribute("class")
    page.get_by_role("button",name="Replay",exact=True).wait_for()
    page.locator(".pads button").first.tap()
    tap("Next")
    page.locator(".signal .target.sounding").first.wait_for()
    assert page.locator(".signal .reference").count()==0
    assert page.locator(".syllable").count()==0
    assert page.locator("h1").inner_text()=="G major"
    tap("Stop")
    tap("Settings and classic trainers")
    tap("Dark theme")
    tap("中文")
    tap("关闭")
    fits()
    snapshot("dark-zh")
    page.locator(".midi-link").tap()
    page.wait_for_function("typeof port.onmidimessage === 'function'")
    page.wait_for_timeout(500)
    page.evaluate("[48,52,55].forEach(n=>port.onmidimessage({data:[145,n,98]}))")
    page.wait_for_timeout(150)
    assert "C" in page.locator("h3").first.inner_text()
    assert not errors, errors
    print("All touch flows, interrupted playback, locale and MIDI smoke checks passed.")
    browser.close()
