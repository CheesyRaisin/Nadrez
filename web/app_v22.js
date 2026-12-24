'use strict';
/* v22 - restored wide library, single-column analysis, group spatial drag,
 * grid opacities and numeric cell size, grouped assessment after annotations.
 * Bank is deliberately unchanged; project storage extends JSON only. */
let v22ActiveGroup=null,v22GridOpen=false;
const v22Between=(n,lo,hi)=>Math.max(lo,Math.min(hi,Number(n)||0));
const v22Arr=v=>Array.isArray(v)?v:[];
const v22PhotoScroll=()=>$('photoList')?.scrollTop||0;

// Existing arrangement renders groups in photo order. Place every spatial
// group first; all ungrouped macro photographs follow together.
const v22BeforeArrange=renderArrangement;
renderArrangement=function(){v22BeforeArrange();const root=$('arrangeView');if(!root)return;
 for(const lane of root.querySelectorAll('.v19ArrangeMacro')){
  const groups=[...lane.querySelectorAll(':scope > .v19ArrangeMacroGroup')];
  const spare=lane.querySelector(':scope > .v21MacroUngrouped');
  for(const group of groups)lane.insertBefore(group,spare||null);
  if(spare)lane.append(spare);
 }
};

// The macro grouping must stay within its sample and all ungrouped macro
// photographs remain after the grouped ones in every workspace.
const v22BeforeList=renderList;
renderList=function(){const y=v22PhotoScroll();v22BeforeList();const root=$('photoList');if(!root)return;
 for(const lane of root.querySelectorAll('.v19MacroSection')){
  const groups=[...lane.querySelectorAll(':scope > .v19MacroSubgroup')];
  const loose=[...lane.querySelectorAll(':scope > .photoCard')];
  for(const group of groups)lane.append(group);
  for(const tile of loose)lane.append(tile);
  const toggle=lane.querySelector(':scope > .v19LaneTitle');
  const icon=toggle?.querySelector('.v21MacroExpand');
  if(icon){icon.textContent=v21MacroExpanded?'▾':'▸';icon.setAttribute('aria-hidden','true')}
  if(moduleName==='analysis'&&toggle){toggle.title='Нажмите для раскрытия или сворачивания макроснимков'}
 }
 root.scrollTop=y;
};
// Only one photo in focus after clicking a sample title. Changing sample
// selection does not start photo type editing or grouping.
document.addEventListener('click',e=>{
 if(moduleName!=='analysis')return;
 const lane=e.target?.closest?.('#photoList .v19MacroSection > .v19LaneTitle');
 if(lane){e.preventDefault();e.stopImmediatePropagation();v21MacroExpanded=!v21MacroExpanded;renderList();return}
 const header=e.target?.closest?.('#photoList .v19SampleHeader');
 if(!header||e.target?.closest?.('button,[data-more-sample],[data-rename]'))return;
 const sample=header.closest('.v19Sample'),sid=sample?.dataset.sampleBox;
 if(!sid)return;const photo=project.photos.find(p=>p.sampleId===sid&&p.type==='overview')||project.photos.find(p=>p.sampleId===sid);
 if(!photo)return;e.preventDefault();e.stopImmediatePropagation();if(typeof v44Macro!=='undefined'&&v44Macro)v44CloseMacro(false);librarySelection.clear();librarySelection.add(photo.id);selectedDefect=null;selectPhoto(photo.id);
},true);

