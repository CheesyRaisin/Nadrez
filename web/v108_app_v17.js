'use strict';
/* v17 builds on v16. Bank data and layout remain unchanged. */

// Put the most common action first, in both photo galleries. This uses the
// established grouping routine and retains the current multi-selection.
const v17OriginalProcessMenu=processPhotoContextItemsV10;
processPhotoContextItemsV10=function(p,ids,x,y){
 const items=v17OriginalProcessMenu(p,ids,x,y).filter(Boolean);
 const make=['Добавить в новый образец ('+ids.length+' фото)',()=>assignBatch(ids,null,true)];
 const without=items.filter(i=>!/^Создать образец из выбранных|^Добавить в новый образец/.test(i[0]));
 return [make,...without];
};
const v17OriginalPhotoContext=photoContextItems;
photoContextItems=function(p,ids=[p.id],at=null){
 const items=v17OriginalPhotoContext(p,ids,at);
 const selected=ids.map(photoById).filter(Boolean),allMacro=selected.length>=2&&selected.every(x=>x.type==='macro'&&x.sampleId===selected[0].sampleId);
 const group=allMacro?[['Объединить макроснимки в группу ('+selected.length+')',()=>v16MakeGroup(ids)]]:[];
 return [['Добавить в новый образец ('+ids.length+' фото)',()=>assignBatch(ids,null,true)],...group,null,...items];
};

// The two preview windows offer the same controls: wheel to zoom, LMB/MMB to
// pan, no visible percentage label, no native browser autoscroll/drag.
function v17DragPreview(el){
 el.querySelectorAll('.v11PreviewZoom').forEach(x=>x.remove());
 el.onpointerdown=e=>{
  if(e.button!==0&&e.button!==1)return;
  e.preventDefault();e.stopPropagation();
  el.dataset.v17Dragging='1';el.dataset.v17Pointer=String(e.pointerId);
  el.dataset.v17X=String(e.clientX);el.dataset.v17Y=String(e.clientY);
  const img=el.querySelector('img');if(!img)return;
  el.dataset.v17PanX=String(Number(el.dataset.v17PanX)||0);el.dataset.v17PanY=String(Number(el.dataset.v17PanY)||0);
  el.setPointerCapture(e.pointerId);
 };
 el.onpointermove=e=>{
  if(el.dataset.v17Dragging!=='1'||Number(el.dataset.v17Pointer)!==e.pointerId)return;
  const img=el.querySelector('img');if(!img)return;
  const dx=e.clientX-Number(el.dataset.v17X),dy=e.clientY-Number(el.dataset.v17Y);
  const x=Number(el.dataset.v17PanX)+dx,y=Number(el.dataset.v17PanY)+dy;
  const m=img.style.transform.match(/scale\(([^)]+)\)/),scale=Number(el.dataset.v17Scale)||(m?Number(m[1]):1);
  img.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
  el.dataset.v17X=String(e.clientX);el.dataset.v17Y=String(e.clientY);el.dataset.v17PanX=String(x);el.dataset.v17PanY=String(y);
 };
 const finish=()=>{el.dataset.v17Dragging='0'};
 el.onpointerup=finish;el.onpointercancel=finish;
 el.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()});
}
const v17NormalPreview=$('macroPreview');
v17DragPreview(v17NormalPreview);
new MutationObserver(()=>{v17NormalPreview.dataset.v17PanX='0';v17NormalPreview.dataset.v17PanY='0';v17NormalPreview.dataset.v17Scale='1'}).observe(v17NormalPreview,{childList:true});
// Intercept the legacy wheel handler: zoom must retain the position set by LMB/MMB.
v17NormalPreview.addEventListener('wheel',e=>{if(v17NormalPreview.hidden)return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 const oldScale=Number(v17NormalPreview.dataset.v17Scale)||1;
 const scale=clamp(oldScale*(e.deltaY<0?1.15:1/1.15),1,8);
 const imageBox=v17NormalPreview.querySelector('.v11PreviewImage')||v17NormalPreview;
 const r=imageBox.getBoundingClientRect(),cx=e.clientX-r.left-r.width/2,cy=e.clientY-r.top-r.height/2;
 const panX=Number(v17NormalPreview.dataset.v17PanX)||0,panY=Number(v17NormalPreview.dataset.v17PanY)||0;
 const nextX=cx-(cx-panX)*scale/oldScale,nextY=cy-(cy-panY)*scale/oldScale;
 v17NormalPreview.dataset.v17PanX=String(nextX);v17NormalPreview.dataset.v17PanY=String(nextY);
 v17NormalPreview.dataset.v17Scale=String(scale);
 const img=v17NormalPreview.querySelector('img');if(img)img.style.transform=`translate(${nextX}px,${nextY}px) scale(${scale})`;
},{capture:true,passive:false});
// Override the macro-desk hover renderer, retaining the existing delayed hide.
deskShowPreview=function(hit,e){
 const id=hit?.m?.id;
 if(!id){deskHidePreview();return;}
 const el=$('deskMacroPreview');if(!el)return;
 if(id===deskHovered&&!el.hidden){clearTimeout(v11PreviewHideTimer);return;}
 clearTimeout(deskHoverTimer);clearTimeout(v11PreviewHideTimer);deskHovered=id;
 const x=e.clientX,y=e.clientY;
 deskHoverTimer=setTimeout(()=>{
  if(deskHovered!==id||prepSubmode!=='macrodesk')return;
  const p=photoById(id),wrap=$('deskCanvas')?.parentElement;if(!p||!wrap)return;
  const b=wrap.getBoundingClientRect();
  el.innerHTML=`<div class="v11PreviewImage"><img src="${p.data}" draggable="false" alt=""></div><strong>${h(deskLabel(p))}</strong>`;
  el.dataset.v17PanX='0';el.dataset.v17PanY='0';el.dataset.v17Scale='1';el.hidden=false;
  el.style.left=Math.max(5,Math.min(b.width-350,x-b.left+17))+'px';
  el.style.top=Math.max(5,Math.min(b.height-310,y-b.top+18))+'px';
  let scale=1;
  const image=el.querySelector('img');
  const update=()=>{image.style.transform=`translate(${Number(el.dataset.v17PanX)||0}px,${Number(el.dataset.v17PanY)||0}px) scale(${scale})`};
  el.onwheel=ev=>{ev.preventDefault();ev.stopPropagation();
   const old=scale,r=(el.querySelector('.v11PreviewImage')||el).getBoundingClientRect();
   scale=clamp(scale*(ev.deltaY<0?1.15:1/1.15),1,8);
   const cx=ev.clientX-r.left-r.width/2,cy=ev.clientY-r.top-r.height/2;
   const dx=Number(el.dataset.v17PanX)||0,dy=Number(el.dataset.v17PanY)||0;
   el.dataset.v17PanX=String(cx-(cx-dx)*scale/old);el.dataset.v17PanY=String(cy-(cy-dy)*scale/old);
   el.dataset.v17Scale=String(scale);update()};
  el.onmouseenter=()=>clearTimeout(v11PreviewHideTimer);
  el.onmouseleave=()=>deskHidePreview();
  v17DragPreview(el);
  if(typeof v18PreviewEnhance==='function')v18PreviewEnhance(el,id);
 },300);
};

