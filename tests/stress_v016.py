"""Compare Windows project I/O on a distinct, reproducible high-resolution fixture."""
import os
from pathlib import Path
import random
import subprocess
import sys
import time

from PIL import Image, ImageDraw
from playwright.sync_api import expect, sync_playwright
from windows_smoke import endpoint, save


def exercise(pw, exe, images, destination):
    env=dict(os.environ, PATH="", CROSSCUT_TEST_NO_FILE_ASSOCIATIONS="1")
    process=subprocess.Popen([str(exe.resolve())],env=env)
    try:
        url=endpoint(process.pid)
        browser=pw.chromium.launch(channel="chrome",headless=True)
        page=browser.new_page(accept_downloads=True)
        page.set_default_timeout(120_000)
        page.add_init_script("window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined")
        start=time.perf_counter()
        page.goto(url,wait_until="domcontentloaded")
        opened=time.perf_counter()
        page.locator("#uploadPhotos").set_input_files(images)
        expect(page.locator("#photoList .photoCard")).to_have_count(len(images),timeout=120_000)
        imported=time.perf_counter()
        save(page,destination)
        saved=time.perf_counter()
        page.locator("#openProjectInput").set_input_files(destination)
        expect(page.locator("#toast")).to_contain_text(destination.name,timeout=120_000)
        reopened=time.perf_counter()
        expect(page.locator("#photoList .photoCard")).to_have_count(len(images))
        report=page.evaluate("({dimensions:[...new Set(project.photos.map(p=>[p.w,p.h].join('x')))],count:project.photos.length,heap:performance.memory?.usedJSHeapSize})")
        print(exe.name,report,f"load={opened-start:.2f}s import={imported-opened:.2f}s save={saved-imported:.2f}s reopen={reopened-saved:.2f}s project={destination.stat().st_size} B",flush=True)
        browser.close()
    finally:
        if process.poll() is None:
            process.terminate()


if __name__=="__main__":
    root=Path(sys.argv[1]).resolve()
    root.mkdir(exist_ok=True,parents=True)
    inputs=[]
    pixel_size=(2400,1800)
    rng=random.Random(1616)
    for i in range(16):
        image=Image.frombytes("L",pixel_size,rng.randbytes(pixel_size[0]*pixel_size[1])).convert("RGB")
        ImageDraw.Draw(image).text((40,40),str(i+1),fill="white")
        file=root/f"synthetic-large-{i+1:02}.jpg"
        image.save(file,quality=86)
        inputs.append(file)
    print(f"Fixture: {len(inputs)} synthetic JPEG, {pixel_size} px, {sum(f.stat().st_size for f in inputs)} input bytes",flush=True)
    with sync_playwright() as pw:
        for i,name in enumerate(sys.argv[2:],1):
            exercise(pw,Path(name),inputs,root/f"stress-{i}.ccproj")
