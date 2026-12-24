'use strict';
/* v30: navigation/grouping fixes, a compact analysis workspace, and one
   photo-native editor for both Overview and Macro. All new sample preferences
   are JSON-compatible optional properties; old .ccproj files still load. */

// GROUPING: bulk assignment, no drag needed. All operations use assignBatch,
// so links and history follow the same safeguards as normal DnD.
function v30SelectedPhotos(clicked){
 const ids=clicked&&librarySelection.has(clicked)?[...librarySelection]:clicked?[clicked]:[...librarySelection];
 return [...new Set(ids)].filter(id=>!!photoById(id));
}
function v30AddToSampleMenu(ids,x,y){
 if(!ids.length){toast('Выделите фотографии');return;}
 const entries=project.samples.map(s=>[s.name+' ('+project.photos.filter(p=>p.sampleId===s.id).length+')',()=>assignBatch(ids,s.id)]);
 entries.push(null,['Создать новый образец',()=>assignBatch(ids,null,true)],['Создать серию образцов…',v30BulkSampleDialog]);
 contextMenu(x,y,entries);
}
function v30PhotoMenu(ids,x,y){
 contextMenu(x,y,[['Добавить в образец ▸',()=>v30AddToSampleMenu(ids,x,y)],
  ...(ids.some(id=>photoById(id)?.sampleId)?[['Убрать из образца',()=>assignBatch(ids,null)]]:[]),
  null,['Назначить обзор',()=>v29ChangePhotoKind(ids,'overview')],
  ['Назначить макро',()=>v29ChangePhotoKind(ids,'macro')]]);
}
// Leave original photo commands intact, but filter their 'remove from sample'
// action when the selection contains only unassigned photographs.
const v30PrevPhotoContext=photoContextItems;
photoContextItems=function(p,ids=[p.id],at=null){
 const list=v30PrevPhotoContext(p,ids,at),valid=v30SelectedPhotos(p.id);
 const clean=list.filter(row=>row===null||!/^Убрать из образца/.test(row[0])||valid.some(id=>photoById(id)?.sampleId));
 const ix=clean.findIndex(x=>x===null);
 clean.splice(ix<0?0:ix,0,['Добавить в образец ▸',()=>v30AddToSampleMenu(valid,at?.x||innerWidth/2,at?.y||innerHeight/2)]);
 return clean;
};
function v30BulkSampleDialog(){
 let modal=$('v30BulkSamples');if(!modal){
  modal=document.createElement('dialog');modal.id='v30BulkSamples';modal.className='v30BulkSamples';document.body.append(modal);
  modal.innerHTML='<form method="dialog"><h3>Создать серию образцов</h3><label>Название <input name="prefix" value="Образец" maxlength="100" required></label><div class="v30BatchFields"><label>Начальный номер <input name="start" type="number" value="1" min="0" max="999999"></label><label>Количество <input name="count" type="number" value="10" min="1" max="200"></label><label>Шаг <input name="step" type="number" value="1" min="1" max="1000"></label></div><small class="v30BulkPreview"></small><div class="v30BulkActions"><button type="button" data-v30-cancel>Отмена</button><button type="submit" class="primary" value="create">Создать</button></div></form>';
  const form=modal.querySelector('form');const update=()=>{const d=new FormData(form),prefix=String(d.get('prefix')||'Образец').trim(),start=Number(d.get('start')||1),n=Math.max(1,Number(d.get('count')||1)),step=Math.max(1,Number(d.get('step')||1));modal.querySelector('.v30BulkPreview').textContent=`Будут созданы: ${prefix} ${start}, ${prefix} ${start+step}${n>2?' … '+prefix+' '+(start+(n-1)*step):''}`};
  form.addEventListener('input',update);modal.querySelector('[data-v30-cancel]').onclick=()=>modal.close();
  form.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(form),prefix=String(d.get('prefix')||'').trim(),start=Number(d.get('start')),n=Number(d.get('count')),step=Number(d.get('step'));
   if(!prefix||!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(n)||n<1||n>200||!Number.isSafeInteger(step)||step<1||step>1000){toast('Проверьте название, количество и шаг');return;}
   const names=Array.from({length:n},(_,i)=>prefix+' '+(start+i*step));const existing=new Set(project.samples.map(s=>s.name));if(names.some(name=>existing.has(name))){toast('Некоторые названия уже существуют');return;}
   pushStructure();names.forEach(name=>project.samples.push({id:uid('s'),name}));modal.close();sync();if(moduleName==='prep'){prepSubmode='arrange';submodeUI()}toast('Создано образцов: '+n);
  });
  update();
 }
 modal.showModal();modal.querySelector('input[name="prefix"]')?.select();
}
const v30PrevArrangement=renderArrangement;
renderArrangement=function(){v30PrevArrangement();const root=$('arrangeView');if(!root)return;
 const toolbar=root.querySelector('.batchHeader .row,.batchTop .row,.batchHeader .batchActions,.batchTop .batchActions');
 // Independent floating controls on the grouping header survive every render.
 const head=root.querySelector('.batchHeader,.batchTop,.batchControls')||root.querySelector('.batchLayout')?.previousElementSibling;
 const target=toolbar||head;if(target&&!target.querySelector('#v30BulkCreate')){
  const btn=document.createElement('button');btn.id='v30BulkCreate';btn.type='button';btn.className='small';btn.textContent='Серия образцов';btn.onclick=v30BulkSampleDialog;target.append(btn);
 }
 if(target&&!target.querySelector('#v30AssignPhotos')){
  const btn=document.createElement('button');btn.id='v30AssignPhotos';btn.type='button';btn.className='small';btn.textContent='Добавить в образец ▸';btn.onclick=e=>{const r=e.currentTarget.getBoundingClientRect();v30AddToSampleMenu(v30SelectedPhotos(),r.left,r.bottom)};target.append(btn);
 }
};
// Bulk actions from RMB on selected photos use the existing shared context menu.
// Keep the earlier photo context handler responsible for coordinates and selection.

