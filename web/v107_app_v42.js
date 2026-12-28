
'use strict';
/* v42: single-quality ZIP, top-level photo designation, contextual correction popup,
   accurate selection label, and stable Analysis photo hierarchy. */

// 1. Preserve full photo dimensions in the ZIP. Quality is the only export parameter.
function v42ExportDialog(){
 if(!project.photos.length)return toast('Сначала загрузите фотографии');
 document.getElementById('v41ExportDialog')?.remove();
 const chosen=v41PhotoIds();const part=chosen.length<project.photos.length;
 const dlg=document.createElement('div');dlg.id='v41ExportDialog';dlg.className='v41ExportOverlay';
 dlg.innerHTML=`<div class="v41ExportPanel" role="dialog" aria-modal="true" aria-label="Экспорт фотографий"><h3>Выгрузка фотографий ZIP</h3>
 <p>В архив попадут ${part?'выбранные':'все'} фотографии (${chosen.length}). Разрешение сохраняется без уменьшения.</p>
 <label>Качество JPEG <span id="v41QualityText">90%</span><input id="v41Quality" type="range" min="1" max="100" step="1" value="90"></label>
 <p class="v41ExportNote">Имена файлов: обозначение образца и подпись снимка. Подпись можно изменить в «Подготовке» без открытия контекстного меню.</p>
 <div class="v41ExportActions"><button type="button" id="v41ExportCancel">Отмена</button><button type="button" id="v41ExportRun" class="primary">Скачать архив</button></div></div>`;
 document.body.append(dlg);
 dlg.querySelector('#v41ExportCancel').onclick=()=>dlg.remove();
 dlg.onclick=e=>{if(e.target===dlg)dlg.remove()};
 dlg.querySelector('#v41Quality').oninput=e=>dlg.querySelector('#v41QualityText').textContent=e.target.value+'%';
 dlg.querySelector('#v41ExportRun').onclick=async()=>{
  if(v41ExportBusy)return;v41ExportBusy=true;const b=dlg.querySelector('#v41ExportRun');b.disabled=true;const job=v107Busy(b);await v107Paint();
  try{await v41CreateArchive(chosen,100,Number(dlg.querySelector('#v41Quality').value)/100,(n,total)=>job.update(n,total));dlg.remove()}
  catch(e){toast('Ошибка выгрузки: '+(e?.message||String(e)));b.disabled=false}
  finally{job.end();v41ExportBusy=false;b.disabled=false}
 };
}
v41OpenExport=v42ExportDialog;
downloadSelectedPhoto=function(){v42ExportDialog()};

// 2. The master checkbox selects photos, it does not export.
function v42SelectionText(){const box=document.getElementById('v11SelectAll');if(!box)return;
 const label=box.closest('label');if(!label)return;
 let wording=label.querySelector('.v42SelectCaption');
 if(!wording){for(const node of [...label.childNodes])if(node.nodeType===Node.TEXT_NODE)node.remove();wording=document.createElement('span');wording.className='v42SelectCaption';label.append(wording)}
 wording.textContent='Выбрать все';
 box.title='Выбрать все фотографии или снять выделение';
 const count=project.photos.filter(p=>librarySelection.has(p.id)).length;
 box.checked=project.photos.length>0&&count===project.photos.length;box.indeterminate=count>0&&count<project.photos.length;
}

// 3. One editable photo caption immediately below Preparation's stage tabs.
// Does not rely on right-click, and remains accessible in all four stages.
let v42CorrectionOpen=false;
let v42CorrectionSource=null;
function v42CloseCorrection(){v42CorrectionOpen=false;document.getElementById('v42CorrectionPopover')?.remove();
 const b=document.getElementById('v42CorrectionOpen');if(b){b.classList.remove('active');b.setAttribute('aria-expanded','false')}}
