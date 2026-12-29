'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const src=read('web/crosscut_references.js'),runtime=read('web/runtime.crosscut.js');
const css=read('web/runtime.crosscut.css'),server=read('main.go');
const placement=read('web/crosscut.js');
assert(runtime.includes(src),'runtime must include current reference source');
assert(server.includes('image/svg+xml'));
assert(!/ccReferenceLegacyImage|ccReferenceSources|\/ref\/[^\s'"`]*\.png/.test(runtime),'obsolete reference paths exist');
assert(css.includes('.cc-reference-grades .cc-reference-art{')&&css.includes('object-fit:contain'));
assert(src.includes("ccNode('div','cc-reference-fit')"),'detail must use fitted image');
assert(!/cc-reference-zoom/.test(src),'no zoom control/viewport code');
assert(!/cc-reference-zoom/.test(css),'no manual zoom styles');
assert(css.includes('overflow:hidden!important')&&css.includes('grid-template-rows:auto auto minmax(0,1fr) auto'),'image yields to text without scrollbar');
assert(placement.includes("ccNode('span','cc-cut-marker-number',String(index+1))"),'placement numbers use centred spans');
assert(css.includes('.cc-placement-view .cc-cut-marker-number'),'centred marker style required');
assert(css.includes('.panelHead .heading:has(>button.help)'),'two-line heading help alignment required');
const assets=path.join(root,'web/ref');
const expected=[...Array(5)].map((_,i)=>'cc-grid-'+i+'.svg').concat([...Array(6)].map((_,i)=>'cc-x-'+i+'.svg'));
assert.deepEqual(fs.readdirSync(assets).sort(),expected.sort(),'require exactly 11 SVG assets');
const embed=server.split('\n').filter(l=>l.startsWith('//go:embed ')).join(' ');
for(const name of expected){
 assert(embed.includes('web/ref/'+name),'missing explicit embed '+name);
 const svg=read('web/ref/'+name);
 assert(/<svg\b/.test(svg)&&/\bviewBox=/.test(svg),'invalid SVG header '+name);
}
assert(!embed.includes(' web/ref '));
class E{
 constructor(tag,cls='',txt=''){this.tag=tag;this.className=cls;this.textContent=txt;this.children=[];this.dataset={};this.style={};this.attrs={};this.events={};this.isConnected=true;}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 addEventListener(name,fn){this.events[name]=fn}
 replaceWith(node){this.replacement=node}
 setAttribute(k,v){this.attrs[k]=v}
 querySelector(sel){return this.all().find(n=>sel.startsWith('.')?n.className.split(' ').includes(sel.slice(1)):n.tag===sel)||null}
 all(){return this.children.flatMap(n=>[n,...n.all()])}
 remove(){this.isConnected=false}
 focus(){}
 getBoundingClientRect(){return {left:20,top:20,width:612,height:704}}
}
const body=new E('body'),N=(...args)=>new E(...args);
const context={
 document:{body,createElement:t=>N(t),querySelector:s=>body.all().find(n=>'#'+n.id===s&&n.isConnected)||null},
 ccNode:N,ccBtn:(label,fn)=>Object.assign(N('button','',label),{onclick:fn}),ccMethodLabels:{grid:'Решётчатый надрез',x:'X-надрез'},
 innerWidth:1200,innerHeight:900,v44Bounds:()=>{},v44Floating:()=>{},window:{addEventListener(){},removeEventListener(){}}
};
vm.createContext(context);
vm.runInContext(src,context);
const urls=[];
for(const method of ['grid','x']){
 for(let grade=0;grade<6;grade++){
  const image=context.ccReferenceImage(method,grade);
  if(method==='grid'&&grade===5){assert.equal(image.textContent,'Нет рисунка');assert.equal(image.src,undefined);continue}
  assert.equal(image.tag,'img');
  assert.equal(image.src,'/ref/cc-'+method+'-'+grade+'.svg');
  urls.push(image.src.split('/').pop());
  image.events.error();assert.equal(image.replacement.textContent,'Эталон недоступен');assert.equal(image.replacement.src,undefined);
 }
 context.ccOpenReferences(method);
 const dialog=context.document.querySelector('#ccReferences');
 assert.equal(dialog.dataset.method,method);
 const grid=dialog.querySelector('.cc-reference-grid');
 assert.equal(grid.children.length,6);
 for(let grade=0;grade<6;grade++){
  dialog.querySelector('.cc-reference-grid').children[grade].onclick();
  const detail=dialog.querySelector('.cc-reference-detail'),fit=detail.querySelector('.cc-reference-fit');
  assert.equal(detail.children.length,4,'detail has back, grade, fitted image, description');
  assert.equal(detail.children[1].textContent,'Балл '+grade);
  assert.equal(fit.children[0].tag,method==='grid'&&grade===5?'span':'img');
  assert.equal(detail.children[3].textContent,vm.runInContext('ccReferenceData['+JSON.stringify(method)+']['+grade+'][0]',context));
  assert.equal(detail.querySelector('.cc-reference-zoomcontrols'),null,'manual zoom removed');
  detail.children[0].onclick();
 }
}
assert.deepEqual(urls.sort(),expected);
console.log('PASS 11 SVG routes, embed manifest, error/no-picture cases, both lists, fitted detail images and descriptions, no scroll/zoom, marker/help layout contracts, no old raster URLs (simulated DOM)');
