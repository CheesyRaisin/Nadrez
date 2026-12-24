'use strict';
/* v19: sample-owned overview/macro galleries, spatial macro-group drag/drop,
 * forward-only defect type selection, auditable GOST A.2 manual grid.
 * No changes to the Bank view or existing project container. */
function v19GroupById(id){return v16Groups().find(g=>g.id===id)||null}
function v19SelectedDragIds(source){const selection=prepSubmode==='macrodesk'&&moduleName==='prep'?deskColorSelection:librarySelection;const ids=selection.has(source)?[...selection]:[source];return ids.filter(id=>photoById(id))}
function v19CleanEmptyGroups(){project.settings.macroGroups=v16Groups().filter(g=>v18Members(g).length>0)}
function v19PutIntoGroup(ids,groupId){const g=v19GroupById(groupId);if(!g)return;
 const moving=[...new Set(ids)].map(photoById).filter(p=>p&&p.sampleId===g.sampleId&&p.type==='macro');if(!moving.length)return;
 pushStructure();v18FixGroup(g);moving.forEach(p=>{p.macroGroupId=g.id;p.markColor=g.markColor});v19CleanEmptyGroups();sync();if(prepSubmode==='macrodesk')renderMacroDesk();}
function v19Ungroup(ids){let photos=[...new Set(ids)].map(photoById).filter(p=>p?.macroGroupId);if(!photos.length)return;
 pushStructure();for(const p of photos){const g=v18GroupFor(p);if(g){v18FixGroup(g);p.links=objCopy(g.v18Links||[]);p.link=p.links.at(-1)||{kind:'none'};}const color=v45FreeMacroColor(p.sampleId);p.macroGroupId=null;p.markColor=color;}v19CleanEmptyGroups();sync();if(prepSubmode==='macrodesk')renderMacroDesk();}
function v19CreateOrExtend(ids,targetId){const target=photoById(targetId);if(!target)return;const photos=[...new Set([...ids,target.id])].map(photoById).filter(p=>p?.sampleId===target.sampleId&&p.type==='macro');if(photos.length<2)return;
 const g=v18GroupFor(target);if(g){v19PutIntoGroup(photos.map(p=>p.id),g.id);return}v18NewGroup(photos.map(p=>p.id));}
function v19ChangeKind(ids,kind){const photos=ids.map(photoById).filter(Boolean);if(!photos.length)return;
 // Only remove group membership if changing an actual macro to an overview.
 const changed=photos.filter(p=>p.type!==kind);if(!changed.length)return;
 const run=()=>{pushStructure();for(const p of changed){if(kind==='overview'){p.macroGroupId=null;p.links=[];p.link={kind:'none'};}p.type=kind;}v19CleanEmptyGroups();sync()};
 if(changed.some(p=>kind==='overview'&&(p.links?.length||v18GroupFor(p)?.v18Links?.length)))ask('При изменении вида существующие макропривязки этих фотографий будут удалены. Продолжить?',run);else run();}
