"""Touch, playback and grading smoke tests via the real home page."""
import os
import re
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
        window.port = new EventTarget()
        navigator.requestMIDIAccess = async () => Object.assign(new EventTarget(),{inputs:new Map([['test',port]])})
        window.sendNote = (pitch) => port.dispatchEvent(Object.assign(new Event('midimessage'),{data:[144,pitch,80]}))
    """)
    page.goto(os.getenv("BASE_URL", "http://localhost:4173/"))
    loc = page.locator
    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    def tap(name):
        button(name).tap()

    def fits():
        size = page.evaluate("[document.body.scrollWidth,document.body.scrollHeight,innerWidth,innerHeight]")
        assert size[0] <= size[2] and size[1] <= size[3], (size, loc('.song').inner_text())

    def wait_input():
        loc(".song-controls :is(.note-keys,.ivory) button:enabled,.tap-pad:enabled").first.wait_for()
        assert "Synth" not in loc(".turn").inner_text()

    def field(name):
        return loc("dialog[open] label").filter(has_text=re.compile("^" + re.escape(name))).locator("select,input")

    def clean():
        text = page.evaluate("""() => [...document.querySelectorAll('.song .turn,.instrument .eyebrow,footer,.song-tools')]
          .filter(n=>!n.closest('dialog') && getComputedStyle(n).clipPath==='none').map(n=>n.innerText).join(' ')""")
        assert not text, text

    clean()
    tap("One bar")
    loc(".song .lesson").last.tap()
    for mode in ["Fill in","Echo","Tap","Bass","Chords"]:
        tap(mode)
        for width,height in [(320,568),(375,667),(390,844),(667,375),(1250,800)]:
            page.set_viewport_size(dict(width=width,height=height))
            fits()
    page.set_viewport_size(dict(width=320,height=568))
    tap("Fill in")
    loc(".song .length").tap()
    loc(".song .lesson").first.tap()
    assert loc(".music-line .symbol > div").all_text_contents() == ["3","?","5","4"]
    before = loc(".play").bounding_box()
    tap("Play")
    wait_input()
    assert button("Stop").is_visible()
    loc(".song .hole").wait_for()
    loc(".note-keys button").first.tap()
    clean()
    after = loc(".play").bounding_box()
    assert before == after, (before,after)
    tap("Lab")
    assert "First 1/1" in loc(".song-tools").inner_text()
    tap("Close")
    fits()
    tap("Jazz")
    loc(".symbol.now").first.wait_for()
    assert loc(".music-line .symbol > div").all_text_contents() == ["3","1","5","4"]
    tap("Stop")
    tap("Your take")
    loc(".symbol.now").first.wait_for()
    tap("Stop")
    tap("Echo")
    tap("Play")
    wait_input()
    for key in ["3","1","5","4"]:
        page.keyboard.press(key)
        page.wait_for_timeout(300)
    assert "Pitch 4/4" in loc(".result").inner_text() and "Rhythm 3/3" in loc(".result").inner_text()
    tap("Lab")
    assert "Aided 1" in loc(".song-tools").inner_text()
    tap("Close")
    clean()
    fits()
    tap("Tap")
    tap("Play")
    wait_input()
    for i in range(4):
        loc(".tap-pad").tap()
        page.wait_for_timeout(300)
    assert "Rhythm 3/3" in loc(".result").inner_text()
    fits()
    print("Layouts, early fill, style swap, replay, echo and rhythm passed")
    tap("Fill in")
    tap("Lab")
    field("Answer with").select_option("keyboard")
    field("Missing notes").select_option("2")
    field("Key").select_option("1")
    field("Instrument").select_option("guitar-acoustic")
    field("Dark theme").check()
    tap("Connect MIDI")
    button("Disconnect MIDI").wait_for()
    tap("Close")
    assert loc(".hole").count()==2
    tap("Leave a gap")
    wait_input()
    fits()
    page.evaluate("sendNote(67)")
    assert loc(".hole").count()==1
    loc(".ivory button:enabled").first.tap()
    button("Next").wait_for()
    fits()
    tap("Lab")
    field("Answer with").select_option("pads")
    field("Missing notes").select_option("1")
    field("Auto-next on correct").check()
    tap("Close")
    tap("Play")
    wait_input()
    page.evaluate("sendNote(67)")
    loc(".song[data-phrase='2']").wait_for()
    tap("Stop")
    tap("Lab")
    field("Auto-next on correct").uncheck()
    field("Hands-free loop").check()
    tap("Close")
    tap("Play")
    loc(".song[data-stage='wait'][data-listen='song']").wait_for()
    clean()
    loc(".song[data-stage='show']").wait_for()
    loc(".song[data-stage='wait'][data-listen='show']").wait_for()
    tap("Return to input")
    print("G major, guitar, MIDI mock, keyboard, two gaps, automatic next and hands-free passed")
    for m in ["Bass","Chords"]:
        tap(m)
        tap("Play")
        wait_input()
        loc(".note-keys button").first.tap()
        loc(".note-keys button").nth(1).tap()
        button("Next").wait_for()
        fits()
    tap("Lab")
    tap("中文")
    tap("关闭")
    tap("填空")
    fits()
    assert not errors,errors
    print("Bass, chords and language switch passed")
    browser.close()
