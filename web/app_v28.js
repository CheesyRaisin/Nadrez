'use strict';
/* v28. Два маршрута анализа поверх данных v27. Ни один прежний тип данных
 * не удаляется; разметки нескольких видов объединяются одной геометрией. */
let v28Mode='objects';
window.v28Editing=false;
let v28SettingsOpen=false;
let v28GridMeasuring=false;
const v28Types=d=>[...new Set([d.type,...(d.v28Types||[])].filter(Boolean))];
const v28DisplayName=(d,n)=>d.v28Name?.trim()||'№'+n;

const v28OldArrangement=renderArrangement;
renderArrangement=function(){
 v28OldArrangement();const root=$('arrangeView');if(!root)return;
 // Never use two identical labels for counts: directly beside their titles.
 root.querySelectorAll('.batchTitleRow').forEach(head=>{
  const count=head.querySelector('span,small');
  if(count&&/^\(?\d+\)?(?:\s*фото)?$/.test(count.textContent.trim()))count.textContent=count.textContent.replace(/\D/g,'')+' шт.';
 });
 const library=root.querySelector('.batchLibrary');
 if(library){const title=library.querySelector('.batchTitleRow,.batchHead');const count=title?.querySelector('span,small');
  if(count)count.textContent=project.photos.filter(unassigned).length+' шт.';}
 root.querySelectorAll('.batchSample').forEach(sample=>{
  const photoIds=sample.querySelectorAll('.batchTile[data-photo]');
  const head=sample.querySelector('.batchSampleHead,.batchSampleTitle');
  const qty=head?.querySelector('.v19SampleCount,.batchCount,.muted');if(qty)qty.textContent=photoIds.length+' шт.';
  const macro=sample.querySelector('.v19ArrangeMacro');const macroHead=macro?.querySelector('.v19LaneTitle,.v19ArrangeLaneTitle,.v19ArrangeTitle');
  const place=[...sample.querySelectorAll('button')].find(b=>/разме(?:ст|т)ить макро/i.test(b.textContent));
  if(place&&macroHead && !macroHead.contains(place)){
   place.classList.add('v28MacroAction');place.textContent='Разметить';place.title='Привязать макроснимки к обзорной фотографии';macroHead.append(place);
  }
 });
 root.querySelectorAll('small').forEach(el=>{if(/перетаскивайте снимки между строками/i.test(el.textContent))el.remove()});
};

// Group geometry may carry several damage classes, without duplicating the
// rectangular region. Existing primary d.type is retained for compatibility.
const v28OldAllTypes=v26AllDefectTypes;
v26AllDefectTypes=function(p){const all=new Set(v28OldAllTypes(p));(p.defects||[]).forEach(d=>v28Types(d).forEach(x=>all.add(x)));return [...all]};
const v28OldMarks=v26RenderMarks;
v26RenderMarks=function(p){const shell=v28OldMarks(p);
 for(const row of shell.querySelectorAll('.v26Mark')){
  const d=p.defects.find(x=>x.id===row.dataset.markId);if(!d)continue;
  const n=p.defects.filter(x=>x.type===d.type).indexOf(d)+1;
  const label=row.querySelector('.v26MarkSelect b');if(label){label.textContent=v28DisplayName(d,n);label.title='Дважды щёлкните для переименования';}
  const select=row.querySelector('.v26MarkSelect');
  if(select)select.ondblclick=e=>{e.stopPropagation();v28Rename(d)};
  const list=v28Types(d);if(list.length>1){
   const color=document.createElement('span');color.className='v28MultiMark';color.title=list.map(v13TypeName).join(' / ');
   for(const type of list){const dot=document.createElement('i');dot.style.background=v13DefColor(type);color.append(dot)}
   select?.append(color);
  }
  const rename=document.createElement('button');rename.className='v28Rename';rename.type='button';rename.title='Переименовать отметку';rename.textContent='✎';rename.onclick=()=>v28Rename(d);row.insertBefore(rename,row.querySelector('.v26MarkRemove'));
 }
 return shell;
};
function v28Rename(d){editText('Название отметки',d.v28Name||'',value=>{
 if(value==null)return;const p=selected();if(!p)return;pushHistoryFor(p);d.v28Name=value.trim();renderSide();renderCanvas();
 });}