// A quiet nested gallery: the sample visually outranks any internal macro group.
function v19ArrangeLibrary(){const root=$('photoList');if(!root||moduleName==='bank')return;
 const original=[...root.children];if(!original.length)return;
 const fragment=document.createDocumentFragment();let sample=null,photoBox=null,macroBox=null;
 for(const el of original){if(el.classList?.contains('sampleHeader')){
   sample=document.createElement('section');sample.className='v19Sample';sample.dataset.sampleBox=el.dataset.sample||'';
   let header=document.createElement('div');header.className='v19SampleHeader';header.append(el);
   const sections=document.createElement('div');sections.className='v19SampleSections';
   let a=document.createElement('div');a.className='v19PhotoSection v19OverviewSection';a.innerHTML='<div class="v19LaneTitle"><strong>Обзорные</strong><small>Перетащите сюда, чтобы назначить обзор</small></div>';
   let b=document.createElement('div');b.className='v19PhotoSection v19MacroSection';b.innerHTML='<div class="v19LaneTitle"><strong>Макро</strong><small>Перетащите сюда, чтобы назначить макро</small></div>';
   sections.append(a,b);sample.append(header,sections);fragment.append(sample);photoBox=a;macroBox=b;continue;
 }
 if(!sample){fragment.append(el);continue;}
 const containsMacro=el.classList?.contains('v16PhotoMacroGroup')||el.classList?.contains('v18SpatialGroup');
 const p=el.matches?.('.photoCard[data-photo]')?photoById(el.dataset.photo):null;
 (containsMacro||p?.type==='macro'?macroBox:photoBox).append(el);
 }
 root.replaceChildren(fragment);
 for(const box of root.querySelectorAll('.v19Sample')){
  const count=box.querySelectorAll('.photoCard[data-photo]').length;
  const head=box.querySelector('.v19SampleHeader .sampleHeader');if(head){head.classList.add('v19PriorityHead');const total=head.querySelector('.v19SampleCount');if(!total){const span=document.createElement('span');span.className='v19SampleCount';span.textContent=count+' фото';head.append(span)}else total.textContent=count+' фото';}
  box.querySelectorAll('.v18SpatialGroup,.v16PhotoMacroGroup').forEach(g=>{
   g.classList.add('v19MacroSubgroup');const count=g.querySelectorAll('.photoCard').length;const head=g.querySelector('.v16PhotoGroupHeader');if(head){head.title='Группа макроснимков одной области ('+count+')';}
  });
 }
}
// The large mouse-oriented Grouping workspace gets the same hierarchy as
// Analysis: each sample owns an overview lane and a macro lane, with nested
// photo groups rather than flattened group colors.
const v19OldArrangement=renderArrangement;
renderArrangement=function(){v19OldArrangement();const root=$('arrangeView');if(!root)return;
 for(const box of root.querySelectorAll('.batchSample[data-drop-sample]')){
  box.classList.add('v19ArrangeSample');const body=box.querySelector('.batchSampleBody');if(!body)continue;
  const items=[...body.querySelectorAll(':scope > .batchTile[data-photo]')];
  const lane=(name,cls)=>{let el=document.createElement('div');el.className='v19ArrangeLane '+cls;
    el.innerHTML=`<div class="v19LaneTitle"><strong>${name}</strong><small>Перетаскивайте снимки между строками</small></div>`;return el};
  const over=lane('Обзорные','v19ArrangeOverview'),mac=lane('Макро','v19ArrangeMacro');
  body.replaceChildren(over,mac);
  const groups=new Map();for(const tile of items){const p=photoById(tile.dataset.photo);if(!p)continue;
   if(p.type==='macro'&&p.macroGroupId){let wrap=groups.get(p.macroGroupId);
    if(!wrap){const g=v19GroupById(p.macroGroupId);wrap=document.createElement('section');wrap.className='v19ArrangeMacroGroup';wrap.dataset.macroGroup=p.macroGroupId;
     wrap.innerHTML='<div class="v19GroupTitle"><strong>'+h(g?.name||'Макроучасток')+'</strong><small>Общий участок</small><button type="button" class="v19ArrangeGroupMenu" title="Действия с макрогруппой">⋯</button></div>';groups.set(p.macroGroupId,wrap);mac.append(wrap);wrap.querySelector('.v19ArrangeGroupMenu').onclick=e=>{e.stopPropagation();const r=e.target.getBoundingClientRect();v18GroupMenu(g,r.left,r.bottom)}}wrap.append(tile);
   }else (p.type==='macro'?mac:over).append(tile);
  }
 }
};
const v19OldRenderList=renderList;
renderList=function(){const y=$('photoList')?.scrollTop||0;v19OldRenderList();v19ArrangeLibrary();$('photoList').scrollTop=y};
// Native drag/drop with explicit target affordances. Intercept before v05's
// generic "create sample on photo" handler to avoid competing mutations.
let v19DragPhotos=[];
function v19DropTarget(t){if(moduleName==='analysis')return null;return t.closest?.('#photoList .v19MacroSubgroup,#photoList .photoCard[data-photo],#photoList .v19PhotoSection,#photoList .v19SampleHeader,#arrangeView .v19ArrangeMacroGroup,#arrangeView .batchTile[data-photo],#arrangeView .v19ArrangeLane,#arrangeView .batchSampleHead,#macroDesk .v16MacroGroup,#macroDesk [data-desk-macro],#macroDesk .v45FreeMacro,#macroDesk .deskMacroList')}
document.addEventListener('dragstart',e=>{const el=e.target.closest?.('#photoList .photoCard[data-photo],#arrangeView .batchTile[data-photo],#macroDesk [data-desk-macro]');if(!el)return;
 const id=el.dataset.photo||el.dataset.deskMacro;v19DragPhotos=v19SelectedDragIds(id);if(!v19DragPhotos.includes(id))v19DragPhotos=[id];
 try{e.dataTransfer.setData('application/x-v19-photo',JSON.stringify(v19DragPhotos))}catch(_){ }},true);