// Remove redundant context menu commands. Direct LMB on mark moves it and
// dragging a corner resizes it; right-click is for destructive action only.
deskContextMenu=function(e){
 if(prepSubmode!=='macrodesk'||!e.target.closest('#deskCanvas'))return;
 const hit=v14DeskHit(deskPoint(currentDeskOverview(),e));if(!hit)return;
 deskHidePreview();const {m,l}=hit,ov=currentDeskOverview();
 contextMenu(e.clientX,e.clientY,[
  ['Предпросмотр макроснимка',()=>{arrangeInspectId=m.id;arrangeInspectZoom=1;showInspect()}],
  ['Изменить подпись',()=>editText('Подпись макроснимка',m.label||'',n=>{pushStructure();m.label=n;sync()})],
  null,['Удалить привязку',()=>v13RemoveExactMacroLink(m,ov,l)]
 ]);
};

// Grouping from v16 was functional but placed group boxes after loose photos.
// Keep them in the original photographic order and make the group boundary
// visible. A group's children remain selectable independently.
function v17ArrangeMacroGroups(){
 const list=$('macroDesk')?.querySelector('.deskMacroList');if(!list)return;
 const items=[...list.children];
 const idx=tile=>{if(tile.matches('[data-desk-macro]'))return project.photos.findIndex(p=>p.id===tile.dataset.deskMacro);
 const members=[...tile.querySelectorAll('[data-desk-macro]')];return Math.min(Infinity,...members.map(el=>project.photos.findIndex(p=>p.id===el.dataset.deskMacro)).filter(x=>x>=0))};
 const sorted=items.sort((a,b)=>idx(a)-idx(b));for(const el of sorted)list.append(el);
 for(const group of list.querySelectorAll('.v16MacroGroup')){
  group.classList.add('v17DefectMacroGroup');
  const title=group.querySelector('.v16MacroGroupHead strong');if(title)title.title='Группа снимков одного участка. Двойной щелчок - переименовать';
  title?.addEventListener('dblclick',e=>{e.stopPropagation();const g=v16Groups().find(x=>x.id===group.dataset.macroGroup);if(g)editText('Название группы макроснимков',g.name,n=>{pushStructure();g.name=n;renderMacroDesk()})});
 }
}
const v17BaseDesk=renderMacroDesk;
renderMacroDesk=function(){v17BaseDesk();if(moduleName==='prep'&&prepSubmode==='macrodesk')v17ArrangeMacroGroups();};

