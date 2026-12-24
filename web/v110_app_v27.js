'use strict';
/* v27: input modes are mutually exclusive. The active drawing or measuring
   gesture has priority over editing existing annotations and macro areas. */
let v27Pointer=null;
let v27PreviewPointer=null;
const v27DrawTools=new Set(['defect-rect','defect-poly','measure-line','measure-poly','measure-area']);
const v27PolyTools=new Set(['defect-poly','measure-poly','measure-area']);

// Keep selection after dragging pictures out of a sample. Retain every ID in
// the just-completed transfer, not the previous selection of other photos.
const v27PreviousAssignBatch=assignBatch;
assignBatch=function(ids,sampleId,makeNew=false){
 const moved=[...new Set(ids)].filter(id=>photoById(id));
 const result=v27PreviousAssignBatch(ids,sampleId,makeNew);
 if(sampleId==null&&!makeNew&&moved.length){
  librarySelection.clear();moved.forEach(id=>librarySelection.add(id));
  selectionAnchor=moved[0];v11LastRangeAnchor=moved[0];
  selectionUI();
  // A subsequent render must use the same selection, not a transient CSS mark.
 }
 return result;
};

// The macro-desk preview is positioned relative to its offset parent. Convert
// the actual pointer's viewport position into that coordinate system; the
// original code used a different parent's rectangle when zoomed or scrolled.
let v27PreviewObserved=null;
function v27PlaceDeskPreview(){
 const el=$('deskMacroPreview');if(!el||el.hidden||!v27PreviewPointer)return;
 const parent=el.offsetParent; // null when the preview is position:fixed.
 const b=parent?.getBoundingClientRect()||{left:0,top:0};
 const w=el.offsetWidth||440,h=el.offsetHeight||330;
 const x=v27PreviewPointer.x+20-b.left,y=v27PreviewPointer.y+20-b.top;
 const roomX=innerWidth-b.left-w-8,roomY=innerHeight-b.top-h-8;
 el.style.left=Math.max(4,Math.min(x,roomX))+'px';
 el.style.top=Math.max(4,Math.min(y,roomY))+'px';
}
function v27ObserveDeskPreview(){
 const el=$('deskMacroPreview');if(!el||v27PreviewObserved===el)return;
 v27PreviewObserved=el;
 // The entire macro-desk is re-created on entry, so observe its current node,
 // not the one that existed when app_v27.js initially loaded.
 new MutationObserver(v27PlaceDeskPreview).observe(el,{attributes:true,attributeFilter:['hidden'],childList:true});
}
const v27OldDeskPreview=deskShowPreview;
deskShowPreview=function(hit,e){
 v27ObserveDeskPreview();
 if(hit?.m&&e){v27PreviewPointer={id:hit.m.id,x:e.clientX,y:e.clientY};}
 return v27OldDeskPreview(hit,e);
};
// A real selected mode, rather than two unrelated buttons that can remain
// active with the grid simultaneously. Do not clear selectedDefect for measurements.
function v27ActivateTool(next){
 if(!v27DrawTools.has(next))return;
 if(v21GridPointer){v21GridPointer=null;}
 v21GridEnabled=false;v19GridMode=false;window.v20PaintMode=false;
 tool=next;draft=[];drawDrag=null;v20MeasureHover=null;v27Pointer=null;
 const side=$('sideContents'),scroll=side?.scrollTop||0;
 renderTools();renderSide();if(side)side.scrollTop=scroll;renderCanvas();
}
const v27PreviousGesture=activeGesture;
activeGesture=function(e){
 if(moduleName==='analysis'&&e.altKey)return null;
 if(moduleName==='analysis'&&tool==='defect-rect'&&e.shiftKey&&e.button===0)return 'defect-rect';
 return v27PreviousGesture(e);
};

