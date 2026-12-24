
'use strict';
/* v39 - restore the approved two-button Processing toolbar on first boot and
   when returning from Grouping / Macro or reloading a project. */
const v39PreSubmodeUI=submodeUI;
submodeUI=function(...args){
  const result=v39PreSubmodeUI(...args);
  if(moduleName==='prep'&&prepSubmode==='process')renderList();
  return result;
};
// app.js initializes the page before versioned wrappers are installed.
// Without a final refresh the pre-v35 toolbar remains visible until user input.
if(moduleName==='prep'&&prepSubmode==='process')renderList();
const v39About=$('aboutBtn');if(v39About){v39About.textContent='О программе · v39';v39About.title='Рабочая версия v39'}
document.title='Анализ внешнего вида ЛКП · v39';
window.APP_DEBUG_V39={version:'v39',toolbarButtons:()=>[...($('processQuickActions')?.querySelectorAll('.v37Creation button')||[])].map(el=>el.textContent.trim())};
