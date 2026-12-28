'use strict';
/* v41: streamlined help, macro navigation, export ZIP, Bank thumbnails, UI polish.
   Preserve .ccproj v1 schema and the existing underlying drawing operations. */

// 1. Help is contextual: no generic "Preparation" explainer or correction
// hint that advertises a function available in another part of the UI.
const v41PrepSideHelp=document.querySelector('.panel.side .panelHead [data-help="side"]');
// Prep heading help is hidden contextually by CSS only, so other modules retain help.
const v41CorrectionHelp=document.querySelectorAll('[data-prep-help="appearance"]');
v41CorrectionHelp.forEach(x=>x.remove());
prepHelpV06.photos=prepHelpV06.photos.replace('<b>Перетаскивание</b><span>Переместить фотографии или создать образец</span>', '<b>Перетаскивание</b><span>Переместить выбранные фотографии в существующий образец или изменить порядок снимков</span>');
prepHelpV06.macromarks=prepHelpV06.macromarks.replaceAll(' (только здесь)','').replaceAll('только здесь','');

function v41CleanSidebar(){
  if(moduleName!=='prep')return;
  document.querySelectorAll('#sideContents [data-prep-help="appearance"], #sideContents [data-help="side"]').forEach(n=>n.remove());
  const side=document.getElementById('sideContents');if(!side)return;
  side.querySelectorAll('p.minor').forEach(p=>{
    const t=p.textContent||'';
    if(/X и Y\s*[-–:]|ширина и высота рамки обрезки|Shift:\s*квадрат при создании|Enter\s*[-–]\s*обрезать/i.test(t))p.remove();
  });
  side.querySelectorAll('.v11WordBlock h3 .help, .appearanceBlock h3 .help').forEach(b=>b.remove());
}
const v41PreviousRenderSide=renderSide;
renderSide=function(...args){const result=v41PreviousRenderSide(...args);v41CleanSidebar();v41BackToOverview();v41ToolLayout();return result;};

// 2. Macro naming. Colour is the unique persistent marker, not the number badge.
// Display by sequence, or use the original file name, at the user's choice.
function v41MacroLabel(p){
 if(!p)return '';
 if(project.settings?.v41MacroNames==='filename')return p.label||p.originalName||p.name;
 const list=project.photos.filter(q=>q.sampleId===p.sampleId&&q.type==='macro');
 return 'Макро '+Math.max(1,list.findIndex(q=>q.id===p.id)+1);
}
const v41PreviousDeskLabel=deskLabel;
deskLabel=function(p){return p?.type==='macro'?v41MacroLabel(p):v41PreviousDeskLabel(p)};
const v41PreviousDeskRender=renderMacroDesk;
renderMacroDesk=function(...args){
 const result=v41PreviousDeskRender(...args);
 if(moduleName!=='prep'||prepSubmode!=='macrodesk')return result;
 const desk=document.getElementById('macroDesk');if(!desk)return result;
 desk.querySelector('#deskReturn')?.remove();
 desk.querySelector('[data-prep-help="macrooverview"]')?.remove();
 const title=desk.querySelector('.deskMacros .deskPartTitle');
 if(title){
   const name=title.querySelector('span');if(name){const count=name.querySelector('small')?.textContent||'';name.innerHTML='Макрофотографии <small>'+count+'</small>';}
   const switcher=document.createElement('label');switcher.className='v41MacroNameChoice';
   switcher.innerHTML='<input type="checkbox" id="v41NamesByFile" '+(project.settings?.v41MacroNames==='filename'?'checked':'')+'> Названия файлов';
   title.after(switcher);
   switcher.querySelector('input').onchange=e=>{project.settings=project.settings||{};project.settings.v41MacroNames=e.target.checked?'filename':'sequence';renderMacroDesk();};
 }
 desk.querySelectorAll('.v16DeskMacroIndex').forEach(b=>{b.textContent='';b.title='Цвет макрофотографии';b.setAttribute('aria-label','Цвет макрофотографии');});
 desk.querySelectorAll('.deskMacroTile[data-desk-macro]').forEach(t=>{
   const p=photoById(t.dataset.deskMacro);if(!p||p.type!=='macro')return;
   const label=t.querySelector('.deskMacroName,.deskPhotoName,.deskTitle,.deskPhotoLabel');
   if(label)label.textContent=deskLabel(p);
 });
 return result;
};