function v42CorrectionPlace(){
 const btn=document.getElementById('v42CorrectionOpen'),pop=document.getElementById('v42CorrectionPopover');
 if(!btn||!pop)return;const r=btn.getBoundingClientRect(),w=342;
 pop.style.left=Math.max(8,Math.min(window.innerWidth-w-8,r.left))+'px';
 pop.style.top=Math.max(8,Math.min(window.innerHeight-pop.offsetHeight-8,r.bottom+6))+'px';
}
function v42PhotoMeta(){
 if(moduleName!=='prep'||prepSubmode!=='process'){v42CloseCorrection();return}
 const side=document.getElementById('sideContents'),p=selected();if(!side||!p){v42CloseCorrection();return}
 const bar=side.querySelector('.v13PrepSwitch');if(!bar)return;
 let row=document.createElement('div');row.className='v42PhotoMeta';
 row.innerHTML='<label for="v42PhotoCaption">Обозначение фотографии</label><div class="v42PhotoMetaControls"><input type="text" id="v42PhotoCaption" spellcheck="false" aria-label="Обозначение фотографии"><button type="button" id="v42CorrectionOpen" aria-expanded="false">Коррекция ▾</button></div>';
 bar.after(row);
 const input=row.querySelector('#v42PhotoCaption');input.value=p.label||'';
 const commit=()=>{const next=input.value.trim();if((p.label||'')===next)return;
   if(typeof pushStructure==='function')pushStructure();p.label=next;
   // Refresh the gallery without rebuilding the right sidebar: a blur caused by
   // clicking 'Коррекция' must not discard that very click.
   renderList();const head=document.getElementById('imageTitle');
   if(head)head.textContent=next||p.name||'Фотография';};
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur()}};input.onchange=commit;input.onblur=commit;
 const btn=row.querySelector('#v42CorrectionOpen');btn.onclick=()=>{if(v42CorrectionOpen){v42CloseCorrection();return}
   const correction=v42CorrectionSource;if(!correction)return;
   const pop=document.createElement('div');pop.id='v42CorrectionPopover';pop.className='v42CorrectionPopover';
   correction.hidden=false;correction.removeAttribute('hidden');correction.style.display='';
   correction.querySelectorAll('[data-prep-help="appearance"]').forEach(x=>x.remove());
   const h=correction.querySelector('h3');if(h)h.textContent='Коррекция';
   const inner=correction.querySelector('#v11WordPopup');if(inner)inner.hidden=false;
   pop.append(correction);document.body.append(pop);v42CorrectionOpen=true;btn.classList.add('active');btn.setAttribute('aria-expanded','true');
   v42CorrectionPlace();
   // Selecting a preset is a single action. Sliders remain adjustable until released.
   correction.addEventListener('click',e=>{if(e.target.closest('[data-v11-b],[data-v11-sh]'))v42CloseCorrection()});
 };
 // Hide legacy correction controls in the sidebar until explicitly opened.
 const old=side.querySelector('.v11WordBlock');if(old){old.remove();v42CorrectionSource=old;}
}
window.addEventListener('pointerdown',e=>{if(!v42CorrectionOpen)return;
 if(e.target.closest('#v42CorrectionPopover,#v42CorrectionOpen'))return;v42CloseCorrection()},{capture:true});
window.addEventListener('resize',v42CorrectionPlace);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&v42CorrectionOpen)v42CloseCorrection()});
const v42OldRenderSide=renderSide;
renderSide=function(...a){v42CloseCorrection();const x=v42OldRenderSide(...a);v42PhotoMeta();return x};

// 4. Analysis uses one triangle per row and a stable line height.
function v42AnalysisTree(){
 if(moduleName!=='analysis')return;
 const root=document.getElementById('photoList');if(!root)return;
 root.querySelectorAll('.v33FoldArrow').forEach(a=>{a.textContent='';a.setAttribute('aria-hidden','true');});
 root.querySelectorAll('.v19PhotoSection>.v33LaneTitle').forEach(t=>{
   t.querySelectorAll('.v21MacroExpand,.v30FoldArrow').forEach(n=>n.remove());
 });
}

// 5. All photo export actions belong exclusively to Preparation, not Analysis.
const v42BeforePhotoMenu=photoContextItems;
photoContextItems=function(...args){const items=v42BeforePhotoMenu(...args);
 return moduleName==='analysis'?items.filter(x=>!Array.isArray(x)||!/Выгруз|Скачать|Экспорт/i.test(String(x[0]))):items;
};
const v42BeforeContext=contextMenu;
contextMenu=function(x,y,items,anchor=null){
 const filtered=moduleName==='analysis'&&Array.isArray(items)?items.filter(i=>!Array.isArray(i)||!/Выгруз|Скачать|Экспорт/i.test(String(i[0]))):items;
 return v42BeforeContext(x,y,filtered,anchor);
};
const v42OldRenderList=renderList;
renderList=function(...args){const out=v42OldRenderList(...args);v42SelectionText();v42AnalysisTree();
 const exp=document.getElementById('exportPhoto');if(exp){exp.hidden=moduleName==='analysis';if(moduleName!=='analysis'){exp.textContent='Выгрузить ZIP';exp.onclick=v42ExportDialog;}}
 const select=document.getElementById('v11SelectAll')?.closest('label');if(select)select.hidden=moduleName==='analysis';
 return out;
};
const v42OldSetMode=setMode;
setMode=function(...args){const out=v42OldSetMode(...args);
 const exp=document.getElementById('exportPhoto');if(exp)exp.hidden=moduleName==='analysis';
 const select=document.getElementById('v11SelectAll')?.closest('label');if(select)select.hidden=moduleName==='analysis';
 return out;
};

window.APP_DEBUG_V42={version:'v42',export:v42ExportDialog,photoMeta:v42PhotoMeta,tree:v42AnalysisTree};
const v42About=document.getElementById('aboutBtn');if(v42About){v42About.textContent='О программе · v42';v42About.title='Рабочая версия v42';v42About.onclick=e=>{e.stopPropagation();document.getElementById('helpBody').innerHTML='<h3>Анализ внешнего вида ЛКП · v42</h3><p>Выгрузка ZIP с настройкой качества, подписи фотографий в Подготовке, всплывающая коррекция, исправления дерева Анализа.</p>';positionPopup(document.getElementById('helpPanel'),v42About)}}
document.title='Анализ внешнего вида ЛКП · v42';
renderList();renderSide();
