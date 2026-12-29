'use strict';

Object.assign(v107Glyphs,{ccGrid:'<rect x="3" y="3" width="18" height="18"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',ccX:'<path d="M4 4l16 16M20 4L4 20"/>',ccStrip:'<path d="M4 20L20 4M3 16L16 3M8 21L21 8"/>',ccEdit:'<path d="M4 19l3-14 13 3-2 12z"/><circle cx="7" cy="5" r="2"/><circle cx="20" cy="8" r="2"/><circle cx="18" cy="20" r="2"/>',ccPipette:'<path d="M4 20l5-1 10-10 1-3-3-3-3 1L4 14zM12 6l6 6"/>'});
v107Glyphs.ccPlacement='<path d="M4 18h16M7 14V8m9 10v-6"/><circle cx="7" cy="6" r="2"/><circle cx="16" cy="10" r="2"/>';
const ccMethodLabels = {grid: 'Решётчатый надрез', x: 'X-образный надрез'};
const ccEmpty = () => ({method:'grid', grades:{}, polygons:[]});
const ccMeasurement = photo => photo.crosscut || ccEmpty();
const ccPhotoCut = photo => photo?.type === 'macro';
const ccSampleCuts=id=>project.photos.filter(p=>p.sampleId===id && ccPhotoCut(p));
const ccCutNumber=p=>ccSampleCuts(p.sampleId).findIndex(photo=>photo.id===p.id)+1;
const ccPolygons = photo => Array.isArray(ccMeasurement(photo).polygons)?ccMeasurement(photo).polygons:[];
const ccRaster = photo => photo.w + '×' + photo.h + ':' + v15Fingerprint(photo.data);
const ccFormat = value => new Intl.NumberFormat('ru', {maximumFractionDigits:2}).format(value);
const ccSide = $('sideContents');
const ccGesture = {photo:null, mode:'pan', points:[], hover:null, drag:null};
const ccMaskCache = new WeakMap(),ccRecentMasks=[];
function ccCacheMask(photo,payload){
    const i=ccRecentMasks.indexOf(photo);if(i>=0)ccRecentMasks.splice(i,1);
    ccRecentMasks.push(photo);ccMaskCache.set(photo,payload);
    while(ccRecentMasks.length>3)ccMaskCache.delete(ccRecentMasks.shift());
}
// Source orientation is decoded once per bitmap, not once per slider tick.
let ccRotationSource=null;
function ccPrimeRotation(p, fallback){
    const st=v108ReadOrientation(p);
    if(ccRotationSource?.data===st.data)return ccRotationSource;
    const record={data:st.data,image:null,canvas:null};
    ccRotationSource=record;
    if(st.data===p.data&&fallback?.complete&&fallback.naturalWidth)record.image=fallback;
    else{
        const im=new Image();im.src=st.data;im.decode().then(()=>{
            if(ccRotationSource!==record)return;
            record.image=im;if(selected()===p&&previewAngle)renderCanvas();
        }).catch(()=>{});
    }
    return record;
}
function ccRotationPreview(p,delta,fallback){
    const st=v108ReadOrientation(p),record=ccPrimeRotation(p,fallback);
    if(!record.image)return null;
    const next={...st,angle:st.angle+delta,v108Quarter:v16Quarter(st)};
    const dims=v16Dimensions(next),factor=Math.min(1,1800/Math.max(dims.w,dims.h));
    const cv=record.canvas||=(document.createElement('canvas'));
    const w=Math.max(1,Math.round(dims.w*factor)),h=Math.max(1,Math.round(dims.h*factor));
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
    const g=cv.getContext('2d',{alpha:false}),k=v16Factor(next);
    g.setTransform(1,0,0,1,0,0);g.fillStyle='#ededed';g.fillRect(0,0,w,h);
    g.scale(w/dims.w,h/dims.h);g.translate(dims.w/2,dims.h/2);g.rotate(next.angle*Math.PI/180);
    g.scale(k*(next.flipX?-1:1),k*(next.flipY?-1:1));g.drawImage(record.image,-st.w/2,-st.h/2,st.w,st.h);
    return cv;
}
const ccPendingAreas=new WeakMap();
const ccAreaJobs=new Set();
const ccMaskColor=m=>/^#[\da-f]{6}$/i.test(m.maskColor||'')?m.maskColor:'#ed9423';