function v27PhotoPoint(e){return safePoint(screenToPhoto(pathPoint(e)),selected());}
function v27ConstrainRect(start,end,square){
 if(!square)return end;
 const dx=end.x-start.x,dy=end.y-start.y,span=Math.min(Math.abs(dx),Math.abs(dy));
 return {x:start.x+Math.sign(dx||1)*span,y:start.y+Math.sign(dy||1)*span};
}
function v27Stop(e){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()}
function v27OnDown(e){
 if(v53MeasureEditDown(e))return;
 if(v52GridPick(e))return;
 if(moduleName!=='analysis'||e.target!==canvas||!selected()||!v27DrawTools.has(tool)||window.v28Editing)return;
 // A pan is always available with MMB. It must not place vertices.
 if(e.button===1||e.altKey)return;
 if(e.button===2){
  if(v27PolyTools.has(tool)||tool==='measure-line'){
   if(tool==='defect-poly')return; // handled once in contextmenu
   v27Stop(e);
   if(draft.length){draft.pop();if(!draft.length){drawDrag=null;v20MeasureHover=null}
    else drawDrag={tool:tool,current:draft.at(-1)};renderCanvas();}
  }
  return;
 }
 if(e.button!==0)return;
 const p=selected(),pt=v27PhotoPoint(e);
 if(e.shiftKey){const point=screenToPhoto(pathPoint(e)),hit=v17HitLabel(v17LabelHits,point);if(hit){v17DragStart(e,'label',hit.reference,point);return}}
 if(window.v46AltHit?.(p,pt))return;window.v46ClearAlt?.();
 // v31: let the pinned macro preview open from its own label.
 if(v17HitLabel(v17LabelHits,pt)?.kind==='macro'&&!e.shiftKey)return;
 if(v52CircleDown(e,p,pt))return;
 // Shift + label is intentionally reserved for moving the annotation label.
 if(e.shiftKey&&v17HitLabel(v17LabelHits,pt))return;
 v27Stop(e);
 if(tool==='defect-rect'){
  v27Pointer={id:e.pointerId,kind:'rect',photoId:p.id,start:pt,current:pt};
  drawDrag={tool:'defect-rect',start:pt,current:pt};
  try{canvas.setPointerCapture(e.pointerId)}catch(_){};
 }else if(tool==='defect-poly'){
  if(v53CloseHit(pt,draft,3,true)){v53RememberFinish(pt,tool);finishPolygon();return;}if(!draft.length&&v53RepeatFinish(pt,tool))return;
  draft.push(pt);drawDrag={tool:'defect-poly',current:pt};
 }else if(tool==='measure-line'){
  if(draft.length){v20SaveMeasurement([draft[0],pt],false);return;}
  draft=[pt];v20MeasureHover=pt;
 }else if(tool==='measure-poly'||tool==='measure-area'){
  if(v53CloseHit(pt,draft,tool==='measure-area'?3:2,tool==='measure-area')){v53RememberFinish(pt,tool);v20SaveMeasurement([...draft],tool==='measure-area');return;}if(!draft.length&&v53RepeatFinish(pt,tool))return;
  if(!draft.length||Math.hypot(pt.x-draft.at(-1).x,pt.y-draft.at(-1).y)*mapping.scale>2){draft.push(pt);}v20MeasureHover=pt;
 }
 renderCanvas();
}
window.addEventListener('pointerdown',v27OnDown,true);
function v27OnMove(e){
 if(v53MeasureEditMove(e))return;
 if(v52CircleMove(e))return;
 if(moduleName!=='analysis'||!v27DrawTools.has(tool)||!selected()||window.v28Editing||v17Edit||e.altKey)return;
 if(typeof v28MacroHover==='function' && e.target===canvas)v28MacroHover(e);
 if(e.buttons&4)return; // MMB still pans the image in every tool.
 if(v27Pointer?.kind==='rect'&&e.pointerId===v27Pointer.id){
  v27Stop(e);
  v27Pointer.current=v27ConstrainRect(v27Pointer.start,v27PhotoPoint(e),e.shiftKey);
  drawDrag={tool:'defect-rect',start:v27Pointer.start,current:v27Pointer.current};
  canvas.style.cursor='crosshair';renderCanvas();return;
 }
 if(e.target!==canvas)return;
 const hoveredLabel=v17HitLabel(v17LabelHits,screenToPhoto(pathPoint(e)));
 if(e.shiftKey&&hoveredLabel){canvas.style.cursor='grab';return;}
 // Prevent older listeners from turning the cursor into a grab hand while a
 // line is being built over an already-existing defect or a macro region.
 v27Stop(e);canvas.style.cursor='crosshair';
 const pt=v27PhotoPoint(e);
 if(['measure-line','measure-poly','measure-area'].includes(tool))v20MeasureHover=pt;
 else if(tool==='defect-poly'&&draft.length)drawDrag={tool:'defect-poly',current:pt};
 renderCanvas();
}
window.addEventListener('pointermove',v27OnMove,true);
function v27OnUp(e){
 if(v53MeasureEditUp(e))return;
 if(v52CircleUp(e))return;
 if(!v27Pointer||v27Pointer.id!==e.pointerId)return;
 v27Stop(e);
 const op=v27Pointer;v27Pointer=null;
 if(op.kind!=='rect')return;
 const p=selected();if(!p||p.id!==op.photoId)return;
 const at=v27ConstrainRect(op.start,v27PhotoPoint(e),e.shiftKey);
 drawDrag=null;
 const rect=normalizeRect(op.start,at);
 if(rect.w<5||rect.h<5){
  pushHistoryFor(p);
  p.defects.push({id:uid('def'),type:v11DefectType,name:'',points:[],point:objCopy(op.start),count:null,sizeMm:null,useBoundaryAsDefect:false,parentId:null,macroIds:[]});
  selectedDefect=p.defects.at(-1).id;sync();
 }else commitShape('defect',rectPoints(rect));
}
window.addEventListener('pointerup',v27OnUp,true);
window.addEventListener('pointercancel',e=>{if(v27Pointer?.id===e.pointerId){v27Pointer=null;drawDrag=null;renderCanvas()}},true);

