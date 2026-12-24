const fs=require('fs'),vm=require('vm'),assert=require('assert');
const code=fs.readFileSync(require('path').join(__dirname,'../web/runtime.crosscut.js'),'utf8');
const helpers=code.indexOf('const ccHistogramChannels='),helperEnd=code.indexOf('function ccEvaluate(',helpers);
const start=code.indexOf('const ccHistogramViews='),end=code.indexOf('let ccSidebarRender=',start);
assert(start>=0&&end>start);
class Node{
 constructor(tag,cls='',content=''){this.tag=tag;this.className=cls;this.textContent=content;this.children=[];this.style={setProperty(k,v){this[k]=v}};this.dataset={};this.events={};this.attrs={}}
 append(...args){this.children.push(...args);args.forEach(a=>{if(a&&typeof a==='object')a.parentElement=this})}
 replaceChildren(){this.children=[]}
 setAttribute(k,v){this.attrs[k]=String(v)}
 addEventListener(k,f){this.events[k]=f}
 getBoundingClientRect(){return {left:0,width:320,right:320}}
 removeEventListener(k,f){if(this.events[k]===f)delete this.events[k]}
 setPointerCapture(id){this.pointer=id}
 hasPointerCapture(id){return this.pointer===id}
 releasePointerCapture(){this.pointer=null}
 closest(selector){return selector==='.'+this.className?this:null}
 remove(){this.parentElement.children=this.parentElement.children.filter(n=>n!==this)}
}
const photo={color:{intervals:[[[49.98,50.02]],[[0,1]],[]]}},mask=new WeakMap(),series=Array.from({length:3},()=>new Uint32Array(4096));
series[0][2046]=5;series[0][2047]=7;series[0][2048]=11;series[0][2049]=13;
mask.set(photo,{result:{histogram:series}});
const side=new Node('side'),container=new Node('container'),env={ccColorSettings:p=>p.color,ccMeasurement:p=>p,ccMaskColor:()=> '#ed9423',ccPendingAreas:new WeakMap(),ccValidRegion:()=>true,ccScheduleArea:()=>{},renderCanvas:()=>{},ccPatchColor:(p,c)=>Object.assign(p.color,c),ccMaskCache:mask,ccSide:side,ccSidebarRender:new AbortController(),ccNode:(...a)=>new Node(...a),ccSwitch:(label,cb,active)=>Object.assign(new Node('button','',label),{onclick:cb,active}),ccBtn:(label,cb)=>Object.assign(new Node('button','',label),{onclick:cb}),clamp:(v,a,b)=>Math.max(a,Math.min(b,v))};
vm.createContext(env);vm.runInContext(code.slice(helpers,helperEnd)+code.slice(start,end),env);
const evalx=s=>vm.runInContext(s,env);
env.ccHistogramPanel(photo,container);
const current=()=>container.children[1],tabs=()=>container.children[0].children[1].children,plot=()=>current().children[1];
assert.equal(container.children.length,2);assert.equal(current().dataset.channel,'0');assert.equal(tabs().filter(b=>b.active).length,1);
const original=JSON.stringify(photo.color.intervals);
for(let i=0;i<7;i++)plot().events.wheel({clientX:160,deltaY:-1,preventDefault(){},stopPropagation(){}});
assert.equal(current().dataset.channel,'0');const detailed=plot().children.filter(n=>n.tag==='i').map(n=>Number.parseFloat(n.style.height));assert.equal(detailed.filter(x=>x>0).length,4);
tabs()[1].onclick();assert.equal(container.children.length,2);assert.equal(current().dataset.channel,'1');assert.equal(JSON.stringify(photo.color.intervals),original);
tabs()[0].onclick();assert.deepEqual(plot().children.filter(n=>n.tag==='i').map(n=>Number.parseFloat(n.style.height)),detailed);
assert.equal(JSON.stringify(photo.color.intervals),original);
const plotNow=plot();const ev=(x)=>({button:0,target:plotNow,clientX:x,pointerId:1});
plotNow.onpointerdown(ev(180));plotNow.onpointerup(ev(185));assert(photo.color.intervals[0].some(([lo,hi])=>hi-lo>0&&hi-lo<.1));assert.deepEqual(photo.color.intervals[1],[[0,1]]);
const outer=evalx('ccHistogramZoom({start:0,end:4096},0,-1)');assert.equal(outer.start,0);assert.equal(outer.end,2048);
const full=evalx('ccHistogramZoom({start:0,end:2048},0,1)');assert.equal(full.end,4096);
console.log('PASS one channel, real fine-bin separation on wheel, per-channel zoom/interval retention, sub-unit interval editing, anchored bounded zoom; DOM simulated.');

// The full width is a view operation, not an edit to the stored intervals.
const views=()=>evalx('ccHistogramViews').get(photo)[0];
const event=(x,target,button=0)=>({clientX:x,target,button,pointerId:7,preventDefault(){},stopPropagation(){}});
env.ccHistogramPanel(photo,container);
const beforePan=views().start,span=views().end-beforePan,stored=JSON.stringify(photo.color.intervals);
plot().onpointerdown(event(160,plot(),1));container.events.pointermove(event(80,container,1));
assert.equal(views().start,beforePan+Math.round(span/4));container.events.pointerup(event(80,container,1));
assert(!container.events.pointermove);
const track=current().children[3];assert.equal(track.className,'cc-histogram-scroll');
track.onpointerdown(event(0,track));container.events.pointerup(event(0,container));
assert.equal(views().start,0);
assert.equal(JSON.stringify(photo.color.intervals),stored);
for(let i=0;i<7;i++)plot().events.wheel({clientX:160,deltaY:1,preventDefault(){},stopPropagation(){}});
assert.equal(current().children.length,3);assert.equal(current().children[0].children.length,1); // no reset
photo.color.intervals[0]=[[10,60],[20,30],[50,80]];
env.ccHistogramPanel(photo,container);
const bands=()=>plot().children.filter(n=>n.className==='cc-histogram-band');
assert.deepEqual(bands().map(n=>n.dataset.range),['0','2']);
assert.notEqual(bands()[0].style['--cc-band-rgb'],bands()[1].style['--cc-band-rgb']);
assert.equal(bands()[0].style['--cc-band-rgb'],'237,148,35');
// Remove the broad interval: the fully hidden interval becomes visible again.
bands()[0].oncontextmenu({preventDefault(){}});
env.ccHistogramPanel(photo,container);
assert.deepEqual(bands().map(n=>n.dataset.range),['0','1']);
const old=JSON.stringify(photo.color.intervals[0][1]);
const b=bands()[0],plot2=plot();plot2.onpointerdown(event(80,b));plot2.onpointerup(event(88,b));
assert.equal(JSON.stringify(photo.color.intervals[0][1]),old);
assert(photo.color.intervals[0][0][0]>20);
const winner=env.ccWinningInterval(25,[[10,60],[20,30]]);
assert.equal(winner,0);assert.equal(env.ccWinningInterval(25,[[10,30],[20,40]]),0);
assert.equal(env.ccWinningInterval(100,[[10,30]]),-1);
console.log('PASS MMB pan, proportional scroll, no reset, stored ranges unchanged, disjoint visual fragments, broad/equal priority, recovery and in-place edit. DOM simulated.');
