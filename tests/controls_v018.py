import sys
args = sys.argv[:]
sys.argv = sys.argv[:1]
from windows_smoke import endpoint
sys.argv = args
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import os,subprocess,sys,zipfile,hashlib
root=Path(__file__).resolve().parents[1]
out=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'Engineering/v018/windows-ui'
out.mkdir(parents=True,exist_ok=True)
inputs=root/'Engineering/v017/inputs'
exe=Path(sys.argv[1]).resolve()
proc=subprocess.Popen([str(exe)],env=dict(os.environ,PATH="",CROSSCUT_TEST_NO_FILE_ASSOCIATIONS="1"))
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True)
  c=browser.new_context(accept_downloads=True,viewport={'width':1500,'height':920})
  p=c.new_page()
  errors=[]
  p.on('pageerror',lambda e: errors.append(e.stack))
  p.goto(endpoint(proc.pid))
  p.locator('#openProjectInput').set_input_files(inputs/'CC015_Test_Session.ccproj')
  p.wait_for_function('project.photos.length===61')
  assert p.evaluate('project.samples.length')==12
  if 'v018' in exe.name:
   expect(p.locator('#v107File')).to_be_enabled()
   cards=p.locator('#photoList .photoCard[data-photo]')
   for index,keys in [(1,[]),(4,['Shift']),(7,['Control']),(10,['Control','Shift'])]:
    cards.nth(index).click(modifiers=keys)
   assert p.evaluate('librarySelection.size')==8
   print('PASS Ctrl+Shift adds second range',flush=True)
   p.locator('#prepArrange').click()
   p.get_by_role('button',name='Расположение надрезов',exact=True).first.click()
   expect(p.locator('.cc-cut-marker')).to_have_count(3)
   p.screenshot(path=out/'placement.png')
   p.locator('.cc-placement').get_by_role('button',name='Закрыть',exact=True).click()
   p.locator('#prepProcess').click()
   print('PASS A01 placement from grouping, three existing markers',flush=True)
  p.screenshot(path=out/'preparation.png')
  expect(p.locator('#v107File')).to_be_enabled()
  p.locator('[data-tab=analysis]').click()
  p.wait_for_function("moduleName==='analysis'")
  if 'v018' in exe.name:
   assert not errors,errors
   expect(p.locator('.cc-queue-photo')).to_have_count(p.evaluate('project.photos.filter(p=>ccPhotoCut(p)&&project.samples.some(s=>s.id===p.sampleId)).length'))
   p.locator('.cc-queue-photo').first.click()
   p.get_by_role('button',name='Следующий надрез').click()
   p.get_by_role('button',name='Фотоэталоны').click()
   expect(p.locator('.cc-references .v44Grip')).to_have_count(4)
   p.screenshot(path=out/'references.png')
   p.locator('.cc-references button').first.click()
  p.screenshot(path=out/'analysis.png')
  assert p.evaluate("ccPhotoCut(selected()) && !!selected().sampleId")
  assert p.locator('.cc-methods button[aria-pressed=true]').count()==1
  assert p.locator('.cc-queue-photo.active').count()==1
  expect(p.locator('#v107File')).to_be_enabled()
  p.locator('[data-tab=bank]').click()
  p.locator('#openProjectInput').set_input_files(inputs/'CC015_Test_Results.ccbank')
  p.wait_for_function('project.photos.length===61')
  expect(p.locator('#v107File')).to_be_enabled()
  p.screenshot(path=out/'results.png')
  controls=p.evaluate("""()=>Object.fromEntries(['B05','B11','B12'].map(prefix=>{
   const s=project.samples.find(s=>v69Name(s).startsWith(prefix));
   return [prefix,{photos:ccCuts(s.id).map(p=>[v69PhotoName(p),ccGrade(p),ccAreaValue(p)]),
     representative:v69PhotoName(ccRepresentative(s.id,'grid').photo)}]
  }))""")
  print('CONTROLS',controls,flush=True)
  assert [x[2] for x in controls['B05']['photos']]==[0,15,30]
  assert 'B05-02' in controls['B05']['representative']
  assert 'B11-01' in controls['B11']['representative']
  assert 'B12-01' in controls['B12']['representative']
  if 'v018' in exe.name:
   for label in ('Кривая','Матрица','Гистограмма'):
    p.get_by_role('button',name=label,exact=True).click()
    p.screenshot(path=out/f'results-{label}.png')
   for width in (1024,1280,1500):
    p.set_viewport_size({'width':width,'height':920})
    p.screenshot(path=out/f'results-{width}.png')
   p.locator('#v98Export').click()
   exp=p.locator('.v120Export')
   for tab,button,ext in [('Word','Сформировать Word','docx'),('Excel','Сформировать Excel','xlsx'),('Фото','Сформировать ZIP','zip')]:
    exp.get_by_role('button',name=tab,exact=True).click()
    with p.expect_download(timeout=60000) as dl:
     exp.get_by_role('button',name=button,exact=True).click(timeout=25000)
    path=out/f'crosscut-smoke.{ext}'
    assert '_v018' in dl.value.suggested_filename,dl.value.suggested_filename
    dl.value.save_as(path)
    with zipfile.ZipFile(path) as z:
     assert z.testzip() is None
     print(ext,len(z.namelist()),path.stat().st_size,flush=True)
   exp.get_by_role('button',name='Закрыть',exact=True).first.click()
   for orientation in ('rows','columns'):
    p.evaluate("""async orientation=>{
      const api=APP_DEBUG_V120,opts=api.defaultOptions('word');
      opts.orientation=orientation;
      const blob=await api.makeWord(api.plan(v69Selected(),opts),opts);
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='word-'+orientation+'.docx';a.id='cc-test-download';a.textContent='download';document.body.append(a);
    }""",orientation)
    with p.expect_download() as dl:p.locator('#cc-test-download').click()
    dl.value.save_as(out/f'word-{orientation}.docx')
    p.locator('#cc-test-download').evaluate('(el)=>el.remove()')
   with zipfile.ZipFile(out/'word-columns.docx') as z: assert 'Измерение 1' in z.read('word/document.xml').decode()
  assert not errors,errors
  print('PASS real CC015 input',hashlib.file_digest(exe.open('rb'),'sha256').hexdigest(),flush=True)
  c.close()
  browser.close()
finally:
 if proc.poll() is None:proc.terminate()