function ccResetGesture(photo, mode = 'pan') {
    Object.assign(ccGesture, {photo:photo?.id, mode, points:[], hover:null, drag:null, temporaryEdit:false,quickIndex:null,pairIndex:0,stripClick:null,stripInsert:null});
}
function ccUpdate(photo, patch) {
    const old=ccMeasurement(photo);
    const wasPending=ccPendingAreas.get(photo)===old;
    const changesArea=['roi','raster','polygons','color','areaStarted','strips','stripWidth'].some(key=>Object.hasOwn(patch,key));
    const started=patch.areaStarted ?? (old.areaStarted || !!old.area || Object.hasOwn(patch,'polygons') && !Object.hasOwn(patch,'raster'));
    pushStructure();
    photo.crosscut={...old,...patch,areaStarted:started};
    if (changesArea || wasPending) {
        const cached=ccMaskCache.get(photo);
        // Keep only the previous colour layer during the next calculation. Manual contours are drawn from live geometry.
        if (cached?.record && cached.record.raster!==photo.crosscut.raster) ccMaskCache.delete(photo);
        photo.crosscut.area=null;
        if ((started || ccColorSettings(photo).mode==='range') && ccValidRegion(photo)) ccScheduleArea(photo);
    } else {
        const cached=ccMaskCache.get(photo);
        if(cached?.record===old && !Object.hasOwn(patch,'maskColor')) cached.record=photo.crosscut;
        else if(Object.hasOwn(patch,'maskColor') && started && ccValidRegion(photo)) {photo.crosscut.area=null;ccScheduleArea(photo);}
    }
    sync();
}
function ccSetMode(photo, mode, pairIndex=0) {
    ccResetGesture(photo, mode);ccGesture.pairIndex=pairIndex;
    if (moduleName === 'analysis') {tool = 'pan';v46MeasureTarget=null;draft=[];drawDrag=null;v20MeasureHover=null;window.v28Editing=false;v19GridMode=false;v21GridEnabled=false;}
    if(moduleName==='prep'&&mode.startsWith('roi')){tool='pan';v13Stage='boundary';draft=[];drawDrag=null;}
    canvas.style.cursor = ['coat','peel'].includes(mode) ? "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cpath d='M4 20l5-1 10-10 1-3-3-3-3 1L4 14z' fill='white' stroke='%2316456d' stroke-width='2'/%3E%3Cpath d='M12 6l6 6' stroke='%2316456d' stroke-width='2'/%3E%3C/svg%3E\") 4 20, crosshair" : mode==='pan'?'':'crosshair';
    renderSide();
    renderCanvas();
}
function ccValidRegion(photo) {
    const m = ccMeasurement(photo);
    if (!m.roi || m.raster !== ccRaster(photo)) return null;
    return m.roi;
}
function ccSetRegion(photo, points, cropRegion=false) {
    const old = ccMeasurement(photo);
    ccResetGesture(photo,cropRegion?'pan':'roi-edit');
    canvas.style.cursor = cropRegion?'':'crosshair';
    ccUpdate(photo, {
        roi:points, cropRegion, raster:ccRaster(photo), area:null,
        polygons:old.raster === ccRaster(photo) ? old.polygons : [],
        color:old.raster === ccRaster(photo) ? old.color : null,
        strips:old.raster===ccRaster(photo)?old.strips||[]:[],
        areaStarted:old.raster===ccRaster(photo) && !!(old.areaStarted||old.area)
    });
}
function ccNode(tag, cls, content) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (content !== undefined) node.textContent = content;
    return node;
}
function ccBtn(label, cb, title) {
    const node = ccNode('button','small',label);
    node.type = 'button';
    node.onclick = cb;
    if (title) {
        node.title = title;
        node.setAttribute('aria-label',title);
    }
    return node;
}
function ccSwitch(label, cb, active) {
    const btn = ccBtn(label,cb);
    btn.classList.toggle('active',!!active);
    btn.setAttribute('aria-pressed',String(active));
    return btn;
}
function ccSection(label) {
    const box = ccNode('section','sideGroup cc-controls');
    box.append(ccNode('h3','ui-section-title',label));
    return box;
}
function ccSelect(label, entries, value, fn) {
    const container = ccNode('label','',label);
    const select=v69Select(entries,value,fn);
    select.classList.add('v120NavSelect','cc-select');
    container.append(select);
    return container;
}
function ccNumber(label, value, min, max, fn) {
    const container = ccNode('label','',label);
    const input = ccNode('input');
    Object.assign(input,{type:'number', value, min, max,step:'any'});
    input.onchange = () => {if (input.value !== '' && input.checkValidity()) fn(input.valueAsNumber);};
    container.append(input);
    return container;
}
function ccBoxPoints(photo) {
    return [{x:0,y:0},{x:photo.w,y:0},{x:photo.w,y:photo.h},{x:0,y:photo.h}];
}
function ccColorSettings(photo) {
    const stored=ccMeasurement(photo).color;
    return {mode:'none',ranges:[[0,100],[-128,127],[-128,127]],colors:{},threshold:8,...stored,intervals:stored?.intervals??(stored?.ranges?stored.ranges.map(r=>[r]):[[],[],[]]), colors:stored?.colors||{}};
}
// The original raster coordinate system is used for cut exclusion; physical scale is not required.
function ccStrips(photo){const m=ccMeasurement(photo);return m.raster===ccRaster(photo)&&Array.isArray(m.strips)?m.strips.filter(s=>Array.isArray(s.points)&&s.points.length>=2):[];}
function ccStripDefault(photo){const w=Number(ccMeasurement(photo).stripWidth);return Number.isFinite(w)&&w>0?w:3;}
function ccStripWidth(photo,strip){return Number.isFinite(strip.width)&&strip.width>0?strip.width:ccStripDefault(photo);}
function ccTraceStrip(g,points){g.beginPath();g.moveTo(points[0].x,points[0].y);for(const q of points.slice(1))g.lineTo(q.x,q.y);}
function ccDrawStrip(g,points,width){if(points.length<2)return;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';ccTraceStrip(g,points);g.stroke();}
function ccStripHit(photo,point,tol){let best=null;for(const [index,strip] of ccStrips(photo).entries()){
    for(const [vertex,q] of strip.points.entries()){const d=Math.hypot(q.x-point.x,q.y-point.y);if(d<=tol&&(!best||best.vertex<0||d<best.d))best={index,vertex,d};}
    if(best?.vertex>=0)continue;
    for(let i=1;i<strip.points.length;i++){const a=strip.points[i-1],b=strip.points[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(point.x-a.x-t*dx,point.y-a.y-t*dy);if(d<=Math.max(tol,ccStripWidth(photo,strip)/2)&&(!best||d<best.d))best={index,vertex:-1,segment:i,d};}
}return best;}
function ccInsertStripVertex(photo,point,tol){
    const strips=ccStrips(photo);let best=null;
    for(const [index,strip] of strips.entries()){
        if(strip.points.some(q=>Math.hypot(q.x-point.x,q.y-point.y)<tol*.65))continue;
        for(let segment=1;segment<strip.points.length;segment++){
            const a=strip.points[segment-1],b=strip.points[segment],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
            if(!len)continue;const t=((point.x-a.x)*dx+(point.y-a.y)*dy)/len;
            if(t<=0||t>=1)continue;
            const p={x:a.x+t*dx,y:a.y+t*dy},distance=Math.hypot(point.x-p.x,point.y-p.y);
            if(distance<=Math.max(tol,ccStripWidth(photo,strip)/2)&&(!best||distance<best.distance))best={index,segment,p,distance};
        }
    }
    if(!best)return false;
    ccUpdate(photo,{strips:strips.map((strip,i)=>{if(i!==best.index)return strip;const points=[...strip.points];points.splice(best.segment,0,best.p);return {...strip,points}})});
    return true;
}
function ccColorPairs(color){return Array.isArray(color.pairs)&&color.pairs.length?color.pairs:[{colors:color.colors||{},samples:color.samples||{},threshold:color.threshold??8}];}
function ccReadyPairs(color){return ccColorPairs(color).filter(p=>Array.isArray(p.colors?.coat)&&Array.isArray(p.colors?.peel));}
function ccColorOn(color){return color.mode==='range'||color.mode==='pipette'&&ccReadyPairs(color).length>0;}
function ccHasRanges(color){return (color.intervals||color.ranges?.map(r=>[r])||[]).some(list=>list.length>0);}
function ccPatchColor(photo, patch) {
    const color={...ccColorSettings(photo),...patch};
    if(patch.pairs){const first=patch.pairs[0]||{};Object.assign(color,{colors:first.colors||{},samples:first.samples||{},threshold:first.threshold??8});}
    else if(Array.isArray(color.pairs)&&['colors','samples','threshold'].some(k=>Object.hasOwn(patch,k)))color.pairs=color.pairs.map((pair,i)=>i?pair:{...pair,...Object.fromEntries(['colors','samples','threshold'].filter(k=>Object.hasOwn(patch,k)).map(k=>[k,patch[k]]))});
    const started=ccMeasurement(photo).areaStarted || !!ccMeasurement(photo).area ||
        color.mode==='range' && ccHasRanges(color) || color.mode==='pipette' && ccReadyPairs(color).length>0;
    ccUpdate(photo,{color,areaStarted:started,area:null});
}
function ccLab(r,g,b) {
    const lin = value => value <= .04045 ? value/12.92 : ((value+.055)/1.055)**2.4;
    r=lin(r/255); g=lin(g/255); b=lin(b/255);
    const f = value => value > (6/29)**3 ? Math.cbrt(value) : value/(3*(6/29)**2)+4/29;
    const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047);
    const y=f(.2126729*r+.7151522*g+.0721750*b);
    const z=f((.0193339*r+.1191920*g+.9503041*b)/1.08883);
    return [116*y-16,500*(x-y),200*(y-z)];
}
function ccDistance(a,b) { return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]); }
function ccMaskPath(context, points) {
    context.beginPath();
    context.moveTo(points[0].x,points[0].y);
    for (const point of points.slice(1)) context.lineTo(point.x,point.y);
    context.closePath();
}
function ccRasterContext(photo) {
    const scratch = document.createElement('canvas');
    scratch.width = photo.w;
    scratch.height = photo.h;
    return scratch.getContext('2d',{willReadFrequently:true});
}
// Histogram colours describe the current view, not a second measurement.
const ccHistogramChannels=new WeakMap();
function ccIntervalRGB(base,index){
    if(index===0)return base;
    const [r,g,b]=base.map(v=>v/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
    const hue=d===0?0:max===r?60*((g-b)/d+6)%360:max===g?60*((b-r)/d+2):60*((r-g)/d+4);
    const offsets=[0,180,90,270,45,225,135,315];
    const h=(hue+(offsets[index]??(index*137.508)%360))%360;
    const l=.5,s=.85,c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h/60%2-1)),m=l-c/2;
    const rgb=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
    return rgb.map(v=>Math.round((v+m)*255));
}
function ccWinningInterval(value,intervals){
    let winner=-1,width=-1;
    for(const [i,[lo,hi]] of intervals.entries()){
        if(value>=lo&&value<=hi&&hi-lo>width){winner=i;width=hi-lo;}
    }
    return winner;
}
function ccVisibleHistogramIntervals(intervals,low,high){
    // Draw only the disjoint visible pieces. A translucent broad range then
    // really hides a narrower one without deleting the user's original range.
    const cuts=[low,high];
    for(const [lo,hi] of intervals){
        if(lo>low&&lo<high)cuts.push(lo);
        if(hi>low&&hi<high)cuts.push(hi);
    }
    const edges=[...new Set(cuts)].sort((a,b)=>a-b),parts=[];
    for(let i=1;i<edges.length;i++){
        const a=edges[i-1],b=edges[i],index=ccWinningInterval((a+b)/2,intervals);
        if(index<0)continue;
        const previous=parts[parts.length-1];
        if(previous?.index===index&&previous.end===a)previous.end=b;
        else parts.push({index,start:a,end:b});
    }
    for(const [i,[a,b]] of intervals.entries()){
        if(a===b&&a>=low&&a<=high&&ccWinningInterval(a,intervals)===i)parts.push({index:i,start:a,end:b});
    }
    return parts;
}
function ccEvaluate(photo,image=photoImage(photo)) {
    const roi = ccValidRegion(photo);
    if (!roi) return null;
    const m=ccMeasurement(photo);
    const maskRGB=ccMaskColor(m).slice(1).match(/../g).map(hex=>parseInt(hex,16));
    const n = photo.w*photo.h;
    const raster = ccRasterContext(photo);
    ccMaskPath(raster,roi);
    raster.fill();
    const region = raster.getImageData(0,0,photo.w,photo.h).data;
    raster.clearRect(0,0,photo.w,photo.h);
    for (const polygon of ccPolygons(photo)) {
        ccMaskPath(raster,polygon);
        raster.fill();
    }
    const manual = raster.getImageData(0,0,photo.w,photo.h).data;
    const color = ccColorSettings(photo);
    const rangesActive=ccHasRanges(color);
    const channel=ccHistogramChannels.get(photo)||0;
    const activeIntervals=color.mode==='range'?color.intervals[channel]:[];
    const palette=activeIntervals.map((_,i)=>ccIntervalRGB(maskRGB,i));
    const pairs=ccReadyPairs(color),colorOn=ccColorOn(color);
    // Only automatic colour matching is excluded, never the ROI denominator or manual polygons.
    let excluded=null;const strips=ccStrips(photo);
    if(colorOn&&strips.length){const ex=ccRasterContext(photo);ex.strokeStyle='#000';for(const strip of strips)ccDrawStrip(ex,strip.points,ccStripWidth(photo,strip));excluded=ex.getImageData(0,0,photo.w,photo.h).data;}
    if (colorOn && (!image?.complete || !image.naturalWidth)) return null;
    const source = colorOn ? ccRasterContext(photo) : null;
    const rgb = source ? (source.drawImage(image,0,0,photo.w,photo.h),source.getImageData(0,0,photo.w,photo.h).data) : null;
    const colorMask=ccRasterContext(photo);
    const colorPixels=colorMask.createImageData(photo.w,photo.h);
    const onlyColor=rgb?ccRasterContext(photo):null,colorOnlyPixels=onlyColor?.createImageData(photo.w,photo.h);
    const histogram = Array.from({length:3},()=>new Uint32Array(4096));
    let denominator=0, numerator=0;
    for (let pixel=0; pixel<n; pixel++) {
        const i = pixel*4;
        if (region[i+3]<128) continue;
        denominator++;
        let match = false, pixelRGB=maskRGB;
        if (rgb) {
            const lab = ccLab(rgb[i],rgb[i+1],rgb[i+2]);
            if (color.mode==='range') {
                match = rangesActive && (color.intervals||color.ranges.map(range=>[range])).every((intervals,k)=>!intervals.length || intervals.some(([lo,hi])=>lab[k]>=lo&&lab[k]<=hi));
                if(match&&activeIntervals.length>1){
                    const winner=ccWinningInterval(lab[channel],activeIntervals);
                    if(winner>=0)pixelRGB=palette[winner];
                }
                for (let k=0;k<3;k++) {
                    const bin = k===0 ? lab[k]/100 : (lab[k]+128)/255;
                    histogram[k][Math.max(0,Math.min(histogram[k].length-1,Math.floor(bin*histogram[k].length)))]++;
                }
            } else {
                match=pairs.some(pair=>{const distance=ccDistance(lab,pair.colors.peel);return distance<=pair.threshold&&distance<ccDistance(lab,pair.colors.coat)});
            }
        }
        if(excluded&&excluded[i+3]>=128)match=false;
        if (match) {
            for(let k=0;k<3;k++) colorOnlyPixels.data[i+k]=pixelRGB[k];
            colorOnlyPixels.data[i+3]=255;
        }
        if (match || manual[i+3]>=128) {
            numerator++;
            for (let k=0;k<3;k++) colorPixels.data[i+k]=match?pixelRGB[k]:maskRGB[k];
            colorPixels.data[i+3]=88;
        }
    }
    colorMask.putImageData(colorPixels,0,0);
    let exported=null;
    // Export image can request an opaque union for adjustable compositing; generate it lazily.
    const exportMask=()=>{
        if(exported)return exported;
        const target=ccRasterContext(photo);
        // Export keeps the original one-colour opaque union. Never recolour
        // or mutate the on-screen layer while constructing the export image.
        const pixels=target.createImageData(photo.w,photo.h);
        for(let i=0;i<colorPixels.data.length;i+=4)if(colorPixels.data[i+3]){
            for(let k=0;k<3;k++)pixels.data[i+k]=maskRGB[k];
            pixels.data[i+3]=255;
        }
        target.putImageData(pixels,0,0);return exported=target.canvas;
    };
    if(onlyColor)onlyColor.putImageData(colorOnlyPixels,0,0);
    return denominator ? {numerator,denominator,histogram,channel,overlay:colorMask.canvas,colorOnly:onlyColor?.canvas,get exportOverlay(){return exportMask();}} : null;
}
function ccColorResult(photo,image) {
    if (!ccValidRegion(photo)) return null;
    const cached=ccMaskCache.get(photo);
    if (ccPendingAreas.get(photo)===photo.crosscut) return null;
    if (cached?.record===photo.crosscut &&
        (ccColorSettings(photo).mode!=='range'||cached.result.channel===(ccHistogramChannels.get(photo)||0))) return cached.result;
    if(!ccMeasurement(photo).area && !ccMeasurement(photo).areaStarted)return null;
    const result=ccEvaluate(photo,image||photoImage(photo));
    if (result) ccCacheMask(photo,{record:photo.crosscut,result});
    return result;
}
function ccScheduleArea(photo) {
    const record=photo.crosscut;
    if(!record||!ccValidRegion(photo))return;
    const owner=project;
    ccPendingAreas.set(photo,record);
    const job=new Promise(resolve=>{
        setTimeout(async()=>{
            try {
                const current=()=>project===owner && owner.photos.includes(photo) && photo.crosscut===record &&
                    ccPendingAreas.get(photo)===record && !!ccValidRegion(photo);
                if (!current()) return;
                const color=ccColorSettings(photo);
                let image;
                if (ccColorOn(color)) {
                    image=new Image();
                    image.src=photo.data;
                    await image.decode();
                }
                if (!current()) return;
                const result=ccEvaluate(photo,image);
                record.area=record.areaStarted&&result?{numerator:result.numerator,denominator:result.denominator}:null;
                if (result) ccCacheMask(photo,{record,result});
            } catch (error) {
                if (project===owner && selected()===photo) toast('Не удалось рассчитать площадь: '+error.message);
            } finally {
                if (ccPendingAreas.get(photo)===record) ccPendingAreas.delete(photo);
                try {
                    if (project===owner && selected()===photo && moduleName!=='bank') {
                        const status=ccSide.querySelector('.cc-live-area');
                        if (status) status.textContent=ccAreaStatus(photo);
                        renderCanvas();
                        ccSide.dispatchEvent(new Event('crosscut-area-updated'));
                    }
                } catch(error) {
                    console.error('CrossCut: refresh after area calculation',error);
                } finally { resolve(); }
            }
        },80);
    });
    ccAreaJobs.add(job);
    job.finally(()=>ccAreaJobs.delete(job));
}
const ccPreviousProjectBytes=bytesForProject;
bytesForProject=async function(...args) {
    while (ccAreaJobs.size) await Promise.all(ccAreaJobs);
    return ccPreviousProjectBytes(...args);
};
function ccAreaStatus(photo){
    return ccPendingAreas.get(photo)===photo.crosscut && ccPendingAreas.has(photo) ?
        'Пересчёт площади…' : 'Доля в рабочей области: '+ccAreaText(photo);
}
function ccAreaText(photo) {
    const area = ccValidRegion(photo) && ccMeasurement(photo).area;
    return area?.denominator ? ccFormat(100*area.numerator/area.denominator)+' %' : '—';
}
const ccHistogramViews=new WeakMap(),ccStripOpen=new WeakMap();
const ccHistogramDomains=[[0,100],[-128,127],[-128,127]];
// Views use exact integer bins of the underlying 4096-bin distribution.
// At full range 32 bars aggregate 128 bins each; successive zoom levels split actual bins.
function ccHistogramZoom(view,anchor,direction,length=4096){
    const width=view.end-view.start,next=Math.max(32,Math.min(length,Math.round(width*(direction>0?2:0.5))));
    const start=Math.max(0,Math.min(length-next,Math.round(view.start+anchor*width-anchor*next)));
    return {start,end:start+next};
}
function ccHistogramBars(series,view,count=32){
    const out=[];for(let i=0;i<count;i++){
        const a=view.start+Math.floor(i*(view.end-view.start)/count),b=view.start+Math.floor((i+1)*(view.end-view.start)/count);
        let sum=0;for(let j=a;j<b;j++)sum+=series[j]||0;out.push(sum);
    }return out;
}
function ccHistogramPanel(photo,container) {
    const names=['Светлота','Зелёный ↔ красный','Синий ↔ жёлтый'];
    let channel=ccHistogramChannels.get(photo)||0;
    const views=ccHistogramViews.get(photo)||ccHistogramDomains.map(()=>({start:0,end:4096}));ccHistogramViews.set(photo,views);
    let refreshBars=()=>{};
    function paint() {
        container.replaceChildren();
        const intervals=ccColorSettings(photo).intervals;
        const tabs=ccNode('div','segSwitcher cc-channel-tabs');
        for(const [k,name] of names.entries()){
            const b=ccSwitch(['L*','a*','b*'][k],()=>{
                if(channel===k)return;
                channel=k;ccHistogramChannels.set(photo,k);paint();
                // Only change display, not project data or undo history.
                if(!ccPendingAreas.has(photo)&&ccValidRegion(photo))ccScheduleArea(photo);
                renderCanvas();
            },channel===k);
            b.title=name+(intervals[k].length?' · '+intervals[k].length+' интерв.':'');tabs.append(b);
        }
        const channelRow=ccNode('div','cc-channel-row');channelRow.append(ccNode('span','cc-tool-caption','Канал CIELAB'),tabs);container.append(channelRow);
        const k=channel,name=names[k],view=views[k],[domainLow,domainHigh]=ccHistogramDomains[k],span=domainHigh-domainLow;
        const low=domainLow+view.start/4096*span,high=domainLow+view.end/4096*span;
        const ratio=value=>(value-low)/(high-low),fmt=v=>Number(v.toFixed(2)).toLocaleString('ru-RU');
        const row=ccNode('div','cc-histogram-channel'),plot=ccNode('div','cc-histogram');row.dataset.channel=String(k);
        plot.setAttribute('aria-label','Гистограмма '+name+'; колесо мыши - масштаб');
        const bars=Array.from({length:32},()=>ccNode('i'));plot.append(...bars);
        refreshBars=()=>{
            const series=ccMaskCache.get(photo)?.result.histogram?.[k]||new Uint32Array(4096);
            const counts=ccHistogramBars(series,view),max=Math.max(1,...counts);
            bars.forEach((bar,i)=>{bar.style.height=(100*counts[i]/max)+'%'});
        };refreshBars();
        const commit=next=>{const all=ccColorSettings(photo).intervals.map(list=>list.map(r=>[...r]));all[k]=next;ccPatchColor(photo,{intervals:all});};
        const locate=(node,a,b)=>{node.style.left=100*Math.max(0,ratio(a))+'%';node.style.width=Math.max(0,100*(Math.min(1,ratio(b))-Math.max(0,ratio(a))))+'%';};
        const base=ccMaskColor(ccMeasurement(photo)).slice(1).match(/../g).map(hex=>parseInt(hex,16));
        const palette=intervals[k].map((_,i)=>ccIntervalRGB(base,i));
        const setBandColor=(band,rgb)=>{band.style.setProperty('--cc-band-rgb',rgb.join(','));};
        for(const {index:i,start,end} of ccVisibleHistogramIntervals(intervals[k],low,high)){
            const band=ccNode('button','cc-histogram-band');band.type='button';band.dataset.range=String(i);locate(band,start,end);
            if(start===end)band.style.width='1px';
            setBandColor(band,palette[i]);
            const [a,b]=intervals[k][i];
            band.title=fmt(a)+'…'+fmt(b)+' · ПКМ удаляет интервал';band.setAttribute('aria-label','Интервал '+(i+1)+' · '+name);
            band.oncontextmenu=e=>{e.preventDefault();commit(intervals[k].filter((_,j)=>j!==i))};plot.append(band);
        }
        const fraction=e=>{const box=plot.getBoundingClientRect();return clamp((e.clientX-box.left)/box.width,0,1)};
        const coord=e=>Number((low+fraction(e)*(high-low)).toFixed(3));
        let dragging=false;
        const pan=(e,position)=>{
            e.preventDefault();e.stopPropagation();
            const span=view.end-view.start;
            if(span>=4096)return;
            // Keep capture on the stable container: paint recreates the plot and scrollbar.
            const pointer=e.pointerId;
            const move=ev=>{
                if(ev.pointerId!==pointer)return;
                ev.preventDefault();ev.stopPropagation();
                const start=Math.max(0,Math.min(4096-span,Math.round(position(ev))));
                if(start===views[k].start)return;
                views[k]={start,end:start+span};paint();
            };
            const stop=ev=>{
                if(ev?.pointerId!==undefined&&ev.pointerId!==pointer)return;
                container.removeEventListener('pointermove',move);
                for(const type of ['pointerup','pointercancel','lostpointercapture'])container.removeEventListener(type,stop);
                if(container.hasPointerCapture(pointer))container.releasePointerCapture(pointer);
            };
            container.setPointerCapture(pointer);
            container.addEventListener('pointermove',move);
            for(const type of ['pointerup','pointercancel','lostpointercapture'])container.addEventListener(type,stop);
            move(e);
        };
        plot.onauxclick=e=>{if(e.button===1)e.preventDefault()};
        plot.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();if(dragging||!e.deltaY)return;views[k]=ccHistogramZoom(view,fraction(e),e.deltaY);paint()},{passive:false});
        plot.onpointerdown=e=>{
            if(e.button===1){
                const x=e.clientX,width=plot.getBoundingClientRect().width,span=view.end-view.start;
                if(width>0)pan(e,ev=>view.start+(x-ev.clientX)/width*span);
                return;
            }
            if(e.button!==0)return;
            const band=e.target.closest('.cc-histogram-band'),index=band?Number(band.dataset.range):-1,from=coord(e),original=index>=0?intervals[k][index]:null;
            const rect=plot.getBoundingClientRect();
            const edge=original?(original[0]>=low&&Math.abs(e.clientX-(rect.left+ratio(original[0])*rect.width))<=6?'left':original[1]<=high&&Math.abs(e.clientX-(rect.left+ratio(original[1])*rect.width))<=6?'right':'move'):'new';
            const interval=to=>{
                if(!original)return [Math.min(from,to),Math.max(from,to)];
                const [a,b]=original;
                if(edge==='left')return [Math.min(to,b),b];
                if(edge==='right')return [a,Math.max(to,a)];
                const dt=clamp(to-from,domainLow-a,domainHigh-b);return [a+dt,b+dt];
            };
            const placeholder=ccNode('span','cc-histogram-band cc-histogram-draft');setBandColor(placeholder,index>=0?palette[index]:ccIntervalRGB(base,intervals[k].length));plot.append(placeholder);dragging=true;plot.setPointerCapture(e.pointerId);
            const update=to=>locate(placeholder,...interval(to));update(from);
            plot.onpointermove=move=>update(coord(move));
            const finish=()=>{placeholder.remove();dragging=false;plot.onpointermove=plot.onpointerup=plot.onpointercancel=null;};
            plot.onpointercancel=finish;plot.onpointerup=up=>{
                const to=coord(up);finish();if(Math.abs(to-from)<(high-low)*.004)return;
                const next=intervals[k].map(r=>[...r]);
                if(index>=0)next[index]=interval(to);else next.push(interval(to));
                commit(next);
            };
        };
        const title=ccNode('div','cc-inline-setting');title.append(ccNode('strong','',name));
        const axis=ccNode('div','cc-histogram-axis');for(let i=0;i<=4;i++)axis.append(ccNode('span','',fmt(low+(high-low)*i/4)));
        row.append(title,plot,axis);
        const spanBins=view.end-view.start;
        if(spanBins<4096){
            const track=ccNode('div','cc-histogram-scroll'),thumb=ccNode('div','cc-histogram-thumb');
            track.title='Положение увеличенного диапазона';thumb.style.left=(100*view.start/4096)+'%';
            thumb.style.width=(100*spanBins/4096)+'%';track.append(thumb);row.append(track);
            track.onpointerdown=e=>{
                if(e.button!==0)return;
                const rect=track.getBoundingClientRect();if(rect.width<=0)return;
                const offset=e.target===thumb?(e.clientX-rect.left)/rect.width*4096-view.start:spanBins/2;
                pan(e,ev=>(ev.clientX-rect.left)/rect.width*4096-offset);
            };
        }
        container.append(row);
    }
    paint();ccSide.addEventListener('crosscut-area-updated',()=>refreshBars(),{signal:ccSidebarRender.signal});
}
let ccSidebarRender=new AbortController();
function ccHelp(title,body){
    const help=ccBtn('?',()=>{},title);help.className='help miniHelp cc-round-help';v116BindHelp(help,title,()=>body);return help;
}
function ccPrepPanel(photo) {
    const box=ccSection('Рабочая область');box.classList.add('cc-roi-panel');
    const useCrop=ccNode('input');useCrop.type='checkbox';
    useCrop.checked=!!ccValidRegion(photo)&&!!ccMeasurement(photo).cropRegion;
    useCrop.onchange=()=>{
        if(useCrop.checked){ccSetRegion(photo,ccBoxPoints(photo),true);ccSetMode(photo,'roi-edit');}
        else {ccUpdate(photo,{roi:null,cropRegion:false,area:null});ccSetMode(photo,'roi');}
    };
    const label=ccNode('label','cc-checkbox cc-crop-option');label.append(useCrop,'Границы снимка - рабочая область');
    box.append(label);
    const clear=ccBtn('Удалить область',()=>{ccResetGesture(photo,'roi');ccUpdate(photo,{roi:null,cropRegion:false,area:null});ccSetMode(photo,'roi')},'Удалить рабочую область');
    clear.classList.add('cc-roi-delete');
    const help=ccHelp('Рабочая область','<svg viewBox="0 0 160 110" width="160" height="110"><rect x="1" y="1" width="158" height="108" fill="#ecf1f5"/><path d="M25 14V95M47 14V95M69 14V95M91 14V95M113 14V95M135 14V95M14 25H146M14 45H146M14 65H146M14 85H146" stroke="#596b78"/><rect x="25" y="25" width="110" height="60" fill="#1769aa22" stroke="#1769aa" stroke-width="2"/><circle cx="25" cy="25" r="3" fill="#1769aa"/><circle cx="135" cy="25" r="3" fill="#1769aa"/><circle cx="135" cy="85" r="3" fill="#1769aa"/><circle cx="25" cy="85" r="3" fill="#1769aa"/></svg><p>Для дополнительного измерения доли отслоения отметьте внутренний участок решётки по четырём углам, последовательно по периметру. Перетаскивайте углы для уточнения. При достаточно точной обрезке используйте границы снимка. Экспертный балл не вычисляется из площади автоматически.</p>');
    box.querySelector('h3').append(help);
    if(ccMeasurement(photo).roi)box.append(clear);
    if(!ccValidRegion(photo)&&ccMeasurement(photo).roi)box.append(ccNode('p','muted','После изменения снимка задайте рабочую область заново.'));
    if(ccGesture.mode==='roi')box.append(ccNode('p','muted cc-roi-progress','Углы: '+ccGesture.points.length+' из 4'));
    return box;
}
function ccMeasurePanel(photo){
    const box=ccSection('Ширина отслоения');
    const width=ccWidthValue(photo);box.append(ccNode('p','cc-live-width','Максимальная измеренная ширина: '+(width==null?'не измерена':ccFormat(width)+' мм')));
    box.querySelector('h3').append(ccHelp('Линейка и ломаная','<p>Используйте масштаб, заданный в подготовке. Линейкой задайте поперечную ширину отслоения. В результаты попадает максимум измеренных прямых отрезков; ломаная - вспомогательная длина. Повторный клик по последней точке завершает построение, ПКМ отменяет точку; Alt+ЛКМ редактирует измерение, Shift+ЛКМ перемещает подпись. Размер не присваивает балл автоматически.</p>'));
    const controls=v50Buttons(photo,'free');
    // Keep only the established straight and polyline tools.
    [...controls.children].slice(2).forEach(n=>n.remove());
    for(const button of controls.querySelectorAll('button')){
        button.disabled=!pxPerMm(photo);
        button.addEventListener('click',()=>{ccResetGesture(photo,'measure');},true);
    }
    box.append(controls);
    if(!pxPerMm(photo))box.append(ccNode('p','muted','Задайте масштаб по линейке при подготовке.'));
    const list=ccNode('div','v50MeasureList');
    for(const m of (photo.measures||[]).filter(m=>!m.defectId))list.append(v50Row(photo,m,()=>{pushHistoryFor(photo);photo.measures=photo.measures.filter(x=>x.id!==m.id);sync()},true));
    box.append(list);return box;
}
function ccAnalysisPanel(photo) {
    if (!ccPhotoCut(photo)) {
        ccSide.append(ccNode('div','sideInfo','Общий вид образца. Выберите надрез в очереди для экспертной оценки.'));
        return;
    }
    const m = ccMeasurement(photo);
    const rating = ccSection('Экспертная оценка');
    const methods=ccNode('div','cc-methods segSwitcher');
    methods.setAttribute('role','group');
    methods.setAttribute('aria-label','Метод испытания');
    for (const [method,label] of [['grid','Решётки'],['x','X-надрезы']]) {
        const button=ccSwitch(label,()=>{
            if (method===m.method) return;
            ccResetGesture(photo,'draw');ccUpdate(photo,{method});
        },m.method===method);
        button.title=ccMethodLabels[method];
        button.setAttribute('aria-label',ccMethodLabels[method]);
        methods.append(button);
    }
    const help=ccBtn('?',()=>{},'Справка по анализу');
    help.classList.add('help','cc-round-help');
    v116BindHelp(help,'Анализ надрезов',()=>'<h4>Оценка</h4><p>Выберите метод и балл по эталону. Повторный клик снимает оценку. Для решётки площадь необязательна; для X-надреза измерьте ширину линейкой после калибровки.</p><h4>Разметка площади</h4><p>Отметьте вершины; повторный клик по последней завершает фигуру. ПКМ удаляет вершину при построении или готовую фигуру. Alt+ЛКМ на фигуре — её редактирование; клик вне фигуры возвращает разметку. Двойной клик по ребру добавляет вершину.</p><h4>Выделение по цвету</h4><p>Колесо мыши приближает и отдаляет диапазон относительно курсора. СКМ или полоса под увеличенной гистограммой перемещают видимый участок. Каналы переключаются без потери интервалов. Протяните интервал; его границы можно менять, середину — перемещать. ПКМ удаляет интервал. Цвета активного канала соответствуют разметке фото. При наложении более широкий интервал скрывает узкий, не удаляя его; при равной ширине приоритет у первого. В каждой паре пипетка 1 выбирает цвет покрытия, 2 — отслоения. Добавьте пары для отличающихся оттенков; их маски объединяются. Полосы прорезов исключают только цветовую маску. При близких цветах проверяйте маску вручную.</p>');
    const methodHead=ccNode('div','cc-method-head ui-control-label');
    methodHead.append(ccNode('strong','','Метод'),help);rating.append(methodHead,methods);
    const gradeRow=ccNode('div','cc-grade-row cc-reference-grades');
    const currentGrade=m.grades[m.method];
    for (let grade=0;grade<=5;grade++) {
        const button=ccSwitch(String(grade),()=>ccUpdate(photo,{
            grades:{...m.grades,[m.method]:currentGrade===grade?null:grade}
        }),currentGrade===grade);
        button.prepend(ccReferenceImage(m.method,grade));
        gradeRow.append(button);
    }
    rating.append(gradeRow,ccNode('p','muted',currentGrade==null?'Экспертная оценка не задана.':
        ccReferenceData[m.method][currentGrade]?.[0]||'Описание отсутствует.'),
        ccBtn('Фотоэталоны',()=>ccOpenReferences(m.method)));
    ccSide.append(rating);
    const note=ccNode('label','cc-analysis-note','Примечание');
    const input=ccNode('textarea');input.rows=2;input.value=m.note||'';input.placeholder='Необязательно';
    input.onchange=()=>ccUpdate(photo,{note:input.value.trim()});note.append(input);
    if(m.method==='x')ccSide.append(ccMeasurePanel(photo));
    const area = ccSection(m.method==='x'?'Вспомогательное выделение отслоений':'Оценка площади отслоения');
    const status=ccNode('p','cc-live-area',ccAreaStatus(photo));status.hidden=m.method==='x';
    status.setAttribute('role','status');
    area.append(status);
    if (!ccValidRegion(photo)) {
        area.append(ccNode('p','muted','Задайте рабочую область при подготовке фотографии.'));
        ccSide.append(area,note);
        return;
    }
    const polygonTools = ccNode('div','cc-grade-row');
    for (const [mode,label] of [['draw','Разметка'],['edit','Редактирование']]) {
        const b=ccSwitch('',()=>ccSetMode(photo,mode),ccGesture.mode===mode);
        v107Icon(b,mode==='draw'?'polygon':'ccEdit',label);
        b.title=label;b.setAttribute('aria-label',label);polygonTools.append(b);
    }
    polygonTools.prepend(ccNode('span','cc-tool-caption ui-control-label','Инструменты:'));polygonTools.append(ccHelp('Площадь отслоения','<p>Разметка: три и более вершины; двойной клик по последней завершает. ПКМ удаляет последнюю вершину или готовую фигуру. Редактирование: перетаскивайте вершины и фигуры; двойной клик на ребре добавляет вершину. Ручная и цветовая маски объединяются внутри рабочей области.</p>'));area.append(polygonTools);
    const stripBox=ccNode('details','cc-strip-box');stripBox.open=ccStripOpen.get(photo)??false;
    stripBox.ontoggle=()=>ccStripOpen.set(photo,stripBox.open);
    const strips=ccStrips(photo);
    stripBox.append(ccNode('summary','','Исключение прорезов'+(strips.length?' ('+strips.length+')':'')));
    const stripTools=ccNode('div','cc-grade-row');
    for(const [mode,label,glyph] of [['strip-draw','Разметить надрез','measure-line'],['strip-edit','Редактировать надрезы','ccEdit']]){
        const b=ccSwitch('',()=>ccSetMode(photo,mode),ccGesture.mode===mode);v107Icon(b,mode==='strip-draw'?'ccStrip':'ccEdit',label);stripTools.append(b);
    }
    stripTools.append(ccHelp('Исключение прорезов','<p>Щёлкайте по оси надреза. Двойной щелчок по последней точке завершает линию или ломаную. В режиме редактирования двойной щелчок по полосе добавляет вершину, ПКМ по вершине удаляет её (если остаётся линия), ПКМ по полосе удаляет полосу. Ширина задаётся в пикселях исходного снимка. Исключается только цветовая маска, не ручная разметка и не общая площадь.</p>'));
    stripBox.append(stripTools,ccNumber('Общая ширина, px',ccStripDefault(photo),.5,Math.max(photo.w,photo.h),v=>{if(Number.isFinite(v)&&v>0)ccUpdate(photo,{stripWidth:v})}));
    for(const [index,strip] of strips.entries()){
        const row=ccNode('div','cc-strip-row');const width=ccNode('input');Object.assign(width,{type:'number',min:.5,max:Math.max(photo.w,photo.h),step:.5,value:strip.width??'',placeholder:String(ccStripDefault(photo))});width.title='Индивидуальная ширина, px (пусто - общая)';width.setAttribute('aria-label','Ширина полосы '+(index+1)+', px');
        width.onchange=()=>{const v=width.value===''?null:width.valueAsNumber;if(v===null||Number.isFinite(v)&&v>0)ccUpdate(photo,{strips:strips.map((s,i)=>i===index?{...s,width:v}:s)})};
        const remove=ccBtn('×',()=>ccUpdate(photo,{strips:strips.filter((_,i)=>i!==index)}),'Удалить надрез');remove.classList.add('cc-remove-action');
        row.append(ccNode('span','','Надрез '+(index+1)),width,remove);stripBox.append(row);
    }
    area.append(stripBox);
    const color = ccColorSettings(photo);
    area.append(ccSelect('Выделение по цвету',[['none','Без выделения'],['range','Диапазоны цвета'],['pipette','По двум цветам']],color.mode,mode=>ccPatchColor(photo,{mode})));
    if (color.mode==='range') {
        const histograms=ccNode('div','cc-histograms');
        ccHistogramPanel(photo,histograms);
        area.append(histograms);
        if(!ccPendingAreas.has(photo)&&ccMaskCache.get(photo)?.record!==photo.crosscut)ccScheduleArea(photo);
    }
    if (color.mode==='pipette') {
        const pairs=ccColorPairs(color);
        const commit=(index,patch)=>ccPatchColor(photo,{pairs:pairs.map((pair,i)=>i===index?{...pair,...patch}:pair)});
        for(const [index,pair] of pairs.entries()){
            const group=ccNode('div','cc-pair-group'),row=ccNode('div','cc-grade-row cc-pair-tools');
            if(pairs.length>1)row.append(ccNode('span','cc-tool-caption',String(index+1)));
            for(const [key,label] of [['coat','Покрытие'],['peel','Отслоение']]){
                const button=ccSwitch('',()=>ccSetMode(photo,key,index),ccGesture.mode===key&&ccGesture.pairIndex===index);
                v107Icon(button,'ccPipette','Пипетка: '+label);button.append(ccNode('span','cc-pipette-index',key==='coat'?'1':'2'));
                if(pair.samples?.[key]){const swatch=ccNode('i','cc-color-swatch');swatch.style.background='rgb('+pair.samples[key].join(',')+')';button.prepend(swatch);}
                const field=ccNode('div','cc-pipette-field');field.append(button,ccNode('small','',label));row.append(field);
            }
            const clear=ccBtn('×',()=>{ccResetGesture(photo,'draw');if(pairs.length===1)commit(index,{colors:{},samples:{}});else ccPatchColor(photo,{pairs:pairs.filter((_,i)=>i!==index)})},pairs.length===1?'Очистить цвета':'Удалить пару');clear.classList.add('cc-remove-action');row.append(clear);
            const label=ccNode('label','','Порог ΔE · '+pair.threshold),slider=ccNode('input');
            Object.assign(slider,{type:'range',min:0,max:Math.max(30,Number(pair.threshold)||0),step:.5,value:pair.threshold});
            slider.oninput=()=>{label.firstChild.textContent='Порог ΔE · '+slider.value;};slider.onchange=()=>commit(index,{threshold:slider.valueAsNumber});label.append(slider);
            group.append(row,label);area.append(group);
        }
        area.append(ccBtn('+ Добавить пару цветов',()=>ccPatchColor(photo,{pairs:[...pairs,{colors:{},samples:{},threshold:8}]})));
    }

    const settings=ccNode('label','cc-inline-setting','Цвет разметки');const styleControls=ccNode('div','v107ExcludedControls cc-color-controls');
    const picker=ccNode('input');
    picker.type='color';picker.className='cc-fill-color v107ExcludedColor';
    picker.value=ccMaskColor(m);
    picker.onchange=()=>{
        ccUpdate(photo,{maskColor:picker.value});
        renderCanvas();
    };
    settings.append(picker);
    styleControls.append(settings);area.append(styleControls);

    ccSide.append(area,note);
}