// Spatial group headings behave as draggable photo sources. The ordinary desk
// drop handler attaches the leader, whose links are shared by its whole group.
const v22BeforeDesk=renderMacroDesk;
renderMacroDesk=function(){v22BeforeDesk();if(moduleName!=='prep'||prepSubmode!=='macrodesk')return;
 const root=$('macroDesk');
 for(const group of root.querySelectorAll('.v16MacroGroup')){
  const head=group.querySelector('.v16MacroGroupHead'),g=v19GroupById(group.dataset.macroGroup);
  if(!head||!g)continue;
  head.draggable=true;head.title='Нажмите, чтобы выбрать макроучасток. Перетащите на обзор для привязки всей группы';
  head.onpointerdown=e=>{if(e.button!==0||e.target.closest('button'))return;/* CSS prevents text selection; native drag remains enabled. */};
  head.onclick=e=>{if(e.target.closest('button'))return;e.preventDefault();e.stopPropagation();
   const leader=v18Leader(g);if(!leader)return;deskMacroId=leader.id;deskColorSelection.clear();deskColorSelection.add(leader.id);deskActiveLinkId=null;deskPendingLink=null;v22ActiveGroup=g.id;refreshDeskColorSelection();updateDeskSelectedKind();drawDeskCanvas()};
  head.ondragstart=e=>{const leader=v18Leader(g);if(!leader){e.preventDefault();return}v22ActiveGroup=g.id;deskMacroId=leader.id;
   deskColorSelection.clear();deskColorSelection.add(leader.id);try{e.dataTransfer.setData('text/plain',leader.id);e.dataTransfer.setData('application/x-v22-group',g.id);e.dataTransfer.effectAllowed='copy'}catch(_){}
   e.stopPropagation();};
  head.ondragend=()=>{document.querySelector('.deskCanvasWrap')?.classList.remove('batchDragOver')};
 }
};

// Keep group-click state when the user places a second region/point.
const v22OldAttach=attachV05Link;
attachV05Link=function(m,ov,l){const group=v18GroupFor(m);v22OldAttach(m,ov,l);if(group){v22ActiveGroup=group.id;deskMacroId=v18Leader(group)?.id||m.id;deskColorSelection.clear();deskColorSelection.add(deskMacroId);refreshDeskColorSelection();}}

