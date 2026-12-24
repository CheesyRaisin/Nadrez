'use strict';
/* v31: sample-series identifiers without implicit separators, contextual photo
   marking colour, and direct annotation within the small linked-macro preview.
   Every annotation belongs to its own photograph. No primary source is chosen. */

// 1. Batch naming: user controls separator; consecutive indexes are intrinsic.
const v31RU='АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
const v31EN='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function v31Alpha(index,alphabet){let n=Math.trunc(Number(index));if(n<1)return '';const base=alphabet.length;let out='';while(n>0){n--;out=alphabet[n%base]+out;n=Math.floor(n/base);}return out;}
function v31Roman(value){const n=Math.trunc(Number(value));if(n<1||n>3999)return '';let out='',remaining=n;for(const [v,ch] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']])while(remaining>=v){out+=ch;remaining-=v;}return out;}
function v31Number(i,mode){if(mode==='roman')return v31Roman(i);if(mode==='ru')return v31Alpha(i,v31RU);if(mode==='en')return v31Alpha(i,v31EN);return String(i)}
function v31BatchNames(prefix,start,count,mode){return Array.from({length:count},(_,i)=>prefix+v31Number(start+i,mode));}
// Replace v30 dialog markup/handlers, not the project API or sample IDs.
v30BulkSampleDialog=function(){
 let modal=$('v30BulkSamples');if(modal)modal.remove();
 modal=document.createElement('dialog');modal.id='v30BulkSamples';modal.className='v30BulkSamples';document.body.append(modal);
 modal.innerHTML='<form method="dialog"><h3>Создать серию образцов</h3><label>Название / разделитель<input name="prefix" value="Образец" maxlength="100"></label><div class="v30BatchFields v31BatchFields"><label>Нумерация<select name="mode"><option value="arabic">Арабские цифры (1, 2, 3)</option><option value="roman">Римские цифры (I, II, III)</option><option value="ru">Русские буквы (А, Б, В)</option><option value="en">Английские буквы (A, B, C)</option></select></label><label>Начальная позиция<input name="start" type="number" value="1" min="1" max="3999"></label><label>Количество<input name="count" type="number" value="10" min="1" max="200"></label></div><small class="v30BulkPreview"></small><div class="v30BulkActions"><button type="button" data-v30-cancel>Отмена</button><button type="submit" class="primary" value="create">Создать</button></div></form>';
 const form=modal.querySelector('form');const inputs=()=>{const d=new FormData(form);return{prefix:String(d.get('prefix')??''),start:Number(d.get('start')),count:Number(d.get('count')),mode:String(d.get('mode')||'arabic')}};
 const validate=d=>d.prefix.length<=100&&Number.isSafeInteger(d.start)&&d.start>=1&&Number.isSafeInteger(d.count)&&d.count>=1&&d.count<=200&&(d.mode!=='roman'||d.start+d.count-1<=3999);
 const update=()=>{const d=inputs(),names=validate(d)?v31BatchNames(d.prefix,d.start,d.count,d.mode):[];modal.querySelector('.v30BulkPreview').textContent=names.length?`Будут созданы: ${names[0]}${names.length>1?', '+names[1]:''}${names.length>2?' ... '+names.at(-1):''}`:'Проверьте начальную позицию и количество';};
 form.addEventListener('input',update);modal.querySelector('[data-v30-cancel]').onclick=()=>modal.close();
 form.addEventListener('submit',e=>{e.preventDefault();const d=inputs();if(!validate(d)){toast('Проверьте параметры серии');return;}const names=v31BatchNames(d.prefix,d.start,d.count,d.mode),existing=new Set(project.samples.map(s=>s.name));if(names.some(name=>existing.has(name))){toast('Некоторые названия уже существуют');return;}
  pushStructure();names.forEach(name=>project.samples.push({id:uid('s'),name}));modal.close();sync();if(moduleName==='prep'){prepSubmode='arrange';submodeUI()}toast('Создано образцов: '+d.count);
 });update();modal.showModal();modal.querySelector('input[name="prefix"]')?.focus();
};

// 2. The photo marker colour describes the position of MACRO on OVERVIEW.
// Overview photos have no such marker of their own.
const v31OldPhotoContextItems=photoContextItems;
photoContextItems=function(p,ids=[p.id],at=null){const items=v31OldPhotoContextItems(p,ids,at),eligible=ids.map(photoById).filter(Boolean);return items.filter(row=>{
 if(!row||!/^Цвет отметок|^Цвет привязки макро/.test(row[0]))return true;
 if(!eligible.every(q=>q.type==='macro'))return false;
 row[0]=row[0].replace(/^Цвет отметок/,'Цвет привязки макро');return true;
 });};
const v31OldProcessMenu=processPhotoContextItemsV10;
processPhotoContextItemsV10=function(p,ids,x,y){const photos=ids.map(photoById).filter(Boolean);return v31OldProcessMenu(p,ids,x,y).filter(row=>{
 if(!row||!/^Цвет отметок|^Цвет привязки макро/.test(row[0]))return true;
 if(!photos.length||!photos.every(photo=>photo.type==='macro'))return false;
 row[0]=row[0].replace(/^Цвет отметок/,'Цвет привязки макро');return true;
 });};

// 3. Each photograph is independently analysable. No default/primary source.
// Preserve legacy primary metadata inside old files, but never use or mutate it.
v30SourcesPanel=function(){};

// 4. Context RMB on overview: existing defect always wins over macro link.
// v30's capture handler is updated in app_v30.js to respect this precedence.

// 5. A small floating preview is a real working editor for the linked macro.
// The right analysis toolbar sets the tool and type for both the main canvas
// and this floating canvas. No overlay is transferred to the overview image.
let v31PopupId=null,v31PopupLocked=false,v31PopupDraft=[],v31PopupDrag=null,v31PopupScale=null,v31PopupStateType=null;
function v31MacroPhoto(){return v31PopupId?photoById(v31PopupId):null;}
function v31ImageBox(layer,p){const r=layer.getBoundingClientRect(),sc=Math.min(r.width/p.w,r.height/p.h);return {rect:r,sc,left:(r.width-p.w*sc)/2,top:(r.height-p.h*sc)/2}}
function v31Point(ev,layer,p){const b=v31ImageBox(layer,p);return safePoint({x:(ev.clientX-b.rect.left-b.left)/b.sc,y:(ev.clientY-b.rect.top-b.top)/b.sc},p);}
function v31PopupRender(){
 const p=v31MacroPhoto(),el=$('macroPreview');if(!p||el.hidden)return;const layer=el.querySelector('.v31MacroMarkup');if(!layer)return;
 const img=el.querySelector('.v11PreviewImage img');if(!img)return;
 // The overlay and image share the same zoom/pan and object-fit rectangle.
 layer.style.transform=img.style.transform;layer.style.transformOrigin='center';
 const box=layer.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
 const w=Math.round(layer.clientWidth*dpr),h=Math.round(layer.clientHeight*dpr);if(w<1||h<1)return;
 if(layer.width!==w)layer.width=w;if(layer.height!==h)layer.height=h;
 const g=layer.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,layer.clientWidth,layer.clientHeight);
 const sc=Math.min(layer.clientWidth/p.w,layer.clientHeight/p.h),x=(layer.clientWidth-p.w*sc)/2,y=(layer.clientHeight-p.h*sc)/2;
 g.save();g.translate(x,y);g.scale(sc,sc);
 // Display the existing independent grid masks, if the macro is calibrated.
 if(v28Mode==='grid'){
  const geometry=v19GridGeometry(p);if(geometry){const st=v19GridStorage(p),filled=new Map();for(const [type,keys] of Object.entries(st.byType||{}))for(const key of keys){const a=filled.get(key)||[];a.push(type);filled.set(key,a)}
   g.lineWidth=.7/sc;g.strokeStyle='rgba(30,115,165,.42)';for(const cell of geometry.cells){const types=filled.get(cell.r+':'+cell.c)||[];types.forEach((type,i)=>{g.fillStyle=v13DefColor(type);g.globalAlpha=.28;g.fillRect(cell.x+i*geometry.cell/types.length,cell.y,geometry.cell/types.length,geometry.cell)});g.globalAlpha=1;g.strokeRect(cell.x,cell.y,geometry.cell,geometry.cell)}
  }
 }
 // Saved contours, points and measures use their usual type colours.
 for(const d of p.defects||[]){const color=v13DefColor(d.type);g.lineWidth=2.7/sc;g.strokeStyle=color;g.fillStyle=color;
  if(d.points?.length>=3){g.beginPath();g.moveTo(d.points[0].x,d.points[0].y);for(const a of d.points.slice(1))g.lineTo(a.x,a.y);g.closePath();g.save();g.globalAlpha=.15;g.fill();g.restore();g.stroke()}
  if(d.point){g.beginPath();g.arc(d.point.x,d.point.y,5.5/sc,0,Math.PI*2);g.fill();}
 }
 for(const m of p.measures||[]){if(!m.points?.length)continue;g.strokeStyle='#00b8d0';g.lineWidth=2/sc;g.beginPath();m.points.forEach((pt,i)=>i?g.lineTo(pt.x,pt.y):g.moveTo(pt.x,pt.y));if(m.closed)g.closePath();g.stroke()}
 if(v31PopupDrag?.kind==='grid-region'&&v31PopupDrag.points.length>1){g.strokeStyle='#087e95';g.lineWidth=2/sc;g.setLineDash([5/sc,3/sc]);g.beginPath();v31PopupDrag.points.forEach((pt,i)=>i?g.lineTo(pt.x,pt.y):g.moveTo(pt.x,pt.y));g.stroke();g.setLineDash([])}
 if(v31PopupDraft.length){g.strokeStyle=v13DefColor(v11DefectType);g.lineWidth=2.3/sc;g.setLineDash([5/sc,3/sc]);g.beginPath();v31PopupDraft.forEach((pt,i)=>i?g.lineTo(pt.x,pt.y):g.moveTo(pt.x,pt.y));g.stroke();g.setLineDash([]);for(const pt of v31PopupDraft){g.fillStyle='#fff';g.strokeStyle=v13DefColor(v11DefectType);g.beginPath();g.arc(pt.x,pt.y,4/sc,0,Math.PI*2);g.fill();g.stroke()}}
 if(v31PopupDrag?.from&&v31PopupDrag?.to){const a=v31PopupDrag.from,b=v31PopupDrag.to;g.strokeStyle='#06b6d4';g.lineWidth=2.2/sc;g.setLineDash([5/sc,3/sc]);g.strokeRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(a.x-b.x),Math.abs(a.y-b.y));g.setLineDash([])}
 g.restore();
}
function v31PopupSync(){const layer=$('macroPreview')?.querySelector('.v31MacroMarkup');if(layer)v31PopupRender()}
function v31PopupBuild(id,x,y){const p=photoById(id);if(!p||p.type!=='macro')return;
 const el=$('macroPreview');v23HideNormalNow();v31PopupId=p.id;v31PopupLocked=true;v31PopupDraft=[];v31PopupDrag=null;v31PopupStateType=null;hoveredMacroId=p.id;
 el.innerHTML=`<div class="v31PopupHead"><strong>${h(p.label||p.name)}</strong><span>Инструмент: общий с «Анализом»</span><button type="button" class="v31PopupClose" title="Закрыть макро">×</button></div><div class="v11PreviewImage v31PreviewImage"><img src="${h(p.data)}" draggable="false" alt="Макрофотография"><canvas class="v31MacroMarkup" aria-label="Разметка макрофотографии" tabindex="0"></canvas></div>`;
 el.dataset.v31Pinned='1';el.dataset.v17PanX='0';el.dataset.v17PanY='0';el.dataset.v17Scale='1';el.hidden=false;
 if(typeof v18PreviewEnhance==='function')v18PreviewEnhance(el,p.id);
 el.style.left=Math.max(8,Math.min(innerWidth-el.offsetWidth-8,x+18))+'px';el.style.top=Math.max(8,Math.min(innerHeight-el.offsetHeight-8,y+18))+'px';
 el.querySelector('.v31PopupClose').addEventListener('pointerdown',e=>{e.stopPropagation();e.stopImmediatePropagation()},true);
 el.querySelector('.v31PopupClose').onclick=e=>{e.preventDefault();e.stopPropagation();v31PopupCloseInternal()};
 const layer=el.querySelector('.v31MacroMarkup');layer.addEventListener('pointerdown',v31PopupDown,true);layer.addEventListener('pointermove',v31PopupMove,true);layer.addEventListener('pointerup',v31PopupUp,true);layer.addEventListener('pointercancel',v31PopupCancel,true);layer.addEventListener('contextmenu',v31PopupRight,true);layer.addEventListener('dblclick',e=>{e.stopPropagation();e.preventDefault();v31PopupFinish();},true);
 el.onmouseleave=()=>{};
 const img=el.querySelector('img');img.onload=()=>v31PopupRender();requestAnimationFrame(v31PopupRender);
}
function v31PopupCloseInternal(){v31PopupLocked=false;v31PopupId=null;v31PopupDraft=[];v31PopupDrag=null;const el=$('macroPreview');el.dataset.v31Pinned='0';el.hidden=true;hoveredMacroId=null;}
// Intentional click on a spatial label opens a pinned preview. It never
// preempts ordinary drawing in the remainder of the linked macro rectangle.
window.addEventListener('pointerdown',ev=>{
 if(moduleName!=='analysis'||selected()?.type!=='overview'||ev.target!==canvas||ev.button!==0||ev.shiftKey)return;
 const hit=v17HitLabel(v17LabelHits,screenToPhoto(pathPoint(ev)));
 if(hit?.kind!=='macro'||!photoById(hit.id))return;
 ev.preventDefault();ev.stopImmediatePropagation();v31PopupBuild(hit.id,ev.clientX,ev.clientY);
},true);
// Prevent old macro-hover dismissal while a pinned window is being used.
const v31OldMacroHover=v28MacroHover;
v28MacroHover=function(e){if(v31PopupLocked)return;if(moduleName==='analysis'&&(v28Mode==='grid'||window.v28Editing||v27DrawTools.has(tool)))return;return v31OldMacroHover(e)};
const v31OldCloseMacro=closeMacroPreview;
closeMacroPreview=function(){if(v31PopupLocked)return;return v31OldCloseMacro()};
// Intercept group tab switching in the little preview and keep overlays tied
// to the correct physical photo, even for grouped macro images.
$('macroPreview').addEventListener('click',ev=>{const tab=ev.target.closest('[data-v18-preview-id]');if(!tab||!v31PopupLocked)return;ev.preventDefault();ev.stopImmediatePropagation();v31PopupBuild(tab.dataset.v18PreviewId,ev.clientX,ev.clientY)},true);
// The old zoom handler changes image.style.transform; repaint after it.
$('macroPreview').addEventListener('wheel',()=>requestAnimationFrame(v31PopupSync));
$('macroPreview').addEventListener('pointermove',()=>{if(v31PopupLocked)requestAnimationFrame(v31PopupSync)});
// Drawing gestures in preview are not allowed to pan or draw on overview.
function v31PopupDown(ev){if(ev.button===1)return;if(ev.button!==0)return;const p=v31MacroPhoto();if(!p)return;ev.preventDefault();ev.stopImmediatePropagation();const layer=ev.currentTarget,q=v31Point(ev,layer,p);layer.focus({preventScroll:true});
 if(v28Mode==='grid'){
  if(!v19GridGeometry(p)){toast('Для сетки на макрофотографии необходимы масштаб и рабочая область');return;}
  if(v20Brush==='vertices'){
   if(v31PopupDraft.length>=3&&Math.hypot(q.x-v31PopupDraft[0].x,q.y-v31PopupDraft[0].y)<12/Math.max(.1,layer.clientWidth/p.w)){v31PopupFinish();return}
   v31PopupDraft.push(q);v31PopupRender();return;
  }
  pushHistoryFor(p);v31PopupDrag={kind:v20Brush==='region'?'grid-region':'grid',pointer:ev.pointerId,mode:'add',last:q,points:[q],type:v20SelectedType()};
  if(v31PopupDrag.kind==='grid')v21CellUpdate(p,q,'add',v31PopupDrag.type);
 }else if(window.v28Editing){
  const d=v13HitDefect(p,q);if(!d)return;
  pushHistoryFor(p);const sc=Math.min(layer.clientWidth/p.w,layer.clientHeight/p.h),tol=10/sc;
  const vertex=d.points?.findIndex(pt=>Math.hypot(pt.x-q.x,pt.y-q.y)<tol)??-1;
  v31PopupDrag={kind:'edit',pointer:ev.pointerId,id:d.id,index:vertex,last:q};
 }else if(tool==='defect-rect')v31PopupDrag={kind:'rect',pointer:ev.pointerId,from:q,to:q};
 else if(tool==='defect-poly'||tool==='measure-poly'){
  if(v31PopupDraft.length>=3&&Math.hypot(q.x-v31PopupDraft[0].x,q.y-v31PopupDraft[0].y)<14/Math.max(.1,layer.clientWidth/p.w)){v31PopupFinish();return;}
  v31PopupDraft.push(q);
 }else if(tool==='measure-line'){
  if(v31PopupDraft.length){v31PopupAddMeasurement(p,[v31PopupDraft[0],q],false);v31PopupDraft=[];}
  else v31PopupDraft=[q];
 }else {toast('Выберите инструмент разметки');return;}
 try{layer.setPointerCapture(ev.pointerId)}catch(_){};v31PopupRender();
}
function v31PopupMove(ev){const p=v31MacroPhoto(),layer=ev.currentTarget,d=v31PopupDrag;if(!p||!d||d.pointer!==ev.pointerId)return;ev.preventDefault();ev.stopImmediatePropagation();const q=v31Point(ev,layer,p);
 if(d.kind==='rect')d.to=q;
 else if(d.kind==='grid'){
  const n=Math.min(500,Math.max(1,Math.ceil(Math.hypot(q.x-d.last.x,q.y-d.last.y)/Math.max(1,v19GridGeometry(p)?.cell||5)*3)));
  for(let i=0;i<=n;i++)v21CellUpdate(p,{x:d.last.x+(q.x-d.last.x)*i/n,y:d.last.y+(q.y-d.last.y)*i/n},d.mode,d.type);d.last=q;
 }else if(d.kind==='grid-region'){
  if(Math.hypot(q.x-d.last.x,q.y-d.last.y)>2/Math.max(.1,layer.clientWidth/p.w))d.points.push(q);
  d.last=q;
 }else if(d.kind==='edit'){
  const mark=p.defects.find(x=>x.id===d.id);if(mark){if(d.index>=0&&mark.points)mark.points[d.index]=q;else{const dx=q.x-d.last.x,dy=q.y-d.last.y;if(mark.point){mark.point.x+=dx;mark.point.y+=dy}if(mark.points)for(const pt of mark.points){pt.x+=dx;pt.y+=dy}}d.last=q}
 }v31PopupRender();
}
function v31PopupUp(ev){const p=v31MacroPhoto(),d=v31PopupDrag;if(!p||!d||d.pointer!==ev.pointerId)return;ev.preventDefault();ev.stopImmediatePropagation();v31PopupDrag=null;
 if(d.kind==='rect'){const q=v31Point(ev,ev.currentTarget,p),r=normalizeRect(d.from,q);if(r.w<5||r.h<5)v31PopupAddDefect(p,null,d.from);else v31PopupAddDefect(p,rectPoints(r),null)}
 else if(d.kind==='grid-region'&&d.points.length>=3)v31PopupApplyGridRegion(p,d.points,d.mode,d.type,false);
 renderSide();renderCanvas();v31PopupRender();
}
function v31PopupCancel(ev){if(v31PopupDrag?.pointer===ev.pointerId){v31PopupDrag=null;v31PopupRender()}}
function v31PopupAddDefect(p,points,point){pushHistoryFor(p);const d={id:uid('def'),type:v11DefectType||'corrosion',name:'',points:points?objCopy(points):[],point:point?objCopy(point):null,count:null,sizeMm:null,useBoundaryAsDefect:false,parentId:null,macroIds:[]};p.defects||=[];p.defects.push(d);if(points&&typeof v28AttachMeasurements==='function')v28AttachMeasurements(p,d);renderSide();renderCanvas();v31PopupRender();}
function v31PopupAddMeasurement(p,points,closed){if(points.length<(closed?3:2))return;pushHistoryFor(p);p.measures ||= [];
 const related=[...(p.defects||[])].reverse().find(d=>d.points?.length>=3&&points.every(pt=>insidePoly(pt.x,pt.y,d.points))||d.point&&Math.hypot(d.point.x-points[0].x,d.point.y-points[0].y)<12);
 p.measures.push({id:uid('measure'),name:closed?'Площадь контура':points.length===2?'Линейный размер':'Длина ломаной',points:objCopy(points),defectId:related?.id||null,closed:!!closed,v28Type:related?.type||v11DefectType});renderSide();renderCanvas();v31PopupRender();}