// 3. Correct return path from macro analysis to the overview to which it is linked.
function v41RelatedOverview(m){
 if(!m||m.type!=='macro')return null;
 const ovs=project.photos.filter(p=>p.sampleId===m.sampleId&&p.type==='overview');
 const valid=(m.links||[]).map(l=>l.overviewId).filter(Boolean);
 if(m.link?.overviewId)valid.unshift(m.link.overviewId);
 const first=valid.map(id=>ovs.find(p=>p.id===id)).find(Boolean);
 return first||null;
}
function v41OpenLinkedOverview(m){const ov=v41RelatedOverview(m);if(!ov)return toast('Для макрофотографии нет обзорного снимка');
 if(typeof v31PopupCloseInternal==='function'&&v31PopupLocked)v31PopupCloseInternal();
 if(moduleName!=='analysis')setMode('analysis');
 current=ov.id;librarySelection.clear();librarySelection.add(ov.id);selectedDefect=null;resetView();sync();
}
function v41BackToOverview(){document.querySelectorAll('.v41BackOverview').forEach(b=>b.remove());}
// Use the same names in the overview's macro menu as on the diagram.
v30MacroQuickMenu=function(id,x,y){
 const ov=photoById(id);if(!ov)return;
 const members=project.photos.filter(p=>p.type==='macro'&&p.sampleId===ov.sampleId);
 if(!members.length)return toast('В этом образце нет макрофотографий');
 contextMenu(x,y,members.map(p=>[v41MacroLabel(p)+' - редактировать',()=>v30OpenForAnalysis(p.id)]));
};
const v41PreviousOverviewStrip=v29OverviewStrip;
v29OverviewStrip=function(...args){const result=v41PreviousOverviewStrip(...args);
 const head=document.querySelector('#v29OverviewStrip .v29StripTitle');
 const macro=head?.querySelector('.v30MacroQuick');
 if(macro){const count=head.querySelector('span');if(count)head.insertBefore(macro,count);else head.prepend(macro);}
 v41BackToOverview();return result;};
const v41PreviousList=renderList;
renderList=function(...args){const result=v41PreviousList(...args);v41BackToOverview();return result;};
// The pinned macro image editor also receives an explicit route to its overview.
const v41PopupBuild=v31PopupBuild;
v31PopupBuild=function(...args){const result=v41PopupBuild(...args);const p=photoById(args[0]);const ov=v41RelatedOverview(p);
 if(ov){const head=document.querySelector('#macroPreview .v31PopupHead');if(head){const b=document.createElement('button');b.type='button';b.className='v41PopupOverview';b.textContent='К обзору';b.title='Закрыть макро и открыть связанный обзор';
 b.onpointerdown=e=>{e.stopPropagation();e.stopImmediatePropagation()};b.onclick=e=>{e.preventDefault();e.stopPropagation();v41OpenLinkedOverview(p)};
 head.querySelector('.v31PopupClose')?.before(b);}}
 return result;};

// 4. Both major modes have functional tools. The editing mode distinguishes
// moving a region and manipulating its geometry.
let v41EditingAction='move';

function v41ToolLayout(){
 if(moduleName!=='analysis')return;
 const root=document.getElementById('sideContents');if(!root)return;
 const edit=root.querySelector('.v28EditBar');if(edit){edit.classList.add('v41GlobalModes');
   edit.querySelectorAll('button').forEach(b=>b.title=b.dataset.v28Edit==='edit'?'Перемещение и изменение созданных отметок':'Создание новых отметок');
 }
 root.querySelectorAll('.v41EditCapabilities').forEach(x=>x.remove());
 // Compact tool groups, independent of their number of controls.
 root.querySelectorAll('.v11SideTools').forEach(group=>group.classList.add('v41ToolPair'));
}

// Keep geometry editing tied to the selected operation. The shared v17
// editor handles both interactions; window capture filters the other one.

