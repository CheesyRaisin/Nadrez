'use strict';
/* v21: layout, non-destructive drag scrolling, localized grid pointer cycle,
 * and reference choices in defect score fields. Base remains unchanged. */
let v21MacroExpanded=false,v21GridEnabled=false,v21GridPointer=null,v21AutoScroll=false,v21DragY=0,v21DragX=0,v21DragContainer=null,v21Frame=0;
const v21SaveScroll=()=>({list:$('photoList')?.scrollTop||0,library:$('arrangeView')?.querySelector('.batchLibraryScroll')?.scrollTop||0,samples:$('arrangeView')?.querySelector('.batchSamplesScroll')?.scrollTop||0});
function v21RestoreScroll(s){const root=$('arrangeView');if($('photoList'))$('photoList').scrollTop=s.list;root?.querySelector('.batchLibraryScroll')?.scrollTo(0,s.library);root?.querySelector('.batchSamplesScroll')?.scrollTo(0,s.samples)}
// Preserve the user's scroll position after the final v19/v20 DOM restructuring.
const v21BeforeArrangement=renderArrangement;
renderArrangement=function(){const saved=v21SaveScroll();v21BeforeArrangement();v21ArrangeLanes();v21RestoreScroll(saved);};
const v21BeforeList=renderList;
renderList=function(){const saved=v21SaveScroll();v21BeforeList();v21ListLanes();v21RestoreScroll(saved);};
function v21DropStop(){const p=document.createElement('div');p.className='v21FreeMacro';p.title='Перетащите сюда макроснимок';p.innerHTML='<span aria-hidden="true">+</span>';p.dataset.v21FreeMacro='1';return p}
function v21ArrangeLanes(){const root=$('arrangeView');if(!root)return;
 root.querySelectorAll('.v19ArrangeMacro').forEach(lane=>{
  lane.querySelectorAll('.v20GroupSpare,.v21MacroUngrouped').forEach(el=>el.remove());
  // Preserve the existing group cards and move all ungrouped macro tiles below them.
  const loose=[...lane.children].filter(el=>el.matches?.(':scope > .batchTile[data-photo]'));
  const looseWrap=document.createElement('div');looseWrap.className='v21MacroUngrouped';
  for(const tile of loose)looseWrap.append(tile);
  looseWrap.append(v21DropStop());lane.append(looseWrap);
 });
}
function v21ListLanes(){const root=$('photoList');if(!root)return;
 for(const macro of root.querySelectorAll('.v19Sample .v19MacroSection')){
  macro.classList.toggle('v21CollapsedMacro',moduleName==='analysis'&&!v21MacroExpanded);
  const title=macro.querySelector(':scope > .v19LaneTitle');if(!title)continue;
  title.querySelector('.v21MacroExpand')?.remove();
  if(moduleName==='analysis'){
   const btn=document.createElement('button');btn.className='v21MacroExpand';btn.type='button';btn.textContent=v21MacroExpanded?'−':'+';btn.title=v21MacroExpanded?'Свернуть макроснимки':'Развернуть макроснимки';
   btn.onclick=e=>{e.stopPropagation();v21MacroExpanded=!v21MacroExpanded;renderList()};title.append(btn);
  }
 }
}
// Reliable movement of long photograph lists while native dragging blocks wheel events.
function v21ScrollStep(){if(!v21AutoScroll)return;
 const scroller=v21DragContainer;if(scroller?.isConnected){const rect=scroller.getBoundingClientRect(),edge=40;
  let dy=v21DragY<rect.top+edge?-Math.max(4,Math.ceil((rect.top+edge-v21DragY)/4)):v21DragY>rect.bottom-edge?Math.max(4,Math.ceil((v21DragY-rect.bottom+edge)/4)):0;
  if(dy){scroller.scrollTop+=Math.max(-24,Math.min(24,dy));}
 }
 v21Frame=requestAnimationFrame(v21ScrollStep);
}
document.addEventListener('dragstart',e=>{if(!e.target.closest?.('.batchTile,.photoCard,[data-desk-macro]'))return;v21AutoScroll=true;cancelAnimationFrame(v21Frame);v21Frame=requestAnimationFrame(v21ScrollStep)},true);
document.addEventListener('dragover',e=>{if(!v21AutoScroll)return;v21DragY=e.clientY;v21DragX=e.clientX;
 const el=document.elementFromPoint(e.clientX,e.clientY);v21DragContainer=el?.closest?.('.batchLibraryScroll,.batchSamplesScroll,#photoList,.deskMacroList,.deskLeft,.sideScroll')||document.querySelector('#arrangeView:not([hidden]) .batchSamplesScroll');
 const zone=el?.closest?.('.v21FreeMacro');if(zone){e.preventDefault();e.dataTransfer.dropEffect='move';zone.classList.add('v21DropHover');}
},true);
const v21StopDrag=()=>{v21AutoScroll=false;cancelAnimationFrame(v21Frame);v21DragContainer=null;document.querySelectorAll('.v21DropHover').forEach(x=>x.classList.remove('v21DropHover'))};
const v21PreviousDropTarget=v19DropTarget;
v19DropTarget=function(t){if(t.closest?.('.v21FreeMacro'))return null;return v21PreviousDropTarget(t)};
document.addEventListener('drop',e=>{const area=e.target.closest?.('.v21FreeMacro');if(!area)return;
 const lane=area.closest('.v19ArrangeMacro'),sample=lane?.closest('[data-drop-sample]'),sid=sample?.dataset.dropSample;
 if(!sid)return;
 const ids=typeof v19DragPhotos!=='undefined'&&v19DragPhotos.length?[...v19DragPhotos]:typeof dragIds!=='undefined'?[...dragIds]:[];
 if(!ids.length)return;
 e.preventDefault();e.stopImmediatePropagation();v21StopDrag();
 // Moving into free macro space keeps the macro designation and dissolves prior membership.
 const external=ids.filter(id=>photoById(id)?.sampleId!==sid);if(external.length)assignBatch(external,sid);
 const changed=ids.filter(id=>photoById(id)?.type!=='macro');if(changed.length)v19ChangeKind(changed,'macro');
 v19Ungroup(ids);
},true);
document.addEventListener('dragend',v21StopDrag,true);document.addEventListener('drop',v21StopDrag,false);
// Leader line follows the closest corner of an edited rectangle or polygon.
const v21OldLabel=v17Label;
v17Label=function(g,text,anchor,prefs,used,scale,W,H){
 const pts=prefs?.reference?.points; if(!prefs?.offset||!Array.isArray(pts)||pts.length<2)return v21OldLabel(g,text,anchor,prefs,used,scale,W,H);
 const k=1/(scale||1),off=prefs.offset||{x:0,y:0},cx=anchor.x+10*k+off.x+Math.min(180*k,String(text).length*6*k)/2,cy=anchor.y-17*k+off.y;
 const nearest=pts.reduce((best,p)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.hypot(p.x-cx,p.y-cy)<Math.hypot(best.x-cx,best.y-cy)?p:best,anchor);
 const shifted={...prefs,offset:{x:off.x+anchor.x-nearest.x,y:off.y+anchor.y-nearest.y}};
 return v21OldLabel(g,text,nearest,shifted,used,scale,W,H);
};
// v20's grid and the old v19 pointer handlers are never armed simultaneously.
// A stroke exists only while the physical left button is down. Pointer cancel
// and Escape finalize/cancel reliably instead of leaving a sticky brush.
function v21CellUpdate(p,pt,mode,type){const g=v19GridGeometry(p);if(!g||!pt)return false;const cell=v20GridCellFromPoint(g,pt);if(!cell)return false;
 const st=v19GridStorage(p),k=cell.r+':'+cell.c,marks=new Set(st.byType[type]||[]),had=marks.has(k);
 if(mode==='erase')marks.delete(k);else marks.add(k);
 if(had===marks.has(k))return false;st.byType[type]=[...marks];return true;
}
function v21StrokeSegment(a,b){const s=v21GridPointer,p=selected();if(!s||!p||!a||!b)return;
 const g=v19GridGeometry(p);if(!g)return;const n=Math.min(500,Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,g.cell*.35))));
 for(let i=0;i<=n;i++)v21CellUpdate(p,{x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n},s.mode,s.type);
}
function v21GridDown(e){if(!v21GridEnabled||moduleName!=='analysis'||e.target!==canvas||e.button!==0)return;
 e.preventDefault();e.stopImmediatePropagation();const p=selected();if(!p)return;
 const g=v19GridGeometry(p);if(!g){toast('Для сеточной разметки задайте масштаб и рабочую область');return;}
 pushHistoryFor(p);const pt=v20PointAt(e);v21GridPointer={id:e.pointerId,mode:v20GridAction,type:v20SelectedType(),kind:v20Brush,points:[pt],last:pt};
 try{canvas.setPointerCapture(e.pointerId)}catch(_){}
 if(v20Brush==='brush')v21CellUpdate(p,pt,v20GridAction,v21GridPointer.type);
 renderCanvas();v20UpdateGridTotal();
}
function v21GridMove(e){const s=v21GridPointer;if(!s||moduleName!=='analysis')return;
 if(s.id!==e.pointerId)return;
 if((e.buttons&1)===0){v21GridEnd(e);return;}
 e.preventDefault();e.stopImmediatePropagation();const q=v20PointAt(e);if(!q)return;
 if(s.kind==='brush')v21StrokeSegment(s.last,q);else if(Math.hypot(q.x-s.last.x,q.y-s.last.y)>Math.max(1,2/mapping.scale))s.points.push(q);
 s.last=q;renderCanvas();v20UpdateGridTotal();
}
function v21GridEnd(e,cancel=false){const s=v21GridPointer;if(!s||e?.pointerId!==undefined&&e.pointerId!==s.id)return;
 e?.preventDefault?.();e?.stopImmediatePropagation?.();v21GridPointer=null;
 if(!cancel&&s.kind==='region'&&s.points.length>=3){const p=selected(),g=p&&v19GridGeometry(p);if(g){const st=v19GridStorage(p),marks=new Set(st.byType[s.type]||[]);
  for(const c of g.cells)if(insidePoly(c.x+g.cell/2,c.y+g.cell/2,s.points)){const key=c.r+':'+c.c;if(s.mode==='erase')marks.delete(key);else marks.add(key)}
  st.byType[s.type]=[...marks];(p.v20GridRegions||={})[s.type]||=[];p.v20GridRegions[s.type].push({points:objCopy(s.points),mode:s.mode,cellMm:st.cellMm});
 }}
 try{canvas.releasePointerCapture(s.id)}catch(_){}
 renderCanvas();v19GridReport();v20UpdateGridTotal();
}
// use canvas capture for drawing; legacy v19/v20 window capture handlers are disabled via both flags.
window.addEventListener('pointerdown',v21GridDown,true);
window.addEventListener('pointermove',v21GridMove,true);
window.addEventListener('pointerup',e=>v21GridEnd(e),true);
window.addEventListener('pointercancel',e=>v21GridEnd(e,true),true);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&v21GridPointer){v21GridEnd(null,true);e.preventDefault();e.stopPropagation()}},true);
const v21OldCanvas=renderCanvas;
renderCanvas=function(){v21OldCanvas();};
// Bring original standardized images directly beside quantity/size scoring.
let v21NormChoice=null;
function v21References(type,size,dimension){if(type==='blister'){
 const s=Number(size)||4;
 return (dimension==='size'?[2,3,4,5].map(x=>({label:`S${x}`,url:`/ref/blister_p3_s${x}.png`,value:String(x)})):[2,3,4,5].map(x=>({label:`П${x} (S${s})`,url:`/ref/blister_p${x}_s${s}.png`,value:String(x)})));
 }
 if(dimension==='size'){
  const descriptions=['Невидимый при увеличении ×10','Видимый только при увеличении ×10','Едва видимый невооруженным глазом','Ясно видимый (до 0,5 мм)','От 0,5 до 5 мм','Более 5 мм'];
  return [0,1,2,3,4,5].map(x=>({label:`S${x} · ${descriptions[x]}`,details:`Приложение А, таблица А.2: ${descriptions[x]}`,value:String(x)}));
 }
 if(type==='corrosion')return [1,2,3,4,5].map(x=>({label:`К${x}`,url:`/ref/rust_k${x}.png`,value:String(x)}));
 return (v20Refs(type,size)||[]).map((r,i)=>({label:r.label,url:r.url,value:String(i+1)}));
}
function v21PreviewReference(ref,owner){if(!ref)return;let popup=$('v21NormPreview');if(!popup){popup=document.createElement('div');popup.id='v21NormPreview';document.body.append(popup)}
 popup.innerHTML=`<strong>${h(ref.label)}</strong>${ref.url?`<img src="${h(ref.url)}" alt="Эталон из ГОСТ 9.407-2015">`:`<p>${h(ref.details||'Размер по нормативной таблице')}</p>`}<small>ГОСТ 9.407-2015</small>`;
 const r=owner.getBoundingClientRect();popup.style.left=clamp(r.left-335,8,Math.max(8,innerWidth-325))+'px';popup.style.top=clamp(r.top,8,Math.max(8,innerHeight-300))+'px';popup.hidden=false;
}
function v21CloseNorm(){document.querySelector('#v21NormPreview')?.setAttribute('hidden','');document.querySelector('.v21NormMenu')?.remove();v21NormChoice=null}
function v21OpenNorm(select,type,dimension){v21CloseNorm();const size=select.closest('.v18MarkMeta')?.querySelector('.v18S')?.value||4,refs=v21References(type,size,dimension),r=select.getBoundingClientRect();
 const pop=document.createElement('div');pop.className='v21NormMenu';pop.innerHTML='<div class="v21NormHeading">ГОСТ 9.407-2015 · '+(dimension==='size'?'Размер':'Распространённость')+'</div>';
 for(const ref of refs){const b=document.createElement('button');b.type='button';b.textContent=ref.label;
  b.onpointerenter=()=>v21PreviewReference(ref,b);b.onfocus=()=>v21PreviewReference(ref,b);
  b.onclick=e=>{e.stopPropagation();select.value=ref.value;select.dispatchEvent(new Event('change',{bubbles:true}));v21CloseNorm()};pop.append(b);
 }
 document.body.append(pop);pop.style.left=clamp(r.left,8,innerWidth-195)+'px';pop.style.top=clamp(r.bottom+4,8,innerHeight-220)+'px';v21NormChoice=pop;
}
function v21SideUpdate(){if(moduleName!=='analysis')return;
 const p=selected(),d=p?.defects?.find(x=>x.id===selectedDefect),root=$('sideContents');if(!root)return;
 const panel=root.querySelector('.v20IntegratedGrid');if(panel){const sw=panel.querySelector('.v20PaintSwitch');if(sw){sw.checked=v21GridEnabled;
  sw.onchange=()=>{v21GridEnabled=sw.checked;window.v20PaintMode=false;v19GridMode=false;v21GridPointer=null;if(v21GridEnabled){tool='none';draft=[];renderTools()}renderCanvas();v20UpdateGridTotal()};
  // Stop the old grid from recovering from older saved UI state.
  window.v20PaintMode=false;v19GridMode=false;
 }}
 // Hide v20's additional reference picker: original illustrations now open
 // directly from the two assessment inputs, with no extra button.
 root.querySelectorAll('.v20NormPicker').forEach(el=>el.remove());
 const editor=root.querySelector('#defectEditor');if(!d||!editor)return;
 for(const [selector,dim] of [['.v18Q','quantity'],['.v18S','size']]){
  const select=editor.querySelector(selector);if(!select)continue;
  select.classList.add('v21NormSelect');select.title='Нажмите для выбора с просмотром эталона ГОСТ';
  select.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();v21OpenNorm(select,d.type,dim)},true);
  select.addEventListener('pointerenter',()=>{const hit=v21References(d.type,editor.querySelector('.v18S')?.value||4,dim).find(x=>x.value===select.value);if(hit)v21PreviewReference(hit,select)});
  select.addEventListener('pointerleave',()=>{if(!v21NormChoice)document.querySelector('#v21NormPreview')?.setAttribute('hidden','')});
 }
}
const v21BeforeSide=renderSide;
renderSide=function(){v21BeforeSide();v21SideUpdate()};
document.addEventListener('pointerdown',e=>{if(!e.target.closest?.('.v21NormMenu,.v21NormSelect,#v21NormPreview'))v21CloseNorm()},true);
const v21BeforeMode=setMode;
setMode=function(mode){v21GridEnabled=mode==='analysis'&&v21GridEnabled;v21BeforeMode(mode)};
window.APP_DEBUG_V21={version:'v21',gridState:()=>({active:v21GridEnabled,stroke:!!v21GridPointer}),scroll:v21SaveScroll,refs:v21References};
renderList();if(moduleName==='prep'&&prepSubmode==='arrange')renderArrangement();renderSide();