// Do not delete an existing defect while constructing a new contour/measure.
// The same RMB removes the last vertex, one click at a time.
window.addEventListener('contextmenu',e=>{
 if(moduleName==='analysis'&&e.target===canvas&&(v27PolyTools.has(tool)||tool==='measure-line')){if(tool==='defect-poly'){if(!draft.length)return;v27Stop(e);draft.pop();drawDrag=draft.length?{tool,current:draft.at(-1)}:null;renderCanvas();return;}v27Stop(e);}
},true);
// While measurement mode is selected, show the reticle even inside defect
// outlines. Only hovering labels with Shift shows a grabbing hand.
let v27LastCursor=null;
canvas.addEventListener('pointermove',e=>{
 if(moduleName!=='analysis'||!selected())return;
 const pt=screenToPhoto(pathPoint(e));v27LastCursor=pt;
 if(v27DrawTools.has(tool)){canvas.style.cursor=e.shiftKey&&v17HitLabel(v17LabelHits,pt)?'grab':'crosshair';return;}
 const label=v17HitLabel(v17LabelHits,pt);
 if(label)canvas.style.cursor=e.shiftKey?'grab':'crosshair';
},true);
for(const eventName of ['keydown','keyup'])window.addEventListener(eventName,e=>{
 if(moduleName!=='analysis'||!v27LastCursor||v27DrawTools.has(tool))return;
 if(v17HitLabel(v17LabelHits,v27LastCursor))canvas.style.cursor=e.shiftKey?'grab':'crosshair';
},true);

// A saved closed measurement must visibly connect its final vertex to the
// first, otherwise the displayed geometry contradicts its area calculation.


function v27TypicalSingle(p,d,id,enabled){
 pushHistoryFor(p);
 d.v20TypicalMeasureIds=enabled?[id]:[];
 if(enabled){const m=(p.measures||[]).find(m=>m.id===id&&!m.closed),mm=m&&mmMeasure(p,m);
  if(Number.isFinite(mm)&&mm>0)d.sizeMm=mm;
 }
 renderSide();
}