document.addEventListener('dragover',e=>{const target=v19DropTarget(e.target);if(!target||!v19DragPhotos.length)return;
 e.preventDefault();e.stopImmediatePropagation();e.dataTransfer.dropEffect='move';document.querySelectorAll('.v19DropHover').forEach(el=>el.classList.remove('v19DropHover'));target.classList.add('v19DropHover');},true);
document.addEventListener('drop',e=>{const target=v19DropTarget(e.target);if(!target||!v19DragPhotos.length)return;
 e.preventDefault();e.stopImmediatePropagation();const ids=[...v19DragPhotos];v19DragPhotos=[];
 document.querySelectorAll('.v19DropHover').forEach(el=>el.classList.remove('v19DropHover'));
 const header=target.closest('.batchSampleHead,.v19SampleHeader');if(header){const sample=header.closest('[data-drop-sample],[data-sample-box]');const sid=sample?.dataset.dropSample||sample?.dataset.sampleBox;if(sid)assignBatch(ids,sid);return;}
 if(target.closest('#macroDesk .v45FreeMacro')||target.matches('#macroDesk .deskMacroList')){v19Ungroup(ids);return}
 const groupEl=target.closest('.v19MacroSubgroup,.v19ArrangeMacroGroup,.v16MacroGroup');
 if(groupEl?.dataset.macroGroup){v19PutIntoGroup(ids,groupEl.dataset.macroGroup);return}
 const item=target.closest('.photoCard[data-photo],.batchTile[data-photo],[data-desk-macro]');const destId=item?.dataset.photo||item?.dataset.deskMacro;
 if(destId){const dest=photoById(destId);if(!dest||ids.includes(destId))return;
  if(!dest.sampleId){if(ids.some(id=>photoById(id)?.sampleId)){assignBatch(ids,null);return;}assignBatch([...new Set([...ids,destId])],null,true);return;}
  if(dest.sampleId&&ids.some(id=>photoById(id)?.sampleId!==dest.sampleId)){assignBatch(ids,dest.sampleId);return;}
  if(dest.type==='macro'){if(ids.some(id=>photoById(id)?.type!=='macro'))v19ChangeKind(ids,'macro');v19CreateOrExtend(ids,destId);}
  else v19ChangeKind(ids,'overview');return;}
 const lane=target.closest('.v19PhotoSection,.v19ArrangeLane');const sample=lane?.closest('.v19Sample,.batchSample');const sid=sample?.dataset.sampleBox||sample?.dataset.dropSample;
 if(sid&&ids.some(id=>photoById(id)?.sampleId!==sid)){assignBatch(ids,sid);return;}
 if(target.closest('.v19OverviewSection,.v19ArrangeOverview'))v19ChangeKind(ids,'overview');
 else if(target.closest('.v19MacroSection,.v19ArrangeMacro')){const members=ids.map(photoById).filter(Boolean);if(members.some(x=>x.type!=='macro'))v19ChangeKind(ids,'macro');else v19Ungroup(ids);}
},true);
document.addEventListener('dragend',()=>{v19DragPhotos=[];document.querySelectorAll('.v19DropHover').forEach(el=>el.classList.remove('v19DropHover'))},true);
// Keep context menus succinct; drag to join, drag outside to ungroup.
const v19OldPhotoMenu=photoContextItems;
photoContextItems=function(p,ids=[p.id],at=null){let list=v19OldPhotoMenu(p,ids,at).filter(x=>x===null||!/^(?:Сделать общий макроучасток|Объединить макроснимки|Действия с группой:|Переместить в группу:)/.test(x[0]||''));
 const ps=ids.map(photoById).filter(Boolean);if(ps.length&&ps.every(q=>q.type==='macro'&&q.sampleId===p.sampleId)){
  const actions=[];if(ps.length>1)actions.push(['Объединить как один макроучасток',()=>v18NewGroup(ids)]);
  const groups=v16Groups().filter(g=>g.sampleId===p.sampleId&&g.id!==p.macroGroupId);
  actions.push(...groups.map(g=>['Добавить в макроучасток «'+g.name+'»',()=>v19PutIntoGroup(ids,g.id)]));
  if(ps.some(q=>q.macroGroupId))actions.push(['Извлечь из макрогруппы',()=>v19Ungroup(ids)]);
  return [...actions,...list];
 }return list;
};
// Visible photo choices replace bare numbers in grouped macro previews.
v18PreviewEnhance=function(el,id){const p=photoById(id),g=v18GroupFor(p);if(!g)return;const photos=v18Members(g),img=el.querySelector('.v11PreviewImage img')||el.querySelector('img');if(!img)return;
 el.querySelector('.v18PreviewTabs')?.remove();el.dataset.v18Group=g.id;const strong=el.querySelector('strong');if(strong)strong.textContent=g.name;
 if(photos.length<2)return;
 const bar=document.createElement('div');bar.className='v18PreviewTabs v19PreviewThumbs';const currentSrc=img.getAttribute('src');
 for(const photo of photos){const b=document.createElement('button');b.type='button';b.title=photo.label||photo.name;b.dataset.photoId=photo.id;b.className='v19PreviewThumb'+(photo.data===currentSrc?' active':'');b.innerHTML=`<img src="${h(thumbOf(photo))}" alt="${h(photo.name)}" loading="lazy">`;
  b.onpointerdown=e=>{e.stopPropagation()};b.onclick=e=>{e.stopPropagation();img.src=photo.data;img.style.transform='';el.dataset.v17Scale='1';el.dataset.v17PanX='0';el.dataset.v17PanY='0';bar.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b))};bar.append(b)}
 (el.querySelector('.v11PreviewImage')||img).after(bar);
};
// Changing "type of NEXT defect" must never retype an existing annotation.
window.addEventListener('change',e=>{if(e.target.id!=='v11DefectType')return;
 if(e.target.value==='__add_defect__')return;
 e.stopImmediatePropagation();const p=selected();v11DefectType=e.target.value;if(p)p.normType=v11DefectType;renderSide();
},true);
// The global comparison panel needs a visible reference browser even if no
// individual defect has been selected. All images come from web/ref/ in v18.
let v19ReferenceType='blister',v19ReferenceSize=4;
function v19ReferenceBrowser(){const panel=document.createElement('details');panel.className='v19RefBrowser';panel.open=true;
 panel.innerHTML=`<summary>Эталоны ГОСТ 9.407-2015 <span>Встроены в программу</span></summary><div class="v19RefControls"><label>Вид <select class="v19RefKind"><option value="blister">Вздутия</option><option value="corrosion">Коррозия</option></select></label><label class="v19RefSizeLabel">Размер <select class="v19RefSize">${[2,3,4,5].map(n=>`<option value="${n}">S${n}</option>`).join('')}</select></label></div><div class="v19RefTiles"></div><small class="v19RefNote">Реальные калибровочные рисунки из загруженного ГОСТ: приложение Д (вздутия), приложение Ж (коррозия). Щелчок увеличивает рисунок.</small>`;
 const kind=panel.querySelector('.v19RefKind'),size=panel.querySelector('.v19RefSize');kind.value=v19ReferenceType;size.value=String(v19ReferenceSize);
 function draw(){v19ReferenceType=kind.value;v19ReferenceSize=Number(size.value);panel.querySelector('.v19RefSizeLabel').hidden=kind.value!=='blister';
  const refs=v18StandardThumbs(kind.value,v19ReferenceSize),target=panel.querySelector('.v19RefTiles');target.innerHTML='';
  for(const ref of refs){const b=document.createElement('button');b.type='button';b.className='v19RefTile';b.innerHTML=`<img loading="lazy" src="${h(ref.url)}" alt="${h(ref.label)}"><span>${h(ref.label)}</span>`;b.onclick=()=>v19ReferenceLarge(ref);target.append(b)}}
 kind.onchange=draw;size.onchange=draw;draw();return panel;
}
function v19ReferenceLarge(ref){$('modal').hidden=false;$('modalTitle').textContent='ГОСТ 9.407-2015 - '+ref.label;
 $('modalBody').innerHTML=`<div class="v19ReferenceZoom"><img src="${h(ref.url)}" alt="Эталон ${h(ref.label)}"><small>Оригинальное калибровочное изображение. Страница PDF: ${ref.page}.</small></div>`;
 $('modalCancel').hidden=true;$('modalConfirm').textContent='Закрыть';modalOnDone=null;
}
// Restore ordinary modal controls when the reference is dismissed.
$('modal').addEventListener('click',()=>{if($('modal').hidden)$('modalCancel').hidden=false});
// GOST A.2: 5/10 mm square grid, damaged-cell tally (manual, independently
// reviewed). The 10 mm perimeter is excluded; a photo-scale is mandatory.
let v19GridMode=false,v19GridType='corrosion';
function v19GridStorage(p){if(!p.v19Grid)p.v19Grid={cellMm:5,byType:{}};p.v19Grid.byType||={};return p.v19Grid}
function v19GridRegion(p){const scale=pxPerMm(p);if(!scale)return null;
 const outer=p.surface?.points?.length>=3?p.surface.points:rectPoints({x:0,y:0,w:p.w,h:p.h});
 const safe=offsetPoly(outer,10*scale);return safe.length>=3?safe:null;
}
function v19GridGeometry(p){const ppmm=pxPerMm(p),safe=v19GridRegion(p);if(!ppmm||!safe)return null;
 const st=v19GridStorage(p),cell=st.cellMm*ppmm;const xs=safe.map(q=>q.x),ys=safe.map(q=>q.y);
 const x0=Math.max(0,Math.floor(Math.min(...xs)/cell)*cell),y0=Math.max(0,Math.floor(Math.min(...ys)/cell)*cell);
 const columns=Math.min(250,Math.ceil((Math.max(...xs)-x0)/cell)),rows=Math.min(250,Math.ceil((Math.max(...ys)-y0)/cell));
 if(rows*columns>24000)return null;
 const cells=[];for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){
  let x=x0+c*cell,y=y0+r*cell;
  if(insidePoly(x+cell/2,y+cell/2,safe))cells.push({c,r,x,y})
 }
 return {cells,cell,x0,y0,safe};
}
function v19GridValue(p,type){let g=v19GridGeometry(p);if(!g)return null;const st=v19GridStorage(p);
 const marked=st.byType[type]||[];const eligible=new Set(g.cells.map(c=>c.r+':'+c.c));const n=marked.filter(k=>eligible.has(k)).length;
 return {n,total:g.cells.length,percent:g.cells.length?100*n/g.cells.length:0};
}
function v19GridReport(){const p=selected(),panel=document.querySelector('.v19GridResults');if(!p||!panel)return;
 const res=v19GridValue(p,v19GridType);panel.textContent=res&&res.total?`Поражено ${res.n} из ${res.total} клеток · ${nfmt(res.percent,2)} %`:'Нужны калибровка масштаба и допустимая рабочая область.';
}
const v19OldRenderCanvas=renderCanvas;
renderCanvas=function(){v19OldRenderCanvas();if((!v19GridMode||window.v20PaintMode)||moduleName!=='analysis')return;const p=selected(),g=p&&v19GridGeometry(p);if(!g)return;
 const ppmm=pxPerMm(p);if(!ppmm)return;const marked=new Set(v19GridStorage(p).byType[v19GridType]||[]);
 const dpr=devicePixelRatio||1;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(mapping.scale,mapping.scale);
 ctx.lineWidth=1/mapping.scale;ctx.strokeStyle='#1b6b93';ctx.fillStyle='rgba(255,80,38,.30)';
 for(const c of g.cells){if(marked.has(c.r+':'+c.c))ctx.fillRect(c.x,c.y,g.cell,g.cell);ctx.strokeRect(c.x,c.y,g.cell,g.cell)}ctx.restore();
};
// In grid mode a left click ONLY marks/unmarks a square; it never creates a
// defect annotation. Capture is required to stop older pointer handlers.
window.addEventListener('pointerdown',e=>{if(e.target!==canvas||(!v19GridMode||window.v20PaintMode)||moduleName!=='analysis'||e.button!==0)return;
 e.stopImmediatePropagation();e.preventDefault();const p=selected(),g=p&&v19GridGeometry(p);if(!g)return;
 let pos=screenToPhoto(pathPoint(e)),cell=g.cells.find(q=>pos.x>=q.x&&pos.x<q.x+g.cell&&pos.y>=q.y&&pos.y<q.y+g.cell);if(!cell)return;
 pushHistoryFor(p);const st=v19GridStorage(p),keys=st.byType[v19GridType]||(st.byType[v19GridType]=[]),key=cell.r+':'+cell.c;
 st.byType[v19GridType]=keys.includes(key)?keys.filter(x=>x!==key):[...keys,key];renderCanvas();v19GridReport();
},true);
window.addEventListener('pointerup',e=>{if(e.target===canvas&&v19GridMode&&moduleName==='analysis'&&e.button===0){e.preventDefault();e.stopImmediatePropagation();}},true);
canvas.addEventListener('pointermove',e=>{if(v19GridMode&&moduleName==='analysis'&&e.buttons===0)canvas.style.cursor='crosshair'},true);
function v19GridPanel(p){const div=document.createElement('section');div.className='v19GridPanel';
 div.innerHTML=`<div class="v19GridHead"><strong>Сеточная оценка площади · ГОСТ А.2</strong><small>Ручная разметка клеток</small></div><label class="v19GridToggle"><input type="checkbox" ${v19GridMode?'checked':''}> Отмечать поражённые клетки на фотографии</label><div class="v19GridControls"><label>Сторона клетки<select class="v19GridCell"><option value="5">5 мм</option><option value="10">10 мм</option></select></label><label>Вид дефекта<select class="v19GridKind">${defs.filter(x=>!['protect','decor','other_protect','other_decor'].includes(x[0])).map(x=>`<option value="${h(x[0])}">${h(x[1])}</option>`).join('')}</select></label></div><div class="v19GridResults"></div><small>Учитываются клетки, центры которых лежат внутри участка после исключения полосы шириной 10 мм у края. Клик по клетке отмечает/отменяет разрушение. Это цифровая реализация ручного подсчёта, без автоматического распознавания.</small>`;
 div.querySelector('.v19GridCell').value=String(v19GridStorage(p).cellMm);
 div.querySelector('.v19GridKind').value=v19GridType;
 div.querySelector('input').onchange=e=>{v19GridMode=e.target.checked;tool=v19GridMode?'none':'defect-rect';renderTools();renderCanvas();v19GridReport()};
 div.querySelector('.v19GridCell').onchange=e=>{pushHistoryFor(p);v19GridStorage(p).cellMm=Number(e.target.value);v19GridStorage(p).byType={};renderCanvas();v19GridReport()};
 div.querySelector('.v19GridKind').onchange=e=>{v19GridType=e.target.value;renderCanvas();v19GridReport()};
 return div;
}
// A suggested typical size is a sample-wide distribution, never the single
// largest isolated mark. Measured sizes >=0.5 mm may be bucketed by ГОСТ A.2;
// smaller sizes require an explicit visible-size grade (optics matters).
function v19ProposeTypicalSize(marks){const tally=new Map();for(const d of marks){
 let grade=d.v16Grade?.size;
 if(grade==null||grade===''){let mm=Number(d.sizeMm);if(mm>=0.5)grade=mm>5?'5':'4';else continue}
 if(!/^[0-5]$/.test(String(grade)))continue;
 const weight=Number.isInteger(d.count)&&d.count>0?d.count:1;
 tally.set(Number(grade),(tally.get(Number(grade))||0)+weight);
 }
 if(!tally.size)return null;
 // A tie goes to the larger *typical* grade; leave local exceptions intact.
 return [...tally].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0][0];
}
function v19DensityByArea(type,areaPercent){const x=Number(areaPercent);if(!Number.isFinite(x)||x<0)return null;
 const limits={corrosion:[0,.05,.5,1,8],crack:[0,3,10,25,50],peeling:[0,.1,.3,1,3],weathering:[0,3,10,25,50]};
 const bands=limits[type];if(!bands)return null;
 if(x===0)return 0;for(let i=1;i<bands.length;i++)if(x<=bands[i])return i;
 return 5;
}
function v19GroupAssistance(p){for(const block of $('sideContents').querySelectorAll('.v13DefGroup')){
 const type=block.dataset.type,section=block.querySelector('.v18GroupScore');if(!section)continue;
 const marks=(p.defects||[]).filter(d=>d.type===type);
 let tools=document.createElement('div');tools.className='v19GroupAssist';
 tools.innerHTML='<button class="small" data-v19-size>Определить типичный S</button><button class="small" data-v19-extent>По сетке: распространённость</button><small></small>';
 section.append(tools);
 tools.querySelector('[data-v19-size]').onclick=()=>{
 const best=v19ProposeTypicalSize(marks);if(best===null){toast('Для расчёта укажите размеры у отдельных разметок');return;}
 pushHistoryFor(p);p.normGrades||={};const val=p.normGrades[type]||(p.normGrades[type]={});val.size=String(best);val.standard='gost';
 section.querySelector('.v18GroupS').value=String(best);
 section.querySelector('.v18GroupScoreCode').textContent=v16Code(val.quantity,val.size,type,'gost')||'Не задана';
 tools.querySelector('small').textContent='Предложено S'+best+' по распределению размеров размеченных дефектов';
 };
 tools.querySelector('[data-v19-extent]').onclick=()=>{
 const res=v19GridValue(p,type),ball=res&&v19DensityByArea(type,res.percent);
 if(!res?.total||ball===null){toast('Для этого вида нужна рассчитанная сеточная площадь и применимая шкала ГОСТ');return;}
 pushHistoryFor(p);p.normGrades||={};const val=p.normGrades[type]||(p.normGrades[type]={});val.quantity=String(ball);val.standard='gost';
 section.querySelector('.v18GroupQ').value=String(ball);
 section.querySelector('.v18GroupScoreCode').textContent=v16Code(val.quantity,val.size,type,'gost')||'Не задана';
 tools.querySelector('small').textContent='Балл '+ball+': площадь '+nfmt(res.percent,2)+' %, цифровой подсчёт по А.2, шкала для данного вида';
 };
 if(!['corrosion','crack','peeling','weathering'].includes(type))tools.querySelector('[data-v19-extent]').hidden=true;
 }
}
const v19OldSide=renderSide;
renderSide=function(){v19OldSide();if(moduleName!=='analysis')return;const p=selected(),side=$('sideContents');if(!p||!side)return;
 const section=[...side.querySelectorAll('.sideGroup')].find(el=>/Площадь и расчёты/.test(el.querySelector('h3')?.textContent||''));
 const grid=v19GridPanel(p);if(section)section.after(grid);else side.append(grid);
 const ref=v19ReferenceBrowser();const target=[...side.querySelectorAll('.sideGroup')].find(el=>/Оценка дефектов/.test(el.querySelector('h3')?.textContent||''));
 const defectPanel=[...side.querySelectorAll('.sideGroup')].find(el=>/Отдельные дефекты и группы/.test(el.querySelector('h3')?.textContent||''));
 if(defectPanel)defectPanel.after(ref);else if(target)target.after(ref);else side.append(ref);
 v19GroupAssistance(p);v19GridReport();
};
// Keep the independent Grouping surface synchronized with normal photo changes.
const v19OldSync=sync;
sync=function(){v19OldSync();if(moduleName==='prep'&&prepSubmode==='arrange')renderArrangement()};
const v19OldMode=setMode;setMode=function(m){if(m!=='analysis')v19GridMode=false;v19OldMode(m)};
window.APP_DEBUG_V19={version:'v19',group:v19CreateOrExtend,put:v19PutIntoGroup,ungroup:v19Ungroup,grid:v19GridValue,geometry:v19GridGeometry,setGrid:(v,t)=>{v19GridMode=v;v19GridType=t||'corrosion';renderCanvas()},ref:v19ReferenceBrowser};
$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида покрытий · v19</h3><p>Обзорные и макроснимки организованы по образцам. Макроучастки объединяют разные увеличения одной области. Разметка дефектов не изменяет вид ранее созданных объектов при переключении типа.</p><p>Доступны оригинальные эталоны ГОСТ 9.407-2015 и ручной сеточный подсчёт клеток размером 5 или 10 мм по приложению А.2. База не перерабатывалась.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
renderList();renderSide();renderCanvas();