// NAVIGATION: v29 accidentally removed OVERVIEW sections from the sample tree.
// Restore the complete pre-v29 list and keep the upper overview strip as a
// quick switcher, not a replacement for the project tree.
const v30OverviewOpen=new Set();
function v30OverviewFold(){
 if(moduleName!=='analysis')return;
 const root=$('photoList');for(const group of root.querySelectorAll('.v19Sample')){
  const sec=group.querySelector('.v19OverviewSection');if(!sec)continue;
  const sid=group.dataset.sampleBox,count=sec.querySelectorAll('.photoCard[data-photo]').length;
  const heading=sec.querySelector(':scope > .v19LaneTitle');if(!heading)continue;
  if(count<=2){sec.classList.remove('v30FoldOverview');continue;}
  sec.classList.add('v30FoldOverview');const open=v30OverviewOpen.has(sid);sec.classList.toggle('v30FoldClosed',!open);
  heading.setAttribute('aria-expanded',String(open));heading.title='Нажмите для раскрытия или сворачивания обзорных фотографий';
  const small=heading.querySelector('small');if(small)small.textContent=count+' фото';
  if(!heading.querySelector('.v30FoldArrow')){const i=document.createElement('span');i.className='v30FoldArrow';heading.prepend(i)}
  heading.querySelector('.v30FoldArrow').textContent=open?'▾':'▸';
  heading.onclick=e=>{e.stopPropagation();e.preventDefault();v30OverviewOpen.has(sid)?v30OverviewOpen.delete(sid):v30OverviewOpen.add(sid);v30OverviewFold()};
 }
}
renderList=function(){v29OldList();v29OverviewStrip();
 if(moduleName==='analysis'){v30OverviewFold();const total=$('photoCount');if(total)total.textContent=project.photos.length+' фото';}
 v30ArrangeHeading();
};
// Remove redundant mini ellipses; RMB on every preview tile still opens the
// original v29 photo action menu (or use the shared menu via selected photo).
const v30PrevOverviewStrip=v29OverviewStrip;
v29OverviewStrip=function(){v30PrevOverviewStrip();$('v29OverviewStrip')?.querySelectorAll('.v29TileMore').forEach(x=>x.remove())};
const v30PrevDesk=renderMacroDesk;
renderMacroDesk=function(){v30PrevDesk();if(moduleName!=='prep'||prepSubmode!=='macrodesk')return;
 const root=$('macroDesk');root.querySelectorAll('.v29DeskOverviewMore').forEach(el=>el.remove());
 const header=root.querySelector('.deskMacros .deskPartTitle span');if(header){const n=root.querySelectorAll('[data-desk-macro]').length;header.innerHTML='Макрофотографии <small>'+n+'</small>';}
 // This pane is only for macro candidates; all overviews are already on top.
 root.querySelectorAll('.deskMacroTile[data-desk-macro]').forEach(tile=>{if(photoById(tile.dataset.deskMacro)?.type==='overview')tile.remove()});
};
function v30ArrangeHeading(){
 const heading=$('photoList')?.closest('.panel.left')?.querySelector('.panelHead .heading');if(!heading)return;
 // v14 has the complete existing Actions menu. Move it instead of creating
 // a competing ellipsis on a second line.
 const existing=$('v14ListActions');if(!existing)return;
 heading.querySelector('#v30TreeMore')?.remove();
 existing.classList.add('v30HeaderMore');heading.querySelector('.help')?.before(existing);
}