// 5. ZIP export: same image-size principle as Adhesion v113, separate JPEG
// compression quality. Photo labels are editable through the original fields.
let v41ExportBusy=false;
function v41PhotoIds(){const chosen=[...librarySelection].filter(id=>photoById(id));
 return chosen.length?chosen:project.photos.map(p=>p.id);
}
function v41SafeName(s){return String(s??'').replace(/[<>:"\\/|?*\x00-\x1f]/g,'_').replace(/[. ]+$/g,'').trim().slice(0,105)||'Без обозначения'}
function v41OpenExport(){
 if(!project.photos.length)return toast('Сначала загрузите фотографии');
 let dlg=document.getElementById('v41ExportDialog');if(dlg)dlg.remove();
 dlg=document.createElement('div');dlg.id='v41ExportDialog';dlg.className='v41ExportOverlay';
 const chosen=v41PhotoIds(),isPartial=chosen.length<project.photos.length;
 dlg.innerHTML=`<div class="v41ExportPanel" role="dialog" aria-modal="true" aria-label="Сохранение фотографий"><h3>Выгрузка фотографий ZIP</h3>
 <p>В архив включаются ${isPartial?'выбранные фотографии ('+chosen.length+')':'все фотографии проекта ('+chosen.length+')'}.</p>
 <label>Размер фотографий <span id="v41SizeText">100%</span><input id="v41Size" type="range" min="25" max="100" step="5" value="100"></label>
 <label>Качество JPEG <span id="v41QualityText">90%</span><input id="v41Quality" type="range" min="60" max="100" step="5" value="90"></label>
 <p class="v41ExportNote">Имена: обозначение образца - вид и номер снимка; при наличии индивидуальной подписи используется она. Обозначения редактируются в карточках фотографий.</p>
 <div class="v41ExportActions"><button id="v41ExportCancel">Отмена</button><button id="v41ExportRun" class="primary">Скачать архив</button></div></div>`;
 document.body.append(dlg);
 dlg.querySelector('#v41ExportCancel').onclick=()=>dlg.remove();dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.remove()});
 dlg.querySelector('#v41Size').oninput=e=>dlg.querySelector('#v41SizeText').textContent=e.target.value+'%';
 dlg.querySelector('#v41Quality').oninput=e=>dlg.querySelector('#v41QualityText').textContent=e.target.value+'%';
 dlg.querySelector('#v41ExportRun').onclick=async()=>{
   if(v41ExportBusy)return;v41ExportBusy=true;const run=dlg.querySelector('#v41ExportRun');run.disabled=true;run.textContent='Формирование архива...';
   try{await v41CreateArchive(chosen,+dlg.querySelector('#v41Size').value,+dlg.querySelector('#v41Quality').value/100);dlg.remove();}
   catch(err){toast('Ошибка выгрузки: '+(err?.message||String(err)));run.disabled=false;run.textContent='Повторить';}
   finally{v41ExportBusy=false;}
 };
}
async function v41RasterToJPEG(p,size,quality){
 const original=new Image();original.src=p.data;
 await new Promise((resolve,reject)=>{if(original.complete&&original.naturalWidth)resolve();else{original.onload=resolve;original.onerror=()=>reject(new Error('Не удалось прочитать '+p.name));}});
 const ratio=Math.min(1,Math.max(.25,size/100));const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(original.naturalWidth*ratio));cv.height=Math.max(1,Math.round(original.naturalHeight*ratio));
 const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);
 cx.filter=typeof appearanceCssFilter==='function'?appearanceCssFilter(p):'none';cx.drawImage(original,0,0,cv.width,cv.height);cx.filter='none';
 return cv.toDataURL('image/jpeg',quality);
}
async function v41CreateArchive(ids,size,quality,progress=()=>{}){
 const list=ids.map(photoById).filter(Boolean), files=[],used=new Map();
 for(const p of list){
  const sample=project.samples.find(s=>s.id===p.sampleId);
  const sampleName=v41SafeName(sample?.name||'Без образца');
  const i=project.photos.filter(q=>q.sampleId===p.sampleId&&q.type===p.type).findIndex(q=>q.id===p.id)+1;
  const short=p.type==='macro'?'Макро':'Обзор';
  const suffix=v41SafeName(p.label||`${short} ${i}`);
  let base=`${sampleName} - ${suffix}`,key=base.toLocaleLowerCase('ru');const n=(used.get(key)||0)+1;used.set(key,n);
  if(n>1)base+=` (${n})`;
  files.push({name:base+'.jpg',data:await v41RasterToJPEG(p,size,quality)});progress(files.length,list.length);
 }
 const resp=await fetch('/api/photos/export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({files})});
 if(!resp.ok)throw new Error((await resp.text()).slice(0,250));
 const blob=await resp.blob();const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=v41SafeName(project.name||'Фотографии')+'_фотографии.zip';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
// All photo-export entry points now open the same one-archive dialog.
downloadSelectedPhoto=function(){v41OpenExport();};
const v41PrevContextMenu=contextMenu;
contextMenu=function(x,y,items,anchor=null){return v41PrevContextMenu(x,y,items?.map(item=>item&&Array.isArray(item)&&/^(?:Выгрузить|Скачать) (?:фотографию|фото|выбранные)/i.test(item[0])?['Выгрузить ZIP',v41OpenExport]:item),anchor);};
const v41PhotoExportButton=document.getElementById('exportPhoto');
if(v41PhotoExportButton){v41PhotoExportButton.textContent='Выгрузить ZIP';v41PhotoExportButton.title='Сохранить фотографии одним архивом ZIP';v41PhotoExportButton.onclick=v41OpenExport;v41PhotoExportButton.disabled=project.photos.length===0;}
const v41PrevRenderListForExport=renderList;
renderList=function(...args){const result=v41PrevRenderListForExport(...args);const btn=document.getElementById('exportPhoto');if(btn){btn.disabled=project.photos.length===0;btn.textContent='Выгрузить ZIP';btn.onclick=v41OpenExport;}return result;};
// In native menus and galleries the old photo download command becomes ZIP.
const v41OriginalPhotoContext=photoContextItems;
photoContextItems=function(...args){return v41OriginalPhotoContext(...args).map(item=>item&&Array.isArray(item)&&/Выгрузить|Скачать/.test(item[0])?["Выгрузить ZIP",v41OpenExport]:item);};

// 6. Bank performance: defer bitmap-dependent mask calculations on row creation.
// Selected image is computed immediately; others are evaluated incrementally
// so navigation does not stall before the view has appeared.
const v41RealMask=sampleCountMask;
const v41MaskMemo=new WeakMap();let v41BankFast=false,v41BankSequence=0;
function v41MaskSignature(p){return JSON.stringify([p.data?.length,p.w,p.h,p.surface,p.cal,p.defects,p.exclusions,p.brightness]);}
sampleCountMask=function(p){if(!p)return null;if(!v41BankFast||p?.id===current)return v41RealMask(p);
 const cached=v41MaskMemo.get(p);return cached?.signature===v41MaskSignature(p)?cached.value:null;};
const v41OriginalBank=renderBank;
renderBank=function(...args){v41BankFast=true;let result;
 try{result=v41OriginalBank(...args);}finally{v41BankFast=false;}
 const token=++v41BankSequence;
 const waiting=project.photos.filter(p=>p.id!==current&&p.data&&v41MaskMemo.get(p)?.signature!==v41MaskSignature(p));
 function pump(){if(moduleName!=='bank'||token!==v41BankSequence||!waiting.length)return;
   const p=waiting.shift();let value=null;try{value=v41RealMask(p);}catch{}
   v41MaskMemo.set(p,{signature:v41MaskSignature(p),value});
   const tr=[...document.querySelectorAll('#resultRows tr[data-row]')].find(row=>row.dataset.row===p.id);
   const cell=tr?.children[6];if(cell&&value)cell.textContent=nfmt(value.defPct,2);
   if(waiting.length)setTimeout(pump,0);
 }
 if(waiting.length)setTimeout(pump,0);
 return result;
};

// Regression hooks for deterministic browser tests.
window.APP_DEBUG_V41={version:'v41',macroLabel:v41MacroLabel,related:v41RelatedOverview,exportIds:v41PhotoIds,
 bankThumbs:()=>document.querySelectorAll('#bankTreeItems img[data-thumb-photo]').length};
const v41About=document.getElementById('aboutBtn');if(v41About){v41About.textContent='О программе · v41';v41About.title='Рабочая версия v41';
 v41About.onclick=e=>{e.stopPropagation();document.getElementById('helpBody').innerHTML='<h3>Анализ внешнего вида ЛКП · v41</h3><p>Навигация между макро и обзорными фотографиями, экспорт ZIP, оптимизация просмотра базы и доработка элементов интерфейса. Формат проекта .ccproj сохранён.</p>';positionPopup(document.getElementById('helpPanel'),v41About);};}
document.title='Анализ внешнего вида ЛКП · v41';