const ccPreviousSide = renderSide;
renderSide = function(...args) {
    const photo = selected();
    if(photo&&moduleName==='prep'&&prepSubmode==='process')ccPrimeRotation(photo,photoImage(photo));
    if (ccGesture.photo!==photo?.id) {ccResetGesture(photo);if(moduleName==='prep'&&prepSubmode==='process'){v13Stage='photo';tool='crop';}}
    if (moduleName==='analysis') {
        if(photo && ccGesture.mode==='pan' && !String(tool).startsWith('measure')) ccGesture.mode='draw';
        if(ccGesture.mode!=='measure'){tool='pan';v46MeasureTarget=null;v19GridMode=false;v21GridEnabled=false;window.v28Editing=false;}
        ccSidebarRender.abort();
        ccSidebarRender=new AbortController();
        const top = ccSide.scrollTop;
        $('imagePanel').querySelector('.v12Orientation')?.remove();
        ccSide.replaceChildren();
        if (photo) {ccAnalysisPanel(photo);const ref=document.querySelector('#ccReferences');if(ccPhotoCut(photo)&&ref&&ref.dataset.method!==ccMeasurement(photo).method)ccOpenReferences(ccMeasurement(photo).method);}
        else ccSide.append(ccNode('div','sideInfo','Выберите фотографию надреза.'));
        ccSide.scrollTop = top;
        return;
    }
    const result = ccPreviousSide(...args);
    if(moduleName==='prep'&&prepSubmode==='process'&&!photo)ccSide.replaceChildren(ccNode('div','sideInfo','Выберите фотографию слева. Обзорные фотографии и снимки надрезов можно обрабатывать независимо.'));
    if (moduleName==='prep' && prepSubmode==='process' && photo) {
        ccSide.querySelectorAll('.cc-controls').forEach(node=>node.remove());
        const bar=ccSide.querySelector('.v13PrepSwitch');
        if(bar){
            const crop=bar.querySelector('button.photo'),scale=bar.querySelector('button.scale');
            bar.querySelectorAll('button:not(.photo):not(.scale)').forEach(b=>b.remove());
            bar.prepend(ccNode('span','cc-tool-caption ui-control-label','Инструменты:'));
            if(crop){crop.onclick=()=>{ccResetGesture(photo);v13Stage='photo';tool='crop';draft=[];drawDrag=null;renderTools();renderSide();renderCanvas()};crop.setAttribute('aria-pressed',String(v13Stage==='photo'&&!ccGesture.mode.startsWith('roi')))}
            if(scale){scale.onclick=()=>{ccResetGesture(photo);v13Stage='scale';tool='scale';draft=[];drawDrag=null;renderTools();renderSide();renderCanvas()};scale.setAttribute('aria-pressed',String(v13Stage==='scale'));scale.hidden=!ccPhotoCut(photo)}
            if(ccPhotoCut(photo)){
                const roi=ccSwitch('',()=>ccSetMode(photo,ccValidRegion(photo)&&!ccMeasurement(photo).cropRegion?'roi-edit':'roi'),v13Stage==='boundary');
                v107Icon(roi,'boundary','Рабочая область');bar.append(roi);
                roi.oncontextmenu=e=>{e.preventDefault();ccSetMode(photo,'roi')};
            }
            if(!ccPhotoCut(photo)&&v13Stage!=='photo'){v13Stage='photo';tool='crop';ccResetGesture(photo);return renderSide()}
        }
        ccSide.querySelectorAll('.v13-boundary').forEach(node=>node.hidden=true);
        if(v13Stage==='boundary'&&ccPhotoCut(photo)){const shell=ccSide.querySelector('.v15StageShell');if(shell){shell.replaceChildren(ccPrepPanel(photo));shell.classList.add('cc-roi-shell');}else ccSide.append(ccPrepPanel(photo));}
        if(v13Stage==='scale')ccSide.querySelector('.v15StageShell')?.classList.add('cc-scale-shell');
        const dims=ccSide.querySelector('.v36CropDims'),apply=dims?.querySelector('#v36ApplyCrop');
        if(apply){v107Icon(apply,'check','Применить обрезку');apply.classList.add('cc-square-tool')}
        ccRelabel(ccSide);
    }
    return result;
};
const ccPreviousMeta=pmeta;
pmeta=function(photo){return {...ccPreviousMeta(photo),crosscut:objCopy(photo.crosscut||null),ccPlacement:objCopy(photo.ccPlacement||null)}};
const ccPreviousSnapshot = snapshotPhoto;
snapshotPhoto = photo => ({...ccPreviousSnapshot(photo),crosscut:photo.crosscut && objCopy(photo.crosscut),ccPlacement:photo.ccPlacement && objCopy(photo.ccPlacement)});