// Progressive enhancement after v26 builds its compact side panel.
function v27PolishSide(){
 if(moduleName!=='analysis')return;
 const side=$('sideContents'),workflow=side?.querySelector('.v26Workflow');if(!workflow)return;
 const drawing=workflow.querySelector('.v26Drawing .v11SideTools');
 if(drawing){drawing.classList.add('v27Switch');drawing.querySelectorAll('button[data-v11-tool]').forEach(b=>{
  b.classList.toggle('active',b.dataset.v11Tool===tool);
  b.onclick=()=>v27ActivateTool(b.dataset.v11Tool);
 });}
 const measure=workflow.querySelector('.v26QuickMeasure');if(measure){measure.classList.add('v27Switch');measure.querySelectorAll('button').forEach(b=>{
  b.classList.toggle('active',b.dataset.v26Measure===tool);
  b.onclick=()=>v27ActivateTool(b.dataset.v26Measure);
 });}
 const p=selected(),d=p?.defects?.find(d=>d.id===selectedDefect);
 if(p&&d){workflow.querySelectorAll('.v20Measurements [data-v20-typical]').forEach(b=>{
  const m=(p.measures||[]).find(m=>m.id===b.dataset.v20Typical);
  if(m?.closed){b.disabled=true;b.title='Площадь не задаёт типичный линейный размер';return;}
  b.onchange=e=>v27TypicalSingle(p,d,b.dataset.v20Typical,e.target.checked);
 });}
 // Preserve the native select for keyboard workflows and compatibility, but
 // use a compact dropdown with an explicit red delete control for custom types.
 const chooser=workflow.querySelector('.v26TypeChooser'),native=chooser?.querySelector('#v26DefectType');
 if(chooser&&native){
  native.classList.add('v27NativeType');
  const wrapper=document.createElement('div');wrapper.className='v27TypeDropdown';
  const trigger=document.createElement('button');trigger.type='button';trigger.className='v27TypeTrigger';
  const displayOpt=o=>{const custom=(project.settings?.defectTypes||[]).find(x=>x.id===o?.value);return (o?.textContent||'Тип дефекта')+(custom?' ('+v47TypeAbbr(custom.id)+')':'')};trigger.textContent=displayOpt(native.selectedOptions[0])+' ▾';
  const menu=document.createElement('div');menu.className='v27TypeMenu';menu.hidden=true;
  for(const opt of [...native.options]){
   if(['__add_defect__','gloss','color','chalking','dirt','decor','other_decor'].includes(opt.value))continue;
   const line=document.createElement('div');line.className='v27TypeLine';
   const choice=document.createElement('button');choice.type='button';choice.textContent=displayOpt(opt);
   choice.onclick=()=>{native.value=opt.value;native.dispatchEvent(new Event('change',{bubbles:true}));menu.hidden=true;};line.append(choice);
   const custom=(project.settings?.defectTypes||[]).find(x=>x.id===opt.value);
   if(custom){const pencil=document.createElement('button');pencil.type='button';pencil.className='v47TypeEdit';pencil.textContent='✎';pencil.title='Название и сокращение';pencil.onclick=()=>{menu.hidden=true;v47EditType(p,custom)};line.append(pencil);const cross=document.createElement('button');cross.type='button';cross.className='v27TypeRemove';cross.textContent='×';cross.title='Удалить пользовательский вид';
    cross.onclick=()=>{const usage=project.photos.reduce((s,p)=>s+(p.defects||[]).filter(d=>v28Types(d).includes(opt.value)).length+(p.v19Grid?.byType?.[opt.value]?.length||0)+(p.measures||[]).filter(m=>m.v28Type===opt.value).length,0);
      if(usage){toast('Тип используется в '+usage+' разметках. Сначала удалите эти разметки или измените их вид.');return;}
      ask('Удалить пользовательский дефект «'+custom.name+'»?',()=>{pushStructure();project.settings.defectTypes=project.settings.defectTypes.filter(x=>x.id!==opt.value);
       const i=defs.findIndex(x=>x[0]===opt.value);if(i>=0)defs.splice(i,1);
       if(v11DefectType===opt.value)v11DefectType='corrosion';if(p?.normType===opt.value)p.normType='corrosion';renderSide();});
    };line.append(cross);
   }
   menu.append(line);
  }
  const add=document.createElement('button');add.type='button';add.className='v27AddType';add.textContent='+ Добавить дефект';add.onclick=()=>{
   menu.hidden=true;v47EditType(p);
  };menu.append(add);
  trigger.onclick=e=>{e.stopPropagation();menu.hidden=!menu.hidden};
  wrapper.append(trigger,menu);chooser.append(wrapper);
 }
}
const v27PreviousSide=renderSide;
renderSide=function(){v27PreviousSide();v27PolishSide()};
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest?.('.v27TypeDropdown'))document.querySelectorAll('.v27TypeMenu').forEach(m=>m.hidden=true);
},true);
// Make direct keyboard UI predictable: delete last vertex even if pointer is
// over the old defect; Escape discards only an in-progress draft.
window.APP_DEBUG_V27={version:'v27',gesture:()=>({tool,draft:draft.length,selectedDefect}),typical:()=>selected()?.defects.map(d=>d.v20TypicalMeasureIds||[]),selection:()=>[...librarySelection]};
renderSide();