// Opacity is a display choice: globally for the digital grid, independently
// for each defect type on the grid, and locally for each defect contour.
const v22DrawPath=drawPath;
drawPath=function(points,color,alpha,dashed){const p=selected(),d=p?.defects?.find(q=>q.points===points);
 if(!d)return v22DrawPath(points,color,alpha,dashed);
 ctx.save();ctx.globalAlpha*=v22Between(d.v22Opacity??100,0,100)/100;
 try{return v22DrawPath(points,color,alpha,dashed)}finally{ctx.restore()};
};
const v22OldDrawTypes=v13DrawTypes;
v13DrawTypes=function(){const p=selected();if(!p||moduleName!=='analysis')return;
 const scale=mapping.scale||1,dpr=devicePixelRatio||1;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(scale,scale);
 for(const d of p.defects||[]){const k=v22Between(d.v22Opacity??100,0,100)/100;if(k===0)continue;
  ctx.save();ctx.globalAlpha*=k;const color=v13DefColor(d.type),q=d.points?.[0]||d.point;
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=(selectedDefect===d.id?3.8:2.5)/scale;
  if(d.points?.length>=3){ctx.beginPath();ctx.moveTo(q.x,q.y);d.points.slice(1).forEach(x=>ctx.lineTo(x.x,x.y));ctx.closePath();ctx.fillStyle=v13Tint(color,d.useBoundaryAsDefect?.18:.04);ctx.fill();v60StrokePoly(ctx,d.points,true)}
  if(d.point){ctx.beginPath();ctx.arc(d.point.x,d.point.y,5/scale,0,Math.PI*2);ctx.fill()}
  ctx.restore();
 }ctx.restore();
};
const v22OldLabel=v17Label;
v17Label=function(g,label,anchor,prefs,used,scale,W,H){if(prefs?.kind!=='defect')return v22OldLabel(g,label,anchor,prefs,used,scale,W,H);
 g.save();g.globalAlpha*=v22Between(prefs.owner?.v22Opacity??100,0,100)/100;
 try{return v22OldLabel(g,label,anchor,prefs,used,scale,W,H)}finally{g.restore()}
};
// Replace only the dedicated grid painter, leaving damage polygon rendering
// and per-photo image transformations untouched.
v20GridOverlay=function(){if(moduleName!=='analysis'||!v21GridEnabled)return;
 const p=selected(),g=p&&v19GridGeometry(p);if(!g)return;
 const st=v19GridStorage(p),eligible=new Map(g.cells.map(c=>[c.r+':'+c.c,c])),marked=new Map();
 for(const [type,keys] of Object.entries(st.byType||{}))for(const key of keys||[]){if(!eligible.has(key))continue;let arr=marked.get(key);if(!arr){arr=[];marked.set(key,arr)}if(!arr.includes(type))arr.push(type)}
 const dpr=devicePixelRatio||1;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(mapping.scale,mapping.scale);
 const global=v22Between(p.v22GridOpacity??38,0,100)/100,loc=p.v22TypeGridOpacity||{};
 ctx.lineWidth=.75/mapping.scale;ctx.strokeStyle='rgba(38,110,148,.38)';
 for(const c of g.cells){const types=marked.get(c.r+':'+c.c)||[];
  types.forEach((type,i)=>{ctx.globalAlpha=global*v22Between(loc[type]??100,0,100)/100;ctx.fillStyle=v20GridColors(type);ctx.fillRect(c.x+i*g.cell/types.length,c.y,g.cell/types.length,g.cell)});
  ctx.globalAlpha=Math.min(.65,global+0.12);ctx.strokeRect(c.x,c.y,g.cell,g.cell);
 }ctx.globalAlpha=1;
 if(v21GridPointer?.points?.length>1&&v21GridPointer.kind==='region'){
  ctx.strokeStyle='#1886a7';ctx.lineWidth=2/mapping.scale;ctx.setLineDash([5/mapping.scale,3/mapping.scale]);ctx.beginPath();
  v21GridPointer.points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();v60StrokePoly(ctx,v21GridPointer.points,true);ctx.setLineDash([]);
 }ctx.restore();
};
function v22SetCell(p,value){const next=Number(value);if(!Number.isFinite(next)||next<1||next>200){toast('Укажите размер клетки от 1 до 200 мм');return false}
 const st=v19GridStorage(p);if(st.cellMm===next)return true;
 const change=()=>{pushHistoryFor(p);st.cellMm=next;st.byType={};p.v20GridRegions={};p.v54GridLabelGroups=[];if(v54Scope?.photo===p)v54Scope=null;renderSide();renderCanvas()};
 if(Object.values(st.byType||{}).some(a=>a?.length))ask('Изменение размера клетки удалит прежнюю сеточную разметку для этой фотографии. Продолжить?',change);else change();return true;
}
function v22GridControls(p,side){let grid=side.querySelector('.v20IntegratedGrid');if(!grid)return;
 let shell=document.createElement('details');shell.className='v22IntegratedGrid';shell.open=v22GridOpen||v21GridEnabled;shell.addEventListener('toggle',()=>{if(shell.isConnected)v22GridOpen=shell.open});const summary=document.createElement('summary');summary.textContent='Сетка · дополнительный режим разметки';shell.append(summary);grid.replaceWith(shell);shell.append(grid);
 const cell=grid.querySelector('.v20GridCell');if(cell){const row=cell.closest('.v20GridRow')||grid;
  const edit=document.createElement('div');edit.className='v22GridWidths';edit.innerHTML='<span>Клетка, мм:</span><input type="number" min="1" max="200" step="0.1" aria-label="Размер клетки, мм"><button type="button" data-cell="5">5</button><button type="button" data-cell="10">10</button>';
  row.append(edit);cell.hidden=true;const input=edit.querySelector('input');input.value=String(v19GridStorage(p).cellMm);
  input.onchange=e=>v22SetCell(p,e.target.value);edit.querySelectorAll('[data-cell]').forEach(b=>b.onclick=()=>v22SetCell(p,b.dataset.cell));
 }
 // The side workbench always uses the currently selected defect type.
 const type=v20SelectedType();
 const opacity=document.createElement('div');opacity.className='v22Opacity';opacity.innerHTML='<label>Прозрачность заливки сетки <output></output></label><input type="range" min="0" max="100" step="5"><label>Для вида «'+h(v13TypeName(type))+'» <output></output></label><input type="range" min="0" max="100" step="5">';
 grid.append(opacity);const sliders=opacity.querySelectorAll('input'),outputs=opacity.querySelectorAll('output');p.v22TypeGridOpacity||={};
 sliders[0].value=String(100-(p.v22GridOpacity??38));sliders[1].value=String(100-(p.v22TypeGridOpacity[type]??100));
 sliders.forEach((slider,i)=>{outputs[i].textContent=slider.value+'%';slider.oninput=()=>{outputs[i].textContent=slider.value+'%';if(i===0)p.v22GridOpacity=100-Number(slider.value);else p.v22TypeGridOpacity[type]=100-Number(slider.value);renderCanvas()}});
 const action=grid.querySelector('.v20Action'),brush=grid.querySelector('.v20Brush');
 if(brush){brush.innerHTML='<option value="brush">Кисть: ведите с зажатой ЛКМ</option><option value="region">Замкнутая область: проведите контур</option><option value="vertices">Контур по точкам: завершите Enter</option>';
  brush.value=['brush','region','vertices'].includes(v20Brush)?v20Brush:'brush';brush.onchange=e=>{v20Brush=e.target.value;v22Points=[];v22PointerId=null;renderCanvas()};}
 if(action){action.title='Добавлять либо удалять клетки для текущего вида дефекта'}
 const help=document.createElement('small');help.className='v22GridHint';help.textContent='Кисть и свободный контур завершаются при отпускании ЛКМ. Контур по точкам - последовательные щелчки, Enter замыкает и заполняет, Escape отменяет.';grid.append(help);
}
let v22Points=[],v22Hover=null,v22PointerId=null;
// 'vertices' is a third manual grid tool. Preserve the v21 pointer pipeline for
// brush and freehand areas, and intercept only this additional shape workflow.
document.addEventListener('pointerdown',e=>{if(moduleName!=='analysis'||!v21GridEnabled||v20Brush!=='vertices'||e.button!==0||e.target!==canvas)return;
 e.preventDefault();e.stopImmediatePropagation();const p=selected();if(!p||!v19GridGeometry(p)){toast('Для сетки нужен масштаб и рабочая область');return}
 const pt=v20PointAt(e);if(!pt)return;
 if(v22Points.length>2&&Math.hypot(pt.x-v22Points[0].x,pt.y-v22Points[0].y)<12/(mapping.scale||1)){v22FinishVertices();return}
 if(v22Points.length===0)pushHistoryFor(p);v22Points.push(pt);v22Hover=pt;renderCanvas();
},true);
document.addEventListener('pointermove',e=>{if(v20Brush==='vertices'&&v21GridEnabled&&moduleName==='analysis'&&e.target===canvas&&v22Points.length){v22Hover=v20PointAt(e);renderCanvas()}},true);
function v22FinishVertices(){const p=selected(),g=p&&v19GridGeometry(p);if(!g||v22Points.length<3){v22Points=[];v22Hover=null;renderCanvas();return}
 const type=v20SelectedType(),st=v19GridStorage(p),set=new Set(st.byType[type]||[]);
 for(const c of g.cells)if(v54LimitCell(p,g,c.r+':'+c.c)&&insidePoly(c.x+g.cell/2,c.y+g.cell/2,v22Points)){
  const key=c.r+':'+c.c;if(v20GridAction==='erase')set.delete(key);else set.add(key)}
 st.byType[type]=[...set];(p.v20GridRegions||={})[type]||=[];p.v20GridRegions[type].push({points:objCopy(v22Points),mode:v20GridAction,cellMm:st.cellMm});
 v22Points=[];v22Hover=null;renderCanvas();v20UpdateGridTotal();
}
document.addEventListener('keydown',e=>{if(moduleName!=='analysis'||!v21GridEnabled||v20Brush!=='vertices'||!v22Points.length)return;
 if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();v22FinishVertices()}
 else if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();v22Points=[];v22Hover=null;renderCanvas()}
},true);
// Stop v21's pointerdown for this mode while keeping the rest of v21 working.
const v22OldGridDown=v21GridDown;
v21GridDown=function(e){if(v20Brush==='vertices')return;return v22OldGridDown(e)};
// Rebind: listeners keep the original function object otherwise, even after reassignment.
window.removeEventListener('pointerdown',v22OldGridDown,true);
window.addEventListener('pointerdown',v21GridDown,true);
const v22OldCanvas=renderCanvas;
renderCanvas=function(){v22OldCanvas();if(moduleName!=='analysis'||!v21GridEnabled||v20Brush!=='vertices'||!v22Points.length)return;
 const dpr=devicePixelRatio||1;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(mapping.scale,mapping.scale);
 ctx.strokeStyle=v13DefColor(v20SelectedType());ctx.lineWidth=2/(mapping.scale||1);ctx.setLineDash([5/(mapping.scale||1),3/(mapping.scale||1)]);ctx.beginPath();
 v22Points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));if(v22Hover)ctx.lineTo(v22Hover.x,v22Hover.y);if(v22Points.length>=2)ctx.closePath();v60StrokePoly(ctx,[...v22Points,...(v22Hover?[v22Hover]:[])],v22Points.length>=2);ctx.setLineDash([]);ctx.fillStyle=v13DefColor(v20SelectedType());for(const q of v22Points){ctx.beginPath();ctx.arc(q.x,q.y,3.8/(mapping.scale||1),0,Math.PI*2);ctx.fill();ctx.save();ctx.strokeStyle="white";ctx.lineWidth=1/(mapping.scale||1);ctx.stroke();ctx.restore()}ctx.restore();
};
function v22DefectOpacity(p,d,editor){if(!d||!editor)return;const part=document.createElement('label');part.className='v22Opacity';part.innerHTML='<span>Видимость этой разметки: <output></output></span><input type="range" min="0" max="100" step="5">';
 editor.append(part);const slider=part.querySelector('input'),out=part.querySelector('output');slider.value=String(d.v22Opacity??100);out.textContent=slider.value+'%';
 slider.onpointerdown=()=>pushHistoryFor(p);slider.oninput=()=>{out.textContent=slider.value+'%';d.v22Opacity=Number(slider.value);renderCanvas()};
}
function v22AutoGrade(p,type){const marks=(p.defects||[]).filter(d=>d.type===type);const size=typeof v19ProposeTypicalSize==='function'?v19ProposeTypicalSize(marks):null;
 const grid=v19GridValue(p,type);const area=grid?.n?grid.percent:null;
 const qty=area!==null&&typeof v19DensityByArea==='function'?v19DensityByArea(type,area):null;
 return {size,quantity:qty,percent:area};
}
function v22UpdateDerivedGrades(p){if(!p?.defects?.length)return;
 const types=new Set(p.defects.map(d=>d.type));
 for(const type of types){if(p.v22ManualScores?.[type]===true)continue;
  const auto=v22AutoGrade(p,type);if(auto.quantity===null&&auto.size===null)continue;
  p.normGrades||={};const group=p.normGrades[type]||(p.normGrades[type]={});
  if(auto.quantity!==null)group.quantity=String(auto.quantity);
  if(auto.size!==null)group.size=String(auto.size);
  group.standard=group.standard||'gost';group.v22Automatic=true;
 }
}
const v22BeforeSide=renderSide;
renderSide=function(){if(moduleName==='analysis')v22UpdateDerivedGrades(selected());const previous=$('sideContents')?.scrollTop||0;const oldGrid=$('sideContents')?.querySelector('.v22IntegratedGrid');if(oldGrid)v22GridOpen=oldGrid.open;v22BeforeSide();if(moduleName!=='analysis')return;
 const p=selected(),side=$('sideContents');if(!p||!side)return;
 v22GridControls(p,side);
 const d=p.defects?.find(d=>d.id===selectedDefect);if(d)v22DefectOpacity(p,d,side.querySelector('#defectEditor'));
 const summaries=[...side.querySelectorAll('.v18GroupScore')];
 if(summaries.length){const overall=document.createElement('details');overall.className='v22Overall';
  const title=document.createElement('summary');title.textContent='Общая оценка по видам дефектов';overall.append(title);
  overall.open=!!p.v22ShowOverall;
  overall.addEventListener('toggle',()=>{if(overall.isConnected)p.v22ShowOverall=overall.open});
  for(const s of summaries){const type=s.closest('.v13DefGroup')?.dataset.type;if(!type)continue;
   const auto=v22AutoGrade(p,type),g=p.normGrades?.[type]||{},manual=p.v22ManualScores?.[type]===true;
   const recommendation=[];if(auto.quantity!==null)recommendation.push('По сетке '+nfmt(auto.percent,2)+'%: балл '+auto.quantity);
   if(auto.size!==null)recommendation.push('Типичный размер: S'+auto.size);
   const note=document.createElement('small');note.className='v22AutoNote';note.textContent=recommendation.length?'Расчётное предложение: '+recommendation.join('; '):'Для автоматического предложения нужны измеренные размеры или размеченная сетка. Вздутия оцениваются по эталонам.';
   s.append(note);
   const actions=document.createElement('div');actions.className='v22GridModes';actions.innerHTML='<button type="button" class="small" data-v22-auto>Применить расчёт</button><span class="v22AutoNote">'+(manual?'Оценка изменена вручную':'Можно изменить значения вручную')+'</span>';
   s.append(actions);
   s.querySelector('[data-v22-auto]').textContent='Пересчитать';s.querySelector('[data-v22-auto]').onclick=()=>{if(auto.quantity===null&&auto.size===null){toast('Расчётного предложения пока нет');return}
    pushHistoryFor(p);p.normGrades||={};const val=p.normGrades[type]||(p.normGrades[type]={});
    if(auto.quantity!==null)val.quantity=String(auto.quantity);if(auto.size!==null)val.size=String(auto.size);val.standard='gost';
    p.v22ManualScores||={};p.v22ManualScores[type]=false;renderSide();};
   s.querySelectorAll('select').forEach(el=>el.addEventListener('change',()=>{p.v22ManualScores||={};p.v22ManualScores[type]=true;const grade=p.normGrades?.[type];if(grade)grade.v22Automatic=false},true));
   // No duplicate long in-line panels under each defect family.
   s.querySelectorAll('.v19GroupAssist').forEach(x=>x.remove());overall.append(s);
  }
  side.append(overall);
 }
 // Reuse the original annotation/measurement panel, but keep the score summary
 // after individual defects instead of interleaving it with drawing controls.
 side.querySelectorAll('.v19RefBrowser,.v19GridPanel,.v20NormPicker,.v16GroupGrade').forEach(x=>x.remove());
 side.scrollTop=previous;
};
const v22OldMode=setMode;
setMode=function(m){if(m!=='analysis'){v22Points=[];v22Hover=null;v22ActiveGroup=null}v22OldMode(m)};
window.APP_DEBUG_V22={version:'v22',grade:v22AutoGrade,cell:v22SetCell,finishGrid:v22FinishVertices,gridOpacity:p=>({global:p?.v22GridOpacity,type:p?.v22TypeGridOpacity}),group:()=>v22ActiveGroup};
$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида покрытий · v22</h3><p>Сохранён формат .ccproj. Группировка и анализ уплотнены, макроучастки можно выбирать и переносить за заголовок. Сетка включается в разделе локальных дефектов и поддерживает настраиваемый шаг, прозрачность и многоугольник по точкам.</p><p>Общая оценка находится после локальных отметок. Рассчитанное предложение применяйте после проверки по ГОСТ. База без изменений.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
renderList();renderSide();