function v28AttachMeasurements(p,d){
 for(const m of p.measures||[]){
  if(m.v46Purpose==='free'||m.v28GridKey||m.v46Purpose==='grid'||m.defectId||!m.points?.length||!(d.points?.length>=3))continue;
  if(m.points.every(q=>insidePoly(q.x,q.y,d.points))){m.defectId=d.id; m.v28Association='inside';}
 }
}
const v28OldCommit=commitShape;
commitShape=function(kind,points){const p=selected(),before=new Set((p?.defects||[]).map(d=>d.id));const ret=v28OldCommit(kind,points);
 if(kind==='defect'&&p)for(const d of p.defects||[])if(!before.has(d.id))v28AttachMeasurements(p,d);
 return ret;
};
// A ruler outside a saved defect becomes an unassigned measurement rather than
// accidentally attributing the result to the last selected annotation.
const v28OldSave=v20SaveMeasurement;
v20SaveMeasurement=function(points,closed){
 const p=selected();if(!p)return;const pos=points?.[0];const contained=pos&&[...(p.defects||[])].reverse().find(d=>d.points?.length>=3&&points.every(q=>insidePoly(q.x,q.y,d.points))||d.point&&Math.hypot(d.point.x-pos.x,d.point.y-pos.y)<10/(mapping.scale||1));
 const previous=selectedDefect;selectedDefect=contained?.id||null;
 v28OldSave(points,closed);
 const m=p.measures?.at(-1);if(m){m.v28Type=contained?.type||v11DefectType;const g=v19GridGeometry(p);const c=g&&v20GridCellFromPoint(g,pos);if(c&&v20GridMarked(p,m.v28Type).has(c.r+':'+c.c)){m.v28GridKey=c.r+':'+c.c};}
 selectedDefect=contained?.id||previous;
 if(v28GridMeasuring){v28GridMeasuring=false;v21GridEnabled=true;v19GridMode=false;tool='none';renderTools();renderSide();renderCanvas();}
};

