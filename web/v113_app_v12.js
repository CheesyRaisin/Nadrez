'use strict';
/* v0.12: one consistent workflow; compact panels, contextual controls, clear defect semantics. */
const v12SectionState=new Map();
let v12Busy=false;
function v12StartBusy(){
 const btn=$('openProject');if(!btn||v12Busy)return;
 v12Busy=true;btn.disabled=true;btn.classList.add('v12Busy');btn.dataset.oldText=btn.textContent;// v107 keeps the original label while the file is opening.
 const msg=document.getElementById('v12Loading');if(msg)msg.hidden=true;btn.setAttribute('aria-busy','true');
}
function v12EndBusy(){let btn=$('openProject');if(btn){btn.disabled=false;btn.removeAttribute('aria-busy');btn.classList.remove('v12Busy');btn.textContent=btn.dataset.oldText||'Открыть проект';}
 let msg=document.getElementById('v12Loading');if(msg)msg.hidden=true;v12Busy=false;}
const v12BeforeOpen=openProjectBytes;
openProjectBytes=async function(file,handle=null){v12StartBusy();try{return await v12BeforeOpen(file,handle)}finally{v12EndBusy()}};
let v12Overlay=document.createElement('div');v12Overlay.id='v12Loading';v12Overlay.hidden=true;v12Overlay.setAttribute('role','status');document.body.append(v12Overlay);
// A persistent single defect type selector. Choosing a type changes the selected item and the tool's next creation type.
const v12BeforeSide=renderSide;
renderSide=function(){v12BeforeSide();v12DecorateSide();};
function v12CompactControls(){
 let side=$('sideContents');if(!side)return;
 side.querySelectorAll('.v11SideTools button').forEach(b=>{b.classList.toggle('v12ToolSelected',b.dataset.v11Tool===tool)});
 const inset=side.querySelector('#insetMm');if(inset)inset.classList.add('v12ShortInput');
 const mm=side.querySelector('#scaleMM');if(mm)mm.classList.add('v12ShortInput');
 const crop=side.querySelector('#applyCrop');if(crop)crop.classList.add('v12PrimaryAction');
 side.querySelectorAll('.v11Perspective').forEach(b=>b.title='Исправить перспективу по контуру');
}
function v12OrientationTop(){
 const header=$('imagePanel')?.querySelector('.centerHead');if(!header)return;
 header.querySelectorAll('.v12Orientation').forEach(x=>x.remove());
 const side=$('sideContents'),orient=[...side.querySelectorAll(':scope > .sideGroup')].find(g=>g.querySelector('h3')?.textContent.includes('Ориентация снимка'));
 if(!orient||moduleName!=='prep')return;
 const el=document.createElement('div');el.className='v12Orientation';el.title='Ориентация снимка';
 const slider=orient.querySelector('#angleSlider'),label=orient.querySelector('#angleValue');
 const flipH=orient.querySelector('#flipHorizontal'),flipV=orient.querySelector('#flipVertical');
 if(slider){el.insertAdjacentHTML('beforeend','<span class="v12RotateIcon" title="Поворот">⟳</span>');el.append(slider)}
 if(label)el.append(label);if(flipH)el.append(flipH);if(flipV)el.append(flipV);
 const persp=orient.querySelector('.v11Perspective');if(persp){persp.classList.add('v12Perspective');el.append(persp)}
 const hist=header.querySelector('.v11History'),help=header.querySelector('button.help');
 if(hist)header.insertBefore(el,hist);else if(help)header.insertBefore(el,help);else header.append(el);
 orient.remove();
}
function v12Fold(section,title,openDefault=false){
 const h3=section?.querySelector('h3');if(!h3||h3.classList.contains('v11FoldHeader'))return;
 const key='v12:'+title;if(!v12SectionState.has(key))v12SectionState.set(key,openDefault);
 const body=document.createElement('div');body.className='v11FoldBody';while(h3.nextSibling)body.append(h3.nextSibling);section.append(body);
 h3.classList.add('v11FoldHeader');const toggle=document.createElement('button');toggle.type='button';toggle.className='v11FoldToggle';toggle.title='Свернуть или раскрыть';h3.prepend(toggle);
 function repaint(){let open=v12SectionState.get(key);toggle.textContent=open?'▾':'▸';body.hidden=!open;}
 h3.onclick=e=>{if(e.target.closest('.help'))return;v12SectionState.set(key,!v12SectionState.get(key));repaint()};repaint();
}
function v12DefectControls(){
 const side=$('sideContents');if(!side)return;
 const section=[...side.querySelectorAll(':scope > .sideGroup')].find(e=>e.querySelector('h3')?.textContent.includes('Отдельные дефекты и группы'));
 if(!section)return;
 const type=section.querySelector('#v11DefectType');if(type){type.closest('label')?.querySelector('select')?.setAttribute('aria-label','Тип дефекта');const l=type.closest('label');if(l)l.firstChild.textContent='Тип дефекта';}
 const add=section.querySelector('#v11AddType');if(add)add.textContent='Новый тип';
 if(add&&!section.querySelector('#v12GlobalDefect')){
   const btn=document.createElement('button');btn.type='button';btn.className='small';btn.id='v12GlobalDefect';btn.textContent='Общий дефект';btn.title='Зафиксировать изменение цвета, меление или другой дефект без геометрической разметки';add.after(btn);
   btn.onclick=()=>{let p=selected();if(!p)return;pushHistoryFor(p);let d={id:uid('def'),type:v11DefectType,name:'',general:true,points:[],count:null,sizeMm:null,useBoundaryAsDefect:false,parentId:null,macroIds:[]};p.defects.push(d);selectedDefect=d.id;sync();toast('Дефект добавлен без привязки к области');};
 }
 const ed=section.querySelector('#defectEditor');
 if(ed){ed.hidden=!selectedDefect||!ed.children.length;let name=ed.querySelector('#defName');if(name){name.placeholder='';}const size=ed.querySelector('#defSize');if(size)size.placeholder='';const duplicate=ed.querySelector('#defType')?.closest('label');if(duplicate)duplicate.remove();
 const d=selected()?.defects.find(x=>x.id===selectedDefect);if(d?.general){let line=document.createElement('div');line.className='v12GeneralMark';line.textContent='Общий дефект: без пространственной разметки';ed.prepend(line);}
 }
 if(!section.querySelector('.v11FoldHeader'))v12Fold(section,'Отдельные дефекты и группы',true);
}
function v12MacroOpacity(){
 const side=$('sideContents'),p=selected();if(!side||moduleName!=='analysis'||!p||p.type!=='overview'||!p.sampleId)return;
 if(!project.photos.some(m=>m.sampleId===p.sampleId&&m.type==='macro'))return;
 let s=document.createElement('section');s.className='sideGroup v12OpacityGroup';s.innerHTML=`<h3>Отметки макро <button class="help miniHelp" data-prep-help="macromarks" title="Отметки макро">?</button></h3><label class="v12OpacityLabel">Прозрачность <span>${project.settings?.macroOpacity??100}%</span><input type="range" min="10" max="100" value="${project.settings?.macroOpacity??100}" step="5"></label>`;
 side.append(s);
 const related=project.photos.filter(m=>m.sampleId===p.sampleId&&m.type==='macro'&&macroLinksFor(m,p.id).length>0);
 const colors=document.createElement('div');colors.className='v12MacroColors';
 for(let m of related){let b=document.createElement('button');b.type='button';b.className='small';b.title='Изменить цвет отметок';b.innerHTML=`<span class="v12MiniSwatch" style="background:${safePhotoColor(m)}"></span>${h(m.label||displayPhotoName(m,sampleOf(m)))}`;b.onclick=e=>{let r=b.getBoundingClientRect();openPhotoColorEditor([m.id],b)};colors.append(b)}
 if(related.length)s.querySelector('.v12OpacityLabel').after(colors);
 v12Fold(s,'Отметки макро',false);
 s.querySelector('input').oninput=e=>{project.settings=project.settings||{};project.settings.macroOpacity=Number(e.target.value);s.querySelector('span').textContent=e.target.value+'%';renderCanvas()};
}
function v12DecorateSide(){
 if(moduleName!=='prep')$('imagePanel')?.querySelectorAll('.v12Orientation').forEach(el=>el.remove());
 v12CompactControls();
 let side=$('sideContents');if(!side)return;
 if(moduleName==='prep'&&prepSubmode==='process'){
   v12OrientationTop();
   for(let section of side.querySelectorAll(':scope > .sideGroup')){
     let title=section.querySelector('h3')?.textContent||'';
     if(/Макроснимки этого образца|Сведения о снимке|Связь с обзорным снимком/.test(title))v12Fold(section,title,false);
   }
 }
 if(moduleName==='analysis'){
   v12DefectControls();v12MacroOpacity();
   for(let section of side.querySelectorAll(':scope > .sideGroup')){
     let title=section.querySelector('h3')?.textContent||'';
     if(/Макроснимки этого образца|Разметка макроснимков/.test(title))v12Fold(section,title,false);
   }
 }
}
// Selection changes the only defect type selector as well, and the selection persists for new annotations.
document.addEventListener('click',e=>{let row=e.target.closest('#sideContents [data-defect]');if(!row)return;let d=selected()?.defects?.find(x=>x.id===row.dataset.defect);if(d)v11DefectType=d.type;},true);
document.addEventListener('change',e=>{if(e.target.id!=='v11DefectType'||moduleName!=='analysis'||e.target.value==='__add_defect__')return;let d=selected()?.defects?.find(x=>x.id===selectedDefect);if(d&&d.type!==e.target.value){pushHistory();d.type=e.target.value;v11DefectType=d.type;requestAnimationFrame(renderSide)}},true);
// Grouping: the top-right drop target does not displace samples or require diagonal dragging.
const v12BeforeArrange=renderArrangement;
renderArrangement=function(){v12BeforeArrange();v12DecorateArrangement()};
function v12ChosenSamples(){return project.samples.filter(s=>{let ids=project.photos.filter(p=>p.sampleId===s.id).map(p=>p.id);return ids.length>0&&ids.every(id=>librarySelection.has(id))});}
function v12DeleteSamples(){let chosen=v12ChosenSamples();if(!chosen.length)return toast('Выделите фотографии образцов, которые нужно удалить');ask('Удалить '+chosen.length+' образцов? Их фотографии останутся в фототеке.',()=>{pushStructure();let set=new Set(chosen.map(s=>s.id));for(let p of project.photos)if(set.has(p.sampleId)){p.sampleId=null;p.type='overview';p.link={kind:'none'};p.links=[];}project.samples=project.samples.filter(s=>!set.has(s.id));librarySelection.clear();arrangementExpanded.clear();sync()})}
function v12DecorateArrangement(){const root=$('arrangeView');if(!root||root.hidden)return;
 let box=root.querySelector('.batchActions');if(box&&!box.querySelector('#v12DeleteSamples')){let b=document.createElement('button');b.id='v12DeleteSamples';b.className='small danger';b.textContent='Удалить образцы';b.onclick=v12DeleteSamples;box.append(b)}
 let b=root.querySelector('#v12DeleteSamples');if(b){let count=v12ChosenSamples().length;b.hidden=!count;b.textContent=count?'Удалить образцы ('+count+')':'Удалить образцы'}
 for(let chk of root.querySelectorAll('.batchSampleCheck')){let ps=project.photos.filter(p=>p.sampleId===chk.dataset.checkSample);chk.hidden=!ps.length;chk.disabled=!ps.length}
 const create=root.querySelector('#batchCreateDrop');if(create){create.querySelector('strong').textContent='Новый образец';let title=root.querySelector('.batchSamples .batchTitleRow'),rect=title?.getBoundingClientRect();if(rect){create.style.setProperty('--v12-drop-top',rect.top+'px');create.style.setProperty('--v12-drop-left',rect.left+'px');create.style.setProperty('--v12-drop-width',rect.width+'px')}}
}
const v12BeforeSelectionUI=selectionUI;
selectionUI=function(){v12BeforeSelectionUI();let root=$('arrangeView');if(root&&!root.hidden){let b=root.querySelector('#v12DeleteSamples');if(b){let count=v12ChosenSamples().length;b.hidden=!count;b.textContent='Удалить образцы ('+count+')'}}};
// Compact macro desk: number means stable macro index, not number of overviews; controls share one header.
const v12BeforeMacroDesk=renderMacroDesk;
renderMacroDesk=function(){v12BeforeMacroDesk();const root=$('macroDesk');if(!root||root.hidden)return;
 const head=root.querySelector('.deskTop'),bar=root.querySelector('.deskActionBar');
 if(head&&bar){const group=document.createElement('div');group.className='v12DeskZoom';for(let id of ['deskZoomOut','deskZoomText','deskZoomIn']){const el=bar.querySelector('#'+id);if(el)group.append(el)}let controls=head.querySelector('.row');if(controls){const help=controls.querySelector('.help');if(help)help.remove();controls.prepend(group);const h=help||document.createElement('button');h.className='help miniHelp';h.dataset.prepHelp='macrodesk';h.textContent='?';controls.append(h)}bar.remove();}
 const macros=project.photos.filter(p=>p.sampleId===deskSampleId&&p.type==='macro');
 root.querySelectorAll('[data-desk-macro]').forEach(el=>{let p=photoById(el.dataset.deskMacro),badge=el.querySelector('.deskLinkBadge');if(badge&&p){let n=macros.indexOf(p)+1;badge.textContent=n>0?String(n):'';badge.title=`Макро №${n}; привязок: ${macroLinksForOverviewSample(p).length}`}});
 const prev=root.querySelector('#deskMacroPreview');if(prev)prev.classList.add('v12FloatingPreview');
 const undo=root.querySelector('#deskUndo'),redo=root.querySelector('#deskRedo');if(undo)undo.disabled=!undoStack.length;if(redo)redo.disabled=!redoStack.length;
};
// Repeated drag marks from the same macro are intentional, without reselecting that photograph.
// The underlying links[] supports multiple positions and retains old links on the same overview.
// Annotation zoom preview is fixed to the viewport and never clipped by the image container.
const v12BeforeCanvas=renderCanvas;
renderCanvas=function(){v12BeforeCanvas();};
// Remove captions that are meaningful only as UI implementation notes.

$('imagePanel')?.querySelector('.centerHead .help')?.setAttribute('title','Справка по фотографии');
// Coordinate layout and tools are refreshed after mode changes.
const v12BeforeSetMode=setMode;
setMode=function(m){v12BeforeSetMode(m);document.body.dataset.stage=m;const help=$('imagePanel')?.querySelector('.centerHead .help');if(help)help.parentElement.append(help);if(m==='prep'||m==='analysis')updateUndo();};
window.APP_DEBUG_V12={chosenSamples:v12ChosenSamples,selectedDefectType:()=>v11DefectType,markCount:(id,ov)=>macroLinksFor(photoById(id),ov).length};
renderSide();