// ANALYSIS: use the SAME native photo canvas, defect tools, grid and measuring
// logic for Overview and Macro. A macro is selected in the ordinary list or
// by the explicit action in the overview-associated macro menu.
function v30OpenForAnalysis(id){
 const p=photoById(id);if(!p)return;
 if(moduleName!=='analysis')setMode('analysis');
 closeMacroPreview();current=p.id;selectedDefect=null;librarySelection.clear();librarySelection.add(p.id);resetView();sync();
}
// Automatic enlarged preview is suppressed while placing or editing defects;
// clicking a macro in its explicit menu opens the common editing workspace.
const v30RealMacroAt=macroAt;
macroAt=function(p,at){
 if(moduleName==='analysis'&&(v28Mode==='grid'||window.v28Editing||v27DrawTools.has(tool)))return null;
 return v30RealMacroAt(p,at);
};
const v30PreviousMacroHover=v28MacroHover;
v28MacroHover=function(e){if(moduleName==='analysis'&&(v28Mode==='grid'||window.v28Editing||v27DrawTools.has(tool))){v23HideNormalNow();return}v30PreviousMacroHover(e)};
function v30MacroQuickMenu(id,x,y){
 const ov=photoById(id);if(!ov)return;
 const members=project.photos.filter(p=>p.type==='macro'&&p.sampleId===ov.sampleId);
 if(!members.length){toast('В этом образце нет макрофотографий');return;}
 contextMenu(x,y,members.map((p,i)=>[`${p.label||'Макро №'+(i+1)} - редактировать`,()=>v30OpenForAnalysis(p.id)]));
}
// Context menu on linked macro annotations provides the only deliberate
// preview action in the drawing workflow. Clicking a target in the menu
// switches to the identical analysis tools on that macro photograph.
// SINGLE PRIMARY SOURCE per damage type and sample. Distinct photographs keep
// independent markup, but sample-wide results use only the chosen photo.
function v30PhotoTypes(p){const types=new Set();(p.defects||[]).forEach(d=>v28Types(d).forEach(t=>types.add(t)));
 for(const [t,marks] of Object.entries(p.v19Grid?.byType||{}))if(marks?.length)types.add(t);
 return types;
}
function v30SamplePhotos(p){return p.sampleId?project.photos.filter(x=>x.sampleId===p.sampleId):[p]}
function v30SourceFor(sample,type,photos){
 sample.v30PrimaryByType ||= {};
 const id=sample.v30PrimaryByType[type];if(id&&photos.some(p=>p.id===id&&v30PhotoTypes(p).has(type)))return photoById(id);
 return photos.find(p=>p.type==='overview'&&v30PhotoTypes(p).has(type))||photos.find(p=>v30PhotoTypes(p).has(type))||null;
}
function v30SourcesPanel(){
 if(moduleName!=='analysis')return;const currentPhoto=selected(),result=$('sideContents')?.querySelector('.v26Result');if(!currentPhoto||!result)return;
 const photos=v30SamplePhotos(currentPhoto),sample=project.samples.find(s=>s.id===currentPhoto.sampleId)||currentPhoto;
 const types=[...new Set(photos.flatMap(p=>[...v30PhotoTypes(p)]))];
 const common=types.filter(type=>photos.filter(p=>v30PhotoTypes(p).has(type)).length>1);
 if(!common.length)return;
 const box=document.createElement('div');box.className='v30SourcePanel';box.innerHTML='<strong>Основной источник оценки</strong><small>Если дефект размечен на нескольких снимках, в общий результат попадает только выбранный источник. Остальные разметки сохраняются.</small>';
 for(const type of common){const candidates=photos.filter(p=>v30PhotoTypes(p).has(type)),primary=v30SourceFor(sample,type,candidates);
  const label=document.createElement('label'),txt=document.createElement('span');txt.textContent=v13TypeName(type);
  const sel=document.createElement('select');sel.setAttribute('aria-label','Основной источник - '+v13TypeName(type));
  for(const p of candidates){const opt=document.createElement('option');opt.value=p.id;opt.textContent=(p.type==='macro'?'Макро: ':'Обзор: ')+(p.label||p.name);sel.append(opt)}
  sel.value=primary.id;sel.onchange=()=>{pushStructure();sample.v30PrimaryByType ||= {};sample.v30PrimaryByType[type]=sel.value;renderSide()};label.append(txt,sel);box.append(label);
 }
 const summary=document.createElement('details');summary.className='v30SampleSummary';summary.open=true;summary.innerHTML='<summary>Итоги по основным источникам</summary>';
 for(const type of types){const primary=v30SourceFor(sample,type,photos);if(!primary)continue;
  const marks=(primary.defects||[]).filter(d=>v28Types(d).includes(type)).length;
  const grid=v19GridValue(primary,type),has=Object.prototype.hasOwnProperty.call(primary.v19Grid?.byType||{},type);
  const {grade}=v26ComputedGrade(primary,type);
  const row=document.createElement('div');row.className='v30SourceResult';row.innerHTML='<span class="v26TypeDot" style="background:'+v13DefColor(type)+'"></span><span>'+h(v13TypeName(type))+'</span><span>'+ (has&&grid?.total?nfmt(grid.percent,2)+'%':'Площадь -')+'</span><b>'+marks+' отм. · '+h(v26NormLabel(type,grade))+'</b>';
  row.title='Основной источник: '+(primary.label||primary.name);summary.append(row);
 }
 box.append(summary);result.querySelector('.v26Results')?.before(box);
 const currentResults=result.querySelector('.v26Results');
 for(const score of currentResults?.querySelectorAll('.v26Score')||[]){
  const type=common.find(t=>score.querySelector('.v26ResultName')?.textContent===v13TypeName(t));
  if(!type)continue;
  const primary=v30SourceFor(sample,type,photos);if(primary?.id===currentPhoto.id)continue;
  score.classList.add('v30SupplementaryScore');
  const notice=document.createElement('div');notice.className='v30SupplementaryNotice';
  notice.textContent='Дополнительная разметка. Основной источник: '+(primary?.label||primary?.name||'');
  score.querySelector('summary')?.after(notice);
  const change=document.createElement('button');change.type='button';change.textContent='Перейти к основному источнику';
  change.onclick=()=>v30OpenForAnalysis(primary.id);notice.append(change);
 }

}