const ccPreviousCanvas = renderCanvas;
renderCanvas = function(...args) {
    const result = ccPreviousCanvas(...args);
    const photo = selected();
    if (!photo || !mapping?.scale || previewAngle || moduleName==='bank') return result;
    const gesture = ccGesture.photo===photo.id ? ccGesture : null;
    const roi = gesture?.mode==='roi-edit' && gesture.drag ? gesture.drag.points : ccValidRegion(photo);
    if(!roi&&!gesture?.points.length&&photo.type!=='overview')return result;
    ctx.save();
    ctx.setTransform(devicePixelRatio||1,0,0,devicePixelRatio||1,0,0);
    ctx.translate(mapping.x,mapping.y);
    ctx.scale(mapping.scale,mapping.scale);
    ctx.lineWidth = 2/mapping.scale;
    if(photo.type==='overview')for(const cut of ccSampleCuts(photo.sampleId)){const pos=cut.ccPlacement;if(pos?.overviewId!==photo.id||pos.raster!==ccRaster(photo))continue;const x=pos.x*photo.w,y=pos.y*photo.h,r=11/mapping.scale;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle=safePhotoColor(cut);ctx.stroke();ctx.font=(12/mapping.scale)+'px Segoe UI';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#16466b';ctx.fillText(String(ccCutNumber(cut)),x,y+1.5/mapping.scale);}
    const cached=moduleName==='analysis'?ccColorResult(photo):null;
    const previewColor=ccMaskCache.get(photo);
    const currentColor=ccColorSettings(photo);
    const sameColor=!!previewColor?.record && previewColor.record.raster===ccMeasurement(photo).raster &&
        (currentColor.mode!=='range'||previewColor.result.channel===(ccHistogramChannels.get(photo)||0)) &&
        ccMaskColor(previewColor.record)===ccMaskColor(ccMeasurement(photo)) &&
        JSON.stringify(previewColor.record.color)===JSON.stringify(ccMeasurement(photo).color) &&
        JSON.stringify(previewColor.record.strips)===JSON.stringify(ccMeasurement(photo).strips)&&previewColor.record.stripWidth===ccMeasurement(photo).stripWidth;
    // Composite the binary union once, even during overlapping edits. The old colour layer is allowed only for the same colour settings.
    if(moduleName==='analysis' && roi && cached?.overlay && !gesture?.drag){
        ctx.drawImage(cached.overlay,0,0);
    }else if(moduleName==='analysis' && roi){
        // Display mask is deliberately bounded to screen resolution. Measurement still uses the original raster.
        const factor=Math.min(1,1800/Math.max(photo.w,photo.h),Math.max(.15,mapping.scale));
        const cv=document.createElement('canvas');cv.width=Math.max(1,Math.ceil(photo.w*factor));cv.height=Math.max(1,Math.ceil(photo.h*factor));
        const bounds=cv.getContext('2d');bounds.scale(factor,factor);
        ccMaskPath(bounds,roi);bounds.clip();
        bounds.fillStyle=ccMaskColor(ccMeasurement(photo));
        for(const [index,polygon] of ccPolygons(photo).entries()){
            ccMaskPath(bounds,!gesture?.drag?.strip&&gesture?.drag?.index===index?gesture.drag.points:polygon);bounds.fill();
        }
        // Draw the same automatic colours above the manual union, then apply
        // opacity once. This keeps the palette during a geometry drag.
        if(sameColor && currentColor.mode!=='none' && previewColor.result.colorOnly) bounds.drawImage(previewColor.result.colorOnly,0,0);
        ctx.save();ctx.globalAlpha=88/255;ctx.drawImage(bounds.canvas,0,0,photo.w,photo.h);ctx.restore();
    }
    if (roi) {
        ctx.strokeStyle = '#008ccc';
        ccMaskPath(ctx,roi);
        ctx.stroke();
        if (gesture?.mode==='roi-edit') for (const point of roi) {
            ctx.beginPath();
            ctx.arc(point.x,point.y,4/mapping.scale,0,2*Math.PI);
            ctx.stroke();
        }
        if (moduleName==='analysis') {
            ctx.save();
            if (gesture?.mode!=='edit' && !gesture?.temporaryEdit) ctx.clip();
            ctx.strokeStyle=ccMaskColor(ccMeasurement(photo));
            ctx.fillStyle=ccMaskColor(ccMeasurement(photo))+'47';
            for (const [index,polygon] of ccPolygons(photo).entries()) {
                const points = !gesture?.drag?.strip&&gesture?.drag?.index===index ? gesture.drag.points : polygon;
                ccMaskPath(ctx,points);
                if (gesture?.mode==='edit' || gesture?.temporaryEdit || !cached?.overlay) ctx.stroke();
                if ((gesture?.mode==='edit' || gesture?.temporaryEdit) && (gesture.quickIndex==null || gesture.quickIndex===index)) for (const point of points) {
                    ctx.beginPath();
                    ctx.arc(point.x,point.y,3.5/mapping.scale,0,2*Math.PI);
                    ctx.fillStyle=ctx.strokeStyle;
                    ctx.fill();
                }
            }
            ctx.restore();
        }
    }
    if(moduleName==='analysis'&&gesture?.mode?.startsWith('strip')){
        ctx.save();ctx.strokeStyle='#1487bb';ctx.fillStyle='#1487bb';ctx.globalAlpha=.6;
        const shown=ccStrips(photo).map((strip,index)=>({strip,points:gesture.drag?.strip&&gesture.drag.index===index?gesture.drag.points:strip.points}));
        for(const {strip,points} of shown)ccDrawStrip(ctx,points,ccStripWidth(photo,strip));
        if(gesture.mode==='strip-edit'){
            ctx.globalAlpha=1;ctx.fillStyle='#fff';ctx.strokeStyle='#005ba0';ctx.lineWidth=2/mapping.scale;
            for(const {points} of shown)for(const q of points){ctx.beginPath();ctx.arc(q.x,q.y,5.5/mapping.scale,0,2*Math.PI);ctx.fill();ctx.stroke();}
        }
        ctx.restore();
    }
    if (gesture?.points.length) {
        const points = gesture.hover && Math.hypot(gesture.hover.x-gesture.points.at(-1).x,gesture.hover.y-gesture.points.at(-1).y)>0.1 ? [...gesture.points,gesture.hover] : gesture.points;
        ctx.strokeStyle = gesture.mode==='roi'||gesture.mode==='strip-draw' ? '#008ccc' : ccMaskColor(ccMeasurement(photo));
        if(gesture.mode==='strip-draw'&&points.length>=2){ctx.save();ctx.globalAlpha=.45;ccDrawStrip(ctx,points,ccStripDefault(photo));ctx.restore();}
        ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(const q of points.slice(1))ctx.lineTo(q.x,q.y);
        if (['draw','roi'].includes(gesture.mode) && points.length>=3) {
            ctx.closePath();ctx.fillStyle=gesture.mode==='roi'?'#008ccc24':ccMaskColor(ccMeasurement(photo))+'47';ctx.fill();
        }
        ctx.stroke();
        ctx.fillStyle=ctx.strokeStyle;
        for (const point of gesture.points) {
            ctx.beginPath();ctx.arc(point.x,point.y,3.5/mapping.scale,0,Math.PI*2);ctx.fill();
        }
    }
    ctx.restore();
    return result;
};

function ccPoint(event, photo) {
    const {x,y}=screenToPhoto(pathPoint(event));
    return {x:Math.max(0,Math.min(photo.w,x)),y:Math.max(0,Math.min(photo.h,y))};
}
function ccPhotoGesture(event) {
    const photo=selected();
    if (!photo || previewAngle || photo.id!==ccGesture.photo) return null;
    if (moduleName==='prep' && prepSubmode==='process' && ['roi','roi-edit'].includes(ccGesture.mode)) return {photo,mode:ccGesture.mode};
    if (moduleName!=='analysis' || !ccPhotoCut(photo) || !ccValidRegion(photo) || String(tool).startsWith('measure') || ccGesture.mode==='measure') return null;
    let mode=ccGesture.mode;
    if (ccGesture.quickIndex!=null && mode==='draw') mode='edit';
    return mode==='pan' ? null : {photo,mode};
}
function ccValidCorners(points) {
    const cross=(a,b,c)=>(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);
    const turns=points.map((_,i)=>cross(points[i],points[(i+1)%4],points[(i+2)%4]));
    return turns.every(v=>v>0) || turns.every(v=>v<0);
}
function ccIntercept(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
}
function ccFinishPolygon(photo) {
    const points=ccGesture.points;
    if (points.length<3) return;
    ccGesture.points=[];
    ccGesture.hover=null;
    ccUpdate(photo,{polygons:[...ccPolygons(photo),points],area:null});
}
function ccPickColor(photo,point,mode) {
    const image = photoImage(photo);
    if (!image?.complete || !image.naturalWidth) return;
    const pixel = document.createElement('canvas');
    pixel.width=1;
    pixel.height=1;
    const ctx = pixel.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,Math.min(photo.w-1,Math.floor(point.x)),Math.min(photo.h-1,Math.floor(point.y)),1,1,0,0,1,1);
    const rgb=Array.from(ctx.getImageData(0,0,1,1).data.slice(0,3));
    const lab=ccLab(...rgb);
    const color=ccColorSettings(photo),idx=ccGesture.pairIndex||0,pairs=ccColorPairs(color).map((pair,i)=>i===idx?{...pair,colors:{...pair.colors,[mode]:lab},samples:{...pair.samples,[mode]:rgb}}:pair);
    ccResetGesture(photo,'draw');canvas.style.cursor='crosshair';ccPatchColor(photo,{pairs});
}
function ccCanvasDown(event){
    const active=ccPhotoGesture(event);
    if (!active || ![0,2].includes(event.button)) return;
    ccIntercept(event);
    const {photo,mode}=active;
    const point=ccPoint(event,photo);
    const m={...ccMeasurement(photo),polygons:ccPolygons(photo)};
    if (mode==='roi') {
        if (event.button===2) ccGesture.points.pop();
        else ccGesture.points.push(point);
        if (ccGesture.points.length===4) {
            const shape=ccGesture.points;
            if (ccValidCorners(shape)) ccSetRegion(photo,shape);
            else {
                ccGesture.points=[];
                toast('Укажите четыре угла по периметру области.');
            }
        }
        const progress=ccSide.querySelector('.cc-roi-progress');if(progress)progress.textContent='Углы: '+ccGesture.points.length+' из 4';
        renderCanvas();
        return;
    }
    if (mode==='roi-edit') {
        const original=ccValidRegion(photo);
        if(!original){ccSetMode(photo,'roi');return;}
        const vertex=original.findIndex(p=>Math.hypot(p.x-point.x,p.y-point.y)<10/mapping.scale);
        if (vertex>=0 && event.button===0) {
            ccGesture.drag={roi:true,vertex,original,points:original};
            canvas.setPointerCapture(event.pointerId);
        }
        return;
    }
    if(mode==='strip-draw'){
        if(event.button===2){ccGesture.points.pop();renderCanvas();return;}
        const last=ccGesture.points.at(-1),distance=last?Math.hypot(last.x-point.x,last.y-point.y):Infinity;
        if(last&&ccGesture.points.length>=2&&distance<=9/mapping.scale){const points=ccGesture.points;ccGesture.points=[];ccGesture.hover=null;ccUpdate(photo,{strips:[...ccStrips(photo),{points,width:null}]});return;}
        if(distance>3/mapping.scale)ccGesture.points.push(point);renderCanvas();return;
    }
    if(mode==='strip-edit'){
        const hit=ccStripHit(photo,point,9/mapping.scale);if(!hit)return;
        const strips=ccStrips(photo),strip=strips[hit.index];
        if(event.button===2){ccUpdate(photo,{strips:hit.vertex>=0&&strip.points.length>2?strips.map((s,i)=>i===hit.index?{...s,points:s.points.filter((_,j)=>j!==hit.vertex)}:s):strips.filter((_,i)=>i!==hit.index)});return;}
        ccGesture.drag={strip:true,index:hit.index,vertex:hit.vertex,origin:point,original:strip.points,points:strip.points};canvas.setPointerCapture(event.pointerId);return;
    }
    if (mode==='draw') {
        if(event.button===0 && event.altKey && !ccGesture.points.length){
            const index=m.polygons.findLastIndex(poly=>insidePoly(point.x,point.y,poly));
            if(index>=0){ccGesture.quickIndex=index;ccGesture.temporaryEdit=true;renderCanvas();}
            return;
        }
        if (event.button===2) {
            if (ccGesture.points.length) {
                ccGesture.points.pop();
                renderCanvas();
            } else {
                const index=m.polygons.findLastIndex(poly=>insidePoly(point.x,point.y,poly));
                if (index!==-1) ccUpdate(photo,{polygons:m.polygons.filter((_,i)=>i!==index),area:null});
            }
        } else {
            const roi=ccValidRegion(photo);
            if (!insidePoly(point.x,point.y,roi)) return;
            const last=ccGesture.points.at(-1);
            if(last && ccGesture.points.length>=3 && Math.hypot(last.x-point.x,last.y-point.y)<=9/mapping.scale){ccFinishPolygon(photo);return;}
            if (!last || Math.hypot(last.x-point.x,last.y-point.y)>3/mapping.scale) ccGesture.points.push(point);
            renderCanvas();
        }
        return;
    }
    if (mode==='coat' || mode==='peel') {
        if (event.button===0) {
            if (insidePoly(point.x,point.y,ccValidRegion(photo))) ccPickColor(photo,point,mode);
            else toast('Выберите цвет внутри рабочей области.');
        }
        return;
    }
    const radius = 9/mapping.scale;
    if(ccGesture.quickIndex!=null && event.button===0){
        const shape=m.polygons[ccGesture.quickIndex];
        if(!shape || !insidePoly(point.x,point.y,shape) && !shape.some(p=>Math.hypot(p.x-point.x,p.y-point.y)<radius)){
            ccGesture.quickIndex=null;ccGesture.temporaryEdit=false;renderCanvas();return;
        }
    }
    for (let index=m.polygons.length-1;index>=0;index--) {
        if(ccGesture.quickIndex!=null && index!==ccGesture.quickIndex)continue;
        const polygon=m.polygons[index];
        const vertex=polygon.findIndex(p=>Math.hypot(p.x-point.x,p.y-point.y)<radius);
        if (vertex===-1 && !insidePoly(point.x,point.y,polygon)) continue;
        if (event.button===2 && vertex!==-1) {
            if (polygon.length<=3) return;
            ccUpdate(photo,{polygons:m.polygons.map((poly,i)=>i===index?poly.filter((_,j)=>j!==vertex):poly),area:null});
        } else if (event.button===0) {
            ccGesture.drag={index,vertex,origin:point,original:polygon,points:polygon};
            canvas.setPointerCapture(event.pointerId);
        }
        break;
    }
}
function ccCanvasMove(event){
    const active=ccPhotoGesture(event);
    if (!active) return;
    const point=ccPoint(event,active.photo);
    if (ccGesture.drag) {
        const drag=ccGesture.drag;
        const {origin,original,vertex}=drag;
        if (drag.roi) {
            const next=original.map((p,i)=>i===vertex?point:p);
            if (ccValidCorners(next)) drag.points=next;
            renderCanvas();
            return;
        }
        const {w,h}=active.photo;
        const dx = Math.max(-Math.min(...original.map(p=>p.x)),Math.min(w-Math.max(...original.map(p=>p.x)),point.x-origin.x));
        const dy = Math.max(-Math.min(...original.map(p=>p.y)),Math.min(h-Math.max(...original.map(p=>p.y)),point.y-origin.y));
        drag.points=original.map((p,i)=>vertex===-1?{x:p.x+dx,y:p.y+dy}:i===vertex?point:p);
    } else ccGesture.hover=point;
    renderCanvas();
}
function ccCanvasUp(event){
    if (!ccGesture.drag || !selected()) return;
    ccIntercept(event);
    const {index,points,original,roi,strip}=ccGesture.drag;
    ccGesture.drag=null;
    if(strip){
        const moved=points.some((p,i)=>Math.hypot(p.x-original[i].x,p.y-original[i].y)>.5/mapping.scale);
        if(!moved){
            const photo=selected(),point=ccPoint(event,photo),now=Date.now(),last=ccGesture.stripClick;
            if(last&&last.photo===photo.id&&now-last.time<=450&&Math.hypot(point.x-last.point.x,point.y-last.point.y)<=6/mapping.scale){
                ccGesture.stripClick=null;
                if(ccInsertStripVertex(photo,point,9/mapping.scale))ccGesture.stripInsert={photo:photo.id,point,time:now};
            }else ccGesture.stripClick={photo:photo.id,point,time:now};
            return;
        }
        ccGesture.stripClick=null;
    }
    if (points===original) return;
    const photo=selected();
    if (roi) {
        ccUpdate(photo,{roi:points,cropRegion:false,area:null});
        return;
    }
    if(strip){ccUpdate(photo,{strips:ccStrips(photo).map((s,i)=>i===index?{...s,points}:s)});return;}
    const polygons=ccPolygons(photo).map((poly,i)=>i===index?points:poly);
    ccUpdate(photo,{polygons,area:null});
}
function ccCanvasCancel(){ccGesture.drag=null;renderCanvas();}
function ccCanvasDouble(event){
    const active=ccPhotoGesture(event);
    if (!active || !['draw','edit','strip-edit'].includes(active.mode)) return;
    if(active.mode==='strip-edit'){
        ccIntercept(event);
        // Native dblclick may follow the pointer-up pair. An existing vertex prevents reinsertion.
        ccGesture.drag=null;ccGesture.stripClick=null;
        const point=ccPoint(event,active.photo),last=ccGesture.stripInsert;
        if(last&&last.photo===active.photo.id&&Date.now()-last.time<450&&Math.hypot(point.x-last.point.x,point.y-last.point.y)<=6/mapping.scale)return;
        ccInsertStripVertex(active.photo,point,9/mapping.scale);return;
    }
    ccIntercept(event);
    if (active.mode==='draw') {
        return;
    }
    const photo=active.photo;
    const point=ccPoint(event,photo);
    const m={...ccMeasurement(photo),polygons:ccPolygons(photo)};
    let best=null, nearest=9/mapping.scale;
    for (const [index,polygon] of m.polygons.entries()) {
        if(ccGesture.quickIndex!=null && index!==ccGesture.quickIndex)continue;
        for (const [vertex,a] of polygon.entries()) {
            const b=polygon[(vertex+1)%polygon.length];
            const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;
            if (!length) continue;
            const t=((point.x-a.x)*dx+(point.y-a.y)*dy)/length;
            if (t<=.04 || t>=.96) continue;
            const p={x:a.x+t*dx,y:a.y+t*dy};
            const distance=Math.hypot(point.x-p.x,point.y-p.y);
            if (distance<nearest) {
                best={index,vertex,p};
                nearest=distance;
            }
        }
    }
    if (best) {
        const polygons=m.polygons.map(polygon=>[...polygon]);
        polygons[best.index].splice(best.vertex+1,0,best.p);
        ccUpdate(photo,{polygons,area:null});
    }
}
function ccRouteCanvasEvent(type,event){
    if(event.target!==canvas||!ccPhotoGesture(event))return;
    // MMB panning belongs to the platform; do not steal its drag or release.
    if(event.button===1||event.buttons&4||drawDrag?.tool==='pan')return;
    if(type==='pointerdown'&&![0,2].includes(event.button))return;
    ccIntercept(event);
    if(type==='pointerdown')ccCanvasDown(event);
    else if(type==='pointermove')ccCanvasMove(event);
    else if(type==='pointerup')ccCanvasUp(event);
    else if(type==='pointercancel')ccCanvasCancel();
    else if(type==='dblclick')ccCanvasDouble(event);
}
function ccRouteKey(event){
    if(event.key==='Escape' && document.querySelector('#ccReferences')){ccIntercept(event);document.querySelector('#ccReferences').remove();return;}
    if(moduleName==='analysis'&&ccGesture.mode!=='measure'&&selected()&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&!event.target.closest?.('input,textarea,select,[contenteditable=true]')&&!document.querySelector('dialog[open]')&&$('modal').hidden){const key=event.key.toLowerCase();if(['d','e','g'].includes(key)){ccIntercept(event);if(key!=='g'&&ccValidRegion(selected()))ccSetMode(selected(),key==='d'?'draw':'edit');return;}}
    if (event.key!=='Escape' || ccGesture.mode==='measure' || ccGesture.mode==='pan' || !selected() || document.querySelector('dialog[open]') || !$('modal').hidden) return;
    ccIntercept(event);ccSetMode(selected(),moduleName==='analysis'?'draw':'pan');
}

