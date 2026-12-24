'use strict';
/* v20: cursor-anchored navigation; integrated annotation, measurement and manual
 * grid paint; compact photo-group targets. Bank intentionally remains unchanged. */
window.v20PaintMode=false;
let v20GridAction='add',v20Brush='brush',v20Pointer=null,v20Hover=null,v20MeasureHover=null;
let v20ReferenceHover=null,v20GridOutline=null;
const v20RefImages={
 crack:[{url:'/ref/cracking_random.png',label:'Растрескивание: без предпочтительного направления',page:13},{url:'/ref/cracking_directional.png',label:'Растрескивание: направленное',page:14}],
 peeling:[{url:'/ref/flaking_random.png',label:'Отслаивание: без направления',page:16},{url:'/ref/flaking_directional.png',label:'Отслаивание: направленное',page:17}],
 corrosion:[1,2,3,4,5].map(i=>({url:'/ref/rust_k'+i+'.png',label:'Коррозия К'+i,page:39+i}))
};
function v20Refs(type,size){if(type==='blister')return v18StandardThumbs('blister',Number(size)||4);return v20RefImages[type]||[]}
function v20SelectedType(){const name=v11DefectType||selected()?.normType||'corrosion';return name;}
function v20GridColors(type){return typeof v13DefColor==='function'?v13DefColor(type):'#3e87af'}
function v20PointAt(e){let p=selected();return p?safePoint(screenToPhoto(pathPoint(e)),p):null}
// Wheel zoom preserves the *same image pixel* under the mouse, whatever the
// previous pan. Work with actual scaled image dimensions, not perspective.
function v20ZoomAt(e){if(e.target!==canvas||moduleName==='bank')return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 const p=selected();if(!p)return;const point=screenToPhoto(pathPoint(e)),xy=pathPoint(e);
 const next=clamp(zoom*(e.deltaY<0?1.13:1/1.13),.25,20);
 if(next===zoom)return;zoom=next;
 const bounds=view.getBoundingClientRect();const fit=Math.min((bounds.width-32)/p.w,(bounds.height-32)/p.h),f=fit*zoom;
 pan={x:xy.x-(bounds.width-p.w*f)/2-point.x*f,y:xy.y-(bounds.height-p.h*f)/2-point.y*f};
 renderCanvas();
}
canvas.addEventListener('wheel',v20ZoomAt,{capture:true,passive:false});
// Grouping: group rectangles hug their final thumbnails; spare lane space is a
// genuine drop target. Sample headings accept photos even while collapsed.
function v20CompactGrouping(){const popup=$('v20HoverReference');if(popup)popup.hidden=true;const root=$('arrangeView');if(root&&moduleName==='prep'&&prepSubmode==='arrange'){
 for(const section of root.querySelectorAll('.v19ArrangeMacro')){
  if(!section.querySelector('.v20GroupSpare')){const spare=document.createElement('div');spare.className='v20GroupSpare';spare.textContent='Свободные макро · перетащите сюда для извлечения из группы';section.append(spare)}
 }
 }}
const v20OldArrangement=renderArrangement;
renderArrangement=function(){v20OldArrangement();v20CompactGrouping();};
const v20OldRenderList=renderList;
renderList=function(){v20OldRenderList();if(moduleName==='analysis'){
 $('photoList')?.querySelectorAll('.v19LaneTitle small').forEach(x=>x.remove());
 }};
// In Analysis photo organization is offered only from the context menu, rather
// than permanent dropzones which previously stole space from the gallery.
const v20OldDropTarget=v19DropTarget;
v19DropTarget=function(target){if(moduleName==='analysis')return null;const spare=target.closest?.('.v20GroupSpare');return spare||v20OldDropTarget(target)};
// Main grid is independent of a particular mark. For every type a square stores
// a Boolean damage indicator, so multiple types can coexist in one cell.
function v20GridMarked(p,type){return new Set(v19GridStorage(p).byType[type]||[])}
function v20GridCellFromPoint(g,point){const col=Math.floor((point.x-g.x0)/g.cell),row=Math.floor((point.y-g.y0)/g.cell);
 if(!Number.isFinite(row)||!Number.isFinite(col))return null;
 return g.cells.find(c=>c.c===col&&c.r===row)||null}
