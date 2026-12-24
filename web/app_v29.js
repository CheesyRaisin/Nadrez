'use strict';
/* v29: sample auto-expand during photo DnD, consistent macro commands,
   overview filmstrip in Analysis, and context actions on overview thumbnails.
   Project schema and defect computation are unchanged. */

// A collapsed sample keeps its (already bound) drop areas in the DOM. The
// browser can therefore complete a native drag without its source being
// destroyed by renderArrangement().
const v29HoverExpanded=new Set();
let v29HoverTimer=null, v29HoverCandidate=null, v29CloseTimer=null;
const v29OldBatchSample=batchSample;
batchSample=function(s){
 const manual=arrangementExpanded.has(s.id), temporary=v29HoverExpanded.has(s.id);
 if(!manual)arrangementExpanded.add(s.id);
 let html;
 try {html=v29OldBatchSample(s)}
 finally {if(!manual)arrangementExpanded.delete(s.id)}
 // Macro placement belongs to the sample's context menu, not two competing
 // buttons whose label changes when the group expands.
 html=html.replace(/<button\b[^>]*class="small batchDeskOpen"[^>]*>[\s\S]*?<\/button>/,'');
 if(!manual&&!temporary)html=html.replace('class="batchSampleBody"','class="batchSampleBody" hidden');
 return html;
};
function v29SetSampleOpen(id,open){
 const root=$('arrangeView'), card=[...root.querySelectorAll('.batchSample[data-drop-sample]')].find(x=>x.dataset.dropSample===id);
 if(!card)return;
 const body=card.querySelector('.batchSampleBody');if(!body)return;
 body.hidden=!open;
 card.classList.toggle('v29DropExpanded',open&&!arrangementExpanded.has(id));
 const arrow=card.querySelector('.sampleChevron');if(arrow){arrow.textContent=open?'▾':'▸';arrow.title=open?'Свернуть':'Раскрыть';arrow.setAttribute('aria-expanded',String(open))}
}
function v29CancelPendingHover(){if(v29HoverTimer!==null)clearTimeout(v29HoverTimer);v29HoverTimer=null;v29HoverCandidate=null}
function v29CloseTemporarySamples(){
 v29CancelPendingHover();if(v29CloseTimer!==null){clearTimeout(v29CloseTimer);v29CloseTimer=null}
 for(const id of v29HoverExpanded){if(!arrangementExpanded.has(id))v29SetSampleOpen(id,false)}
 v29HoverExpanded.clear();
}
function v29ScheduleClose(){if(v29CloseTimer!==null)clearTimeout(v29CloseTimer);v29CloseTimer=setTimeout(v29CloseTemporarySamples,95)}
function v29ScheduleExpand(id){
 if(!id||arrangementExpanded.has(id)||v29HoverExpanded.has(id)){v29CancelPendingHover();return}
 if(id===v29HoverCandidate)return;
 v29CancelPendingHover();v29HoverCandidate=id;
 v29HoverTimer=setTimeout(()=>{
  const target=v29HoverCandidate;v29HoverTimer=null;v29HoverCandidate=null;
  if(!target||!(typeof v19DragPhotos!=='undefined'&&v19DragPhotos.length||dragIds.length))return;
  v29HoverExpanded.add(target);v29SetSampleOpen(target,true);
 },360);
}
// v19 calls this function before taking ownership of dragover/drop. Using its
// actual resolved target avoids a second conflicting document drag handler.
const v29PreviousDropTarget=v19DropTarget;
let v29DropIntendedKind=null;
v19DropTarget=function(t){
 const target=v29PreviousDropTarget(t);
 if(moduleName==='prep'&&prepSubmode==='arrange'){
  const lane=target?.closest?.('.v19ArrangeLane');
  v29DropIntendedKind=lane?{sampleId:lane.closest('.batchSample')?.dataset.dropSample,kind:lane.classList.contains('v19ArrangeMacro')?'macro':'overview'}:null;
 }
 if(moduleName==='prep'&&prepSubmode==='arrange'){
  const header=t?.closest?.('#arrangeView .batchSampleHead');
  const group=header?.closest?.('[data-drop-sample]');
  if(group&&(typeof v19DragPhotos!=='undefined'&&v19DragPhotos.length||dragIds.length))v29ScheduleExpand(group.dataset.dropSample);
  else v29CancelPendingHover();
 }
 return target;
};
const v29OldAssignBatch=assignBatch;
assignBatch=function(...args){
 const [ids,sid,makeNew]=args,intended=v29DropIntendedKind;
 v29DropIntendedKind=null;
 const result=v29OldAssignBatch(...args);
 // Older v19 drop handler returns immediately after changing the sample,
 // before it can assign the target lane's photo type. Complete both operations.
 if(!makeNew&&intended?.sampleId===sid&&Array.isArray(ids)){
  const changed=ids.filter(id=>photoById(id)?.type!==intended.kind);
  if(changed.length)v19ChangeKind(changed,intended.kind);
 }
 if(v29HoverExpanded.size)v29ScheduleClose();return result;
};
const v29OldChangeKind=v19ChangeKind;
v19ChangeKind=function(...args){const result=v29OldChangeKind(...args);if(v29HoverExpanded.size)v29ScheduleClose();return result};
// Some browsers keep dragover addressed to the source scroll container
// while a selected group of thumbnails is being dragged. The source's own
// drag event still carries the actual pointer coordinates in Chromium.
document.addEventListener('drag',e=>{
 if(moduleName!=='prep'||prepSubmode!=='arrange'||(!dragIds.length&&!v19DragPhotos.length))return;
 if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||e.clientX<1||e.clientY<1)return;
 const hit=document.elementFromPoint(e.clientX,e.clientY);
 const head=hit?.closest?.('#arrangeView .batchSampleHead');
 const id=head?.closest?.('[data-drop-sample]')?.dataset.dropSample;
 if(id)v29ScheduleExpand(id);else if(!hit?.closest?.('#arrangeView .batchSample'))v29CancelPendingHover();
},true);
window.addEventListener('dragend',()=>v29CloseTemporarySamples(),true);
window.addEventListener('drop',()=>{if(v29HoverExpanded.size)v29ScheduleClose()},true);
window.addEventListener('keydown',e=>{if(e.key==='Escape')v29CloseTemporarySamples()},true);