// Leader-line labels. Their locations are in image coordinates and saved on
// the original defect or macro link; Shift+drag moves a label but not a shape.
let v17LabelHits=[];
function v17Label(g,text,anchor,prefs,used,scale,W,H){
 const k=1/scale,height=22*k,pad=6*k;
 g.font=`700 ${12*k}px Segoe UI,Arial,sans-serif`;
 const width=Math.min(W-4*k,g.measureText(text).width+pad*2);
 const off=prefs.offset||{x:0,y:0};
 const origin={x:anchor.x+10*k+off.x,y:anchor.y-28*k+off.y};
 let box={x:clamp(origin.x,2*k,Math.max(2*k,W-width-2*k)),y:clamp(origin.y,2*k,Math.max(2*k,H-height-2*k)),w:width,h:height};
 const collides=(a,b)=>a.x<b.x+b.w+3*k&&a.x+a.w+3*k>b.x&&a.y<b.y+b.h+2*k&&a.y+a.h+2*k>b.y;
 if(!prefs.offset){
  for(let i=1; i<=45&&used.some(o=>collides(o,box));i++){
   const column=Math.ceil(i/10),row=(i-1)%10,sign=i%2?-1:1;
   box.x=clamp(origin.x+column*sign*14*k,2*k,Math.max(2*k,W-width-2*k));
   box.y=clamp(origin.y+(row+1)*22*k*(row%2?-1:1),2*k,Math.max(2*k,H-height-2*k));
  }
 }
 used.push(box);
 g.save();g.lineWidth=(prefs.kind==='measure'?0.85:1.7)*k;if(prefs.kind==='measure')g.setLineDash([3*k,3*k]);
 g.strokeStyle=prefs.color||'#087c91';
 g.beginPath();g.moveTo(anchor.x,anchor.y);
 const endX=clamp(anchor.x,box.x,box.x+box.w),endY=clamp(anchor.y,box.y,box.y+box.h);
 g.lineTo(endX,endY);g.stroke();g.setLineDash([]);
 g.fillStyle=prefs.color||'#087c91';
 if(prefs.kind!=='measure'){g.beginPath();g.arc(anchor.x,anchor.y,2.6*k,0,Math.PI*2);g.fill();}
 g.fillStyle=prefs.macro?'#064e61':'#fbfdff';g.strokeStyle=prefs.color||'#087c91';
 g.lineWidth=1.25*k;g.beginPath();g.roundRect(box.x,box.y,box.w,box.h,4*k);g.fill();g.stroke();
 g.fillStyle=prefs.macro?'#fff':'#172f42';g.textBaseline='middle';
 g.fillText(text,box.x+pad,box.y+box.h/2,Math.max(1,box.w-pad*1.5));g.restore();
 v17LabelHits.push({kind:prefs.kind,id:prefs.id,owner:prefs.owner,reference:prefs.reference,box:{...box},anchor:{...anchor}});
}
function v17CanvasLabels(){
 v17LabelHits=[];
 const p=selected();if(!p||!photoCache.has(p.id)||$('workspace').hidden)return;
 const scale=mapping.scale||1,used=[],dpr=devicePixelRatio||1;
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(scale,scale);
 if(p.type==='overview')for(const m of project.photos.filter(x=>x.sampleId===p.sampleId&&x.type==='macro'))for(const l of macroLinksFor(m,p.id)){
  const anchor=l.kind==='point'?l.point:l.points?.[0];if(!anchor)continue;
  v17Label(ctx,m.label||('Макро №'+v15MacroNumber(m)),anchor,{kind:'macro',id:m.id,owner:m,reference:l,offset:l.v17LabelOffset,macro:true},used,scale,p.w,p.h);
 }
 if(moduleName==='analysis'){
  const numbers=new Map();for(const d of p.defects||[]){const anchor=d.points?.[0]||d.point;if(!anchor)continue;
   const num=v50MarkNumber(p,d);
   v17Label(ctx,v13TypeName(d.type)+' №'+num,anchor,{kind:'defect',id:d.id,owner:d,reference:d,offset:d.v17LabelOffset,color:v13DefColor(d.type)},used,scale,p.w,p.h);
  }
 }
 ctx.restore();
}
const v17BaseCanvas= v16BaseRenderCanvas;
renderCanvas=function(){v17BaseCanvas();v17CanvasLabels();};
function v17DeskLabels(){
 const ov=currentDeskOverview(),mp=deskMap,cv=$('deskCanvas');if(!ov||!mp||!cv)return;
 const g=cv.getContext('2d'),used=[],dpr=window.devicePixelRatio||1;
 g.save();g.setTransform(dpr,0,0,dpr,0,0);g.translate(mp.x,mp.y);g.scale(mp.scale,mp.scale);
 const backup=v17LabelHits;v17LabelHits=[];
 for(const {m,l} of deskLinks()){
  const at=l.kind==='point'?l.point:l.points?.[0];if(!at)continue;
  v17Label(g,deskLabel(m),at,{kind:'deskMacro',id:m.id,owner:m,reference:l,offset:l.v17LabelOffset,macro:true},used,mp.scale,ov.w,ov.h);
 }
 v17DeskLabelHits=v17LabelHits;v17LabelHits=backup;g.restore();
}
let v17DeskLabelHits=[];
const v17BaseDeskDraw=v16BaseDrawDesk;
drawDeskCanvas=function(){v17BaseDeskDraw();if(moduleName==='prep'&&prepSubmode==='macrodesk')v17DeskLabels();};
function v17HitLabel(arr,point){return [...arr].reverse().find(o=>point.x>=o.box.x&&point.y>=o.box.y&&point.x<=o.box.x+o.box.w&&point.y<=o.box.y+o.box.h)}
let v17Edit=null;
function v17DragStart(e,kind,reference,point){
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 v17Edit={kind,reference,before:objCopy((kind==='label'||kind==='deskLabel')?reference.v17LabelOffset||{x:0,y:0}:reference.points||[]),start:point,started:false,id:e.pointerId};
 e.target.setPointerCapture(e.pointerId);
}
function v17MoveLabel(e,point){
 if(!v17Edit||v17Edit.kind!=='label')return;
 if(!v17Edit.started){pushStructure();v17Edit.started=true}
 const dx=point.x-v17Edit.start.x,dy=point.y-v17Edit.start.y;
 v17Edit.reference.v17LabelOffset={x:v17Edit.before.x+dx,y:v17Edit.before.y+dy};
}
function v17DefectHit(p,pt){
 const scale=mapping.scale||1,rad=11/scale;
 for(const d of [...p.defects].reverse()){
  const verts=d.points||[],idx=verts.findIndex(q=>Math.hypot(q.x-pt.x,q.y-pt.y)<=rad);
  if(idx>=0)return {defect:d,corner:idx};
  if(verts.length>=3&&insidePoly(pt.x,pt.y,verts))return {defect:d,corner:-1};
  if(d.point&&Math.hypot(d.point.x-pt.x,d.point.y-pt.y)<=rad)return {defect:d,corner:-2};
 }
 return null;
}
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0||$('workspace').hidden)return;
 const p=selected();if(!p)return;
 const point=screenToPhoto(pathPoint(e));
 if(e.shiftKey){const hit=v17HitLabel(v17LabelHits,point);if(hit){v17DragStart(e,'label',hit.reference,point);return}}
 if(moduleName!=='analysis'||previewAngle||nestedDefectMode||(!window.v28Editing&&!e.altKey&&!window.v46AltHit?.(p,point))||window.v20PaintMode||v28Mode==='grid')return;
 // Only a visible, already-created defect is edited. A click elsewhere still
 // uses the normal drawing tools. Selected labels do not trigger new defects.
 const hit=(!e.altKey&&window.v46AltHit?.(p,point))||v17DefectHit(p,point);if(!hit)return;
 const d=hit.defect;selectedDefect=d.id;if(e.altKey)window.v46SetAlt?.(p,d);
 v17DragStart(e,'shape',d,point);v17Edit.corner=hit.corner;v17Edit.before=objCopy(d.points||[]);v17Edit.beforePoint=d.point?objCopy(d.point):null;
 renderSide();renderCanvas();
},true);
canvas.addEventListener('pointermove',e=>{
 if(!v17Edit||v17Edit.id!==e.pointerId)return;
 const p=selected();if(!p)return;
 const point=screenToPhoto(pathPoint(e)),dx=point.x-v17Edit.start.x,dy=point.y-v17Edit.start.y;
 if(!v17Edit.started&&Math.hypot(dx,dy)*(mapping.scale||1)<2)return;
 if(v17Edit.kind==='label'){v17MoveLabel(e,point);renderCanvas();return}
 if(!v17Edit.started){pushHistoryFor(p);v17Edit.started=true}
 const d=v17Edit.reference;
 if(v17Edit.corner===-2&&v17Edit.beforePoint)d.point={x:clamp(v17Edit.beforePoint.x+dx,0,p.w),y:clamp(v17Edit.beforePoint.y+dy,0,p.h)};
 else if(v17Edit.corner>=0&&v17Edit.before.length===4&&v17Edit.before.every((q,i,a)=>q.x===a[(i+1)%4].x||q.y===a[(i+1)%4].y)){
  const opposite=v17Edit.before[(v17Edit.corner+2)%4],moving=v17Edit.before[v17Edit.corner];
  const rect=normalizeRect(opposite,{x:clamp(moving.x+dx,0,p.w),y:clamp(moving.y+dy,0,p.h)});
  d.points=rectPoints(rect);
 }else if(v17Edit.corner>=0&&v17Edit.before.length>=3){
  d.points=v17Edit.before.map((q,i)=>i===v17Edit.corner?{x:clamp(q.x+dx,0,p.w),y:clamp(q.y+dy,0,p.h)}:q);
 }else if(v17Edit.before.length){
  const xmin=Math.min(...v17Edit.before.map(q=>q.x)),xmax=Math.max(...v17Edit.before.map(q=>q.x)),ymin=Math.min(...v17Edit.before.map(q=>q.y)),ymax=Math.max(...v17Edit.before.map(q=>q.y));
  const mx=clamp(dx,-xmin,p.w-xmax),my=clamp(dy,-ymin,p.h-ymax);
  d.points=v17Edit.before.map(q=>({x:q.x+mx,y:q.y+my}));
 }
 renderCanvas();
},true);
function v17FinishEdit(e){if(!v17Edit||v17Edit.id!==e.pointerId)return;
 e.preventDefault();e.stopImmediatePropagation();e.stopPropagation();
 if(e.target.hasPointerCapture(e.pointerId))e.target.releasePointerCapture(e.pointerId);
 const changed=v17Edit.started;if(changed&&v17Edit.kind==='shape'&&v17Edit.before?.length>=3&&area(v17Edit.reference.points)<=1e-7){v17Edit.reference.points=v17Edit.before;toast('У контура нет площади. Изменение отменено.')}v17Edit=null;
 if(changed)sync();else{renderSide();renderCanvas()}
}
canvas.addEventListener('pointerup',v17FinishEdit,true);canvas.addEventListener('pointercancel',v17FinishEdit,true);
canvas.addEventListener('pointermove',e=>{
 if(v17Edit||['measure-line','measure-poly','measure-area'].includes(tool)||window.v20PaintMode)return;const p=selected();if(!p||moduleName!=='analysis')return;
 const pt=screenToPhoto(pathPoint(e));
 canvas.style.cursor=v17HitLabel(v17LabelHits,pt)?'grab':v17DefectHit(p,pt)?'move':'crosshair';
},true);
// The macro-desk canvas uses the same Shift+drag gesture for labels.
function v17BindDeskLabels(){const cv=$('deskCanvas');if(!cv)return;
 // Selecting a mark on the overview is a single-photo operation. Clear any
 // earlier multi-selection (e.g. the previously opened second macro).
 cv.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.shiftKey||e.ctrlKey)return;
  const ov=currentDeskOverview();if(!ov)return;
  const hit=v14DeskHit(deskPoint(ov,e));if(!hit)return;
  deskColorSelection.clear();deskColorSelection.add(hit.m.id);
  deskSelectionAnchor=hit.m.id;deskMacroId=hit.m.id;
  refreshDeskColorSelection();
 },true);
 cv.addEventListener('pointerdown',e=>{if(e.button!==0||!e.shiftKey)return;
  const pt=deskPoint(currentDeskOverview(),e),label=v17HitLabel(v17DeskLabelHits,pt);if(label)v17DragStart(e,'deskLabel',label.reference,pt);
 },true);
 cv.addEventListener('pointermove',e=>{if(!v17Edit||v17Edit.kind!=='deskLabel'||v17Edit.id!==e.pointerId)return;
  const pt=deskPoint(currentDeskOverview(),e);if(!v17Edit.started){pushStructure();v17Edit.started=true}
  const dx=pt.x-v17Edit.start.x,dy=pt.y-v17Edit.start.y;
  v17Edit.reference.v17LabelOffset={x:v17Edit.before.x+dx,y:v17Edit.before.y+dy};drawDeskCanvas();
 },true);
 const done=e=>{if(!v17Edit||v17Edit.kind!=='deskLabel'||e.pointerId!==v17Edit.id)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();v17Edit=null;drawDeskCanvas();
 };
 cv.addEventListener('pointerup',done,true);cv.addEventListener('pointercancel',done,true);
}
const v17BindDesk=renderMacroDesk;
renderMacroDesk=function(){v17BindDesk();if(moduleName==='prep'&&prepSubmode==='macrodesk')v17BindDeskLabels();};

