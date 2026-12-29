"""Rebuild the browser bundles used by the Go embed for v128."""
from pathlib import Path

root=Path(__file__).resolve().parent
manifest=(root/'BUILD_SOURCES.txt').read_text(encoding='utf-8')
js,css=manifest.split('CSS (in concatenation order):')
js_names=[x.strip() for x in js.split('JS (in concatenation order):')[1].splitlines() if x.strip()]
css_names=[x.strip() for x in css.splitlines() if x.strip()]
(root/'web/runtime.crosscut.js').write_text('\n;\n'.join((root/'web'/name).read_text(encoding='utf-8') for name in js_names)+'\n',encoding='utf-8',newline='\n')
(root/'web/runtime.crosscut.css').write_text('\n'.join((root/'web'/name).read_text(encoding='utf-8') for name in css_names).rstrip('\n')+'\n',encoding='utf-8',newline='\n')
print('CrossCut browser bundles:',len(js_names),'JS files,',len(css_names),'CSS files')
