/* Executable test of the actual manifest and subject handlers on a native Canvas.
   Simulates event ordering and DOM endpoints. Not a real browser/Windows UI test. */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const cv=require('@napi-rs/canvas');
const dir=path.join(__dirname,'..','web'),read=n=>fs.readFileSync(path.join(dir,n),'utf8');
const runtime=read('runtime.crosscut.js');
const between=(a,b)=>{const start=runtime.indexOf(a),end=runtime.indexOf(b,start+1);assert(start>=0&&end>start,a);return runtime.slice(start,end)};
const callbacks={},canvas=cv.createCanvas(100,100),ctx=canvas.getContext('2d');
canvas.style={};canvas.setPointerCapture=()=>{};
const source=cv.createCanvas(100,100),sg=source.getContext('2d');sg.fillStyle='#eee';sg.fillRect(0,0,50,100);sg.fillStyle='#222';sg.fillRect(50,0,50,100);
const png=source.toDataURL('image/png');let p,im,status={textContent:''},renderCount=0,updates=0,legacy=0,errors=[];
class Img extends cv.Image {async decode(){if(!this.complete)await new Promise((ok,fail)=>{this.onload=ok;this.onerror=fail});}}
const doc={createElement:()=>cv.createCanvas(1,1),querySelector:()=>null};
const env={console,document:doc,window:{addEventListener:(type,fn)=>{(callbacks[type]||=[]).push(fn)}},canvas,ctx,devicePixelRatio:1,mapping:{x:0,y:0,scale:1},
 $:id=>id==='sideContents'?{querySelector:()=>status,dispatchEvent:()=>updates++}:{hidden:true},
 Image:Img,Event,AbortController,setTimeout,clearTimeout,previewAngle:0,moduleName:'prep',prepSubmode:'process',tool:'pan',drawDrag:null,draft:[],v46MeasureTarget:null,v20MeasureHover:null,v19GridMode:false,v21GridEnabled:false,v13Stage:'boundary',
 v107Glyphs:{},v15Fingerprint:s=>String(s.length)+':'+s.slice(0,64)+':'+s.slice(-64),selected:()=>p,photoImage:()=>im,pathPoint:e=>({x:e.x,y:e.y}),screenToPhoto:e=>e,
 renderSide:()=>{},renderCanvas:()=>{renderCount++;ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(source,0,0)},pushStructure:()=>{},sync:()=>env.renderCanvas(),toast:t=>errors.push(t),bytesForProject:async()=>null,
 project:{photos:[]},safePhotoColor:()=> '#345678',clamp:(v,a,b)=>Math.max(a,Math.min(b,v))};