// Global capture also covers canvases recreated by layout transitions. Earlier
// modules install their own pointer listeners; keeping this on document makes
// single-selection deterministic regardless of render order.
document.addEventListener('pointerdown',e=>{
 if(moduleName!=='prep'||prepSubmode!=='macrodesk'||e.button!==0||e.shiftKey||e.ctrlKey)return;
 if(!e.target.closest('#deskCanvas'))return;
 const ov=currentDeskOverview();if(!ov)return;
 const hit=v14DeskHit(deskPoint(ov,e));if(!hit)return;
 deskColorSelection.clear();deskColorSelection.add(hit.m.id);deskSelectionAnchor=hit.m.id;
 deskMacroId=hit.m.id;refreshDeskColorSelection();
},true);

// Highlight selected rectangular annotations with draggable corner grips.
const v17OriginalDraw=renderCanvas;
renderCanvas=function(){v17OriginalDraw();
 const p=selected(),d=p?.defects?.find(x=>x.id===selectedDefect);if(moduleName!=='analysis'||!d?.points?.length||!photoCache.has(p.id))return;
 const scale=mapping.scale||1,dpr=devicePixelRatio||1,r=4/scale;
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(scale,scale);
 ctx.fillStyle='#fff';ctx.strokeStyle=v13DefColor(d.type);ctx.lineWidth=1.5/scale;
 for(const at of d.points){ctx.beginPath();ctx.rect(at.x-r,at.y-r,2*r,2*r);ctx.fill();ctx.stroke()}
 ctx.restore();
};