// Compact working toolbar: explanatory text goes behind an optional help
// section, technical grid counters into the Results panel.
function v30CompactAnalysis(){
 if(moduleName!=='analysis')return;const root=$('sideContents'),workflow=root?.querySelector('.v26Workflow');if(!workflow)return;
 const step=workflow.querySelector('.v26Step'),result=workflow.querySelector('.v26Result');if(!step||!result)return;
 const hintTexts=[];
 step.querySelectorAll('.v28Hint,.v22GridHint,.v20GridPanel > small,.v22IntegratedGrid small:not(.v20GridTotals)').forEach(el=>{
  if(!el.closest('select,option')&&el.textContent.trim()){hintTexts.push(el.textContent.trim());el.remove()}
 });
 const total=step.querySelector('.v20GridTotals');if(total){const wrap=document.createElement('div');wrap.className='v30GridResult';wrap.innerHTML='<b>Разметка сетки</b>';wrap.append(total);result.querySelector('.v26Results')?.before(wrap)}
 const help=document.createElement('details');help.className='v30ToolHelp';help.innerHTML='<summary>Подсказки по работе</summary>';
 const info=[...new Set([...hintTexts,'ЛКМ - добавить разметку; ПКМ - удалить. В режиме редактирования можно перемещать контуры и вершины.'])];
 info.forEach(t=>{const p=document.createElement('p');p.textContent=t;help.append(p)});
 step.append(help);
 // Keep only the instrument and the relevant settings expanded.
 step.querySelector('.v26Subheading')?.remove();
 v30SourcesPanel();
}
const v30OldRenderSide=renderSide;
renderSide=function(){v30OldRenderSide();v30CompactAnalysis()};
const v30OldGridTotal=v20UpdateGridTotal;
v20UpdateGridTotal=function(){v30OldGridTotal();const p=selected();if(!p)return;const stat=document.querySelector('.v30GridResult .v20GridTotals');if(stat){const g=v19GridValue(p,v11DefectType);stat.textContent=g?.total?'Размечено: '+g.n+' / '+g.total+' ('+nfmt(g.percent,2)+'%)':'Нет данных для расчёта сетки';}}

window.APP_DEBUG_V30={version:'v30',source:(sample,type)=>sample.v30PrimaryByType?.[type],overviewOpen:()=>[...v30OverviewOpen],bulk:v30BulkSampleDialog,open:v30OpenForAnalysis};
// Immediate upgrade without modifying existing project metadata.
renderList();renderSide();
