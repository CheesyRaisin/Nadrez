'use strict';
/* v40. Compact help, clearly separated preparation stages, one master
   selection checkbox for unassigned photographs, and precise macro labels.
   Project and photograph formats are unchanged. */

// Keep the existing shortcut and grouping machinery; replace only the surface
// created by the final renderer. This also survives project reloads and sync().
function v40UpdateUnassignedCheck(){
  const checkbox=document.getElementById('v40SelectUnassigned');
  if(!checkbox)return;
  const uns=project.photos.filter(unassigned);
  const n=uns.filter(p=>librarySelection.has(p.id)).length;
  checkbox.disabled=uns.length===0;
  checkbox.checked=uns.length>0&&n===uns.length;
  checkbox.indeterminate=n>0&&n<uns.length;
  checkbox.title=checkbox.checked?'Снять выделение со всех фотографий':'Выделить все нераспределённые фотографии';
  checkbox.setAttribute('aria-label',checkbox.title);
}
const v40SelectionUI=selectionUI;
selectionUI=function(...args){const result=v40SelectionUI(...args);v40UpdateUnassignedCheck();return result};
const v40Arrangement=renderArrangement;
renderArrangement=function(...args){
  const result=v40Arrangement(...args);
  if(moduleName!=='prep'||prepSubmode!=='arrange')return result;
  const root=document.getElementById('arrangeView'),actions=root?.querySelector('.batchActions');
  if(!actions)return result;
  // Preserve handlers installed by the older modules, but keep exactly three
  // primary actions, as approved for the grouping toolbar.
  const create=actions.querySelector('[data-batch-action="create"]');
  const series=actions.querySelector('#v30BulkCreate');
  const add=actions.querySelector('#v30AssignPhotos');
  const selected=actions.querySelector('#batchSelectedCount');
  const help=actions.querySelector('[data-prep-help="arrangement"]');
  if(create&&series&&add){
    create.textContent='Создать образец';
    series.textContent='Серия образцов';
    add.textContent='Добавить в образец';
    actions.replaceChildren(create,series,add,...(selected?[selected]:[]),...(help?[help]:[]));
  }else{
    actions.querySelectorAll('#batchSelectAll,#batchSelectClear').forEach(el=>el.remove());
  }
  const title=root.querySelector('.batchLibrary .batchTitleRow');
  if(title){
    const checkbox=document.createElement('input');
    checkbox.id='v40SelectUnassigned';checkbox.type='checkbox';
    checkbox.className='v40MasterCheckbox';
    checkbox.title='Выделить все нераспределённые фотографии';
    checkbox.setAttribute('aria-label',checkbox.title);
    title.prepend(checkbox);
    checkbox.addEventListener('change',()=>{
      if(checkbox.checked)project.photos.filter(unassigned).forEach(p=>librarySelection.add(p.id));
      else librarySelection.clear();
      selectionUI();
    });
  }
  // The macro operation is a noun phrase in the section and a verb in actions.
  root.querySelectorAll('.v34MacroAreasBtn,[data-desk-sample],.batchDeskOpen').forEach(el=>{
    el.title='Разметка участков макроснимков';
    el.setAttribute('aria-label','Открыть разметку участков макроснимков');
  });
  v40UpdateUnassignedCheck();
  return result;
};

// Standardise only visible terminology; keep existing commands and handlers.
const v40MacroTitle='Разметка участков макроснимков';
const v40MacroAction='Разметить участки макроснимков';
const v40RenderList=renderList;
renderList=function(...args){
  const result=v40RenderList(...args);
  document.querySelectorAll('#photoList .v35MacroLoupe,#photoList [data-process-desk]').forEach(el=>{
    el.title=v40MacroTitle;el.setAttribute('aria-label','Открыть разметку участков макроснимков');
  });
  return result;
};
const v40RenderSide=renderSide;
renderSide=function(...args){
  const result=v40RenderSide(...args);
  const el=document.getElementById('openDeskFromProcess');
  if(el){el.textContent=v40MacroAction;el.title=v40MacroTitle;}
  return result;
};
const v40RenderMacroDesk=renderMacroDesk;
renderMacroDesk=function(...args){
  const result=v40RenderMacroDesk(...args);
  const title=document.querySelector('#macroDesk .deskTop strong');
  if(title)title.textContent=v40MacroTitle;
  return result;
};
const v40SampleContext=sampleContextItemsV10;
sampleContextItemsV10=function(...args){
  return v40SampleContext(...args).map(item=>item&&Array.isArray(item)&&
    /(?:Разместить|Разметить) (?:участки )?макро/.test(item[0])?
    [v40MacroAction,item[1]]:item);
};
const macroTab=document.getElementById('prepMacrodesk');
if(macroTab)macroTab.textContent='Разметка макроснимков';
for(const key of Object.keys(prepHelpV06)){
  const value=prepHelpV06[key];if(typeof value!=='string')continue;
  prepHelpV06[key]=value.replaceAll('Разметить участки макро',v40MacroAction)
    .replaceAll('Разметка участков макро',v40MacroTitle)
    .replaceAll('Макрофотографии: разметка участков',v40MacroTitle);
}
// Mark the actual version in the visible UI and in the About dialog.
const aboutButton=document.getElementById('aboutBtn');
if(aboutButton){
  aboutButton.textContent='О программе · v40';
  aboutButton.title='Рабочая версия v40';
  aboutButton.onclick=e=>{
    e.stopPropagation();
    document.getElementById('helpBody').innerHTML='<h3>Анализ внешнего вида ЛКП · v40</h3><p>Подготовка, Анализ и База. Единое оформление справки, переключатели подготовки и групповое выделение фотографий. Формат проекта .ccproj сохранён.</p>';
    positionPopup(document.getElementById('helpPanel'),aboutButton);
  };
}
document.title='Анализ внешнего вида ЛКП · v40';
window.APP_DEBUG_V40={version:'v40',selection:()=>({selected:[...librarySelection],all:!!document.getElementById('v40SelectUnassigned')?.checked})};
