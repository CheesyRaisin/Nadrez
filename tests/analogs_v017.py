from pathlib import Path
import os,subprocess
from playwright.sync_api import sync_playwright
from controls_v017_helper import endpoint
base=Path('C:/Users/denis/OneDrive/Desktop')
cases=[
 ('v128',base/'Программа Внешний вид/Analiz_vneshnego_vida_v128.exe',base/'Новая папка (2)/ДЕМО — стойкость пяти систем покрытий.cabank'),
 ('v132',base/'Прога Адгезия + обрезка/Analiz_zon_otryva_v132.exe',None)]
out=Path('Engineering/v017/analogs')
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
 for version,exe,fixture in cases:
  process=subprocess.Popen([str(exe)],env=dict(os.environ,PATH="",CROSSCUT_TEST_NO_FILE_ASSOCIATIONS="1"))
  try:
   browser=pw.chromium.launch(channel='chrome',headless=True)
   p=browser.new_page(viewport={'width':1500,'height':920})
   p.goto(endpoint(process.pid))
   p.screenshot(path=out/(version+'-home.png'))
   if fixture:
    p.locator('[data-tab=bank]').click()
    p.locator('#openProjectInput').set_input_files(fixture)
    p.wait_for_function('project.photos.length>0')
    p.screenshot(path=out/(version+'-results.png'))
   print(version,p.title(),flush=True)
   browser.close()
  except Exception as e:
   print(version,repr(e),flush=True)
  finally:
   if process.poll() is None:process.terminate()