const v29OldArrangement=renderArrangement;
renderArrangement=function(){v29OldArrangement();const root=$('arrangeView');if(!root)return;
 root.querySelectorAll('.batchSample[data-drop-sample]').forEach(card=>{
  const id=card.dataset.dropSample;
  const count=project.photos.filter(p=>p.sampleId===id).length;
  const label=card.querySelector('.batchSampleHead .muted');if(label)label.textContent=count+' фото';
  const arrow=card.querySelector('.sampleChevron');if(arrow)arrow.setAttribute('aria-expanded',String(arrangementExpanded.has(id)||v29HoverExpanded.has(id)));
  const body=card.querySelector('.batchSampleBody');if(body)body.hidden=!(arrangementExpanded.has(id)||v29HoverExpanded.has(id));
 });
};

// One name and one access point: the sample menu. It is opened by both the
// ellipsis and the existing right-click handler.
const v29OldSampleMenu=sampleContextItemsV10;
sampleContextItemsV10=function(id){return v29OldSampleMenu(id).map(item=>item&&/^Разметить макро$/.test(item[0])?['Разместить макро',item[1]]:item)};

// The shared safe conversion retains the user's warning before deleting
// positional links. On changing Macro -> Overview, clear only the obsolete
// macro-group membership; never touch the source image or defect geometry.
function v29ChangePhotoKind(ids,kind){
 const list=[...new Set(ids)].filter(id=>photoById(id));
 const changed=list.filter(id=>photoById(id).type!==kind);
 if(!changed.length)return;
 const linked=changed.some(id=>{
  const p=photoById(id);
  if(p.type==='macro'&&kind==='overview')return (p.links||[]).length>0||!!v18GroupFor(p)?.v18Links?.length;
  return project.photos.some(m=>macroLinksFor(m,id).length>0);
 });
 const change=()=>{
  changeKind(changed,kind);
  if(kind==='overview'){
   changed.forEach(id=>{const p=photoById(id);if(p)p.macroGroupId=null});
   v19CleanEmptyGroups();sync();
  }
  if(moduleName==='prep'&&prepSubmode==='macrodesk'){
   const ov=project.photos.find(p=>p.sampleId===deskSampleId&&p.type==='overview');
   if(!ov){prepSubmode='arrange';setMode('prep')}
   else{if(!photoById(deskOverviewId)||photoById(deskOverviewId).type!=='overview')deskOverviewId=ov.id;renderMacroDesk()}
  }
 };
 if(linked)ask('Изменение вида удалит существующие пространственные привязки выбранных фотографий. Продолжить?',change);
 else change();
}