function v31PopupApplyGridRegion(p,points,mode,type,recordUndo=true){const g=v19GridGeometry(p);if(!g||points.length<3)return;if(recordUndo)pushHistoryFor(p);const st=v19GridStorage(p),keys=new Set(st.byType[type]||[]);for(const c of g.cells){if(!insidePoly(c.x+g.cell/2,c.y+g.cell/2,points))continue;const k=c.r+':'+c.c;if(mode==='erase')keys.delete(k);else keys.add(k)}st.byType[type]=[...keys];((p.v20GridRegions||={})[type]||=[]).push({points:objCopy(points),mode,cellMm:st.cellMm});renderSide();renderCanvas();v31PopupRender();}
function v31PopupFinish(){const p=v31MacroPhoto();if(!p||v31PopupDraft.length<2)return;const pts=v31PopupDraft.slice();v31PopupDraft=[];
 if(v28Mode==='grid'&&v20Brush==='vertices'){v31PopupApplyGridRegion(p,pts,'add',v20SelectedType());return;}
 if(tool==='defect-poly'&&pts.length>=3)v31PopupAddDefect(p,pts,null);else if(tool==='measure-poly')v31PopupAddMeasurement(p,pts,pts.length>=3);v31PopupRender();}
function v31PopupRight(ev){const p=v31MacroPhoto(),layer=ev.currentTarget;if(!p)return;ev.preventDefault();ev.stopPropagation();ev.stopImmediatePropagation();const q=v31Point(ev,layer,p);
 if(v28Mode==='grid'){
  if(v20Brush==='vertices'&&v31PopupDraft.length){v31PopupDraft.pop();v31PopupRender();return;}
  if(v19GridGeometry(p)){pushHistoryFor(p);v21CellUpdate(p,q,'erase',v20SelectedType());renderSide();renderCanvas();v31PopupRender()}return;
 }
 if(v31PopupDraft.length){v31PopupDraft.pop();v31PopupRender();return}
 const mark=v13HitDefect(p,q);
 if(mark){pushHistoryFor(p);p.defects=p.defects.filter(d=>d.id!==mark.id);renderSide();renderCanvas();v31PopupRender();toast('Дефект на макро удалён');return}
 if(v31PopupDraft.length){v31PopupDraft.pop();v31PopupRender()}
}
$('macroPreview').addEventListener('keydown',e=>{if(!v31PopupLocked||!e.target.closest('.v31MacroMarkup'))return;if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();v31PopupFinish()}else if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();v31PopupDraft=[];v31PopupRender()}},true);
document.addEventListener('pointerdown',e=>{if(!v31PopupLocked||e.target.closest('#macroPreview'))return;if(e.target===canvas){const hit=v17HitLabel(v17LabelHits,screenToPhoto(pathPoint(e)));if(hit?.kind==='macro')return;}v31PopupCloseInternal();},true);
window.addEventListener('resize',()=>v31PopupRender());
document.querySelectorAll('.v30SourcePanel').forEach(el=>el.remove());
window.APP_DEBUG_V31={version:'v31',batchNames:v31BatchNames,popup:()=>v31PopupId,openPopup:v31PopupBuild,mark:(photoId,point)=>v31PopupAddDefect(photoById(photoId),null,point)};