// For standards do not replace calibration photographs with synthetic dots.
// The publicly accessible normative pages are opened directly; copyrighted
// plates are not copied into the distributed executable.
const v17PreviousSide=renderSide;
renderSide=function(){v17PreviousSide();if(moduleName!=='analysis')return;
 const side=$('sideContents');if(!side)return;
 side.querySelectorAll('.v16SchematicGrid').forEach(grid=>{
  grid.insertAdjacentHTML('beforeend','<div class="v17StandardRefs"><strong>Оригинальные калибровочные изображения</strong><a href="https://base.garant.ru/71276792/c9c989f1e999992b41b30686f0032f7d/" target="_blank" rel="noopener noreferrer">ГОСТ: вздутия (приложение Д)</a><a href="https://base.garant.ru/71276792/1a3794674ba91fb6f13d1885dca9f9e1/" target="_blank" rel="noopener noreferrer">ГОСТ: коррозия (приложение Ж)</a><a href="https://www.iso.org/standard/66399.html" target="_blank" rel="noopener noreferrer">ISO 4628-2: эталонные изображения</a><small>Подлинные изображения представлены в оригинальных стандартах. Схематические картинки программы не заменяют их.</small></div>');
 });
};
$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида покрытий · v17</h3><p>Подготовка -> Анализ -> База. Разметки редактируются мышью; Shift + ЛКМ перемещает подпись с линией-указателем. В макропредпросмотре ЛКМ и СКМ перемещают изображение.</p><p>Нормативные изображения открываются из первоисточников. Интерфейс базы не изменён.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
window.APP_DEBUG_V17={version:'v17',hitDefect:v17DefectHit,labels:()=>v17LabelHits,groups:v16Groups,active:()=>({macro:deskMacroId,defect:selectedDefect})};
renderSide();renderCanvas();
