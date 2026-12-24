'use strict';
/* v14: focused Preparation/Analysis corrections on v13, preserve Bank v13. */
let v14CommitBusy=false, v14SliderFrame=0, v14NextAngle=0;
const v14LowResPreview=new Map();
function v14PreviewRaster(p,original){
  if(Math.max(p.w,p.h)<=1800)return original;
  let cached=v14LowResPreview.get(p.id);if(cached?.src===p.data)return cached.canvas;
  const k=1800/Math.max(p.w,p.h),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(p.w*k));cv.height=Math.max(1,Math.round(p.h*k));
  cv.getContext('2d',{alpha:false}).drawImage(original,0,0,cv.width,cv.height);
  v14LowResPreview.set(p.id,{src:p.data,canvas:cv});
  if(v14LowResPreview.size>8)v14LowResPreview.delete(v14LowResPreview.keys().next().value);
  return cv;
}

function v14CoverFactor(rad,w,h){let c=Math.abs(Math.cos(rad)),s=Math.abs(Math.sin(rad));return Math.max((c*w+s*h)/w,(s*w+c*h)/h)}
function v14PreviewRotation(angle){
 previewAngle=angle;
 let lbl=$('imagePanel')?.querySelector('.v12Orientation #angleValue');if(lbl)lbl.textContent=angle+'°';
 v14NextAngle=angle;
 if(!v14SliderFrame)v14SliderFrame=requestAnimationFrame(()=>{v14SliderFrame=0;previewAngle=v14NextAngle;renderCanvas()});
}
async function v14CommitRotation(angle=previewAngle,mirror=''){
 const p=selected(),im=photoImage(p);if(!p||!im||v14CommitBusy)return;
 if(!angle&&!mirror)return;
 if(p.surface||p.exclusions?.length||p.defects?.length||p.cal?.a){
   // Keep the same warning for coordinate-dependent edits, but do not resample on slider release.
   ask('Преобразовать фотографию и связанную разметку?',()=>{void v14ExecuteRotation(p,angle,mirror)});
 }else await v14ExecuteRotation(p,angle,mirror);
}
async function v14ExecuteRotation(p,angle,mirror){
 if(v14CommitBusy)return;const image=photoImage(p);if(!image)return;
 v14CommitBusy=true;const tb=$('imagePanel')?.querySelector('.v12Orientation');tb?.classList.add('v13Busy');
 try{
  const w=p.w,h=p.h,rad=angle*Math.PI/180,k=v14CoverFactor(rad,w,h),mx=mirror==='h'?-1:1,my=mirror==='v'?-1:1;
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const g=cv.getContext('2d',{alpha:false});g.fillStyle='#fff';g.fillRect(0,0,w,h);g.translate(w/2,h/2);g.rotate(rad);g.scale(k*mx,k*my);g.drawImage(image,-w/2,-h/2,w,h);
  const mime=p.data.startsWith('data:image/png')?'image/png':'image/jpeg';
  const blob=await new Promise((ok,fail)=>cv.toBlob(x=>x?ok(x):fail(new Error('Не удалось обработать изображение')),mime,.95));
  const result=await v13ToDataURL(blob);
  if(!project.photos.some(x=>x.id===p.id))return;
  const map=q=>{let x=(q.x-w/2)*mx*k,y=(q.y-h/2)*my*k;return{x:w/2+x*Math.cos(rad)-y*Math.sin(rad),y:h/2+x*Math.sin(rad)+y*Math.cos(rad)}};
  pushRasterHistory(p);p.data=result;mapAllCoordinates(p,map);p.cropped=true;
  p.rotation=((p.rotation||0)+angle+3600)%360;
  previewAngle=0;v14NextAngle=0;
  v14LowResPreview.delete(p.id);resetImageCache(p);if(selected()?.id===p.id){const slider=tb?.querySelector('#angleSlider');if(slider)slider.value='0';const label=tb?.querySelector('#angleValue');if(label)label.textContent='0°'}
  sync();toast('Поворот применён в пределах рамки');
 }catch(e){toast('Ошибка преобразования: '+e.message)}finally{v14CommitBusy=false;tb?.classList.remove('v13Busy')}
}
function v14OrientationControls(){
 const tb=$('imagePanel')?.querySelector('.v12Orientation');if(!tb||moduleName!=='prep'||prepSubmode!=='process')return;
 const range=tb.querySelector('#angleSlider');if(range){
  range.min='-90';range.max='90';range.step='1';range.value=String(previewAngle);
  range.oninput=e=>v14PreviewRotation(Number(e.target.value));
  range.onchange=()=>{}; // Never resample a full-size image on pointerup.
  range.title='Поворот в пределах фотографии. После подгонки нажмите «Применить»';
 }
 tb.querySelectorAll('.v13Quarter').forEach(b=>{const angle=b.textContent.includes('−')?-90:90;b.onclick=()=>{v14PreviewRotation(0);previewAngle=0;void v14CommitRotation(angle)}});
 for(const [id,dir] of [['flipHorizontal','h'],['flipVertical','v']]){let b=tb.querySelector('#'+id);if(b)b.onclick=()=>{const a=previewAngle;void v14CommitRotation(a,dir)}}
 if(!tb.querySelector('#v14ApplyRotate')){
  let btn=document.createElement('button');btn.id='v14ApplyRotate';btn.type='button';btn.className='small primary';btn.textContent='Применить';btn.title='Сохранить предварительный поворот внутри рамки';btn.onclick=()=>{void v14CommitRotation()};
  const label=tb.querySelector('#angleValue');(label||range)?.after(btn);
 }
}
function v14PreparationLayout(){
 const side=$('sideContents');if(!side||moduleName!=='prep'||prepSubmode!=='process')return;
 const bar=side.querySelector('.v13PrepSwitch');if(bar){bar.classList.add('v14UnifiedSwitcher');bar.setAttribute('aria-label','Инструмент подготовки');bar.querySelectorAll('button').forEach(b=>{b.classList.add('v14Step');b.title='Перейти к инструменту «'+b.textContent+'»'});}
 const currentPanel=side.querySelector('.v13StagePanel:not([hidden])');
 for(const p of side.querySelectorAll('.v13StagePanel')){
   p.classList.add('v14CompactStage');p.querySelectorAll('h3').forEach(h=>h.classList.add('v14StageHeading'));
 }
 // Publication correction is always visible, with no second expand/collapse operation.
 const correction=side.querySelector('.v11WordBlock');if(correction){
   correction.hidden=false;correction.classList.remove('v13Additional');correction.classList.add('v14OpenCorrection');
   correction.querySelector('.v11WordButtons')?.remove();
   const popup=correction.querySelector('#v11WordPopup');if(popup){popup.hidden=false;popup.classList.add('v14InlineCorrection')}
   (currentPanel||bar)?.after(correction);
 }
 const heading=side.querySelector('.v13-photo h3');if(heading){const first=[...heading.childNodes].find(n=>n.nodeType===Node.TEXT_NODE);if(first)first.textContent='Фотография ';}
 // Perspective correction is a preparation tool, not a constant top-toolbar action.
 const perspective=$('imagePanel')?.querySelector('.v12Orientation .v12Perspective');
 const photoPanel=side.querySelector('.v13-photo');
 if(perspective&&photoPanel){let holder=photoPanel.querySelector('.v14PerspectiveTools');if(!holder){holder=document.createElement('div');holder.className='v14PerspectiveTools';photoPanel.append(holder)}holder.append(perspective)}
 v14OrientationControls();
}
const v14BeforeSide=renderSide;
renderSide=function(){v14BeforeSide();v14PreparationLayout();v14FixHelpButtons();v14FixGroupColorSelection()};
function v14FixHelpButtons(){
 // All tool-specific help controls must appear AFTER the actions, never before.
 const root=$('sideContents');if(!root)return;
 root.querySelectorAll('.sideGroup h3').forEach(h=>{const help=h.querySelector('[data-prep-help],.help');if(help){help.classList.add('v14HelpCircle');h.append(help)}});
 let bar=$('processQuickActions');if(bar){let x=bar.querySelector('[data-prep-help]');if(x)x.parentElement.append(x)}
}
function v14FixGroupColorSelection(){
 const root=$('sideContents');if(moduleName!=='analysis'||!root)return;
 for(const el of root.querySelectorAll('.v13GroupColor')){
  el.onchange=e=>{
   const p=selected(),id=p?.id,scroll=$('photoList')?.scrollTop||0,sel=[...librarySelection];
   pushStructure();project.settings.defectColors ||= {};project.settings.defectColors[el.closest('.v13DefGroup').dataset.type]=e.target.value;
   current=id;librarySelection.clear();sel.forEach(x=>librarySelection.add(x));sync();
   if($('photoList'))$('photoList').scrollTop=scroll;
   if(photoById(id))current=id;
  };
 }
}
const v14OldList=renderList;
renderList=function(){v14OldList();
 const head=$('workspace')?.querySelector('.panel.left .panelHead');if(!head)return;
 let heading=head.querySelector('.heading');
 if(moduleName==='analysis'){
  let more=head.querySelector('#v14ListActions');if(!more){
   more=document.createElement('button');more.id='v14ListActions';more.className='small';more.type='button';more.textContent='⋯';more.title='Действия с образцами и фотографиями';heading?.after(more);
  }
  more.onclick=e=>{e.stopPropagation();const r=more.getBoundingClientRect();let p=selected(),items=[];
    if(p){items.push(['Действия с фотографией',()=>{const old=photoById(p.id);if(old)contextMenu(r.right,r.bottom,photoContextItems(old,[p.id],{x:r.right,y:r.bottom}))}]);}
    items.push(['Выгрузить выбранные',()=>{const btn=$('exportPhoto');if(btn&&!btn.disabled)btn.click()}]);
    items.push(['Удалить фото',()=>{const btn=$('removePhoto');if(btn&&!btn.disabled)btn.click()}]);
    if(p?.sampleId){const s=project.samples.find(s=>s.id===p.sampleId);if(s)items.push(['Действия с образцом',()=>contextMenu(r.right,r.bottom,sampleContextItemsV10(s.id))]);}
    contextMenu(r.right,r.bottom,items);
  };
 }else head.querySelector('#v14ListActions')?.remove();
};
// Disable native browser drag-and-drop / text selection inside the interactive macro preview.
document.addEventListener('dragstart',e=>{if(e.target?.closest?.('#macroPreview,#deskMacroPreview')){e.preventDefault();e.stopPropagation()}},true);
document.addEventListener('selectstart',e=>{if(e.target?.closest?.('#macroPreview,#deskMacroPreview'))e.preventDefault()},true);
function v14CornerHit(pt){if(!deskMap)return null;let nearest=null,dist=12/(deskMap.scale||1);for(const obj of deskLinks()){
  const points=obj.l?.kind==='area'?obj.l.points:[];
  for(let i=0;i<points.length;i++){let d=Math.hypot(pt.x-points[i].x,pt.y-points[i].y);if(d<=dist){nearest=obj;dist=d}}
 }return nearest;
}
function v14DeskHit(pt){return v14CornerHit(pt)||deskHit(pt)}
// Reuse existing editing tool, extending hit detection to corners just outside the frame.
const v14OldDesk=renderMacroDesk;
renderMacroDesk=function(){v14OldDesk();const cv=$('deskCanvas');if(!cv||prepSubmode!=='macrodesk'||moduleName!=='prep')return;
 const oldMove=cv.onpointermove,oldDown=cv.onpointerdown,oldUp=cv.onpointerup;
 cv.onpointermove=e=>{
  if(v13MacroEdit)cv.style.cursor='grabbing';else{
    const hit=v14DeskHit(deskPoint(currentDeskOverview(),e));cv.style.cursor=hit?(v14CornerHit(deskPoint(currentDeskOverview(),e))?'nwse-resize':'grab'):'crosshair';
  }
  oldMove?.call(cv,e);
 };
 cv.onpointerdown=e=>{oldDown?.call(cv,e);if(v13MacroEdit)cv.style.cursor='grabbing'};
 cv.onpointerup=e=>{oldUp?.call(cv,e);cv.style.cursor='grab'};
};
// Show four visible corner handles when an area is selected for editing.
const v14OldDeskDraw=drawDeskCanvas;
drawDeskCanvas=function(){v14OldDeskDraw();if(prepSubmode!=='macrodesk'||moduleName!=='prep'||!deskMap)return;
 const cv=$('deskCanvas'),id=deskMacroId||deskActiveLinkId;if(!cv||!id)return;
 let selectedLink=deskLinks().find(x=>x.m.id===id&&x.l.kind==='area'&&x.l.points?.length===4);
 if(!selectedLink)return;
 const dc=cv.getContext('2d'),m=deskMap;dc.save();dc.setTransform(m.dpr,0,0,m.dpr,0,0);dc.translate(m.x,m.y);dc.scale(m.scale,m.scale);
 for(const q of selectedLink.l.points){dc.fillStyle='#fff';dc.strokeStyle=safePhotoColor(selectedLink.m);dc.lineWidth=2.5/m.scale;dc.fillRect(q.x-5/m.scale,q.y-5/m.scale,10/m.scale,10/m.scale);dc.strokeRect(q.x-5/m.scale,q.y-5/m.scale,10/m.scale,10/m.scale)}dc.restore();
};
$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида покрытий · v14</h3><p>Подготовка, Анализ, База. Предварительные измерения и экспертная нормативная оценка дефектов. При подгонке поворот показывает результат в реальном времени внутри рамки, сохранение выполняется кнопкой «Применить».</p><p>Формат проекта .ccproj сохранён.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
window.APP_DEBUG_V14={previewRotation:v14PreviewRotation,cover:v14CoverFactor,stage:()=>v13Stage,selection:()=>current,version:'v14'};
renderSide();