vm.createContext(env);
// Earliest registration must precede the real inherited window and canvas hooks.
const early=read('crosscut_input.js');assert(runtime.indexOf(early.trim())<runtime.indexOf("window.addEventListener('pointerdown',v27OnDown,true)"));
vm.runInContext(early,env);
for(const type of ['pointerdown','pointermove','pointerup','contextmenu','dblclick'])callbacks[type].push(()=>legacy++);
vm.runInContext(between('function insidePoly(x,y,pts)','\nfunction '),env);
vm.runInContext(between('Object.assign(v107Glyphs,{ccGrid:','const ccHistogramViews=new WeakMap()')+between('const ccPreviousCanvas = renderCanvas;','function ccRelabel(root)'),env);
const run=s=>vm.runInContext(s,env);
function fire(type,x,y,button=0,buttons=0,altKey=false){const e={target:canvas,x,y,button,buttons,altKey,pointerId:1,preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true}};for(const cb of callbacks[type]||[]){cb(e);if(e.stopped)break}return e;}
const wait=async()=>{await run('Promise.all([...ccAreaJobs])');if(errors.length)throw Error(errors.join('; '));};
const pixel=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data);
(async()=>{
 im=await cv.loadImage(png);Object.defineProperty(im,'complete',{value:true});if(!im.naturalWidth)Object.defineProperty(im,'naturalWidth',{value:100});
 p={id:'test',type:'macro',w:100,h:100,data:png,defects:[]};env.project.photos=[p];
 run("ccResetGesture(selected(),'roi')");
 fire('pointerdown',10,10);fire('pointermove',90,10,-1);assert.equal(run('ccGesture.points.length'),1);assert.equal(run('ccGesture.hover.x'),90);assert.equal(p.crosscut,undefined);assert.notDeepEqual(pixel(50,10),[34,34,34,255]);
 fire('pointerdown',90,10);fire('pointermove',90,90,-1);fire('pointerdown',90,90);assert.equal(run('ccGesture.points.length'),3);assert.notDeepEqual(pixel(65,35),[34,34,34,255]);fire('pointerdown',10,90);assert.equal(p.crosscut.roi.length,4);assert.equal(legacy,0);assert.equal(run('ccGesture.mode'),'roi-edit');
 env.moduleName='analysis';run("ccSetMode(selected(),'draw')");
 // Deliberately give the platform its old subject tool; early route still owns the input.
 env.tool='defect-poly';fire('pointerdown',20,20);fire('pointerdown',50,20);fire('pointerdown',50,50);assert.equal(run('ccGesture.points.length'),3);assert.notDeepEqual(pixel(45,28),[238,238,238,255]);
 fire('pointerdown',50,50);await wait();assert.equal(p.crosscut.polygons.length,1);assert(p.crosscut.area.numerator>0);assert.equal(p.defects.length,0);assert.equal(legacy,0);const manual=p.crosscut.area.numerator;
 run("ccPatchColor(selected(),{mode:'range',intervals:[[],[],[]]})");await wait();assert.equal(p.crosscut.area.numerator,manual);
 run("ccPatchColor(selected(),{intervals:[[[0,30]],[],[]]})");await wait();assert(p.crosscut.area.numerator>manual);assert(run('ccColorResult(selected()).histogram[0].some(n=>n>0)'));assert.notDeepEqual(pixel(75,70),[34,34,34,255]);const union=p.crosscut.area.numerator;
 run("ccPatchColor(selected(),{mode:'none'})");await wait();assert.equal(p.crosscut.area.numerator,manual);assert.deepEqual(pixel(75,70),[34,34,34,255]);
 run("ccPatchColor(selected(),{mode:'pipette',colors:{}});ccSetMode(selected(),'coat')");fire('pointerdown',30,70);run("ccSetMode(selected(),'peel')");fire('pointerdown',75,70);await wait();assert.equal(p.crosscut.area.numerator,union);assert.equal(legacy,0);
 run("ccSetMode(selected(),'draw')");fire('pointerdown',40,25,2);await wait();assert.equal(p.crosscut.polygons.length,0);assert.equal(p.crosscut.area.numerator,3200);
 // Cut strip masks ONLY automatic colour and leave full ROI denominator.
 run("ccUpdate(selected(),{stripWidth:10});ccSetMode(selected(),'strip-draw')");
 fire('pointerdown',70,10);fire('pointermove',70,90,-1);fire('pointerdown',70,90);fire('pointerdown',70,90);await wait();
 assert.equal(p.crosscut.strips.length,1);assert.equal(p.crosscut.area.denominator,6400);assert.equal(p.crosscut.area.numerator,2400);
 run("ccUpdate(selected(),{strips:ccStrips(selected()).map(s=>({...s,width:4}))});");await wait();assert.equal(p.crosscut.area.numerator,2880);
 run("ccUpdate(selected(),{stripWidth:6})");await wait();assert.equal(p.crosscut.area.numerator,2880);
 run("ccUpdate(selected(),{polygons:[[{x:68,y:30},{x:72,y:30},{x:72,y:40},{x:68,y:40}]]})");await wait();assert.equal(p.crosscut.area.numerator,2920);
 run("ccPatchColor(selected(),{pairs:[ccColorPairs(ccColorSettings(selected()))[0],{colors:{coat:ccLab(34,34,34),peel:ccLab(238,238,238)},threshold:8}]})");await wait();assert.equal(p.crosscut.area.numerator,6120);
 run("ccPatchColor(selected(),{pairs:[...ccColorPairs(ccColorSettings(selected())),ccColorPairs(ccColorSettings(selected()))[0]]})");await wait();assert.equal(p.crosscut.area.numerator,6120);
 p.crosscut=JSON.parse(JSON.stringify(p.crosscut));assert.equal(run('ccEvaluate(selected()).numerator'),6120);
 run("ccPatchColor(selected(),{mode:'none'})");await wait();assert.equal(p.crosscut.area.numerator,40);assert.equal(p.crosscut.area.denominator,6400);
 run("ccSetMode(selected(),'strip-edit')");fire('pointerdown',70,50);fire('pointermove',75,50,-1,1);fire('pointerup',75,50);await wait();assert.equal(p.crosscut.strips[0].points[0].x,75);
 // Actual pointer pair (preventDefault on pointerdown can suppress native mouse compatibility).
 fire('pointerdown',75,50);fire('pointerup',75,50);fire('pointerdown',75,50);fire('pointerup',75,50);await wait();
 assert.equal(p.crosscut.strips[0].points.length,3);assert.equal(p.crosscut.strips[0].points[1].y,50);
 fire('dblclick',75,50);await wait();assert.equal(p.crosscut.strips[0].points.length,3); // no duplicate
 fire('pointerdown',75,50,2);await wait();assert.equal(p.crosscut.strips[0].points.length,2);
 fire('pointerdown',75,50,2);await wait();assert.equal(p.crosscut.strips.length,0);
 console.log('PASS double pointer-up insertion, native dblclick deduplication, vertex deletion, complete strip deletion');
 console.log('PASS strips: 6400 denominator, 3200 to 2400 to 2880; independent width, manual priority, multi-pair union and duplicate overlap, persisted JSON, edit and delete.');
 const before=legacy;fire('pointerdown',20,20,1,4);assert.equal(legacy,before+1);env.tool='measure-line';fire('pointerdown',20,20);assert.equal(legacy,before+2);
 // Colour is a view attribute. Compare the same 6400 ROI pixels through
 // palette changes, overlap priority, channel switch, and opaque export.
 run("ccPatchColor(selected(),{mode:'range',intervals:[[[0,30],[80,100]],[],[]]})");await wait();
 const base=run('ccIntervalRGB([237,148,35],0)'),inverse=run('ccIntervalRGB([237,148,35],1)');
 const resultPixel=(layer,x,y)=>Array.from(run('ccColorResult(selected())')[layer].getContext('2d').getImageData(x,y,1,1).data);
 assert.equal(p.crosscut.area.numerator,6400);assert.equal(p.crosscut.area.denominator,6400);
 assert.deepEqual(resultPixel('colorOnly',75,70),[...base,255]);assert.deepEqual(resultPixel('colorOnly',30,70),[...inverse,255]);
 const beforePalette=JSON.stringify(p.crosscut.area),overlayBefore=resultPixel('overlay',30,70);
 assert.deepEqual(resultPixel('exportOverlay',30,70),[...base,255]);
 assert.deepEqual(resultPixel('overlay',30,70),overlayBefore);
 run("ccPatchColor(selected(),{intervals:[[[0,30],[80,100],[0,50]],[],[]]})");await wait();
 assert.equal(JSON.stringify(p.crosscut.area),beforePalette);
 assert.deepEqual(resultPixel('colorOnly',75,70),[...run('ccIntervalRGB([237,148,35],2)'),255]);
 assert.deepEqual(resultPixel('colorOnly',30,70),[...inverse,255]);
 run("ccHistogramChannels.set(selected(),1);ccScheduleArea(selected())");await wait();
 assert.equal(JSON.stringify(p.crosscut.area),beforePalette);
 assert.equal(run('ccColorResult(selected()).channel'),1);
 assert.deepEqual(resultPixel('colorOnly',30,70),[...base,255]);
 run("ccHistogramChannels.set(selected(),0);ccScheduleArea(selected())");await wait();
 assert.equal(JSON.stringify(p.crosscut.area),beforePalette);
 assert.deepEqual(resultPixel('colorOnly',30,70),[...inverse,255]);
 console.log('PASS native Canvas: 6400/6400 unchanged; palette per interval; wider wins; channel refresh; monochrome opaque export without mutating preview.');
 assert(updates>0);assert(renderCount>0);console.log('PASS early capture ownership, 1/2/3/4-point ROI preview and commit, 3-point polygon preview and commit, manual/CIELAB union, colour mode off, pipettes, removal, live canvas pixels, MMB and ruler pass-through. Native Canvas + simulated DOM and legacy event endpoint.');
})().catch(e=>{console.error(e);process.exit(1)});