// Editing is deliberately separate from drawing. Legacy v17 shape editing
// remains authoritative; window capture only cancels accidental empty strokes.
function v28ChooseMode(next){
 if(moduleName!=='analysis')return;
 v28Mode=next;window.v28Editing=false;v28GridMeasuring=false;v21GridPointer=null;v22Points=[];
 draft=[];drawDrag=null;v20MeasureHover=null;
 if(next==='grid'){
  v21GridEnabled=true;v19GridMode=false;window.v20PaintMode=false;tool='none';v26GridExpanded=true;
 }else{
  v21GridEnabled=false;v19GridMode=false;window.v20PaintMode=false;
  tool='defect-rect';window.v28Editing=false;
 }
 renderTools();renderSide();renderCanvas();
}
function v28SetEditing(flag){
 if(moduleName!=='analysis')return;
 if(v28Mode!=='objects')v28ChooseMode('objects');
 window.v28Editing=!!flag;nestedDefectMode=false;draft=[];drawDrag=null;v20MeasureHover=null;
 if(!v27DrawTools.has(tool))tool='defect-rect';
 renderSide();renderCanvas();
}
window.addEventListener('pointerdown',e=>{
 if(moduleName!=='analysis'||v28Mode!=='objects'||!window.v28Editing||e.target!==canvas||e.button!==0)return;
 const p=selected();if(!p)return;
 const pt=screenToPhoto(pathPoint(e));
 if(v17HitLabel(v17LabelHits,pt)?.kind==='macro'&&!e.shiftKey)return;
 if(v17DefectHit(p,pt)||e.shiftKey&&v17HitLabel(v17LabelHits,pt))return;
 // v33: one empty-space click ends Alt editing and starts the next drawing.
 selectedDefect=null;renderSide();renderCanvas();
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
},true);
window.addEventListener('keydown',e=>{
 if(moduleName!=='analysis'||v48Tab!=='draw'||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
 if(e.key.toLowerCase()==='e'){v28SetEditing(true);e.preventDefault()}
 else if(e.key.toLowerCase()==='d'){v28SetEditing(false);e.preventDefault()}
 else if(e.key.toLowerCase()==='g'){v28ChooseMode('grid');e.preventDefault()}
},true);

// Macro hover in v27 drawing was inadvertently suppressed by the capture-phase
// drawing pipeline. Called from that pipeline *before* it consumes pointermove.
function v28MacroHover(e){
 if(moduleName!=='analysis'||e.target!==canvas||!selected()||selected().type!=='overview')return;
 if(e.buttons)return;
 const m=macroAt(selected(),screenToPhoto(pathPoint(e)));
 const preview=$('macroPreview');
 if(!m){if(hoveredMacroId){closeMacroPreview()}return;}
 if(m.id===hoveredMacroId){if(preview&&!preview.hidden) return;if(macroHoverTimer)return;}
 clearTimeout(macroHoverTimer);if(typeof v23CancelNormal==='function')v23CancelNormal();
 hoveredMacroId=m.id;
 const at={x:e.clientX,y:e.clientY};
 macroHoverTimer=setTimeout(()=>{
  macroHoverTimer=null;if(hoveredMacroId!==m.id||moduleName!=='analysis')return;
  const el=$('macroPreview');if(!el)return;
  el.innerHTML='<div class="v11PreviewImage"><img src="'+h(m.data)+'" draggable="false" alt=""></div><div><strong>'+h(m.label||m.name)+'</strong></div>';
  el.hidden=false;
  if(typeof v18PreviewEnhance==='function')v18PreviewEnhance(el,m.id);
  el.style.left=Math.max(8,Math.min(innerWidth-el.offsetWidth-8,at.x+18))+'px';
  el.style.top=Math.max(8,Math.min(innerHeight-el.offsetHeight-8,at.y+18))+'px';
 },280);
}

// Add multi-type border over the ordinary saved polygon/point. The primary
// colour and existing hit testing are unchanged, each supplementary class has
// its own visible contour sector and a short annotation.
// Editable names must be reflected on the canvas, not just in the list.
const v28PreviousLabel=v17Label;
v17Label=function(g,text,anchor,prefs,used,scale,W,H){
 if(prefs?.kind==='defect'&&prefs.owner)text=v47LabelText(prefs.owner,text);
 return v28PreviousLabel(g,text,anchor,prefs,used,scale,W,H);
};
const v28BaseCanvas=renderCanvas;
renderCanvas=function(){v28BaseCanvas();if(moduleName!=='analysis')return;
 const p=selected();if(!p)return;
 const dpr=devicePixelRatio||1;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(mapping.scale,mapping.scale);
 for(const d of p.defects||[]){const types=v28Types(d);if(types.length<2)continue;
  const x=d.points?.[0]?.x??d.point?.x,y=d.points?.[0]?.y??d.point?.y;
  if(x==null)continue;
  const colors=types.map(v13DefColor),thickness=3.5/(mapping.scale||1);ctx.save();ctx.globalAlpha*=clamp(Number(d.v22Opacity??100),0,100)/100;
  if(d.points?.length>=3){
   const points=d.points,segments=v60Edges(points).map(([q,z])=>({a:q,b:z,l:Math.hypot(z.x-q.x,z.y-q.y)})),total=segments.reduce((s,z)=>s+z.l,0);
   let walked=0;for(const seg of segments){const steps=Math.max(1,Math.ceil(seg.l/(12/(mapping.scale||1))));for(let i=0;i<steps;i++){
    const t0=i/steps,t1=(i+1)/steps,idx=Math.floor(((walked+seg.l*(i+.5)/steps)/total)*types.length*3)%types.length;
    ctx.strokeStyle=colors[idx];ctx.lineWidth=thickness;ctx.beginPath();ctx.moveTo(seg.a.x+(seg.b.x-seg.a.x)*t0,seg.a.y+(seg.b.y-seg.a.y)*t0);ctx.lineTo(seg.a.x+(seg.b.x-seg.a.x)*t1,seg.a.y+(seg.b.y-seg.a.y)*t1);ctx.stroke();}
    walked+=seg.l;
   }
  }else if(d.point){const r=8/(mapping.scale||1);types.forEach((type,i)=>{ctx.beginPath();ctx.arc(x,y,r,(2*Math.PI*i/types.length)-Math.PI/2,(2*Math.PI*(i+1)/types.length)-Math.PI/2);ctx.strokeStyle=colors[i];ctx.lineWidth=thickness;ctx.stroke()})}
  ctx.restore();
 }
 ctx.restore();
};

function v28FindMeasure(p,m){
 const opt=document.createElement('option');opt.value=m.id;
 const type=m.v28Type||v11DefectType;opt.textContent=(m.closed?'Площадь':'Размер')+' · '+formatMeasure(p,m)+' · '+v13TypeName(type);return opt;
}
function v28SidePolish(){
 if(moduleName!=='analysis')return;
 const p=selected(),root=$('sideContents'),flow=root?.querySelector('.v26Workflow');if(!p||!flow)return;
 const first=flow.querySelector('.v26Step'),heading=first?.querySelector('.v26Heading');if(!heading)return;
 const mode=document.createElement('div');mode.className='v28ModeSwitch';mode.setAttribute('role','group');mode.setAttribute('aria-label','Способ разметки');
 for(const [name,title] of [['objects','Отдельные дефекты'],['grid','Сетка']]){
  const b=document.createElement('button');b.type='button';b.className=name===v28Mode?'active':'';b.setAttribute('aria-pressed',String(name===v28Mode));b.textContent=title;
  b.onclick=()=>v28ChooseMode(name);mode.append(b);
 }
 heading.after(mode);
 first.classList.add(v28Mode==='grid'?'v28GridView':'v28ObjectView');
 const tools=flow.querySelector('.v26Drawing');const grid=flow.querySelector('.v26GridHolder');
 if(v28Mode==='grid'){
  if(tools)tools.hidden=true;if(grid){grid.hidden=false;const inner=grid.querySelector('details.v22IntegratedGrid');if(inner){inner.open=true;inner.querySelector('summary').textContent='Закраска клеток и площадь';}}
 }else{
  if(tools)tools.hidden=false;if(grid)grid.hidden=true;
  const edit=document.createElement('div');edit.className='v28EditBar';
  edit.innerHTML='<button type="button" data-v28-edit="draw">Разметить</button><button type="button" data-v28-edit="edit">Изменить</button>';
  edit.querySelectorAll('button').forEach(b=>{const active=(b.dataset.v28Edit==='edit')===window.v28Editing;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));b.onclick=()=>v28SetEditing(b.dataset.v28Edit==='edit')});
  tools?.before(edit);
  if(window.v28Editing){tools.hidden=true;const help=document.createElement('div');help.className='v28Hint';help.textContent='Перемещайте отметку мышью, изменяйте форму за вершины. Shift + перетаскивание подписи. D - разметить, E - изменить.';edit.after(help)}
  else{tools.hidden=false;const hint=document.createElement('div');hint.className='v28Hint';hint.textContent='Новую область можно размечать поверх отметки макро или существующего дефекта.';tools.after(hint)}
 }
 const marks=first.querySelector('.v26Marks');const chosen=flow.querySelector('.v26Selected');
 if(chosen&&marks&&v28Mode==='objects'){
  const detailTitle=chosen.querySelector('.v26Heading strong');if(detailTitle)detailTitle.textContent='Размеры и параметры отметки';
  marks.after(chosen);chosen.classList.add('v28AttachedEditor');
  const d=p.defects.find(x=>x.id===selectedDefect);
  if(d){const extras=document.createElement('details');extras.open=true;extras.className='v28MultiEditor';extras.innerHTML='<summary>Виды повреждений в этой области ('+v28Types(d).length+')</summary>';
   const types=v28Types(d),list=document.createElement('div');list.className='v28MultiTypes';
   for(const type of types){const b=document.createElement('button');b.type='button';b.textContent=v13TypeName(type)+(type===d.type?' · основной':' ×');b.style.borderLeft='4px solid '+v13DefColor(type);
    if(type!==d.type){b.title='Исключить этот вид из области';b.onclick=()=>{pushHistoryFor(p);d.v28Types=types.filter(x=>x!==type&&x!==d.type);renderSide();renderCanvas()}}else b.disabled=true;
    list.append(b);}
   const select=document.createElement('select');select.setAttribute('aria-label','Добавить вид повреждения');select.innerHTML='<option value="">+ Добавить вид</option>'+['protect','decor'].map((group,i)=>{const start=defs.findIndex(([id])=>id===group),end=i?defs.length:defs.findIndex(([id])=>id==='decor');return '<optgroup label="'+h(defs[start][1])+'">'+defs.slice(start+1,end).filter(([id])=>!types.includes(id)).map(([id,name])=>'<option value="'+h(id)+'">'+h(name)+'</option>').join('')+'</optgroup>'}).join('');
   select.onchange=()=>{if(!select.value)return;pushHistoryFor(p);d.v28Types=[...new Set([...(d.v28Types||[]),select.value])];renderSide();renderCanvas()};
   extras.append(list,select);chosen.querySelector('.v26Heading')?.after(extras);
  }
 }
 // Global measurements are still useful even without a containing rectangle.
 const orphan=(p.measures||[]).filter(m=>!m.defectId);
 if(v28Mode==='objects'&&orphan.length){const un=document.createElement('details');un.className='v28Orphans';
  un.innerHTML='<summary>Измерения вне областей · '+orphan.length+'</summary>';
  for(const m of orphan){const row=document.createElement('div');row.className='v28OrphanRow';
   const name=document.createElement('span');name.textContent=(m.closed?'Площадь':'Размер')+' '+formatMeasure(p,m);row.append(name);
   const sel=document.createElement('select');sel.setAttribute('aria-label','Привязать измерение к дефекту');sel.innerHTML='<option value="">Без привязки</option>';
   p.defects.forEach((d,i)=>{const option=document.createElement('option');option.value=d.id;option.textContent=v28DisplayName(d,i+1)+' · '+v13TypeName(d.type);sel.append(option)});
   sel.onchange=()=>{pushHistoryFor(p);m.defectId=sel.value||null;renderSide()};row.append(sel);un.append(row);
  }
  flow.querySelector('.v26Result')?.before(un);
 }
 // Preserve score view for both routes. Hidden technical controls are placed
 // under an unobtrusive foldout, never removed from the underlying project.
 const extra=first.querySelector('.v26MarksTitle');if(extra)extra.textContent=v28Mode==='grid'?'Отмеченные отдельные дефекты: '+(p.defects||[]).length:'Отдельные отметки · '+(p.defects||[]).length;
 if(v28Mode==='grid'){marks.hidden=true;const t=first.querySelector('.v26MarksTitle');if(t)t.hidden=true;}
 const opacity=flow.querySelector('.v22Opacity');if(opacity){const details=document.createElement('details');details.className='v28DisplayControls';details.innerHTML='<summary>Отображение</summary>';opacity.replaceWith(details);details.append(opacity);}
 const result=flow.querySelector('.v26Result .v26Heading strong');if(result)result.textContent='Итог по видам повреждений';
}
const v28PrevSide=renderSide;
renderSide=function(){v28PrevSide();v28SidePolish()};
const v28PrevMode=setMode;
setMode=function(m){if(m!=='analysis'){window.v28Editing=false;v28Mode='objects'}v28PrevMode(m)};

// Drawings are never edited while grid is active; existing marks are still
// visible as reference. Keyboard tool changes are reflected in side controls.
window.APP_DEBUG_V28={version:'v28',mode:()=>v28Mode,editing:()=>window.v28Editing,types:()=>selected()?.defects.map(v28Types),setMode:v28ChooseMode,edit:v28SetEditing};
renderSide();