function v20PaintCell(point){if(!v20Pointer||!v19GridMode)return false;
 const p=selected(),g=v19GridGeometry(p);if(!g)return false;const cell=v20GridCellFromPoint(g,point);if(!cell)return false;
 const key=cell.r+':'+cell.c,type=v20Pointer.type,store=v19GridStorage(p),marks=new Set(store.byType[type]||[]);
 const has=marks.has(key);if(v20Pointer.mode==='erase'&&!has)return false;if(v20Pointer.mode!=='erase'&&has)return false;
 if(v20Pointer.mode==='erase')marks.delete(key);else marks.add(key);
 store.byType[type]=[...marks];return true;
}
function v20PaintSegment(a,b){if(!a||!b)return;const p=selected(),g=v19GridGeometry(p);if(!g)return;
 let distance=Math.hypot(b.x-a.x,b.y-a.y),steps=Math.min(500,Math.max(1,Math.ceil(distance/(g.cell*.45))));let changed=false;
 for(let i=0;i<=steps;i++)changed=v20PaintCell({x:a.x+(b.x-a.x)*i/steps,y:a.y+(b.y-a.y)*i/steps})||changed;
 if(changed){renderCanvas();v19GridReport();v20UpdateGridTotal();}}
function v20FillPolygon(points){if(points.length<3)return;const p=selected(),g=v19GridGeometry(p);if(!p||!g)return;
 const st=v19GridStorage(p),type=v20Pointer.type,painted=new Set(st.byType[type]||[]);let count=0;
 for(const c of g.cells)if(insidePoly(c.x+g.cell/2,c.y+g.cell/2,points)){
  const k=c.r+':'+c.c;
  if(v20Pointer.mode==='erase')painted.delete(k);else painted.add(k);count++;
 }
 st.byType[type]=[...painted];p.v20GridRegions||={};(p.v20GridRegions[type]||=[]).push({points:objCopy(points),mode:v20Pointer.mode,cellMm:st.cellMm});
 renderCanvas();v19GridReport();toast(`Выделено клеток: ${count}`);
}
function v20GridStart(e){if(e.target!==canvas||moduleName!=='analysis'||!window.v20PaintMode||!v19GridMode||e.button!==0)return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();const p=selected();if(!p)return;
 if(!v19GridGeometry(p)){toast('Для сеточной разметки необходимы калибровка и рабочая область');return;}
 const pos=v20PointAt(e);pushHistoryFor(p);
 v20Pointer={id:e.pointerId,type:v20SelectedType(),mode:v20GridAction,points:[pos],last:pos};canvas.setPointerCapture(e.pointerId);
 if(v20Brush==='brush')v20PaintCell(pos);renderCanvas();v19GridReport();v20UpdateGridTotal();
}
function v20GridMove(e){if(moduleName!=='analysis'||!window.v20PaintMode||!v19GridMode)return;
 if(e.target!==canvas&&v20Pointer?.id!==e.pointerId)return;
 e.preventDefault();e.stopImmediatePropagation();const pt=v20PointAt(e);v20Hover=pt;
 if(v20Pointer?.id===e.pointerId){
  if(v20Brush==='brush')v20PaintSegment(v20Pointer.last,pt);
  else if(!v20Pointer.last||Math.hypot(pt.x-v20Pointer.last.x,pt.y-v20Pointer.last.y)>Math.max(1,2/mapping.scale))v20Pointer.points.push(pt);
  v20Pointer.last=pt;
 }
 renderCanvas();
}
function v20GridEnd(e){if(!v20Pointer||v20Pointer.id!==e.pointerId)return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 if(v20Brush==='region'&&v20Pointer.points.length>=3)v20FillPolygon(v20Pointer.points);
 v20Pointer=null;v20Hover=null;renderCanvas();v19GridReport();v20UpdateGridTotal();
}
// Capture on window precedes legacy drawing code and protects existing marks.
window.addEventListener('pointerdown',v20GridStart,true);
window.addEventListener('pointermove',v20GridMove,true);
window.addEventListener('pointerup',v20GridEnd,true);
window.addEventListener('pointercancel',v20GridEnd,true);
function v20GridOverlay(){if(moduleName!=='analysis'||!window.v20PaintMode||!v19GridMode)return;
 const p=selected(),g=p&&v19GridGeometry(p);if(!g)return;
 const colors=v19GridStorage(p).byType,markedTypes=Object.keys(colors);
 const eligible=new Map(g.cells.map(c=>[c.r+':'+c.c,c]));const values=new Map();
 for(const typ of markedTypes)for(const k of colors[typ]||[]){if(!eligible.has(k))continue;const types=values.get(k)||[];types.push(typ);values.set(k,types)}
 const dpr=devicePixelRatio||1;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(mapping.scale,mapping.scale);
 ctx.lineWidth=.9/mapping.scale;ctx.strokeStyle='rgba(34,100,135,.38)';
 for(const c of g.cells){const k=c.r+':'+c.c,types=values.get(k)||[];
  // Stripes partition overlapping damage classes instead of hiding them.
  if(types.length){types.forEach((t,i)=>{ctx.fillStyle=v20GridColors(t);ctx.globalAlpha=.38;ctx.fillRect(c.x+i*g.cell/types.length,c.y,g.cell/types.length,g.cell)});ctx.globalAlpha=1;}
  ctx.strokeRect(c.x,c.y,g.cell,g.cell);
 }
 if(v20Pointer?.points?.length>1&&v20Brush==='region'){
  ctx.strokeStyle='#087e95';ctx.lineWidth=2/mapping.scale;ctx.globalAlpha=1;ctx.beginPath();v20Pointer.points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();ctx.stroke();
 }
 ctx.restore();
}
// A preview line and its live length are drawn while specifying a measurement.
function v20MeasureOverlay(){if(moduleName!=='analysis'||!['measure-line','measure-poly','measure-area'].includes(tool)||!draft.length||!v20MeasureHover)return;
 const p=selected();if(!p)return;const dpr=devicePixelRatio||1;
 const pts=[...draft,v20MeasureHover],closed=tool==='measure-poly'&&Math.hypot(v20MeasureHover.x-draft[0].x,v20MeasureHover.y-draft[0].y)<12/mapping.scale&&draft.length>=3;
 if(closed)pts[pts.length-1]=draft[0];
 const length=pts.slice(1).reduce((sum,q,i)=>sum+Math.hypot(q.x-pts[i].x,q.y-pts[i].y),0);
 const pxmm=pxPerMm(p),txt=pxmm?nfmt(length/pxmm,2)+' мм':'Нужен масштаб';
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(mapping.scale,mapping.scale);
 ctx.strokeStyle='#009fa1';ctx.lineWidth=2/mapping.scale;ctx.setLineDash([3/mapping.scale,3/mapping.scale]);ctx.beginPath();pts.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.stroke();ctx.setLineDash([]);
 const pt=pts.at(-1),font=Math.max(12,12/mapping.scale);ctx.font=`${font}px Segoe UI`;ctx.fillStyle='#164a59';ctx.fillText(txt,pt.x+8/mapping.scale,pt.y-8/mapping.scale);ctx.restore();
}
const v20OldCanvas=renderCanvas;
renderCanvas=function(){v20OldCanvas();v20GridOverlay();v20MeasureOverlay();};
canvas.addEventListener('pointermove',e=>{if(moduleName!=='analysis')return;
 if(['measure-line','measure-poly','measure-area'].includes(tool)){
  v20MeasureHover=v20PointAt(e);requestAnimationFrame(()=>{if(moduleName==='analysis'&&['measure-line','measure-poly','measure-area'].includes(tool))renderCanvas()});
  queueMicrotask(()=>{canvas.style.cursor='crosshair'});
 }else v20MeasureHover=null;
},true);
// Closing a polyline at its first point converts it to an area. Otherwise
// Enter still finishes an open polyline and measures its length.
window.v20FinishMeasureIfNear=function(pt){if(tool!=='measure-poly'||draft.length<3)return false;
 const first=draft[0];if(Math.hypot(pt.x-first.x,pt.y-first.y)>14/mapping.scale)return false;
 v20SaveMeasurement([...draft],true);return true;};
