"""Run focused user flows against the actual Windows CrossCut development EXE."""
import io
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import zipfile

from PIL import Image, ImageDraw
from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "Engineering" / "v016" / "ui"
OUT.mkdir(parents=True, exist_ok=True)
IMAGE = OUT / "synthetic-crosscut.png"
OVERVIEW = OUT / "synthetic-overview.png"


def make_input():
    image = Image.new("RGB", (480, 360), (208, 201, 188))
    draw = ImageDraw.Draw(image)
    draw.rectangle((126, 55, 354, 302), fill=(146, 114, 100))
    for x in range(160, 340, 33):
        draw.line((x, 84, x, 280), fill="#e1cfc7", width=4)
    for y in range(108, 267, 32):
        draw.line((145, y, 335, y), fill="#e1cfc7", width=4)
    image.save(IMAGE)
    overview=Image.new("RGB",(640,360),(214,221,228))
    ImageDraw.Draw(overview).rectangle((159,58,487,312),fill=(156,166,178))
    overview.save(OVERVIEW)


def endpoint(pid):
    for _ in range(32):
        ports = subprocess.check_output(["netstat", "-ano", "-p", "TCP"], text=True)
        for row in ports.splitlines():
            if row.split() and row.split()[-1] == str(pid):
                match = re.search(r"\b127\.0\.0\.1:(\d+)\b", row)
                if match:
                    return f"http://127.0.0.1:{match.group(1)}"
        time.sleep(.2)
    raise RuntimeError("The executable did not open a localhost port")


def report(message):
    print(message, flush=True)


def save(page, target):
    page.locator("#v107File").click()
    with page.expect_download() as downloaded:
        page.locator("#saveProject").click()
    downloaded.value.save_as(target)


def click_in_photo(page, x, y, double=False):
    point = page.evaluate(
        "([x,y])=>{const r=canvas.getBoundingClientRect();return [r.left+mapping.x+selected().w*mapping.scale*x,r.top+mapping.y+selected().h*mapping.scale*y]}", [x,y])
    (page.mouse.dblclick if double else page.mouse.click)(*point)


