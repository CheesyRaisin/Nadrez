/* Targeted structural/handler test on active bundle; simulated elements, not browser geometry. */
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const runtime=fs.readFileSync(path.join(__dirname,'../web/runtime.crosscut.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'../web/runtime.crosscut.css'),'utf8');
const between=(a,b)=>{const i=runtime.indexOf(a),j=runtime.indexOf(b,i+1);assert(i>=0&&j>i,a);return runtime.slice(i,j)};
class E{
 constructor(tag,cls='',txt=''){this.tag=tag;this.className=cls;this.textContent=txt;this.children=[];this.style={};this.attrs={};this.dataset={};this.scrollTop=0;this.isConnected=true;this.classList={add:(...args)=>{this.className+=' '+args.join(' ')},toggle:()=>{}}}
 append(...nodes){this.children.push(...nodes)} prepend(...nodes){this.children.unshift(...nodes)} replaceChildren(...nodes){this.children=nodes}
 get lastChild(){return this.children.at(-1)} insertBefore(n,b){this.children.splice(this.children.indexOf(b),0,n)}
 querySelector(sel){return this.children.flatMap(n=>n instanceof E?[n,...n.all()]:[]).find(n=>sel[0]==='.'?n.className.split(' ').includes(sel.slice(1)):n.tag===sel)||null}
 all(){return this.children.flatMap(n=>n instanceof E?[n,...n.all()]:[])}
 setAttribute(k,v){this.attrs[k]=v} close(){this.closed=true;this.onclose?.()} remove(){this.removed=true}
 showModal(){this.open=true} focus(){this.focused=true} getBoundingClientRect(){return {left:0,top:0,width:100,height:100}}
}
const N=(t,c,x)=>new E(t,c,x), B=(lbl,cb,title)=>{const b=N('button','small',lbl);b.onclick=cb;b.title=title;return b};
const S=(label)=>{const n=N('section','cc-controls');n.append(N('h3','',label));return n}
let photo={id:'cut',sampleId:'s',type:'macro',crosscut:{method:'grid',grades:{grid:1,x:4},note:'saved'},data:'fake',w:100,h:100},over={id:'o',sampleId:'s',type:'overview',data:'fake',w:100,h:100};
const body=N('body'),side=N('aside'),opener=N('button');const context={
 document:{body,activeElement:opener},ccSide:side,ccNode:N,ccBtn:B,ccSwitch:(l,cb,active)=>{const b=B(l,cb);b.setAttribute('aria-pressed',String(active));return b},
 ccMeasurement:p=>p.crosscut,ccMethodLabels:{grid:'Решётчатый надрез',x:'X-образный надрез'},ccPhotoCut:p=>p.type==='macro',ccSection:S,ccResetGesture:()=>{},ccUpdate:(p,patch)=>Object.assign(p.crosscut,patch),
 v116BindHelp:()=>{},ccReferenceImage:()=>N('img'),ccReferenceData:{grid:[],x:[]},ccOpenReferences:()=>{},ccMeasurePanel:()=>S('Ширина отслоения'),ccAreaStatus:()=>'',ccValidRegion:()=>false,
 project:{samples:[{id:'s',name:'Sample'}],photos:[over,photo]},selected:()=>photo,ccSampleCuts:id=>[photo].filter(p=>p.sampleId===id),ccRaster:p=>p.data,
 v69PhotoName:p=>p.id,v115Backdrop:d=>d.backdropBound=true,v110Icon:b=>b,ccSelect:(l,e,v,fn)=>{const n=N('label','',l);n.change=fn;return n},
 pushStructure:()=>{},safePhotoColor:()=> '#fff',clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),setTimeout:()=>{}
};vm.createContext(context);
vm.runInContext(between('function ccAnalysisPanel(photo)', 'const ccPreviousSide'),context);
for (const method of ['grid','x']){
 photo.crosscut.method=method;side.replaceChildren();context.ccAnalysisPanel(photo);
 assert.equal(side.lastChild.className,'cc-analysis-note');
 assert.equal(side.lastChild.querySelector('textarea').value,'saved');
 const head=side.querySelector('.cc-method-head'),switcher=side.querySelector('.cc-methods');
 assert.equal(head.children[0].textContent,'Метод');assert.equal(head.children[1].textContent,'?');
 assert.deepEqual(switcher.children.map(b=>b.textContent),['Решётки','X-надрезы']);
 assert.equal(switcher.children[method==='grid'?0:1].attrs['aria-pressed'],'true');
 switcher.children[method==='grid'?1:0].onclick();assert.equal(photo.crosscut.method,method==='grid'?'x':'grid');assert.deepEqual(photo.crosscut.grades,{grid:1,x:4});
}
vm.runInContext(between('function ccPlacementOpen(initialSample','const ccLayoutButton'),context);
context.ccPlacementOpen('s',opener);const d=body.lastChild;
assert(d.open&&d.backdropBound);
assert(d.querySelector('.cc-placement-sidebar').querySelector('label'));
assert(d.querySelector('.cc-placement-image-panel').querySelector('img'));
const frame=d.querySelector('.cc-placement-view');frame.querySelector('img').onclick({clientX:25,clientY:75});
assert.equal(photo.ccPlacement.overviewId,'o');assert.equal(photo.ccPlacement.x,.25);assert.equal(photo.ccPlacement.y,.75);
d.close();assert(d.removed&&opener.focused);assert.equal(photo.ccPlacement.x,.25);
assert(runtime.includes("sample.querySelectorAll('.v34MacroAreasBtn,.v28MacroAction,[data-desk-sample],.batchDeskOpen')"));
assert(!runtime.includes("more.classList.add('cc-quick-menu')"));assert(css.includes('--cc-heading:14px;--cc-body:13px;--cc-secondary:12px'));
console.log('PASS simulated DOM: method switch and independent grades; note last for grid/X without ROI; placement panel composition, backdrop binding, normalized click position, close retains placement and restores focus; duplicate triggers removed by source check.');
