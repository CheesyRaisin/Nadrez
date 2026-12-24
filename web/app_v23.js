'use strict';
/* v23 regression repair. v22 remains the base. No changes to project schema. */
const v23OldArrangement=renderArrangement;
renderArrangement=function(){
 v23OldArrangement();
 const root=$('arrangeView');if(!root)return;
 // Keep the actual card structure within its owning sample; independent
 // macro tiles appear only AFTER the last spatial group.
 for(const lane of root.querySelectorAll('.v19ArrangeMacro')){
  const free=lane.querySelector(':scope > .v21MacroUngrouped');
  const groups=[...lane.querySelectorAll(':scope > .v19ArrangeMacroGroup')];
  if(!free)continue;
  groups.forEach(g=>lane.insertBefore(g,free));
  lane.append(free);
 }
};
const v23OldList=renderList;
renderList=function(){
 const root=$('photoList');const top=root?.scrollTop||0;
 v23OldList();
 if(!root)return;
 // The heading must not stretch to the height of its entire flex column.
 // All photographs remain in the DOM and become visible/selectable again.
 for(const lane of root.querySelectorAll('.v19PhotoSection')){
  const title=lane.querySelector(':scope > .v19LaneTitle');
  if(title){title.style.flex='0 0 auto';title.style.height='auto'}
 }
 root.scrollTop=top;
};
// The preview timer starts on LEAVING the image. Pointer movement elsewhere
// must not restart it; entering either preview cancels it until pointer leaves.
let v23NormalHide=null,v23DeskHide=null;
const v23NormalPreview=$('macroPreview');
const v23DeskPreview=()=>$('deskMacroPreview');
function v23CancelNormal(){if(v23NormalHide!==null){clearTimeout(v23NormalHide);v23NormalHide=null}}
function v23CancelDesk(){if(v23DeskHide!==null){clearTimeout(v23DeskHide);v23DeskHide=null}}
function v23HideNormalNow(){v23CancelNormal();if(v23NormalPreview){v23NormalPreview.hidden=true}hoveredMacroId=null;
 if(typeof v11NormalPreviewTimer!=='undefined')clearTimeout(v11NormalPreviewTimer);}
function v23HideDeskNow(){v23CancelDesk();clearTimeout(deskHoverTimer);deskHoverTimer=null;deskHovered=null;
 const el=v23DeskPreview();if(el)el.hidden=true;}
closeMacroPreview=function(){
 clearTimeout(macroHoverTimer);macroHoverTimer=null;
 if(!v23NormalPreview||v23NormalPreview.hidden){return}
 if(v23NormalHide!==null)return;
 v23NormalHide=setTimeout(()=>{v23NormalHide=null;
  if(v23NormalPreview.matches(':hover'))return;
  v23HideNormalNow();
 },950);
};
deskHidePreview=function(){
 const el=v23DeskPreview();if(!el||el.hidden){clearTimeout(deskHoverTimer);deskHoverTimer=null;return}
 if(v23DeskHide!==null)return;
 v23DeskHide=setTimeout(()=>{v23DeskHide=null;
  if(el.matches(':hover'))return;
  v23HideDeskNow();
 },950);
};
// Some earlier modules install their own `onmouseleave` handler. Use the final
// handler and capture enter/leave even when a thumbnail gets pointer capture.
function v23ConfigurePreview(el,which){if(!el)return;
 const enter=which==='desk'?v23CancelDesk:v23CancelNormal;
 const exit=which==='desk'?deskHidePreview:closeMacroPreview;
 el.onmouseenter=enter;el.onmouseleave=exit;
 el.addEventListener('pointerenter',enter,true);
 el.addEventListener('pointerleave',exit,true);
}
v23ConfigurePreview(v23NormalPreview,'normal');
// The desk view is reconstructed when the user enters macro placement.
const v23OldDesk=renderMacroDesk;
renderMacroDesk=function(){v23OldDesk();v23ConfigureDeskPreview()};
const v23DeskConfigured=new WeakSet();
function v23ConfigureDeskPreview(){const el=v23DeskPreview();if(!el)return;
 el.onmouseenter=v23CancelDesk;el.onmouseleave=deskHidePreview;
 if(!v23DeskConfigured.has(el)){
  v23DeskConfigured.add(el);
  el.addEventListener('pointerenter',v23CancelDesk,true);
  el.addEventListener('pointerleave',()=>deskHidePreview(),true);
 }
 const cv=$('deskCanvas');if(cv)cv.onpointerleave=deskHidePreview;
}
v23ConfigureDeskPreview();
// Avoid an empty-looking foldout when no defect has been marked yet. The
// remaining drawing controls stay available; the grid has an explicit chevron.
const v23OldSide=renderSide;
renderSide=function(){v23OldSide();if(moduleName!=='analysis')return;
 const side=$('sideContents'),p=selected();if(!side||!p)return;
 const group=[...side.querySelectorAll('.sideGroup')].find(el=>el.querySelector('h3')?.textContent.includes('Отдельные дефекты и группы'));
 if(group){
  const fold=group.querySelector('.v11FoldHeader');
  const body=group.querySelector('.v11FoldBody');
  if(!(p.defects?.length)){
   // The header would otherwise reveal just the empty-state hint. Hide the
   // redundant fold; leave the active drawing controls and grid accessible.
   if(fold)fold.hidden=true;
   if(body)body.hidden=false;
   const message=body?.querySelector('.v13GroupedDefects .minor');
   if(message)message.textContent='Разметьте дефект на выбранной фотографии.';
  }

 }
};
window.APP_DEBUG_V23={version:'v23',list:()=>[...document.querySelectorAll('#photoList .photoCard')].map(x=>({id:x.dataset.photo,visible:x.getBoundingClientRect().height>0})),preview:()=>({normalPending:v23NormalHide!==null,deskPending:v23DeskHide!==null})};
$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида покрытий · v23</h3><p>Исправлены невидимые фотографии в панели образцов, порядок макроучастков в группировке и управление предпросмотром. Сетка и прежние инструменты анализа сохранены. Модуль «База» не изменён.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
renderList();renderSide();