def execute(browser, url):
    context = browser.new_context(accept_downloads=True, viewport={"width": 1390, "height": 900})
    context.add_init_script("window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined")
    page = context.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(error.stack or str(error)))
    try:
        page.goto(url, wait_until="domcontentloaded")
        expect(page).to_have_title(re.compile("CrossCut Analyzer"))
        expect(page.locator("#v107File")).to_be_visible()
        assert not errors, errors
        page.locator("#aboutBtn").focus()
        page.keyboard.press("Enter")
        expect(page.get_by_role("dialog")).to_contain_text("v0.16")
        page.keyboard.press("Escape")
        expect(page.get_by_role("dialog")).to_have_count(0)
        page.locator("#aboutBtn").click()
        expect(page.get_by_role("dialog")).to_be_visible()
        page.get_by_role("dialog").get_by_role("button",name="Закрыть",exact=True).click()
        report("PASS About dialog with keyboard, mouse and reopen")
        page.locator("#uploadPhotos").set_input_files([OVERVIEW,IMAGE])
        expect(page.get_by_text("Рабочая область измерения", exact=True)).to_be_visible()
        expect(page.get_by_role("button", name="Расположение надрезов")).to_be_visible()
        page.locator("#prepArrange").click()
        page.locator(".batchLibrary .batchTitleRow input[type=checkbox]").check()
        page.locator('[data-batch-action="create"]').click()
        expect(page.locator(".batchSamplesScroll .batchTile")).to_have_count(2)
        page.locator("#prepProcess").click()
        page.locator("#photoList .photoCard").filter(has_text="synthetic-overview.png").click()
        page.get_by_role("button",name="Обзор",exact=True).click()
        page.get_by_role("button",name="Расположение надрезов",exact=True).click()
        placement=page.get_by_role("dialog")
        photo=placement.get_by_role("img",name="Общий вид")
        photo.click(position={"x":260,"y":140})
        expect(placement.locator(".cc-cut-marker")).to_have_count(1)
        placement.get_by_role("button",name="Удалить выбранную отметку").click()
        expect(placement.locator(".cc-cut-marker")).to_have_count(0)
        photo.click(position={"x":260,"y":140})
        page.screenshot(path=OUT/"05-placement.png")
        placement.get_by_role("button",name="Закрыть",exact=True).click()
        page.locator("#photoList .photoCard").filter(has_text="synthetic-crosscut.png").click()
        page.get_by_role("button",name="Отметить четыре угла").click()
        for x,y in [(.10,.10),(.90,.10),(.90,.90),(.10,.90)]:
            click_in_photo(page,x,y)
        expect(page.get_by_role("button",name="Переместить углы")).to_be_visible()
        page.get_by_label("Использовать границы снимка").check()
        page.screenshot(path=OUT / "01-preparation.png")
        report("PASS photo import, grouping, placing and removing a marker, and both working region entry modes")
        page.locator('[data-tab="analysis"]').click()
        expect(page.get_by_text("Доля в рабочей области: —")).to_be_visible()
        page.get_by_role("button", name="2", exact=True).click()
        page.get_by_role("button",name="Открыть эталоны").click()
        expect(page.locator(".cc-references .cc-reference-card")).to_have_count(6)
        assert page.locator(".cc-references .cc-reference-card > svg").count()==5
        page.screenshot(path=OUT/"references-grid.png")
        page.keyboard.press("Escape")
        page.get_by_role("button",name="2",exact=True).click()
        expect(page.get_by_role("button",name="2",exact=True)).to_have_attribute("aria-pressed","false")
        page.get_by_role("button",name="2",exact=True).click()
        page.get_by_role("button",name="Разметка",exact=True).click()
        for x,y in [(.20,.20),(.50,.20),(.50,.50)]:
            click_in_photo(page,x,y)
        click_in_photo(page,.20,.50,double=True)
        for x,y in [(.40,.20),(.70,.20),(.70,.50)]:
            click_in_photo(page,x,y)
        click_in_photo(page,.40,.50,double=True)
        expect(page.get_by_text("Доля в рабочей области: 15 %")).to_be_visible()
        expect(page.get_by_role("button", name="2",exact=True)).to_have_attribute("aria-pressed","true")
        page.screenshot(path=OUT / "02-analysis.png")
        page.get_by_label("Цветовая маска").select_option("pipette")
        page.get_by_role("button",name="Покрытие",exact=True).click()
        click_in_photo(page,.06,.06)
        page.get_by_role("button",name="Отслоение",exact=True).click()
        click_in_photo(page,.52,.56)
        expect(page.get_by_text(re.compile("^Доля в рабочей области: [0-9]"))).to_be_visible()
        assert page.evaluate("selected().crosscut.area.numerator / selected().crosscut.area.denominator") > .15
        page.get_by_label("Цветовая маска").select_option("range")
        expect(page.get_by_text("Доля в рабочей области: 100 %")).to_be_visible()
        hist=page.get_by_label("Гистограмма Светлота")
        expect(hist).to_be_visible()
        hist.scroll_into_view_if_needed()
        for start,end in [(.05,.35),(.60,.95)]:
            rect=hist.bounding_box()
            page.mouse.move(rect["x"]+rect["width"]*start,rect["y"]+10)
            page.mouse.down()
            page.mouse.move(rect["x"]+rect["width"]*end,rect["y"]+10,steps=6)
            page.mouse.up()
        expect(hist.locator(".cc-histogram-band")).to_have_count(2)
        assert len(page.evaluate("selected().crosscut.color.intervals[0]"))==2
        page.screenshot(path=OUT/"histograms.png")
        page.get_by_label("Цветовая маска").select_option("none")
        expect(page.get_by_text("Доля в рабочей области: 15 %")).to_be_visible()
        report("PASS grade toggle, no measurement, polygon union, pipettes and multiple histogram ranges")
        page.get_by_role("button",name="X-образный надрез",exact=True).click()
        page.locator("#modalConfirm").click()
        expect(page.get_by_role("button", name="2",exact=True)).to_have_attribute("aria-pressed","false")
        page.get_by_role("button", name="5",exact=True).click()
        page.get_by_role("button",name="Открыть эталоны").click()
        assert page.locator(".cc-references .cc-reference-card > svg").count()==6
        page.screenshot(path=OUT/"references-x.png")
        page.keyboard.press("Escape")
        session_file=OUT/"test-session.ccproj"
        save(page,session_file)
        remote=page.request.post(url+"/api/project/open",data=session_file.read_bytes())
        assert remote.ok, remote.text()
        raw=remote.json()
        assert raw["settings"]["crosscutFormat"]==1
        photo=next(p for p in raw["photos"] if p["type"]=="macro")
        assert photo["ccPlacement"]["overviewId"]==next(p["id"] for p in raw["photos"] if p["type"]=="overview")
        assert photo["crosscut"]["grades"]=={"grid":2,"x":5},photo["crosscut"]
        assert len(photo["crosscut"]["polygons"])==2
        report("PASS method switch and serialization of independent grades and polygons")
        page.reload(wait_until="domcontentloaded")
        page.locator("#openProjectInput").set_input_files(session_file)
        expect(page.get_by_text("Проект открыт: test-session.ccproj")).to_be_visible()
        page.locator("#photoList .photoCard").filter(has_text="synthetic-crosscut.png").click()
        page.locator('[data-tab="analysis"]').click()
        expect(page.get_by_role("button", name="5",exact=True)).to_have_attribute("aria-pressed","true")
        expect(page.get_by_text("Доля в рабочей области: 15 %")).to_be_visible()
        report("PASS save as, reload, open, and area/grade restored")
        bad=io.BytesIO()
        with zipfile.ZipFile(bad,"w") as archive:
            archive.writestr("project.json",'{"version":1,"name":"Other app","samples":[],"photos":[]}')
        rejected=page.request.post(url+"/api/project/open",data=bad.getvalue())
        assert rejected.status==400,rejected.text()
        assert "CrossCut" in rejected.text(),rejected.text()
        report("PASS incompatible appearance project rejected")
        page.locator('[data-tab="bank"]').click()
        page.locator("#v55Import").click()
        page.get_by_role("button",name="Из текущего проекта анализа").click()
        page.get_by_text("Измерения надрезов",exact=True).click()
        expect(page.get_by_role("row").filter(has_text="X-образный надрез")).to_contain_text("15 %")
        page.get_by_label("Ручной итог X для исследования").select_option("4")
        page.get_by_role("button",name=re.compile("^Сравнение")).click()
        compare=page.get_by_role("dialog")
        expect(compare).to_contain_text("X-образный надрез · итог 4")
        for _ in range(3):
            compare.get_by_role("button",name="Добавить окно сравнения").click()
        expect(compare.locator(".v69CompareCard")).to_have_count(4)
        compare.get_by_role("button",name="Закрыть это окно").nth(1).click()
        expect(compare.locator(".v69CompareCard")).to_have_count(3)
        page.screenshot(path=OUT/"03-comparison.png")
        compare.get_by_role("button",name="Закрыть",exact=True).click()
        page.locator("#v98Export").click()
        export=page.locator(".v120Export")
        for tab,button,ext in [("Word","Сформировать Word","docx"),("Excel","Сформировать Excel","xlsx"),("Фото","Сформировать ZIP","zip")]:
            export.get_by_role("button",name=tab,exact=True).click()
            action=export.get_by_role("button",name=button,exact=True)
            expect(action).to_be_enabled(timeout=12000)
            page.screenshot(path=OUT/("export-"+ext+".png"))
            with page.expect_download(timeout=20000) as downloaded:
                action.click()
            path=OUT/("crosscut-smoke."+ext)
            downloaded.value.save_as(path)
            with zipfile.ZipFile(path) as container:
                names=container.namelist()
                assert container.testzip() is None
                if ext=="docx":
                    doc=container.read("word/document.xml").decode("utf-8")
                    assert "X-надрез" in doc and "Доля отслоения" in doc
                elif ext=="xlsx":
                    assert any(name.startswith("xl/charts/chart") and name.endswith(".xml") for name in names),names
                    table=container.read("xl/worksheets/sheet1.xml").decode("utf-8")
                    assert "Доля отслоения" in table and re.search(r"<v>15(?:\\.\\d+)?</v>",table),table[:3000]
                else:
                    assert all(len(n)<=140 for n in names)
                    assert len(names)==2 and all(name.endswith(".jpg") for name in names),names
                    widths=[]
                    for name in names:
                        with Image.open(io.BytesIO(container.read(name))) as jpg:
                            widths.append(jpg.width)
                    assert sorted(widths)==[480,640],widths
            report("PASS "+ext+" generated in the interface and inspected as an actual file")
        export.get_by_role("button",name="Закрыть",exact=True).first.click()
        bank_file=OUT/"test-bank.ccbank"
        save(page,bank_file)
        page.reload(wait_until="domcontentloaded")
        page.locator('[data-tab="bank"]').click()
        page.locator("#openProjectInput").set_input_files(bank_file)
        expect(page.get_by_text("Проект исследования открыт: test-bank.ccbank")).to_be_visible()
        page.get_by_text("Измерения надрезов",exact=True).click()
        expect(page.get_by_label("Ручной итог X для исследования")).to_have_value("4")
        page.screenshot(path=OUT/"04-research.png")
        for width in (1024,1500):
            page.set_viewport_size({"width":width,"height":800})
            expect(page.get_by_text("Измерения надрезов")).to_be_visible()
            page.locator("#v98Export").click()
            dialog=page.locator(".v120Export")
            expect(dialog.get_by_role("button",name="Закрыть",exact=True).first).to_be_visible()
            box=dialog.bounding_box()
            assert box["x"]>=0 and box["x"]+box["width"]<=width
            page.screenshot(path=OUT/f"06-export-{width}px.png")
            dialog.get_by_role("button",name="Закрыть",exact=True).first.click()
        report("PASS export dialog viewport boundaries at 1024 and 1500 px")
        report("PASS research import, measurement detail, comparison with four windows, and research save/reopen")
        assert not errors, errors
    finally:
        if errors:
            report("BROWSER ERRORS: "+str(errors))
        page.screenshot(path=OUT/"last-screen.png")
        context.close()


if __name__ == "__main__":
    make_input()
    env=dict(os.environ)
    env["PATH"]=""
    env["CROSSCUT_TEST_NO_FILE_ASSOCIATIONS"]="1"
    process=subprocess.Popen([str(ROOT/"CrossCut_Analyzer_v016.exe")],env=env)
    try:
        url=endpoint(process.pid)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="chrome",headless=True)
            guard=browser.new_page()
            guard.goto(url)
            execute(browser,url)
            assert process.poll() is None
            before=time.monotonic()
            guard.close(run_before_unload=True)
            process.wait(timeout=12)
            report(f"PASS last tab to EXE exit: {time.monotonic()-before:.2f} seconds")
            browser.close()
        assert process.returncode==0
        report("PASS executable terminated by itself after browser close")
    finally:
        if process.poll() is None:
            process.terminate()