function v20SaveMeasurement(points,closed){const p=selected();if(!p||points.length<(closed?3:2))return;
 pushHistoryFor(p);p.measures||=[];p.measures.push({id:uid('measure'),name:closed?'Площадь контура':tool==='measure-line'?'Линейный размер':'Длина ломаной',points:objCopy(points),defectId:selectedDefect||null,closed:!!closed});draft=[];drawDrag=null;v20MeasureHover=null;sync();}
const v20OldAddMeasure=addMeasure;
addMeasure=function(points){return v20SaveMeasurement(points,false)};
const v20OldFinishPoly=finishPolygon;
finishPolygon=function(){if(tool==='measure-poly'||tool==='measure-area'){if(draft.length<(tool==='measure-area'?3:2))return toast('Недостаточно точек');return v20SaveMeasurement(draft,tool==='measure-area');}return v20OldFinishPoly()};
const v20OldFormatMeasure=formatMeasure;
formatMeasure=function(p,m){if(!m.closed)return v20OldFormatMeasure(p,m);const scale=pxPerMm(p);
 return scale?`${nfmt(area(m.points)/(scale*scale),2)} мм²`:'Нужен масштаб';};
// Compact measurement table: typical checkboxes, measured mean and per-defect
// association. No button click is required after each measurement.
function v20MeasurementEditor(p,d){const original=$('defectEditor')?.querySelector('.v18MeasureBlock');if(!original)return;
 const refs=(p.measures||[]).filter(m=>m.defectId===d.id&&m.points?.length>=2),types=new Set(d.v20TypicalMeasureIds||[]);
 const measured=refs.filter(m=>mmMeasure(p,m)!==null),line=measured.filter(m=>!m.closed),average=line.length?line.reduce((s,m)=>s+mmMeasure(p,m),0)/line.length:null;
 const panel=document.createElement('section');panel.className='v20Measurements';
 panel.innerHTML=`<div class="v20MeasureHeader"><strong>Размеры этого дефекта</strong><div><button class="small" data-v20-tool="measure-line">Линейка</button><button class="small" data-v20-tool="measure-poly">Ломаная / площадь</button></div></div><div class="v20MeasureScroll"><table><thead><tr><th>Вид / размер</th><th>Типичный</th><th></th></tr></thead><tbody>${refs.length?refs.map(m=>`<tr><td>${h(m.closed?'Площадь':m.points.length===2?'Линейка':'Ломаная')} · ${h(formatMeasure(p,m))}</td><td><input type="checkbox" data-v20-typical="${h(m.id)}" ${types.has(m.id)?'checked':''} aria-label="Учитывать как типичное измерение"></td><td><button class="small danger" data-v20-delete-measure="${h(m.id)}" aria-label="Удалить измерение">×</button></td></tr>`).join(''):'<tr><td colspan="3">Измерений пока нет</td></tr>'}</tbody></table></div><div class="v20MeasureSummary">${average===null?'Средний размер: нужен масштаб и измерения':`Средний линейный размер: <b>${nfmt(average,2)} мм</b>`} · Типичных: ${types.size||0}</div><small>Ломаная: Enter - длина, замкните на начальной точке - площадь. СКМ перемещает изображение.</small>`;
 original.replaceWith(panel);
 panel.querySelectorAll('[data-v20-tool]').forEach(btn=>btn.onclick=()=>{selectedDefect=d.id;tool=btn.dataset.v20Tool;draft=[];v20MeasureHover=null;renderTools();renderCanvas()});
 panel.querySelectorAll('[data-v20-typical]').forEach(b=>b.onchange=e=>{pushHistoryFor(p);const id=b.dataset.v20Typical;const ids=new Set(d.v20TypicalMeasureIds||[]);e.target.checked?ids.add(id):ids.delete(id);d.v20TypicalMeasureIds=[...ids];const selectedRefs=refs.filter(m=>ids.has(m.id)&&!m.closed),sc=pxPerMm(p);if(selectedRefs.length&&sc)d.sizeMm=selectedRefs.reduce((a,m)=>a+mmMeasure(p,m),0)/selectedRefs.length;renderSide()});
 panel.querySelectorAll('[data-v20-delete-measure]').forEach(b=>b.onclick=()=>{pushHistoryFor(p);p.measures=p.measures.filter(m=>m.id!==b.dataset.v20DeleteMeasure);d.v20TypicalMeasureIds=(d.v20TypicalMeasureIds||[]).filter(id=>id!==b.dataset.v20DeleteMeasure);sync()});
}
// Quick reference dropdown: original GOST examples are only mounted while the
// chooser is open, with a large hover preview instead of permanent tile grids.
function v20ReferenceChooser(p,d){const ed=$('defectEditor');if(!ed)return;
 ed.querySelectorAll('.v18NormGallery,.v18SelectedPatch').forEach(x=>x.remove());
 const existing=ed.querySelector('.v18InspectHead')||ed.firstElementChild;if(!existing)return;
 let wrapper=document.createElement('section');wrapper.className='v20NormPicker';
 const type=d.type,available=['corrosion','blister','crack','peeling'].includes(type);
 wrapper.innerHTML=`<div class="v20RefTop"><strong>Эталоны ГОСТ 9.407-2015</strong><span>${h(v13TypeName(type))}</span></div>${available?`<div class="v20RefControls"><label>Распространённость / балл<select class="v20RefDensity"><option value="">Выбрать изображение</option></select></label><label>Размер / характер<select class="v20RefSize">${type==='blister'?[2,3,4,5].map(x=>`<option value="${x}">S${x}</option>`).join(''):'<option value="0">Варианты эталона</option>'}</select></label></div><div class="v20RefQuick">Наведите курсор на эталон, чтобы сравнить крупно.</div>`:'<small>Для этого вида дефекта в загруженном ГОСТ нет отдельной серии калибровочных фотографий. Используйте нормативную таблицу и измерения.</small>'}`;
 ed.append(wrapper);if(!available)return;
 const launcher=document.createElement('div');launcher.className='v20RefDropdown';launcher.innerHTML='<button type="button" class="small v20RefLaunch">Сравнить с эталонами ▾</button><div class="v20RefMenu" hidden></div>';
 wrapper.append(launcher);
 const density=wrapper.querySelector('.v20RefDensity'),size=wrapper.querySelector('.v20RefSize');
 const menu=launcher.querySelector('.v20RefMenu');
 const listRefs=()=>{menu.innerHTML='';for(const [i,r] of v20Refs(type,size.value).entries()){
  const row=document.createElement('button');row.type='button';row.className='v20RefOption';row.innerHTML=`<span>${h(r.label)}</span><small>ГОСТ · стр. ${r.page}</small>`;
  row.onpointerenter=()=>v20ShowReference(r,row);
  row.onclick=()=>{density.value=String(i);density.dispatchEvent(new Event('change',{bubbles:true}));menu.hidden=true;launcher.querySelector('.v20RefLaunch').textContent='Эталон: '+r.label+' ▾'};
  menu.append(row);
 }};
 launcher.querySelector('.v20RefLaunch').onclick=()=>{listRefs();menu.hidden=!menu.hidden};
const redraw=()=>{
  const refs=v20Refs(type,size.value);density.innerHTML='<option value="">Выбрать изображение</option>'+refs.map((r,i)=>`<option value="${i}">${h(r.label)}</option>`).join('');};
 size.onchange=()=>{redraw();listRefs();if(type==='blister'){const s=ed.querySelector('.v18S');if(s){s.value=size.value;s.dispatchEvent(new Event('change',{bubbles:true}))}}};
 redraw();density.onchange=()=>{const refs=v20Refs(type,size.value),i=Number(density.value),r=refs[i];if(!r||density.value==='')return;
  const b=(type==='corrosion'?Number(r.label.match(/К(\d)/)?.[1]):type==='blister'?Number(r.label.match(/П(\d)/)?.[1]):null);
  if(b!==null&&Number.isFinite(b)){const s=ed.querySelector('.v18Q');if(s){s.value=String(b);s.dispatchEvent(new Event('change',{bubbles:true}))}}
  v20ShowReference(r,density);
 };
 const hover=e=>{if(density.value==='')return;const refs=v20Refs(type,size.value);v20ShowReference(refs[Number(density.value)],density)};
 density.addEventListener('pointerenter',hover);density.addEventListener('focus',hover);density.addEventListener('pointerleave',()=>{$('v20HoverReference').hidden=true});
 size.addEventListener('pointerenter',()=>{const first=v20Refs(type,size.value)[0];v20ShowReference(first,size)});
}
function v20ShowReference(ref,owner){if(!ref)return;let el=$('v20HoverReference');if(!el){el=document.createElement('div');el.id='v20HoverReference';document.body.append(el)}
 el.innerHTML=`<div>${h(ref.label)}</div><img src="${h(ref.url)}" alt="Оригинальный эталон"><small>ГОСТ 9.407-2015 · PDF стр. ${h(ref.page)}</small>`;
 const r=owner.getBoundingClientRect();el.style.left=Math.max(12,Math.min(innerWidth-355,r.left-350))+'px';el.style.top=Math.max(12,Math.min(innerHeight-350,r.top))+'px';el.hidden=false;
 clearTimeout(v20ReferenceHover);v20ReferenceHover=setTimeout(()=>el.hidden=true,1600);
}
function v20IntegratedGrid(p,host){const panel=document.createElement('div');panel.className='v20IntegratedGrid';const valid=['corrosion','blister','crack','peeling','weathering'];
 let active=valid.includes(v20SelectedType())?v20SelectedType():'corrosion';
 if(!valid.includes(v19GridType))v19GridType=active;
 panel.innerHTML=`<div class="v20GridRow"><strong>Площадь дефекта · сетка А.2</strong><small>5 или 10 мм</small></div><div class="v20GridRow"><label class="v20GridSwitch"><input class="v20PaintSwitch" type="checkbox" ${window.v20PaintMode?'checked':''}> Размечать сеткой на снимке</label><select class="v20GridCell"><option value="5">5 мм</option><option value="10">10 мм</option></select></div><div class="v20GridRow"><label>Действие<select class="v20Action"><option value="add">Добавлять / объединять</option><option value="erase">Стирать для вида</option></select></label><label>Инструмент<select class="v20Brush"><option value="brush">Кисть ЛКМ</option><option value="region">Замкнутая область</option></select></label></div><div class="v20GridTotals"></div><small>Кисть закрашивает клетки при движении зажатой ЛКМ. Контур автоматически замыкается при отпускании. Разные виды повреждений могут занимать одну клетку; площадь каждого учитывается отдельно.</small>`;
 host.append(panel);const sw=panel.querySelector('.v20PaintSwitch');
 panel.querySelector('.v20GridCell').value=String(v19GridStorage(p).cellMm);panel.querySelector('.v20Action').value=v20GridAction;panel.querySelector('.v20Brush').value=v20Brush;
 sw.onchange=()=>{window.v20PaintMode=sw.checked;v19GridMode=sw.checked;v19GridType=v20SelectedType();if(sw.checked){tool='none';draft=[];renderTools()}renderCanvas();v20UpdateGridTotal();};
 panel.querySelector('.v20GridCell').onchange=e=>{pushHistoryFor(p);const prev=Number(v19GridStorage(p).cellMm),next=Number(e.target.value);if(prev!==next){v19GridStorage(p).cellMm=next;v19GridStorage(p).byType={};}renderCanvas();v20UpdateGridTotal()};
 panel.querySelector('.v20Action').onchange=e=>{v20GridAction=e.target.value};panel.querySelector('.v20Brush').onchange=e=>{v20Brush=e.target.value};
 v20UpdateGridTotal();
}
function v20UpdateGridTotal(){const p=selected(),el=document.querySelector('.v20GridTotals');if(!p||!el)return;
 const type=v20SelectedType(),g=v19GridValue(p,type);
 el.textContent=g?.total?`Размечено «${v13TypeName(type)}»: ${g.n} из ${g.total} клеток · ${nfmt(g.percent,2)}%`:'Для подсчёта задайте масштаб и рабочую область';
}
// Group assist remains part of each defect family; integrated grid is a common
// tool in the same panel. Standalone grid/reference panes are removed.
const v20OldSide=renderSide;
renderSide=function(){v20OldSide();if(moduleName!=='analysis')return;const p=selected(),side=$('sideContents');if(!p)return;
 side.querySelector('.v19GridPanel')?.remove();side.querySelector('.v19RefBrowser')?.remove();
 const group=[...side.querySelectorAll('.sideGroup')].find(x=>/Отдельные дефекты и группы/.test(x.querySelector('h3')?.textContent||''));
 if(group){let anchor=document.createElement('div');anchor.className='v20AnnotationWorkbench';group.querySelector('h3')?.after(anchor);v20IntegratedGrid(p,anchor);}
 const d=p.defects?.find(x=>x.id===selectedDefect);if(d){v20MeasurementEditor(p,d);v20ReferenceChooser(p,d)}
 side.querySelectorAll('.v18MeasureBlock').forEach(x=>x.remove());
 side.querySelectorAll('.v19RefNote').forEach(x=>x.remove());
};
// Change of defect type only affects future marks and the current grid brush.
window.addEventListener('change',e=>{if(e.target.id==='v11DefectType'&&!window.v20PaintMode)return;
 if(e.target.id==='v11DefectType'){v19GridType=e.target.value;v20UpdateGridTotal();renderCanvas()}
},true);
document.addEventListener('pointerdown',e=>{if(e.target.closest?.('.v20RefDropdown'))return;document.querySelectorAll('.v20RefMenu').forEach(m=>m.hidden=true);},true);
// Macro photos use the exact same Analysis workbench as overview photos.
window.APP_DEBUG_V20={version:'v20',zoom:v20ZoomAt,paint:(type,mode='add')=>{v19GridType=type;window.v20PaintMode=v19GridMode=true;v20GridAction=mode;renderCanvas()},grid:v19GridValue,fill:v20FillPolygon,typical:()=>selected()?.defects.map(d=>d.v20TypicalMeasureIds||[])};
$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида покрытий · v20</h3><p>Масштабирование относительно курсора, группировка образцов с сохранением вида фотографий, кисть сетки и замкнутая область, измерения у дефектов, эталоны ГОСТ по наведению.</p><p>Модуль «База» без изменений.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
renderList();renderSide();renderCanvas();