function ccRelabel(root) {
    if (!root) return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const node=walker.currentNode;
        node.data=node.data.replace(/макроснимками/giu,'снимками надрезов')
            .replace(/макроснимки|макроснимков/giu,'снимки надрезов')
            .replace(/макроснимок/giu,'снимок надреза')
            .replace(/(?<![\p{L}])макро(?![\p{L}])/giu,value=>value[0]==='М'?'Надрез':'надрез');
    }
}
// Apply CrossCut terminology to the actual popup, not only the underlying rows.
const ccPreviousContextMenu=contextMenu;
contextMenu=function(...args){
    const result=ccPreviousContextMenu(...args);
    const menu=$('appContext');
    if(!menu.hidden)ccRelabel(menu);
    return result;
};
function ccDeletePhotos(ids) {
    const targets=new Set(ids);
    if (!targets.size) return;
    ask('Удалить выбранные фотографии ('+targets.size+') вместе с разметкой?',()=>{
        pushStructure();
        for (const p of project.photos) if (targets.has(p.id)) resetImageCache(p);
        project.photos=project.photos.filter(p=>!targets.has(p.id));
        for (const photo of project.photos) {
            photo.links=photo.links?.filter(link=>!targets.has(link.overviewId))||[];
            if (targets.has(photo.link?.overviewId)) photo.link=photo.links.at(-1)||{kind:'none'};
            if (targets.has(photo.ccPlacement?.overviewId)) delete photo.ccPlacement;
        }
        for (const id of targets) librarySelection.delete(id);
        if (targets.has(current)) {current=project.photos[0]?.id||null;resetView();}
        sync();
    });
}
function ccQuickSample(ids){
    const chosen=project.photos.filter(p=>ids.includes(p.id));if(!chosen.length)return;
    const dlg=ccNode('dialog','v69Compare cc-final-editor');
    const head=ccNode('div','v69DialogHead');head.append(ccNode('strong','','Создать образец'),ccBtn('×',()=>dlg.close(),'Отмена'));
    const name=ccNode('input');name.placeholder='Название образца';const nameField=ccNode('label','cc-analysis-note','Название');nameField.append(name);
    const rename=ccNode('input');rename.type='checkbox';rename.checked=true;const label=ccNode('label','cc-checkbox');label.append(rename,'Переименовать все фотографии');
    const apply=ccBtn('Создать',()=>{
        const title=name.value.trim();if(!title){name.focus();return;}
        pushStructure();const sample={id:uid('sample'),name:title};project.samples.push(sample);
        for(const [i,p] of chosen.entries()){
            for(const q of project.photos)if(q.ccPlacement?.overviewId===p.id)delete q.ccPlacement;
            p.sampleId=sample.id;p.type=i===0?'overview':'macro';p.links=[];p.link={kind:'none'};p.macroGroupId=null;delete p.ccPlacement;
            if(rename.checked)p.label=i===0?title:title+'-'+i;
        }
        dlg.close();librarySelection.clear();current=chosen[0].id;resetView();sync();
    });
    apply.classList.add('primary');dlg.append(head,nameField,label,ccNode('small','muted','Первое фото - обзор, остальные - надрезы.'),apply);
    dlg.onclose=()=>dlg.remove();v115Backdrop(dlg);document.body.append(dlg);dlg.showModal();name.focus();
}
function ccExistingSampleMenu(ids,x,y){
    const entries=project.samples.map(s=>[s.name+' ('+project.photos.filter(p=>p.sampleId===s.id).length+')',()=>assignBatch(ids,s.id)]);
    if(entries.length)contextMenu(x,y,entries);else toast('Сначала создайте образец.');
}
function ccPhotoMenu(photo,ids,x,y,inArrange=false){
    const chosen=project.photos.filter(p=>ids.includes(p.id));ids=chosen.map(p=>p.id);
    if(!ids.length)return [];
    const tail=ids.length>1?' ('+ids.length+' фото)':'';
    const entries=[['Создать образец из выбранных',()=>ccQuickSample(ids)]];
    if(project.samples.length)entries.push(['Добавить в образец ▸',()=>ccExistingSampleMenu(ids,x,y)]);
    if(inArrange)entries.push(['Открыть в обработке',()=>{current=photo.id;prepSubmode='process';setMode('prep')}]);
    if(chosen.some(p=>p.type!=='overview'))entries.push(['Назначить обзорной'+tail,()=>safeChangeKindV05(ids,'overview')]);
    if(chosen.some(p=>p.type!=='macro'))entries.push(['Назначить надрезом'+tail,()=>safeChangeKindV05(ids,'macro')]);
    if(ids.length===1)entries.push(['Переименовать',()=>editText('Название фотографии',photo.label||photo.name,name=>{pushStructure();photo.label=name;sync()})]);
    if(chosen.some(p=>p.sampleId))entries.push(['Убрать из образца',()=>assignBatch(ids,null)]);
    entries.push(null,['Удалить выбранные ('+ids.length+')',()=>ccDeletePhotos(ids)]);
    return entries;
}
const ccProcessMenu=processPhotoContextItemsV10;
processPhotoContextItemsV10=function(photo,ids,x,y){return v107Processing()?ccPhotoMenu(photo,ids,x,y):ccProcessMenu(photo,ids,x,y)};
const ccArrangeMenu=photoContextItems;
photoContextItems=function(photo,ids=[photo.id],at=null){return moduleName==='prep'?ccPhotoMenu(photo,ids,at?.x||20,at?.y||20,true):ccArrangeMenu(photo,ids,at)};
window.addEventListener('keydown',event=>{
    if (moduleName!=='prep' || document.querySelector('dialog[open]') || !$('modal').hidden ||
        event.target.closest?.('input,textarea,select,[contenteditable=true]')) return;
    if (event.key==='Escape' && librarySelection.size && $('appContext').hidden && ccGesture.mode==='pan') {
        librarySelection.clear();
        selectionAnchor=null;
        afterSelectionV05();
        event.preventDefault();
    }
},true);
openMacroDesk=(sampleId)=>ccPlacementOpen(sampleId);
const ccPreviousList=renderList;
let ccLastQueueSelection=null;
renderList=function(...args) {
    const list=$('photoList');
    $('emptyCanvas').textContent=moduleName==='prep'?'Нажмите «Загрузить фотографии» слева':'Выберите фотографию надреза слева';
    const top=list.scrollTop;
    const result=ccPreviousList(...args);
    if(moduleName==='analysis'){
        const cuts=project.samples.flatMap(sample=>ccSampleCuts(sample.id));
        const queue=[];let lastSample=null;
        for(const p of cuts){
            if(lastSample!==p.sampleId){lastSample=p.sampleId;const header=ccNode('div','cc-queue-group',project.samples.find(s=>s.id===lastSample)?.name||'');for(const over of project.photos.filter(q=>q.sampleId===lastSample&&q.type==='overview')){const b=ccBtn('',()=>selectPhoto(over.id),'Обзор образца');v107Icon(b,'boundary','Обзор образца');header.append(b)}queue.push(header)}
            const button=ccBtn(v69PhotoName(p),()=>selectPhoto(p.id));
            button.classList.add('cc-queue-photo');
            button.classList.toggle('active',p.id===current);
            button.dataset.ccPhoto=p.id;
            const thumb=ccNode('img');thumb.dataset.thumbPhoto=p.id;thumb.src=thumbOf(p)||'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';thumb.loading='lazy';thumb.alt='';
            const desc=ccNode('span','cc-queue-desc');desc.append(ccNode('strong','',v69PhotoName(p)),ccNode('small','muted',ccMethodLabels[ccMeasurement(p).method]+' · '+(ccGrade(p)??'Без оценки')));
            button.replaceChildren(thumb,desc);queue.push(button);
        }
        list.replaceChildren(...queue);
        list.scrollTop=top;
        if(ccLastQueueSelection!==current){list.querySelector('.cc-queue-photo.active')?.scrollIntoView({block:'nearest'});ccLastQueueSelection=current;}
        const left=$('workspace').querySelector('.panel.left');
        for(const b of left.querySelectorAll('button')){if(/удалить фото|действия с фотографиями|действия с выбранными/i.test(b.title||b.textContent.trim()))b.hidden=true}
        const head=$('imagePanel').querySelector('.centerHead');
        head.querySelector('.cc-queue-tools')?.remove();
        const actions=ccNode('div','cc-queue-tools');
        const index=cuts.findIndex(p=>p.id===current);
        for(const [delta,text,title] of [[-1,'‹','Предыдущий надрез'],[1,'›','Следующий надрез']]){
            const target=cuts[delta===1&&index<0?0:index+delta];
            const b=ccBtn(text,()=>selectPhoto(target.id),title);b.disabled=!target;actions.append(b);
        }
        head.append(actions);
    }
    if(moduleName!=='analysis')ccLastQueueSelection=null;
    if(v107Processing())for(const card of list.querySelectorAll('.photoCard[data-photo]')){const p=photoById(card.dataset.photo);if(!p)continue;const kind=card.querySelector('.v107PhotoKind');card.querySelectorAll('.v44ColorDot').forEach(n=>n.remove());if(kind){kind.querySelector('.cc-kind-dot')?.remove();if(p.type==='macro'&&(p.ccPlacement||/^#[0-9a-f]{6}$/i.test(p.markColor||''))){const dot=ccNode('i','cc-kind-dot');dot.style.background=safePhotoColor(p);kind.prepend(dot)}} }
    ccRelabel(list);
    const counts=$('processQuickActions')?.querySelector('.v107Counts');
    if (v107Processing() && counts) {
        counts.prepend(ccNode('span','cc-library-total','Фото: '+project.photos.length));
        // Context actions remain accessible through the photo cards and RMB.
        $('processQuickActions').querySelector('.cc-quick-menu')?.remove();
    }
    return result;
};
const ccPreviousArrange=renderArrangement;
renderArrangement=function(...args) {
    const result=ccPreviousArrange(...args);
    const arrangement=$('arrangeView');
    ccRelabel(arrangement);
    for(const sample of arrangement.querySelectorAll('[data-drop-sample]')){
        const head=sample.querySelector('.batchSampleHead');
        if(!head)continue;
        head.querySelectorAll('button').forEach(b=>{if(/перемест|выше|ниже/i.test(b.title||'')&& !/надрез/i.test(b.title||''))b.remove()});
        // One visible placement command; the legacy macro magnifier opened this same dialog.
        sample.querySelectorAll('.v34MacroAreasBtn,.v28MacroAction,[data-desk-sample],.batchDeskOpen').forEach(b=>b.remove());
        const placement=ccBtn('',event=>{event.stopPropagation();ccPlacementOpen(sample.dataset.dropSample,event.currentTarget)},'Расположение надрезов');
        placement.classList.add('cc-placement-action','ui-inline-action');
        v107Icon(placement,'ccPlacement','Расположение надрезов');
        // Stable order: photo count, placement, context menu.
        head.append(placement);
        const more=head.querySelector('.sampleMore,[data-more-sample]');
        if(more){more.classList.add('cc-sample-action','ui-inline-action');head.append(more);}
    }
    return result;
};

function ccPlacementOpen(initialSample,opener=document.activeElement) {
    const dialog=ccNode('dialog','v69Compare cc-placement');
    const head=ccNode('div','v69DialogHead');
    const content=ccNode('div','cc-controls');
    const close=v110Icon(ccBtn('',()=>dialog.close(),'Закрыть'),'close','Закрыть');
    close.classList.add('v115CloseWindow');
    head.append(ccNode('strong','','Расположение надрезов'),close);
    content.classList.add('cc-placement-content');
    dialog.append(head,content);
    dialog.onclose=()=>{dialog.remove();if(opener?.isConnected)opener.focus();};
    v115Backdrop(dialog);
    document.body.append(dialog);
    let sampleId=initialSample || project.samples.find(s=>s.id===selected()?.sampleId)?.id || project.samples[0]?.id;
    const help=ccBtn('?',()=>{},'Справка о размещении');help.classList.add('cc-round-help');
    head.insertBefore(help,head.lastChild);
    v116BindHelp(help,'Расположение надрезов',()=>'<p>Выберите надрез и укажите место на общем виде или перетащите его из списка. После размещения выбирается следующий снимок. Перетащите точку для уточнения позиции. ПКМ удаляет только точку.</p>');
    let cutId=null,overviewId=null,scroll=0;
    function draw(resetScroll=false) {
        scroll=resetScroll?0:(content.querySelector('.cc-placement-list')?.scrollTop??scroll);
        const sample=project.samples.find(s=>s.id===sampleId);
        content.replaceChildren();
        if (!sample) {
            content.append(ccNode('p','muted','Сначала распределите фотографии по образцам.'));
            return;
        }
        const layout=ccNode('div','cc-placement-layout');
        const sidebar=ccNode('aside','cc-placement-sidebar');
        const right=ccNode('section','cc-placement-image-panel');
        layout.append(sidebar,right);content.append(layout);
        sidebar.append(ccSelect('Образец',project.samples.map(s=>[s.id,s.name]),sample.id,id=>{
            sampleId=id;
            cutId=null;overviewId=null;
            draw(true);
        }));
        const overviews=project.photos.filter(p=>p.sampleId===sample.id&&p.type==='overview');
        const overview=overviews.find(p=>p.id===overviewId)||overviews[0];
        if(overviews.length>1)right.append(ccSelect('Общий вид',overviews.map(p=>[p.id,v69PhotoName(p)]),overview.id,id=>{overviewId=id;cutId=null;draw();}));
        else right.append(ccNode('h3','','Общий вид'));
        sidebar.append(ccNode('h3','','Надрезы'));
        const cuts=ccSampleCuts(sample.id);
        if (!overview || !cuts.length) {
            right.append(ccNode('p','sideInfo','Для размещения нужны общий вид и снимок надреза одного образца.'));
            return;
        }
        const placed = p => p.ccPlacement?.overviewId===overview.id && p.ccPlacement.raster===ccRaster(overview);
        const linkedAnywhere=p=>overviews.some(o=>p.ccPlacement?.overviewId===o.id&&p.ccPlacement.raster===ccRaster(o));
        cutId=cuts.some(p=>p.id===cutId) ? cutId : (cuts.find(p=>!linkedAnywhere(p)) || cuts[0]).id;
        const update=(p,event,advance)=>{
            const rect=img.getBoundingClientRect();
            const x=(event.clientX-rect.left)/rect.width,y=(event.clientY-rect.top)/rect.height;
            if(!p||x<0||x>1||y<0||y>1){draw();return;}
            pushStructure();
            p.ccPlacement={overviewId:overview.id,raster:ccRaster(overview),x,y};
            if (advance) cutId=cuts.find(item=>!linkedAnywhere(item))?.id || p.id;
            draw();
        };
        const viewport=ccNode('div','cc-placement-viewport');
        const frame=ccNode('div','cc-placement-view');
        const img=ccNode('img');
        img.alt='Общий вид';
        img.src=overview.data;
        img.draggable=false;
        frame.ondragover=event=>event.preventDefault();
        frame.ondrop=event=>{
            event.preventDefault();
            const photo=cuts.find(p=>p.id===event.dataTransfer.getData('text/plain'));
            if (photo) update(photo,event,true);
        };
        img.onclick=event=>update(cuts.find(p=>p.id===cutId),event,true);
        frame.append(img);
        const list=ccNode('div','cc-placement-list');
        for (const [index,p] of cuts.entries()) {
            const name=v69PhotoName(p)||p.originalName||p.name||'Надрез '+(index+1);
            const tile=ccSwitch((index+1)+'. '+name,()=>{cutId=p.id;draw();},cutId===p.id);
            tile.title=p.originalName||name;tile.draggable=true;
            tile.ondragstart=event=>{
                event.dataTransfer.setData('text/plain',p.id);
                event.dataTransfer.effectAllowed='move';
                const badge=ccNode('div','cc-drag-ghost',String(index+1));document.body.append(badge);
                event.dataTransfer.setDragImage(badge,16,16);setTimeout(()=>badge.remove(),0);
            };
            const thumb=ccNode('img');
            thumb.src=p.data;
            thumb.alt='';
            tile.prepend(thumb);
            list.append(tile);
            if (placed(p)) {
                const {x,y}=p.ccPlacement;
                const marker=ccBtn('',()=>{cutId=p.id;draw();},'Выбрать '+name);
                marker.classList.add('cc-cut-marker');
                // The glyph is a separate layout item so its visual centre can
                // be aligned without shifting the marker/drag hit area.
                marker.append(ccNode('span','cc-cut-marker-number',String(index+1)));
                marker.setAttribute('aria-pressed',String(cutId===p.id));
                Object.assign(marker.style,{left:(100*x)+'%',top:(100*y)+'%',borderColor:safePhotoColor(p)});
                marker.oncontextmenu=event=>{event.preventDefault();pushStructure();delete p.ccPlacement;draw();};
                marker.onpointerdown=event=>{
                    if(event.button!==0)return;
                    event.stopPropagation();
                    marker.setPointerCapture(event.pointerId);
                    const startX=event.clientX,startY=event.clientY;
                    let moved=false;
                    marker.onpointermove=move=>{
                        if(!moved && Math.hypot(move.clientX-startX,move.clientY-startY)<3)return;
                        moved=true;
                        const rect=img.getBoundingClientRect();
                        marker.style.left=100*clamp((move.clientX-rect.left)/rect.width,0,1)+'%';
                        marker.style.top=100*clamp((move.clientY-rect.top)/rect.height,0,1)+'%';
                    };
                    marker.onpointerup=up=>{if(moved)update(p,up,false);else marker.onpointermove=null;};
                    marker.onpointercancel=()=>draw();
                };
                frame.append(marker);
            }
        }
        sidebar.append(list);list.scrollTop=scroll;
        viewport.append(frame);right.append(viewport);
    }
    draw();
    dialog.showModal();
}
const ccLayoutButton=$('prepMacrodesk');
function ccShowPlacement() {
    ccLayoutButton.hidden=true;
    ccLayoutButton.textContent='Расположение надрезов';
}
const ccPreviousSubmode=submodeUI;
submodeUI=function(...args) {
    const result=ccPreviousSubmode(...args);
    ccShowPlacement();
    return result;
};
ccLayoutButton.addEventListener('click',event=>{ccIntercept(event);ccPlacementOpen();},true);
const ccPreviousAnalysisLayout=v109Layout;
v109Layout=function(...args){
    const result=ccPreviousAnalysisLayout(...args);
    const b=document.querySelector('#workspace .v109CloseLeft');
    if(b&&!b.classList.contains('v110Icon'))v110Icon(b,'left','Свернуть образцы');
    return result;
};
const ccPreviousMode=setMode;
setMode=function(mode) {
    ccResetGesture(selected());
    if(mode==='prep'){v13Stage='photo';tool='crop';}
    const previous=ccPreviousMode(mode);
    const update=()=>{
        document.body.dataset.ccModule=moduleName;
        if (moduleName==='analysis'){
            tool='pan';
            const queue=project.samples.flatMap(s=>ccSampleCuts(s.id));
            if(queue.length && !queue.some(p=>p.id===current))selectPhoto(queue[0].id);
        }
        ccShowPlacement();
        canvas.style.cursor='';
        if (moduleName==='bank') renderBank();
    };
    if (previous?.then) return previous.then(update);
    update();
    return previous;
};

v69Results=function(root,samples) {
    const tableSection=ccNode('section','v69Block');
    tableSection.append(ccNode('h3','','Измерения надрезов'));
    const [table,body]=v69Table(['Группа / образец','Фотография','Метод','Оценка эксперта','Доля отслоения']);
    for (const sample of samples) {
        for (const photo of project.photos.filter(p=>p.sampleId===sample.id && ccPhotoCut(p))) {
            const m=ccMeasurement(photo);
            v69Row(body,[v69Path(sample)+' / '+v69Name(sample),
                ccBtn(photo.originalName||photo.name,()=>v69Compare([photo.id])),
                ccMethodLabels[m.method]||'—', m.grades[m.method]??'—',ccAreaText(photo)]);
        }
    }
    if (!body.rows.length) tableSection.append(ccNode('p','muted','Импортируйте результаты анализа. Здесь появятся надрезы выбранных образцов.'));
    else tableSection.append(table);
    root.append(tableSection);
};
document.title='CrossCut Analyzer — анализ адгезии надрезами';
const ccAbout=$('aboutBtn');
ccAbout.textContent='О программе';ccAbout.title='Оценка адгезии методами решётчатого и X-образного надрезов';
ccAbout.onclick=event=>{
    event.stopPropagation();
    $('helpPanel').hidden=true;
    const dialog=ccNode('dialog','v69Compare v90About v108About');
    const head=ccNode('div','v69DialogHead');
    const opener=event.currentTarget;
    head.append(ccNode('strong','','Оценка адгезии методами решётчатого и X-образного надрезов'),ccBtn('×',()=>dialog.close(),'Закрыть'));
    const body=ccNode('div','aboutBody');
    body.innerHTML=`
        <p class="aboutSubtitle">Программа обработки фотографий и анализа результатов адгезионных испытаний</p>
        <p>Программа предназначена для экспертной оценки адгезии покрытий методами решётчатого и X-образного надрезов, количественного анализа отслоений и сопоставления результатов испытаний. Экспертные баллы и количественные измерения сохраняются раздельно.</p>
        <p class="aboutLead">Работа организована в трёх модулях: <strong>«Подготовка», «Анализ» и «Результаты».</strong></p>
        <h3>1. Подготовка</h3>
        <ul>
            <li>Загрузка обзорных фотографий и снимков надрезов, маркировка, поворот, отражение и обрезка с заданными размерами.</li>
            <li>Калибровка масштаба по линейке и задание рабочей области измерения.</li>
            <li>Распределение снимков по образцам и размещение отметок надрезов на обзорных фотографиях.</li>
        </ul>
        <h3>2. Анализ</h3>
        <ul>
            <li>Выбор метода испытания, сопоставление снимков с фотоэталонами и экспертное определение баллов.</li>
            <li>Ручная разметка отслоений, выделение по диапазонам CIELAB или парам характерных цветов, исключение прорезов из цветового выделения.</li>
            <li>Определение доли отслоения в рабочей области для решётчатых надрезов и измерение ширины отслоений в миллиметрах для X-образных надрезов.</li>
        </ul>
        <h3>3. Результаты</h3>
        <ul>
            <li>Импорт результатов анализа, организация образцов в группах и подгруппах, определение итогов серий измерений.</li>
            <li>Сопоставление результатов в таблицах, гистограммах, кривых и матрицах; просмотр всех фотографий, выбор репрезентативных снимков и сравнение образцов.</li>
            <li>Настраиваемая выгрузка отчётов Word, таблиц и графиков Excel, отдельных фотографий в ZIP.</li>
        </ul>
        <h3>Сохранение данных</h3>
        <p>Проект анализа (<strong>.ccproj</strong>) содержит фотографии, разметку и результаты подготовки и анализа. Проект исследования (<strong>.ccbank</strong>) объединяет импортированные результаты, структуру исследования и настройки сопоставления. Файлы можно повторно открыть для продолжения работы.</p>
        <h3>Справка по управлению</h3>
        <p>Описание инструментов и способов работы доступно через кнопки <strong>«?»</strong> в соответствующих разделах программы.</p>
    `;
    dialog.append(head,body);
    dialog.onclose=()=>{dialog.remove();opener.focus();};
    v115Backdrop(dialog);
    document.body.append(dialog);
    dialog.showModal();
};
document.body.dataset.ccModule=moduleName;
ccShowPlacement();
sync();