function v29OverviewPhotos(){const p=selected();if(!p)return [];
 return project.photos.filter(x=>x.type==='overview'&&(p.sampleId?x.sampleId===p.sampleId:unassigned(x)));
}
function v29OverviewStrip(){
 let root=$('v29OverviewStrip');if(!root){root=document.createElement('section');root.id='v29OverviewStrip';root.className='v29OverviewStrip';$('toolHead').after(root)}
 root.hidden=moduleName!=='analysis';if(root.hidden)return;
 const p=selected(), photos=v29OverviewPhotos();
 if(!p){root.innerHTML='<span class="v29StripEmpty">Выберите образец для просмотра фотографий</span>';return}
 if(!photos.length){root.innerHTML='<span class="v29StripEmpty">У выбранного образца нет обзорных фотографий</span>';return}
 root.innerHTML='<div class="v29StripTitle">Обзорные фотографии</div><div class="v29StripTrack">'+photos.map(x=>
  '<button type="button" class="v29OverviewTile '+(x.id===current?'active':'')+'" data-v29-overview="'+h(x.id)+'" title="'+h(x.label||x.name)+'">'+thumbImg(x)+'<span>'+h(x.label||x.name)+'</span></button>'
 ).join('')+'</div>';
 root.querySelectorAll('[data-v29-overview]').forEach(btn=>{
  btn.onclick=()=>{const id=btn.dataset.v29Overview;if(!photoById(id))return;
   librarySelection.clear();librarySelection.add(id);selectPhoto(id);};
 });
}
const v29OldList=renderList;
renderList=function(){v29OldList();const root=$('photoList');if(moduleName==='analysis'&&root){
 // The top strip owns overview navigation. Left list now contains only macro
 // images and sample headings, including independent unassigned macros.
 for(const sample of root.querySelectorAll('.v19Sample')){
  sample.querySelector('.v19OverviewSection')?.remove();
  const n=project.photos.filter(p=>p.sampleId===sample.dataset.sampleBox&&p.type==='macro').length;
  const count=sample.querySelector('.v19SampleCount');if(count)count.textContent=n+' макро';
 }
 root.querySelectorAll(':scope > .photoCard[data-photo]').forEach(el=>{if(photoById(el.dataset.photo)?.type==='overview')el.remove()});
 // The old quick photo totals count all project images; make the left list
 // count explicit so it is not confused with the total in preparation.
 const total=project.photos.filter(p=>p.type==='macro').length;
 const counter=$('photoCount');if(counter)counter.textContent=total+' макрофото';
}
 v29OverviewStrip();
};

// Direct right click on thumbnails in the top Analysis strip and on the
// existing macro desk overview thumbnails. The same actions are available via
// the small per-photo menu for users who don't use RMB.
function v29PhotoMenu(photo,at){const id=photo.id;return [
 ['Открыть снимок',()=>{if(moduleName==='analysis'){librarySelection.clear();librarySelection.add(id);selectPhoto(id)}else if(prepSubmode==='macrodesk'){deskOverviewId=id;renderMacroDesk()}}],
 null,
 ['Назначить обзор',()=>v29ChangePhotoKind([id],'overview')],
 ['Назначить макро',()=>v29ChangePhotoKind([id],'macro')],
 ['Переименовать',()=>editText('Название фотографии',photo.label||photo.name,name=>{if(name==null)return;pushStructure();photo.label=name;sync();if(prepSubmode==='macrodesk')renderMacroDesk()})]
]}
function v29ShowPhotoMenu(id,clientX,clientY){const p=photoById(id);if(!p)return;contextMenu(clientX,clientY,v29PhotoMenu(p,{x:clientX,y:clientY}))}
window.addEventListener('contextmenu',e=>{
 const tile=e.target?.closest?.('#v29OverviewStrip [data-v29-overview],#macroDesk .deskOverviewTile[data-desk-overview]');
 if(!tile)return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 v29ShowPhotoMenu(tile.dataset.v29Overview||tile.dataset.deskOverview,e.clientX,e.clientY);
},true);
window.addEventListener('click',e=>{
 const b=e.target?.closest?.('[data-v29-overview-menu]');if(!b)return;
 e.stopImmediatePropagation();const r=b.getBoundingClientRect();v29ShowPhotoMenu(b.dataset.v29OverviewMenu,r.right,r.bottom);
},true);
// Context actions must be reachable even without a physical right-click.
const v29PreviousOverviewStrip=v29OverviewStrip;
v29OverviewStrip=function(){v29PreviousOverviewStrip();const root=$('v29OverviewStrip');
 if(root?.hidden)return;
 root?.querySelectorAll('.v29OverviewTile').forEach(tile=>{
  const menu=document.createElement('button');menu.type='button';menu.className='v29TileMore';menu.textContent='⋯';
  menu.title='Действия с фотографией';menu.setAttribute('aria-label','Действия с фотографией');menu.dataset.v29OverviewMenu=tile.dataset.v29Overview;
  tile.after(menu);
 });
};
const v29OldDesk=renderMacroDesk;
renderMacroDesk=function(){v29OldDesk();if(moduleName!=='prep'||prepSubmode!=='macrodesk')return;
 const root=$('macroDesk');root?.querySelectorAll('.deskOverviewTile[data-desk-overview]').forEach(tile=>{
  const menu=document.createElement('button');menu.type='button';menu.className='v29DeskOverviewMore';menu.title='Действия с фотографией';menu.setAttribute('aria-label','Действия с фотографией');menu.textContent='⋯';menu.dataset.v29OverviewMenu=tile.dataset.deskOverview;tile.after(menu);
 });
};

window.APP_DEBUG_V29={version:'v29',getHoverExpanded:()=>[...v29HoverExpanded],overviewStrip:()=>[...document.querySelectorAll('#v29OverviewStrip [data-v29-overview]')].map(x=>x.dataset.v29Overview),
 openSample:(id)=>{v29HoverExpanded.add(id);v29SetSampleOpen(id,true)},closeTemporary:v29CloseTemporarySamples,photoMenu:v29PhotoMenu};
