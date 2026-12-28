'use strict';
/* v0.5: one-click multi-selection, workflow without backtracking, direct macro placement.
   The same photo records are used by Preparation, Analysis, Bank and .ccproj. */
const librarySelection=new Set();
const arrangementExpanded=new Set();
const smallPhotos=new Map();
let smallQueue=[],smallWorking=false,dragIds=[],dragGhost=null;
let arrangeInspectId=null,arrangeInspectZoom=1;
let selectionAnchor=null,deskPendingLink=null;
const deskColorSelection=new Set();
let deskSelectionAnchor=null;
let deskSampleId=null,deskOverviewId=null,deskMacroId=null,deskActiveLinkId=null,deskTool='auto',deskZoom=1,deskPan={x:0,y:0},deskMap=null,deskDown=null,deskHoverTimer=null,deskHovered=null;
const deskImageCache=new Map();
const validTypes=['overview','macro'];
function visiblePhotoIds(){return project.photos.map(p=>p.id)}
function selectV05(id,e){let scope=e?.target?.closest?.('#photoList,#arrangeView');let tiles=e?.target?.closest?.('.batchSamplesScroll')?scope?.querySelectorAll('.batchSamplesScroll .batchTile'):e?.target?.closest?.('.batchLibrary')?scope?.querySelectorAll('.batchLibrary .batchTile'):scope?.querySelectorAll('.photoCard[data-photo]');let ids=tiles?.length?[...tiles].map(x=>x.dataset.photo):visiblePhotoIds();if(e?.shiftKey&&selectionAnchor&&!ids.includes(selectionAnchor)){let globalTiles=[...(scope?.querySelectorAll('.batchTile,.photoCard[data-photo]')||[])];ids=globalTiles.map(x=>x.dataset.photo)}let n=ids.indexOf(id);if(n<0)return;let ctrl=e?.ctrlKey||e?.metaKey,shift=e?.shiftKey;if(shift&&selectionAnchor&&ids.includes(selectionAnchor)){let a=ids.indexOf(selectionAnchor);if(!ctrl)librarySelection.clear();for(let k=Math.min(a,n);k<=Math.max(a,n);k++)librarySelection.add(ids[k]);}else if(ctrl||e?.fromCheck){if(librarySelection.has(id))librarySelection.delete(id);else librarySelection.add(id);selectionAnchor=id;}else{librarySelection.clear();librarySelection.add(id);selectionAnchor=id;}current=id;return librarySelection.size;}
function afterSelectionV05(){selectionUI();document.querySelectorAll('#photoList .photoCard').forEach(el=>{let yes=librarySelection.has(el.dataset.photo);el.classList.toggle('marked',yes);el.classList.toggle('selected',el.dataset.photo===current);let check=el.querySelector('.processCheck');if(check){check.classList.toggle('checked',yes);check.textContent=yes?'✓':''}});let n=$('processSelection');if(n)n.textContent=`Выбрано: ${librarySelection.size}`;document.querySelectorAll('[data-process-action]').forEach(b=>b.disabled=!librarySelection.size&&b.dataset.processAction!=='create');}
function finishDeskLink(link){let ov=currentDeskOverview();if(!ov)return;let m=photoById(deskMacroId);if(m&&m.id!==ov.id){attachV05Link(m,ov,link);return}deskPendingLink=link;deskPickMacro();}
function attachV05Link(m,ov,link){if(!m||!ov||m.id===ov.id)return;let incoming=project.photos.some(q=>q.id!==m.id&&macroLinksFor(q,m.id).length);if(incoming){ask('Снимок уже используется как обзор с привязанными макро. Изменить его вид на «Макро» и удалить эти привязки?',()=>{changeKind([m.id],'macro');attachMacroLink(m,ov,link);deskPendingLink=null;deskMacroId=null});return;}attachMacroLink(m,ov,link);deskPendingLink=null;deskMacroId=null;}
function squareV05(a,b){let dx=b.x-a.x,dy=b.y-a.y,ov=currentDeskOverview(),sx=Math.sign(dx||1),sy=Math.sign(dy||1),len=Math.min(Math.max(Math.abs(dx),Math.abs(dy)),sx>0?ov.w-a.x:a.x,sy>0?ov.h-a.y:a.y);return{x:a.x+sx*len,y:a.y+sy*len}}
function macroLinksFor(m,overviewId){
  if(m?.links?.length)return m.links.filter(l=>l.overviewId===overviewId && l.kind!=='none');
  let l=m?.link;if(!l||l.kind==='none')return [];
  let oldOverview=project.photos.find(p=>p.sampleId===m.sampleId&&p.type==='overview');
  return (l.overviewId||oldOverview?.id)===overviewId?[l]:[];
}
function attachMacroLink(m,ov,link){
  if(!m||!ov||ov.type!=='overview'||m.id===ov.id)return;
  pushStructure();m.sampleId=ov.sampleId;if(!m.markColor){let used=new Set(project.photos.filter(p=>p.sampleId===ov.sampleId&&p.type==='macro').map(p=>p.markColor).filter(Boolean));m.markColor=photoPaletteV07.find(c=>!used.has(c))||photoPaletteV07[0];}m.type='macro';
  m.links=(m.links||[]).slice();
  m.links.push({...link,overviewId:ov.id});m.link={...link,overviewId:ov.id};
  deskMacroId=m.id;deskActiveLinkId=null;deskOverviewId=ov.id;deskPendingLink=null;sync();
}
function removeMacroLink(m,ov){if(!m||!ov)return;pushStructure();m.links=(m.links||[]).filter(l=>l.overviewId!==ov.id);m.link=m.links.at(-1)?objCopy(m.links.at(-1)):{kind:'none'};sync();}
function thumbOf(p){let entry=smallPhotos.get(p.id);if(entry?.source===p.data)return entry.url;queueThumb(p);return ''}
function queueThumb(p){if(!p?.data||smallQueue.some(x=>x.id===p.id))return;smallQueue.push({id:p.id,source:p.data});pumpThumbs()}
function pumpThumbs(){if(smallWorking||!smallQueue.length)return;smallWorking=true;let item=smallQueue.shift();let img=new Image();img.onload=()=>{
  try{let f=Math.min(1,260/Math.max(img.naturalWidth,img.naturalHeight)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(img.naturalWidth*f));cv.height=Math.max(1,Math.round(img.naturalHeight*f));cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);let url=cv.toDataURL('image/jpeg',.67);if(photoById(item.id)?.data===item.source){smallPhotos.set(item.id,{source:item.source,url});document.querySelectorAll('img[data-thumb-photo]').forEach(el=>{if(el.dataset.thumbPhoto===item.id)el.src=url})}}catch(err){console.warn('Не удалось создать миниатюру',err)}finally{smallWorking=false;setTimeout(pumpThumbs,0)}
};img.onerror=()=>{smallWorking=false;setTimeout(pumpThumbs,0)};img.src=item.source;}
function thumbImg(p){return `<img data-thumb-photo="${h(p.id)}" src="${thumbOf(p)||'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'}" alt="${h(p.name)}" draggable="false">`}
function displayPhotoName(p,s){return p.label||((p.type==='macro')?'Макро №'+(project.photos.filter(q=>q.sampleId===s?.id&&q.type==='macro').indexOf(p)+1):p.name.replace(/\.[^.]+$/,''))}
function labelType(p){return p.type==='macro'?'Макро':'Обзор'}
function batchCard(p){return `<div class="batchTile ${librarySelection.has(p.id)?'marked':''} ${p.id===current?'active':''}" data-photo="${h(p.id)}" draggable="true" tabindex="0">
  <div class="batchThumb">${thumbImg(p)}${macroLinksForOverviewSample(p).length?`<span class="batchLinkBadge" style="background:${safePhotoColor(p)}" title="Привязано к обзорам: ${macroLinksForOverviewSample(p).length}">${macroLinksForOverviewSample(p).length}</span>`:''}<button class="batchCheck ${librarySelection.has(p.id)?'checked':''}" data-check-photo="${h(p.id)}" title="Выделить фотографию" aria-label="Выделить фотографию">${librarySelection.has(p.id)?'✓':''}</button></div>
  <div class="batchTitle" title="${h(p.name)}">${h(p.label||p.name)}</div><button type="button" class="batchMore" data-more-photo="${h(p.id)}" title="Действия с фотографией" aria-label="Действия с фотографией">⋯</button><div class="batchKind">${(p.type==='macro'||p.markColor)&&!macroLinksForOverviewSample(p).length?`<span class="tinySwatch" style="background:${safePhotoColor(p)}"></span>`:''}${labelType(p)}${macroLinksForOverviewSample(p).length?` · ${macroLinksForOverviewSample(p).length} прив.`:''}</div></div>`}
function batchSample(s){let members=project.photos.filter(p=>p.sampleId===s.id),expanded=arrangementExpanded.has(s.id);
 let checked=members.length>0&&members.every(p=>librarySelection.has(p.id)),partial=members.some(p=>librarySelection.has(p.id));
 return `<section class="batchSample" data-drop-sample="${h(s.id)}"><div class="batchSampleHead" data-toggle-sample="${h(s.id)}"><button class="batchSampleCheck ${checked?'checked':partial?'partial':''}" data-check-sample="${h(s.id)}" title="Выделить все фотографии образца" aria-label="Выделить все фотографии образца" aria-pressed="${checked}">${checked?'✓':partial?'−':''}</button><button class="sampleChevron" data-toggle-sample="${h(s.id)}" title="${expanded?'Свернуть':'Раскрыть'}">${expanded?'▾':'▸'}</button><strong title="${h(s.name)}">${h(s.name)}</strong><span class="muted">${members.length}</span><button class="small batchDeskOpen" data-desk-sample="${h(s.id)}" title="Разметка макро">Разметить макро</button><button type="button" class="sampleMore" data-more-sample="${h(s.id)}" title="Действия с образцом" aria-label="Действия с образцом">⋯</button></div>
 ${expanded?`<div class="batchSampleBody" data-drop-sample="${h(s.id)}">${members.map(batchCard).join('')||'<div class="batchEmpty">Перетащите фотографии сюда</div>'}</div>`:''}</section>`;}
function selectedIdsFor(id){return librarySelection.has(id)?[...librarySelection].filter(q=>photoById(q)):[id]}
function selectionUI(){document.querySelectorAll('.batchTile').forEach(el=>{let yes=librarySelection.has(el.dataset.photo);el.classList.toggle('marked',yes);el.classList.toggle('active',el.dataset.photo===current);let b=el.querySelector('.batchCheck');if(b){b.classList.toggle('checked',yes);b.textContent=yes?'✓':''}});document.querySelectorAll('.batchSampleCheck').forEach(b=>{let ps=project.photos.filter(p=>p.sampleId===b.dataset.checkSample),all=ps.length>0&&ps.every(p=>librarySelection.has(p.id)),some=ps.some(p=>librarySelection.has(p.id));b.classList.toggle('checked',all);b.classList.toggle('partial',some&&!all);b.textContent=all?'✓':some?'−':'';b.setAttribute('aria-pressed',String(all));});let n=$('batchSelectedCount');if(n)n.textContent=`Выбрано: ${librarySelection.size}`;document.querySelectorAll('[data-batch-action]').forEach(b=>b.disabled=!librarySelection.size&&b.dataset.batchAction!=='create');}
function rememberScroll(){let a=$('arrangeView');if(!a||a.hidden)return;let l=a.querySelector('.batchLibraryScroll'),r=a.querySelector('.batchSamplesScroll');if(l)arrangeScrollLeft=l.scrollTop;if(r)arrangeScrollRight=r.scrollTop;}
let arrangeScrollLeft=0,arrangeScrollRight=0;
function assignBatch(ids,sampleId,makeNew=false){ids=ids.filter(id=>photoById(id));if(!ids.length)return;rememberScroll();pushStructure();
 if(makeNew){let first=photoById(ids[0]);let s={id:uid('s'),name:`Образец ${project.samples.length+1}`};project.samples.push(s);sampleId=s.id;arrangementExpanded.add(s.id)}
 for(let id of ids){let p=photoById(id);if(!p)continue;if(p.sampleId!==sampleId){p.links=[];p.link={kind:'none'};for(let m of project.photos)if(m.links?.length){m.links=m.links.filter(l=>l.overviewId!==p.id);if(m.link?.overviewId===p.id)m.link=m.links.at(-1)||{kind:'none'}}}
 p.sampleId=sampleId;p.type=validTypes.includes(p.type)?p.type:'macro'}
 librarySelection.clear();current=ids.at(-1);sync();}
function changeKind(ids,kind){if(!validTypes.includes(kind))return;pushStructure();for(let id of ids){let p=photoById(id);if(!p)continue;if(p.type==='overview'&&kind==='macro')for(let other of project.photos){other.links=(other.links||[]).filter(l=>l.overviewId!==p.id);if(other.link?.overviewId===p.id)other.link=other.links.at(-1)||{kind:'none'}}p.type=kind;if(kind==='macro'&&!p.markColor){let used=new Set(project.photos.filter(q=>q.sampleId===p.sampleId&&q.type==='macro'&&q.id!==p.id).map(q=>q.markColor).filter(Boolean));p.markColor=photoPaletteV07.find(c=>!used.has(c))||photoPaletteV07[0];}if(kind==='overview'){p.links=[];p.link={kind:'none'}}}sync()}
function safeChangeKindV05(ids,kind){
 let changed=ids.filter(id=>photoById(id)?.type!==kind);
 if(!changed.length)return;
 let linked=changed.some(id=>{let p=photoById(id);if(p.type==='macro'&&kind==='overview')return (p.links||[]).length>0;return project.photos.some(m=>macroLinksFor(m,id).length>0)});
 if(linked)ask('Изменение вида удалит существующие пространственные привязки выбранных фотографий. Продолжить?',()=>changeKind(ids,kind));
 else changeKind(ids,kind);
}
function moveTileBefore(ids,targetId,before){
 if(!ids.length||ids.includes(targetId))return;
 const target=photoById(targetId);if(!target)return;
 rememberScroll();pushStructure();
 const taken=project.photos.filter(p=>ids.includes(p.id)),sampleId=target.sampleId;
 // Reordering across groups is also a real transfer of ownership, not just a visual reorder.
 for(let p of taken){if(p.sampleId!==sampleId){p.links=[];p.link={kind:'none'};for(let m of project.photos){m.links=(m.links||[]).filter(l=>l.overviewId!==p.id);if(m.link?.overviewId===p.id)m.link=m.links.at(-1)||{kind:'none'};}p.sampleId=sampleId;}}
 project.photos=project.photos.filter(p=>!ids.includes(p.id));
 let idx=project.photos.findIndex(p=>p.id===targetId);project.photos.splice(idx+(before?0:1),0,...taken);
 sync();
}
function makeDragImage(p,n,e){let ghost=document.createElement('div');ghost.className='batchGhost';ghost.innerHTML=`${thumbImg(p)}${n>1?`<strong>${n} фото</strong>`:''}`;document.body.append(ghost);dragGhost=ghost;try{e.dataTransfer.setDragImage(ghost,-16,-16)}catch(_){}setTimeout(()=>ghost.remove(),0)}
// Central drop combines photographs. Edge drop inserts photographs before/after, transferring group membership.
function clearDropHints(){document.querySelectorAll('.photoDropCombine,.photoDropInsertBefore,.photoDropInsertAfter,.batchDragOver').forEach(el=>{el.classList.remove('photoDropCombine','photoDropInsertBefore','photoDropInsertAfter','batchDragOver');el.removeAttribute('data-drop-hint')});}
function tileDropIntent(el,e,ids){
 const target=photoById(el.dataset.photo);if(!target||!ids.length||ids.includes(target.id))return null;
 const r=el.getBoundingClientRect(),v=(e.clientY-r.top)/r.height;
 if(v>=.23&&v<=.77)return{kind:'combine',label:target.sampleId?'Добавить в образец':'Создать образец'};
 return{kind:v<.5?'before':'after',label:'Переместить сюда'};
}
function updateTileDropHint(el,e){
 clearDropHints();let intent=tileDropIntent(el,e,dragIds);if(!intent)return;
 el.classList.add(intent.kind==='combine'?'photoDropCombine':intent.kind==='before'?'photoDropInsertBefore':'photoDropInsertAfter');
 el.dataset.dropHint=intent.label;
}
function dropOnTile(ids,el,e){
 const intent=tileDropIntent(el,e,ids),target=photoById(el.dataset.photo);if(!intent||!target)return;
 if(intent.kind==='combine'){
  if(target.sampleId)assignBatch(ids,target.sampleId);
  else if(ids.every(id=>unassigned(photoById(id))))assignBatch([...ids,target.id],null,true);
  else{let assigned=ids.map(id=>photoById(id)?.sampleId).find(Boolean);if(assigned)assignBatch([target.id,...ids],assigned);else assignBatch([...ids,target.id],null,true)}
 }else moveTileBefore(ids,target.id,intent.kind==='before');
}
function arrangeDropArea(el,accept){el.addEventListener('dragover',e=>{if(!dragIds.length)return;e.preventDefault();e.dataTransfer.dropEffect='move';if(!e.target.closest('.batchTile'))el.classList.add('batchDragOver')});el.addEventListener('dragleave',e=>{if(!el.contains(e.relatedTarget))el.classList.remove('batchDragOver')});el.addEventListener('drop',e=>{if(!dragIds.length)return;e.preventDefault();e.stopPropagation();let ids=[...dragIds];clearDropHints();accept(ids,e);dragIds=[];});}
function renderArrangement(){let box=$('arrangeView');let oldL=box.querySelector('.batchLibraryScroll'),oldR=box.querySelector('.batchSamplesScroll');if(oldL)arrangeScrollLeft=oldL.scrollTop;if(oldR)arrangeScrollRight=oldR.scrollTop;
 let uns=project.photos.filter(unassigned);
 box.innerHTML=`
 <div class="batchActions"><button class="help miniHelp" data-prep-help="arrangement" aria-label="Справка по группировке">?</button><span id="batchSelectedCount">Выбрано: ${librarySelection.size}</span><button data-batch-action="create" class="primary">Создать образец</button><button id="batchSelectAll">Выбрать все</button><button id="batchSelectClear">Снять выделение</button></div>
 <div class="batchLayout"><section class="batchLibrary"><div class="batchTitleRow"><strong>Нераспределённые фотографии</strong><span>${uns.length}</span></div><div class="batchLibraryScroll" data-drop-library><div class="batchTileGrid">${uns.map(batchCard).join('')||'<div class="batchEmpty">Фототека пуста или все снимки распределены</div>'}</div></div></section>
 <section class="batchSamples"><div class="batchTitleRow"><strong>Образцы</strong><span>${project.samples.length}</span></div><div class="batchCreateDrop" id="batchCreateDrop" tabindex="0" role="button" title="Перетащите фотографии для создания нового образца"><strong>Новый образец</strong><small>Отпустите фотографии здесь</small></div><div class="batchSamplesScroll">${project.samples.map(batchSample).join('')||'<p class="batchEmpty">Выделите фотографии слева и нажмите «Создать образец».</p>'}</div></section></div>`;
 box.querySelector('.batchLibraryScroll').scrollTop=arrangeScrollLeft;box.querySelector('.batchSamplesScroll').scrollTop=arrangeScrollRight;
 
 box.querySelector('#batchSelectAll').onclick=()=>{for(let p of project.photos)librarySelection.add(p.id);selectionUI()};box.querySelector('#batchSelectClear').onclick=()=>{librarySelection.clear();selectionUI()};
 box.querySelectorAll('[data-batch-action]').forEach(b=>b.onclick=()=>{let ids=[...librarySelection];if(!ids.length&&b.dataset.batchAction!=='create')return;switch(b.dataset.batchAction){case 'create':createSampleV07(ids);break;case 'color':openPhotoColorEditor(ids,b);break;case 'macro':safeChangeKindV05(ids,'macro');break;case 'overview':safeChangeKindV05(ids,'overview');break;case 'unassign':assignBatch(ids,null);break;}});
 box.querySelectorAll('[data-toggle-sample]').forEach(el=>el.onclick=e=>{if(e.target.closest('.batchDeskOpen,.batchSampleCheck,.sampleMore'))return;let id=el.dataset.toggleSample;if(arrangementExpanded.has(id))arrangementExpanded.delete(id);else arrangementExpanded.add(id);renderArrangement()});
 box.querySelectorAll('[data-desk-sample]').forEach(b=>b.onclick=e=>{e.stopPropagation();openMacroDesk(b.dataset.deskSample)});
 box.querySelectorAll('.batchSampleCheck').forEach(b=>b.onclick=e=>{e.stopPropagation();let ids=project.photos.filter(p=>p.sampleId===b.dataset.checkSample).map(p=>p.id);let all=ids.every(id=>librarySelection.has(id));ids.forEach(id=>all?librarySelection.delete(id):librarySelection.add(id));selectionUI()});
 const createDrop=box.querySelector('#batchCreateDrop');createDrop.onclick=()=>createSampleV07([...librarySelection]);createDrop.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();createSampleV07([...librarySelection]);}};arrangeDropArea(createDrop,ids=>assignBatch(ids,null,true));
 box.querySelectorAll('[data-more-sample]').forEach(b=>b.onclick=e=>{e.stopPropagation();e.preventDefault();let r=b.getBoundingClientRect();contextMenu(r.right,r.bottom,sampleContextItemsV10(b.dataset.moreSample),b);});
 box.querySelectorAll('[data-more-photo]').forEach(b=>b.onclick=e=>{e.stopPropagation();e.preventDefault();let id=b.dataset.morePhoto,p=photoById(id);if(!p)return;let ids=selectedIdsFor(id),r=b.getBoundingClientRect();contextMenu(r.right,r.bottom,photoContextItems(p,ids,{x:r.right,y:r.bottom}),b);});
 box.querySelectorAll('.batchCheck').forEach(b=>b.onclick=e=>{e.stopPropagation();selectV05(b.dataset.checkPhoto,{target:e.target,fromCheck:true,ctrlKey:e.ctrlKey,shiftKey:e.shiftKey});selectionUI()});
 box.querySelectorAll('.batchTile').forEach(el=>{
  el.onclick=e=>{if(e.target.closest('.batchCheck,.batchMore'))return;selectV05(el.dataset.photo,e);selectionUI();box.querySelectorAll('.batchTile').forEach(n=>n.classList.toggle('active',n.dataset.photo===current));};
  el.ondblclick=()=>{arrangeInspectId=el.dataset.photo;showInspect()};
  el.addEventListener('dragstart',e=>{dragIds=selectedIdsFor(el.dataset.photo);if(!librarySelection.has(el.dataset.photo)){librarySelection.clear();librarySelection.add(el.dataset.photo);selectionUI()};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',JSON.stringify(dragIds));makeDragImage(photoById(el.dataset.photo),dragIds.length,e)});
  el.addEventListener('dragend',()=>{dragIds=[];clearDropHints()});
  el.addEventListener('dragover',e=>{if(!dragIds.length)return;e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='move';updateTileDropHint(el,e)});
  el.addEventListener('dragleave',e=>{if(!el.contains(e.relatedTarget))clearDropHints()});
  el.addEventListener('drop',e=>{if(!dragIds.length)return;e.preventDefault();e.stopPropagation();let ids=[...dragIds];clearDropHints();dropOnTile(ids,el,e);dragIds=[]});
 });
 // Explicit drop target on sample headers: prevent dynamic new-sample dock from taking over when crossing it.
 box.querySelectorAll('.batchSampleHead').forEach(el=>{
  el.addEventListener('dragover',e=>{if(!dragIds.length)return;e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='move';el.classList.add('batchDragOver')});
  el.addEventListener('dragleave',e=>{if(!el.contains(e.relatedTarget))el.classList.remove('batchDragOver')});
  el.addEventListener('drop',e=>{if(!dragIds.length)return;e.preventDefault();e.stopPropagation();let ids=[...dragIds],s=el.closest('[data-drop-sample]');clearDropHints();el.classList.remove('batchDragOver');dragIds=[];if(s)assignBatch(ids,s.dataset.dropSample)});
 });
 box.querySelectorAll('[data-drop-sample]').forEach(el=>arrangeDropArea(el,ids=>assignBatch(ids,el.dataset.dropSample)));
 arrangeDropArea(box.querySelector('[data-drop-library]'),ids=>assignBatch(ids,null));
}
function showInspect(){let p=photoById(arrangeInspectId);if(!p)return;let el=$('photoInspector');el.innerHTML=`<div class="inspectTop"><strong>${h(p.label||p.name)}</strong><span class="grow"></span><button id="inspectProcess">Открыть в обработке</button><button id="inspectClose" aria-label="Закрыть">Закрыть</button></div><div class="inspectBody"><img src="${p.data}" alt="${h(p.name)}" style="transform:scale(${arrangeInspectZoom})"></div>`;el.hidden=false;el.querySelector('#inspectClose').onclick=()=>el.hidden=true;el.querySelector('#inspectProcess').onclick=()=>{el.hidden=true;current=p.id;prepSubmode='process';submodeUI();sync()};el.querySelector('.inspectBody').onwheel=e=>{e.preventDefault();arrangeInspectZoom=clamp(arrangeInspectZoom*(e.deltaY>0?.9:1.1),.25,5);el.querySelector('img').style.transform=`scale(${arrangeInspectZoom})`};el.querySelector('.inspectBody').ondblclick=()=>{arrangeInspectZoom=1;el.querySelector('img').style.transform='scale(1)'};}
function photoContextItems(p,ids=[p.id],at=null){const suffix=ids.length>1?` (${ids.length} фото)`:'';return [['Открыть в обработке',()=>{current=p.id;prepSubmode='process';setMode('prep')}],null,['Назначить обзор'+suffix,()=>safeChangeKindV05(ids,'overview')],['Назначить макро'+suffix,()=>safeChangeKindV05(ids,'macro')],['Переименовать',()=>editText('Название фотографии',p.label||p.name,name=>{pushStructure();p.label=name;sync()})],['Цвет отметок'+(ids.length>1?` (${ids.length})`:''),()=>openPhotoColorEditor(ids,at?.x,at?.y)],null,['Убрать из образца',()=>assignBatch(selectedIdsFor(p.id),null)],['Удалить',()=>{current=p.id;deleteSelectedPhoto()}]];}
function sampleContextItemsV10(id){let members=project.photos.filter(p=>p.sampleId===id),ids=members.map(p=>p.id),s=project.samples.find(z=>z.id===id);return [['Выделить фотографии образца',()=>{ids.forEach(id=>librarySelection.add(id));selectionUI()}],['Назначить макро ('+ids.length+')',()=>safeChangeKindV05(ids,'macro')],['Назначить обзор ('+ids.length+')',()=>safeChangeKindV05(ids,'overview')],null,['Разметить макро',()=>openMacroDesk(id)],['Переименовать образец',()=>renameSample(id)],['Удалить образец',()=>removeEmptySample(id)]];}
// Handler in the older extension deliberately skips #arrangeView and #macroDesk.
document.addEventListener('contextmenu',e=>{let title=e.target.closest('#arrangeView .batchSampleHead');if(title){e.preventDefault();e.stopImmediatePropagation();let section=title.closest('[data-drop-sample]'),id=section?.dataset.dropSample;if(id){contextMenu(e.clientX,e.clientY,sampleContextItemsV10(id));}return}let tile=e.target.closest('#arrangeView .batchTile');if(tile){e.preventDefault();e.stopImmediatePropagation();let p=photoById(tile.dataset.photo);if(p){const ids=librarySelection.has(p.id)?[...librarySelection]:[p.id];contextMenu(e.clientX,e.clientY,photoContextItems(p,ids,{x:e.clientX,y:e.clientY}));}return}let macroTile=e.target.closest('#macroDesk [data-desk-macro]');if(macroTile){e.preventDefault();e.stopImmediatePropagation();let id=macroTile.dataset.deskMacro,photo=photoById(id);if(!photo)return;let ids=deskColorSelection.has(id)?[...deskColorSelection]:[id];if(!deskColorSelection.has(id)){deskColorSelection.clear();deskColorSelection.add(id);deskSelectionAnchor=id;refreshDeskColorSelection();}if(typeof v43ShowDeskPhotoMenu==='function')v43ShowDeskPhotoMenu(photo,ids,e.clientX,e.clientY);else contextMenu(e.clientX,e.clientY,[[`Цвет привязки макро${ids.length>1?' ('+ids.length+')':''}`,()=>openPhotoColorEditor(ids,e.clientX,e.clientY)],null,['Обзор',()=>safeChangeKindV05(ids,'overview')],['Макро',()=>safeChangeKindV05(ids,'macro')]]);return}let desk=e.target.closest('#macroDesk');if(desk){e.preventDefault();e.stopImmediatePropagation();deskContextMenu(e);return}},true);

// The compact photo list is not an audit of processing states. Keep only identity and kind.
renderList=function(){let box=$('photoList'),scroll=box.scrollTop,uns=project.photos.filter(unassigned),html='';
 $('processQuickActions').innerHTML=`<div class="processBatchBar"><button class="help miniHelp" data-prep-help="photos" aria-label="Справка по фотографиям">?</button><span id="processSelection">Выбрано: ${librarySelection.size}</span><button class="small primary" data-process-action="create">Создать образец</button></div>`;
 if(uns.length)html+=`<div class="sampleHeader">Не распределены <span class="muted">(${uns.length})</span></div>`+uns.map(quickCard).join('');
 for(let s of project.samples){let ps=project.photos.filter(p=>p.sampleId===s.id);html+=`<div class="sampleHeader processSampleHead" data-sample="${h(s.id)}">${h(s.name)}<button class="small sampleRename" data-rename="${h(s.id)}" title="Переименовать">✎</button><button class="small" data-process-desk="${h(s.id)}" title="Разметить макроснимки">Макро ↗</button></div>`+ps.map(quickCard).join('')}
 box.innerHTML=html||'<div class="muted" style="padding:12px">Загрузите фотографии, обрежьте и объедините в образцы.</div>';
 box.scrollTop=scroll;
 $('photoCount').textContent=project.photos.length+' фотографий';$('photoHint').textContent='';
 $('removePhoto').disabled=!selected();$('exportPhoto').disabled=!selected();$('imageTitle').textContent=selected()?.label||selected()?.name||'Фотография не выбрана';$('projectTitle').textContent=project.name;
 attachPhotoDrag(box);afterSelectionV05();
};
function quickCard(p){let checked=librarySelection.has(p.id);return `<div class="photoCard v05Quick ${p.id===current?'selected':''} ${checked?'marked':''}" data-photo="${h(p.id)}" draggable="true"><div class="processPhotoThumbnail">${thumbImg(p)}${macroLinksForOverviewSample(p).length?`<span class="batchLinkBadge" style="background:${safePhotoColor(p)}">${macroLinksForOverviewSample(p).length}</span>`:''}<button class="processCheck ${checked?'checked':''}" data-check-photo="${h(p.id)}" title="Выделить фотографию">${checked?'✓':''}</button></div><div class="desc"><strong title="${h(p.name)}">${h(p.label||p.name)}</strong><div class="detail">${labelType(p)}${p.originalName&&p.label?' · '+h(p.originalName):''}</div></div></div>`}
attachPhotoDrag=function(root){root.querySelectorAll('.photoCard[draggable]').forEach(el=>{
  el.ondragstart=e=>{let id=el.dataset.photo;dragIds=selectedIdsFor(id);if(!librarySelection.has(id)){librarySelection.clear();librarySelection.add(id);selectionAnchor=id;afterSelectionV05()}dragPhotoId=id;e.dataTransfer.setData('text/plain',dragIds.length===1?id:JSON.stringify(dragIds));e.dataTransfer.effectAllowed='move';makeDragImage(photoById(id),dragIds.length,e);el.classList.add('dragging')};
  el.ondragend=()=>{dragIds=[];dragPhotoId=null;el.classList.remove('dragging');clearDropHints();document.querySelectorAll('.processDragOver').forEach(q=>q.classList.remove('processDragOver'))};
 });root.querySelectorAll('.macroMini[draggable][data-photo]').forEach(el=>{el.ondragstart=e=>{let id=el.dataset.photo;dragPhotoId=id;e.dataTransfer.setData('text/plain',id);e.dataTransfer.effectAllowed='copy';makeDragImage(photoById(id),1,e)};el.ondragend=()=>dragPhotoId=null;});};
document.addEventListener('click',e=>{if(e.target.closest('[data-v10-more-photo],[data-v10-more-sample]'))return;let a=e.target.closest('#processQuickActions [data-process-action]');if(a){e.stopImmediatePropagation();let ids=[...librarySelection];if(!ids.length&&a.dataset.processAction!=='create')return;if(a.dataset.processAction==='create')createSampleV07(ids);else if(a.dataset.processAction==='unassign')assignBatch(ids,null);else safeChangeKindV05(ids,a.dataset.processAction);return;}
 let desk=e.target.closest('[data-process-desk]');if(desk){e.stopImmediatePropagation();openMacroDesk(desk.dataset.processDesk);return;}
 let rename=e.target.closest('[data-rename]');if(rename){e.stopImmediatePropagation();renameSample(rename.dataset.rename);return;}
 let photo=e.target.closest('.photoCard[data-photo]');if(!photo)return;e.stopImmediatePropagation();let id=photo.dataset.photo,checkbox=!!e.target.closest('.processCheck');selectV05(id,checkbox?{target:e.target,fromCheck:true,ctrlKey:e.ctrlKey,shiftKey:e.shiftKey,metaKey:e.metaKey}:e);
 // Use existing selectPhoto to refresh canvas and processing controls without changing the multi-selection.
 selectPhoto(id);afterSelectionV05();
},true);
$('photoList').addEventListener('dragover',e=>{let el=e.target.closest('.photoCard[data-photo],.sampleHeader[data-sample]');if(!el||!dragIds.length)return;e.preventDefault();e.dataTransfer.dropEffect='move';if(el.matches('.photoCard'))updateTileDropHint(el,e);else{clearDropHints();el.classList.add('processDragOver');}});
$('photoList').addEventListener('dragleave',e=>{let el=e.target.closest('.processDragOver,.photoDropCombine,.photoDropInsertBefore,.photoDropInsertAfter');if(el&&!el.contains(e.relatedTarget))clearDropHints()});
$('photoList').addEventListener('drop',e=>{let el=e.target.closest('.photoCard[data-photo],.sampleHeader[data-sample]');if(!el||!dragIds.length)return;e.preventDefault();e.stopImmediatePropagation();let ids=[...dragIds];dragIds=[];clearDropHints();let sid=el.dataset.sample;if(sid){assignBatch(ids,sid);return;}dropOnTile(ids,el,e);
},true);
// Context operations in Processing: group selection and manual free-standing Macro tagging.
document.addEventListener('contextmenu',e=>{let t=e.target.closest('#photoList .photoCard[data-photo]');if(!t)return;e.preventDefault();e.stopImmediatePropagation();let p=photoById(t.dataset.photo);if(!p)return;current=p.id;
 let ids=librarySelection.has(p.id)?[...librarySelection]:[p.id],s=sampleOf(p);
 contextMenu(e.clientX,e.clientY,processPhotoContextItemsV10(p,ids,e.clientX,e.clientY));
},true);

// Independent visual composition for each module, retaining the v99 design language.
submodeUI=function(){let prep=moduleName==='prep',arr=prep&&prepSubmode==='arrange',desk=prep&&prepSubmode==='macrodesk';$('prepModeBar').hidden=!prep;$('prepMacrodesk').hidden=!desk;$('prepMacrodesk').classList.toggle('active',desk);$('arrangeView').hidden=!arr;$('macroDesk').hidden=!desk;$('workspace').hidden=moduleName==='bank'||arr||desk;$('bankView').hidden=moduleName!=='bank';$('prepProcess').classList.toggle('active',!arr&&!desk);$('prepArrange').classList.toggle('active',arr);document.body.dataset.stage=moduleName;
 if(arr)renderArrangement();else if(desk)renderMacroDesk();else if(prep||moduleName==='analysis')requestAnimationFrame(renderCanvas);
};
let openMacroDesk=(sampleId,overviewId=null)=>{let ovs=project.photos.filter(p=>p.sampleId===sampleId&&p.type==='overview');if(!ovs.length){toast('Сначала назначьте хотя бы один обзорный снимок');return}deskSampleId=sampleId;deskColorSelection.clear();deskSelectionAnchor=null;deskActiveLinkId=null;deskOverviewId=ovs.some(p=>p.id===overviewId)?overviewId:ovs[0].id;deskMacroId=null;deskPendingLink=null;deskTool='auto';deskZoom=1;deskPan={x:0,y:0};prepSubmode='macrodesk';setMode('prep')};
$('prepToAnalysis').onclick=()=>setMode('analysis');$('prepProcess').onclick=()=>{prepSubmode='process';submodeUI()};$('prepArrange').onclick=()=>{prepSubmode='arrange';submodeUI()};$('prepMacrodesk').onclick=()=>{if(deskSampleId){prepSubmode='macrodesk';submodeUI()}};
// Inside Processing one button opens the identical full-size workspace.
const v4RenderSide=renderSide;
renderSide=function(){v4RenderSide();let p=selected();if(moduleName!=='prep'||!p)return;let side=$('sideContents');let typeSelect=side.querySelector('#photoType');if(typeSelect){let label=typeSelect.closest('label');if(label){label.outerHTML=`<div class="field"><span class="fieldCaption">Вид снимка</span><div class="segSwitcher photoKindRight"><button data-side-kind="overview" class="${p.type==='overview'?'active':''}" aria-pressed="${p.type==='overview'}">Обзор</button><button data-side-kind="macro" class="${p.type==='macro'?'active':''}" aria-pressed="${p.type==='macro'}">Макро</button></div></div>`;side.querySelectorAll('[data-side-kind]').forEach(b=>b.onclick=()=>safeChangeKindV05([p.id],b.dataset.sideKind))}}if(!p.sampleId){prunePrepSideHelp(side);return;}let s=project.samples.find(s=>s.id===p.sampleId);if(!s){prunePrepSideHelp(side);return;}
 let labelBlock=document.createElement('section');labelBlock.className='sideGroup';labelBlock.innerHTML=`<h3>Сведения о снимке</h3><label class="field">Обозначение<input id="photoAliasV4" type="text" value="${h(p.label||'')}" placeholder="Необязательно"></label><p class="minor">Исходный файл: ${h(p.originalName||p.name)}</p>`;side.prepend(labelBlock);labelBlock.querySelector('#photoAliasV4').onchange=e=>{pushHistory();p.label=e.target.value.trim();sync()};
 let block=document.createElement('section');block.className='sideGroup';block.innerHTML=`<h3>Разметка макроснимков</h3><button id="openDeskFromProcess" class="primary full">Разметить макро</button>`;side.prepend(block);block.querySelector('button').onclick=()=>openMacroDesk(s.id,p.type==='overview'?p.id:null);
 prunePrepSideHelp(side);
};
// Context-sensitive help is anchored to the question mark, like in Adhesion v99.
const prepHelpV06={
  photos:`<h3>Фотографии</h3><div class="prepHelpRows"><b>ЛКМ</b><span>Открыть и выделить фотографию</span><b>Ctrl + ЛКМ</b><span>Выделить отдельные фотографии</span><b>Shift + ЛКМ</b><span>Выделить диапазон</span><b>Перетаскивание</b><span>Переместить фотографии внутри существующей группы или между образцами</span><b>Создать образец</b><span>Объединить выделенные фотографии; без выделения - пустой образец</span></div>`,
  arrangement:`<h3>Группировка</h3><div class="prepHelpRows"><b>ЛКМ / галочка</b><span>Выделить фотографию</span><b>Ctrl + ЛКМ</b><span>Добавить отдельные снимки</span><b>Shift + ЛКМ</b><span>Выделить диапазон</span><b>Ctrl + Shift + ЛКМ</b><span>Добавить другой диапазон</span><b>Рамка ЛКМ</b><span>Выделить фотографии прямоугольником</span><b>Создать образец</b><span>Объединить выделенные фотографии</span><b>Перетаскивание</b><span>Перенести снимки в раскрытый образец</span><b>⋯ / ПКМ</b><span>Команды для снимка или выделенной группы</span><b>Цвет</b><span>Применить цвет выбранным фотографиям</span></div>`,
  photo:`<h3>Обрезка</h3><div class="prepHelpRows"><b>Обрезка</b><span>Выделить нужную часть изображения вместе с линейкой</span><b>Enter</b><span>Применить обрезку после выделения</span><b>Применить обрезку</b><span>Обрезать изображение по рамке</span></div>`,
  scale:`<h3>Масштаб</h3><div class="prepHelpRows"><b>Alt + ЛКМ</b><span>Поставить две точки на линейке</span><b>Расстояние, мм</b><span>Указать действительное расстояние между точками</span><b>Сбросить масштаб</b><span>Начать калибровку заново</span></div>`,
  boundary:`<h3>Граница образца</h3><div class="prepHelpRows"><b>Прямоугольник</b><span>Провести ЛКМ рамку границы образца</span><b>Многоугольник</b><span>Поочерёдно поставить вершины контура</span><b>ПКМ</b><span>Отменить последнюю вершину</span><b>Enter</b><span>Завершить многоугольник</span><b>Первая / последняя вершина</b><span>Завершить многоугольник щелчком</span><b>Отступ, мм</b><span>Построить внутреннюю рабочую область по заданному масштабу</span></div>`,
  orientation:`<h3>Ориентация</h3><div class="prepHelpRows"><b>Поворот</b><span>Изменить угол фотографии</span><b>Отражение</b><span>Отразить изображение по горизонтали или вертикали</span><b>Перспектива</b><span>Указать опорный контур для выравнивания</span></div>`,
  macrolinks:`<h3>Разметка макро</h3><div class="prepHelpRows"><b>Разметить макро</b><span>Открыть общий рабочий стол привязок снимков образца</span><b>Обзор / Макро</b><span>Изменить вид, привязка для вида «Макро» необязательна</span></div>`,
  identity:`<h3>Обозначение</h3><div class="prepHelpRows"><b>Обозначение</b><span>Установить название отметки макроснимка</span><b>Исходный файл</b><span>Проверить оригинальное имя фотографии</span></div>`,
  macrodesk:`<h3>Разметка макроснимков</h3><div class="prepHelpRows"><b>Обзор сверху</b><span>Выбрать фотографию для нанесения отметок</span><b>Перетащить снимок</b><span>Создать точечную привязку на обзоре</span><b>Точка / рамка</b><span>Указать положение макро и выбрать снимок слева</span></div>`,
  macroselect:`<h3>Фотографии образца</h3><div class="prepHelpRows"><b>ЛКМ</b><span>Выбрать макроснимок либо завершить ожидающую привязку</span><b>Обзор / Макро</b><span>Назначить вид без обязательной привязки</span><b>Цвет</b><span>Выбрать цвет макроотметок, через палитру или градиент</span><b>Число на миниатюре</b><span>Количество обзорных снимков, на которых размещено макро</span></div>`,
  macrooverview:`<h3>Обзоры</h3><div class="prepHelpRows"><b>ЛКМ</b><span>Выбрать обзор для нанесения отметок</span><b>Лента сверху</b><span>Переключаться между обзорами без потери привязок</span></div>`,
  macromarks:`<h3>Отметки макро</h3><div class="prepHelpRows"><b>ЛКМ</b><span>Точечная отметка</span><b>Протянуть ЛКМ</b><span>Прямоугольник; завершить отпусканием</span><b>Shift + ЛКМ</b><span>Квадратная область</span><b>ПКМ по отметке</b><span>Изменить или удалить привязку</span><b>Колесо</b><span>Масштабировать обзор</span><b>СКМ</b><span>Перемещать обзор</span><b>Esc</b><span>Отменить незавершённую отметку</span></div>`
};
const prepHelpSectionsV06=[['Фотография и обрезка','photo'],['Калибровка масштаба','scale'],['Граница образца','boundary'],['Ориентация снимка','orientation'],['Макроснимок и обзор','macrolinks'],['Разметка макроснимков','macrolinks'],['Сведения о снимке','identity']];
function prunePrepSideHelp(root){
 if(moduleName!=='prep')return;
 root.querySelectorAll('.sideGroup').forEach(group=>{
  const h3=group.querySelector('h3');if(!h3)return;
  let id=prepHelpSectionsV06.find(([label])=>h3.textContent.trim()===label)?.[1];
  if(!id)return;
  if(h3.textContent.trim()==='Макроснимок и обзор'){group.remove();return;}
  if(!h3.querySelector('[data-prep-help]'))h3.insertAdjacentHTML('beforeend',`<button class="help miniHelp" data-prep-help="${id}" aria-label="Справка: ${id}">?</button>`);
  // Remove instructional paragraphs only; preserve inputs, actions, measurement values and results.
  group.querySelectorAll(':scope > p, .transformTools > p').forEach(el=>{if(el.textContent.trim().startsWith('Исходный файл:'))return;el.remove()});
 });
 root.querySelectorAll('.linkNotice').forEach(n=>n.remove());
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-prep-help]');if(!b)return;
 e.preventDefault();e.stopImmediatePropagation();
 const panel=$('helpPanel'),owner='prep:'+b.dataset.prepHelp;
 if(!panel.hidden&&panel.dataset.owner===owner){panel.hidden=true;return;}
 panel.dataset.owner=owner;$('helpBody').innerHTML=prepHelpV06[b.dataset.prepHelp]||'';positionPopup(panel,b);
},true);
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||prepSubmode!=='macrodesk'||moduleName!=='prep')return;
 if(deskPendingLink){deskPendingLink=null;updateDeskPendingUI();drawDeskCanvas();}
},true);
function deskImagesFor(p){let cached=deskImageCache.get(p.id);if(cached?.src===p.data&&cached.complete)return cached;let image=new Image();deskImageCache.set(p.id,image);image.onload=()=>requestAnimationFrame(drawDeskCanvas);image.src=p.data;return null}
function deskFitMap(cv,p){let b=cv.getBoundingClientRect(),dpr=devicePixelRatio||1;let w=Math.max(1,Math.floor(b.width*dpr)),hh=Math.max(1,Math.floor(b.height*dpr));if(cv.width!==w||cv.height!==hh){cv.width=w;cv.height=hh}let base=Math.max(.001,Math.min(Math.max(1,b.width-30)/p.w,Math.max(1,b.height-30)/p.h)),f=base*deskZoom;return {x:(b.width-p.w*f)/2+deskPan.x,y:(b.height-p.h*f)/2+deskPan.y,scale:f,width:b.width,height:b.height,dpr};}
function deskPxy(ev){let cv=$('deskCanvas');let b=cv.getBoundingClientRect(),pt={x:ev.clientX-b.left,y:ev.clientY-b.top};return{x:(pt.x-deskMap.x)/deskMap.scale,y:(pt.y-deskMap.y)/deskMap.scale}}
function deskPoint(p,ev){let q=deskPxy(ev);return{x:clamp(q.x,0,p.w),y:clamp(q.y,0,p.h)}}
function currentDeskOverview(){return photoById(deskOverviewId)}
function macroOfDesk(){return project.photos.filter(p=>p.sampleId===deskSampleId&&p.type==='macro')}
function deskCandidates(){return project.photos.filter(p=>p.sampleId===deskSampleId&&p.id!==deskOverviewId)}
function deskPickMacro(){
 // No second picker: the left gallery is the only source of photographs.
 // Pending point/rectangle survives until one photo is selected or Escape is pressed.
 updateDeskPendingUI();
}
function updateDeskPendingUI(){
 const el=$('deskPickState');if(!el)return;
 el.hidden=!deskPendingLink;
 if(deskPendingLink){el.textContent='Выберите макро слева';}
 const list=$('macroDesk')?.querySelector('.deskMacroList');
 if(list)list.classList.toggle('awaitingMacro',!!deskPendingLink);
 const cancel=$('deskPickCancel');if(cancel)cancel.hidden=!deskPendingLink;
}
function refreshDeskColorSelection(){document.querySelectorAll('#macroDesk [data-desk-macro]').forEach(el=>{el.classList.toggle('groupSelected',deskColorSelection.has(el.dataset.deskMacro));el.classList.toggle('selected',deskMacroId===el.dataset.deskMacro);if(deskMacroId===el.dataset.deskMacro)el.setAttribute('aria-current','true');else el.removeAttribute('aria-current')});}
function updateDeskSelectedKind(){
 const p=photoById(deskMacroId),bar=$('deskKindSwitch');if(!bar)return;
 bar.hidden=!p;
 bar.querySelectorAll('[data-desk-kind]').forEach(b=>{b.classList.toggle('active',!!p&&p.type===b.dataset.deskKind);b.disabled=!p});
}

function deskLabel(p){let s=project.samples.find(q=>q.id===deskSampleId);return displayPhotoName(p,s)}
function deskLinks(){let ov=currentDeskOverview();if(!ov)return[];return macroOfDesk().flatMap(m=>macroLinksFor(m,ov.id).map(l=>({m,l})));}
function deskHit(at){for(let x of deskLinks().reverse()){let l=x.l;if(l.kind==='point'&&Math.hypot(at.x-l.point.x,at.y-l.point.y)*deskMap.scale<18)return x;if(l.kind==='area'&&insidePoly(at.x,at.y,l.points))return x;}return null}
function drawDeskCanvas(){if(prepSubmode!=='macrodesk'||moduleName!=='prep')return;let cv=$('deskCanvas'),ov=currentDeskOverview();if(!cv||!ov)return;let im=deskImagesFor(ov);deskMap=deskFitMap(cv,ov);let ctx=cv.getContext('2d'),m=deskMap;ctx.setTransform(m.dpr,0,0,m.dpr,0,0);ctx.clearRect(0,0,m.width,m.height);ctx.fillStyle='#e9edf0';ctx.fillRect(0,0,m.width,m.height);ctx.save();ctx.translate(m.x,m.y);ctx.scale(m.scale,m.scale);if(im){ctx.filter=typeof appearanceCssFilter==='function'?appearanceCssFilter(ov):'none';ctx.drawImage(typeof appearanceSource==='function'?appearanceSource(ov,im):im,0,0,ov.w,ov.h);ctx.filter='none';}
 let font=13/m.scale,rr=10/m.scale;for(let {m:macro,l} of deskLinks()){let isActive=macro.id===deskActiveLinkId||macro.id===deskMacroId;ctx.save();ctx.strokeStyle=colorAlphaV07(safePhotoColor(macro),(project.settings?.macroOpacity??100)/100);ctx.fillStyle=colorAlphaV07(safePhotoColor(macro),(project.settings?.macroOpacity??100)/100);ctx.lineWidth=(isActive?4:2.5)/m.scale;ctx.font=`600 ${font}px Segoe UI, Arial`;let label=deskLabel(macro);if(l.kind==='point'){let q=l.point;ctx.beginPath();ctx.arc(q.x,q.y,rr,0,Math.PI*2);ctx.fill();ctx.fillStyle='white';/* v16 no point numeral overlay */;ctx.fillStyle=safePhotoColor(macro);/* v16 macro label */}else if(l.kind==='area'&&l.points?.length){ctx.beginPath();ctx.moveTo(l.points[0].x,l.points[0].y);for(let i=1;i<l.points.length;i++)ctx.lineTo(l.points[i].x,l.points[i].y);ctx.closePath();ctx.fillStyle=colorAlphaV07(safePhotoColor(macro),0.12*(project.settings?.macroOpacity??100)/100);ctx.fill();v60StrokePoly(ctx,l.points,true);ctx.fillStyle=safePhotoColor(macro);/* v16 macro label */}ctx.restore()}
 if(deskDown?.kind==='area'){let a=deskDown.a,b=deskDown.shift?squareV05(a,deskDown.b||a):deskDown.b||a;ctx.strokeStyle='#157ca5';ctx.lineWidth=2.5/m.scale;ctx.setLineDash([6/m.scale,4/m.scale]);let r=normalizeRect(a,b);ctx.strokeRect(r.x,r.y,r.w,r.h)}ctx.restore();}
let deskResizeObserver=null;
function renderMacroDesk(){let root=$('macroDesk');if(!root)return;
 let sample=project.samples.find(q=>q.id===deskSampleId),ovs=project.photos.filter(q=>q.sampleId===deskSampleId&&q.type==='overview');
 if(!sample||!ovs.length){prepSubmode='arrange';submodeUI();return}
 if(!ovs.some(q=>q.id===deskOverviewId))deskOverviewId=ovs[0].id;
 let candidates=deskCandidates(),oldScroll=root.querySelector('.deskMacroList')?.scrollTop||0,oldOvScroll=root.querySelector('.deskOverviewStrip')?.scrollLeft||0;
 root.innerHTML=`<div class="deskTop"><div><strong>Разметка макро</strong><span>${h(sample.name)}</span></div>
 <div class="row"><button class="help miniHelp" data-prep-help="macrodesk" aria-label="Как разместить макро">?</button><button id="deskUndo" title="Отменить">↶</button><button id="deskRedo" title="Повторить">↷</button><button id="deskReturn">Готово</button></div></div>
 <div class="deskLayout"><aside class="deskMacros"><div class="deskPartTitle"><span>Фотографии образца <small>${candidates.length}</small></span><button class="help miniHelp" data-prep-help="macroselect" aria-label="Выбор макро">?</button></div>
 <div class="deskSelectionTools"><div id="deskKindSwitch" class="segSwitcher miniKindSwitch" ${deskMacroId?'':'hidden'}><button data-desk-kind="overview">Обзор</button><button data-desk-kind="macro">Макро</button></div><div class="deskPickState" id="deskPickState" hidden></div><button class="small" id="deskPickCancel" hidden>Отмена</button></div>
 <div class="deskMacroList">${candidates.map(p=>`<div class="deskMacroTile ${p.id===deskMacroId?'selected':''} ${deskColorSelection.has(p.id)?'groupSelected':''}" data-desk-macro="${h(p.id)}" draggable="true"><div class="deskPhotoThumb">${thumbImg(p)}${macroLinksForOverviewSample(p).length?`<span class="deskLinkBadge" style="background:${safePhotoColor(p)}" title="Размечено на ${macroLinksForOverviewSample(p).length} обзорах">${macroLinksForOverviewSample(p).length}</span>`:(p.type==='macro'?`<span class="deskColorDot" style="background:${safePhotoColor(p)}" title="Цвет макроснимка"></span>`:'')}</div><div><strong>${h(p.label||p.name)}</strong><span>${labelType(p)}</span></div></div>`).join('')||'<div class="deskEmpty">Других фотографий пока нет.</div>'}</div></aside>
 <main class="deskCenter"><div class="deskPartTitle"><span>Обзорные фотографии <small>${ovs.length}</small></span><button class="help miniHelp" data-prep-help="macrooverview" aria-label="Выбор обзора">?</button></div><div class="deskOverviewStrip">${ovs.map(p=>`<button class="deskOverviewTile ${p.id===deskOverviewId?'active':''}" data-desk-overview="${h(p.id)}">${thumbImg(p)}<span>${h(p.label||p.name)}</span></button>`).join('')}</div>
 <div class="deskActionBar"><span class="grow"></span><button id="deskZoomOut">−</button><span id="deskZoomText">${Math.round(deskZoom*100)}%</span><button id="deskZoomIn">+</button></div>
 <div class="deskCanvasWrap"><canvas id="deskCanvas" aria-label="Обзор и размещение макроснимков"></canvas><div id="deskMacroPreview" class="deskMacroPreview" hidden></div></div></main></div>`;
 root.querySelector('.deskMacroList').scrollTop=oldScroll;root.querySelector('.deskOverviewStrip').scrollLeft=oldOvScroll;
 root.querySelector('#deskReturn').onclick=()=>{prepSubmode='arrange';submodeUI()};
 root.querySelector('#deskUndo').onclick=()=>doUndo();root.querySelector('#deskRedo').onclick=()=>doUndo(true);
 root.querySelectorAll('[data-desk-overview]').forEach(b=>b.onclick=()=>{deskOverviewId=b.dataset.deskOverview;deskPendingLink=null;deskMacroId=null;deskActiveLinkId=null;deskPan={x:0,y:0};deskZoom=1;deskDown=null;deskHidePreview();renderMacroDesk()});

 root.querySelectorAll('[data-desk-macro]').forEach(el=>el.onclick=e=>{let id=el.dataset.deskMacro;
  if(deskPendingLink){attachV05Link(photoById(id),currentDeskOverview(),deskPendingLink);return;}
  // Conventional mouse selection: click, Ctrl+click, Shift+click; right click acts on selected group.
  const ordered=[...root.querySelectorAll('[data-desk-macro]')].map(q=>q.dataset.deskMacro);
  if(e.shiftKey && deskSelectionAnchor && ordered.includes(deskSelectionAnchor)){
    if(!e.ctrlKey)deskColorSelection.clear();let a=ordered.indexOf(deskSelectionAnchor),b=ordered.indexOf(id);
    for(let i=Math.min(a,b);i<=Math.max(a,b);i++)deskColorSelection.add(ordered[i]);
  }else if(e.ctrlKey||e.metaKey){
    if(deskColorSelection.has(id))deskColorSelection.delete(id);else deskColorSelection.add(id);deskSelectionAnchor=id;
  }else{deskColorSelection.clear();deskColorSelection.add(id);deskSelectionAnchor=id;}
  deskActiveLinkId=null;deskMacroId=id;
  refreshDeskColorSelection();updateDeskSelectedKind();drawDeskCanvas()});
 root.querySelectorAll('[data-desk-kind]').forEach(b=>b.onclick=()=>{if(deskPendingLink||!deskMacroId)return;safeChangeKindV05([deskMacroId],b.dataset.deskKind);});

 root.querySelector('#deskPickCancel').onclick=()=>{deskPendingLink=null;updateDeskPendingUI();drawDeskCanvas()};
 updateDeskPendingUI();updateDeskSelectedKind();
 root.querySelectorAll('[data-desk-macro]').forEach(el=>{el.ondragstart=e=>{deskMacroId=el.dataset.deskMacro;e.dataTransfer.setData('text/plain',deskMacroId);e.dataTransfer.effectAllowed='copyMove';makeDragImage(photoById(deskMacroId),Math.max(1,v19DragPhotos.length),e)};el.ondragend=()=>{document.querySelector('.deskCanvasWrap')?.classList.remove('batchDragOver')}});
 root.querySelector('#deskZoomIn').onclick=()=>deskChangeZoom(1.3);root.querySelector('#deskZoomOut').onclick=()=>deskChangeZoom(1/1.3);
 let cv=root.querySelector('#deskCanvas');cv.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';cv.parentElement.classList.add('batchDragOver')});cv.addEventListener('dragleave',()=>cv.parentElement.classList.remove('batchDragOver'));
 cv.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();cv.parentElement.classList.remove('batchDragOver');let m=photoById(e.dataTransfer.getData('text/plain')||deskMacroId),ov=currentDeskOverview();if(m&&ov&&m.id!==ov.id){attachV05Link(m,ov,{kind:'point',point:deskPoint(ov,e)});toast('Фотография назначена макро и привязана к обзору')}});
 cv.onwheel=e=>{e.preventDefault();deskChangeZoom(e.deltaY>0?1/1.12:1.12,e)};
 cv.onpointerdown=e=>{if(e.button!==0&&e.button!==1)return;deskHidePreview();let ov=currentDeskOverview(),xy=deskPoint(ov,e);if(e.button===1||e.altKey){deskDown={kind:'pan',client:{x:e.clientX,y:e.clientY},prev:{...deskPan}};cv.setPointerCapture(e.pointerId);return;}
  let hit=deskHit(xy);
  deskDown={kind:'area',a:xy,b:xy,hit,startClient:{x:e.clientX,y:e.clientY},shift:!!e.shiftKey};cv.setPointerCapture(e.pointerId);drawDeskCanvas();};
 cv.onpointermove=e=>{if(deskDown?.kind==='area'){deskDown.b=deskPoint(currentDeskOverview(),e);deskDown.shift=!!e.shiftKey;drawDeskCanvas()}else if(deskDown?.kind==='pan'){deskPan={x:deskDown.prev.x+e.clientX-deskDown.client.x,y:deskDown.prev.y+e.clientY-deskDown.client.y};drawDeskCanvas()}else{let hit=deskHit(deskPoint(currentDeskOverview(),e));deskShowPreview(hit,e)}};
 cv.onpointerup=e=>{if(!deskDown)return;let d=deskDown;deskDown=null;if(d.kind==='area'){
  let b=d.shift||e.shiftKey?squareV05(d.a,d.b):d.b,dist=Math.hypot((e.clientX-d.startClient.x),(e.clientY-d.startClient.y));
  if(dist<7&&d.hit&&!deskMacroId){deskActiveLinkId=d.hit.m.id;deskMacroId=null;deskPendingLink=null;updateDeskPendingUI();updateDeskSelectedKind();root.querySelectorAll('[data-desk-macro]').forEach(x=>x.classList.toggle('selected',x.dataset.deskMacro===deskMacroId));}else if(dist<7){finishDeskLink({kind:'point',point:d.a})}else{let r=normalizeRect(d.a,b);if(r.w>=2&&r.h>=2)finishDeskLink({kind:'area',points:rectPoints(r)});else finishDeskLink({kind:'point',point:d.a})}
 }drawDeskCanvas()};
 cv.onpointercancel=()=>{deskDown=null;drawDeskCanvas()};cv.onpointerleave=deskHidePreview;
 cv.ondblclick=e=>{let hit=deskHit(deskPoint(currentDeskOverview(),e));if(hit){arrangeInspectId=hit.m.id;arrangeInspectZoom=1;showInspect()}};
 if(deskResizeObserver)deskResizeObserver.disconnect();deskResizeObserver=new ResizeObserver(()=>requestAnimationFrame(drawDeskCanvas));deskResizeObserver.observe(root.querySelector('.deskCanvasWrap'));requestAnimationFrame(drawDeskCanvas);
}

function deskChangeZoom(factor,ev){let b=$('deskCanvas')?.getBoundingClientRect(),m=deskMap;if(ev&&m&&b){let x=ev.clientX-b.left,y=ev.clientY-b.top,ov=currentDeskOverview(),qx=(x-m.x)/m.scale,qy=(y-m.y)/m.scale;let next=clamp(deskZoom*factor,.35,8),f=m.scale*next/deskZoom;deskPan.x=x-b.width/2-(qx-ov.w/2)*f;deskPan.y=y-b.height/2-(qy-ov.h/2)*f;deskZoom=next;}else deskZoom=clamp(deskZoom*factor,.35,8);drawDeskCanvas();let t=$('deskZoomText');if(t)t.textContent=Math.round(deskZoom*100)+'%'}
function deskHidePreview(){clearTimeout(deskHoverTimer);deskHoverTimer=null;deskHovered=null;let el=$('deskMacroPreview');if(el)el.hidden=true}
function deskShowPreview(hit,e){let id=hit?.m?.id;if(id===deskHovered)return;deskHidePreview();if(!hit)return;deskHovered=id;let x=e.clientX,y=e.clientY;deskHoverTimer=setTimeout(()=>{if(id!==deskHovered||prepSubmode!=='macrodesk')return;let el=$('deskMacroPreview'),p=photoById(id),wrap=$('deskCanvas').parentElement,b=wrap.getBoundingClientRect();if(!el||!p)return;el.innerHTML=`<img src="${p.data}" alt="${h(p.name)}"><strong>${h(deskLabel(p))}</strong>`;el.style.left=Math.max(8,Math.min(b.width-340,x-b.left+28))+'px';el.style.top=Math.max(8,Math.min(b.height-290,y-b.top+20))+'px';el.hidden=false;},300)}
function deskContextMenu(e){if(prepSubmode!=='macrodesk'||!e.target.closest('#deskCanvas'))return;deskHidePreview();let hit=deskHit(deskPoint(currentDeskOverview(),e));if(!hit)return;let {m,l}=hit;deskActiveLinkId=m.id;const switchKind=kind=>{let ov=currentDeskOverview(),points=l.kind==='area'?l.points:null,point=l.kind==='point'?l.point:(points?{x:(Math.min(...points.map(p=>p.x))+Math.max(...points.map(p=>p.x)))/2,y:(Math.min(...points.map(p=>p.y))+Math.max(...points.map(p=>p.y)))/2}:{x:ov.w/2,y:ov.h/2});if(kind==='point')attachMacroLink(m,ov,{kind:'point',point});else {let rr={x:point.x-ov.w*.045,y:point.y-ov.h*.045,w:ov.w*.09,h:ov.h*.09};attachMacroLink(m,ov,{kind:'area',points:kind==='area'&&points?points:rectPoints(rr)})}};
 contextMenu(e.clientX,e.clientY,[['Открыть макроснимок',()=>{current=m.id;prepSubmode='process';setMode('prep')}],['Изменить обозначение',()=>editText('Обозначение макро',m.label||'',name=>{pushStructure();m.label=name;sync()})],null,['Разместить точкой',()=>{deskTool='auto';switchKind('point')}],['Разместить областью',()=>{deskTool='auto';switchKind('area')}],['Указать другое место',()=>{deskTool='auto';deskMacroId=m.id;renderMacroDesk();toast('Щёлкните новое место или протяните область')}],null,['Удалить привязку',()=>removeMacroLink(m,currentDeskOverview())]]);
}
// Old capture context handler is made aware of these independent workspaces.
const v04OldOpen=openProjectBytes;
openProjectBytes=async function(file,handle=null){return v04OldOpen(file,handle)};
// Expedite a common workflow without requiring a fixed sequence: crop -> boundary -> scale.
// A photograph which is already prepared may skip any operation.
const v4ApplyCrop=applyCrop;
applyCrop=function(){return v4ApplyCrop()};
const v4CommitShape=commitShape;
commitShape=function(kind,points){v4CommitShape(kind,points);if(kind==='surface'&&moduleName==='prep'&&prepSubmode==='process'&&!pxPerMm(selected())){tool='scale';renderTools();renderSide();toast('Граница задана. Отметьте по линейке две точки масштаба.')}};

// Macro label / link migration does not require changing project JSON schema.
window.APP_DEBUG_V06={openMacroDesk,renderArrangement,attachMacroLink,macroLinksFor,assignBatch,changeKind,selected:()=>[...librarySelection],getDesktop:()=>({sampleId:deskSampleId,overviewId:deskOverviewId,macroId:deskMacroId,tool:deskTool}),getThumbCount:()=>smallPhotos.size,selection:()=>[...librarySelection],pending:()=>deskPendingLink};
submodeUI();


// v0.7: macro colors belong to photographs, not links, and persist through .ccproj.
const photoPaletteV07=['#247b87','#d97706','#9333ea','#d12d51','#168044','#245dc6','#a25a18','#697586','#db49a1','#71a92b'];
function safePhotoColor(p){let c=p?.markColor||photoPaletteV07[Math.abs(project.photos.filter(q=>q.sampleId===p?.sampleId&&q.type==='macro').indexOf(p))%photoPaletteV07.length];return /^#[0-9a-fA-F]{6}$/.test(c)?c:'#247b87'}
function colorAlphaV07(hex,opacity){const n=parseInt(hex.slice(1),16);return`rgba(${n>>16},${(n>>8)&255},${n&255},${opacity})`}
function macroLinksForOverviewSample(p){return(p.links||[]).filter(l=>l.kind!=='none'&&project.photos.some(q=>q.id===l.overviewId&&q.sampleId===p.sampleId))}
function createSampleV07(ids){if(ids.length)assignBatch(ids,null,true);else editText('Название образца',`Образец ${project.samples.length+1}`,name=>{pushStructure();project.samples.push({id:uid('s'),name});sync()})}
// v0.8: compact, mouse-anchored palette modeled on Adhesion Bank v99.
// This picker is shared by Processing, Grouping and Macro annotation workspaces.
let photoColorDraft='#247b87';
let v113PaletteOwner=null,v113PaletteAnchor=null;
function closePhotoColorPopover(){let p=document.getElementById('photoColorPopover');if(p)p.hidden=true;v113PaletteAnchor?.setAttribute('aria-expanded','false');v113PaletteOwner=null;v113PaletteAnchor=null;}
function v113PaletteToggle(owner,anchor=null){const p=document.getElementById('photoColorPopover');if(p&&!p.hidden&&v113PaletteOwner===owner&&(!anchor||!v113PaletteAnchor||anchor===v113PaletteAnchor)){closePhotoColorPopover();return false}closePhotoColorPopover();v113PaletteOwner=owner;v113PaletteAnchor=anchor;anchor?.setAttribute('aria-expanded','true');return true;}
function openPhotoColorEditor(ids,x=null,y=null){
 ids=[...new Set(ids)].filter(id=>photoById(id));if(!ids.length)return;
 const anchor=x instanceof Element?x:null;const owner='photo:'+ids.slice().sort().join('|');if(!v113PaletteToggle(owner,anchor))return;
 if(anchor){const rect=anchor.getBoundingClientRect();x=rect.right;y=rect.top;}const initial=safePhotoColor(photoById(ids[0]));photoColorDraft=initial;
 let pop=document.getElementById('photoColorPopover');if(!pop){pop=document.createElement('div');pop.id='photoColorPopover';pop.className='photoColorPopover';document.body.append(pop);}
 pop.innerHTML=`<div class="photoColorTitle">Цвет${ids.length>1?' · '+ids.length+' фото':''}</div>
 <div class="photoColorPresets">${['#2F71B4','#CF7C0B','#168044','#8063D9','#B95B25','#287B83','#AA3077','#45546A'].map(c=>`<button type="button" class="photoColorPreset" data-photo-color="${c}" style="background:${c}" title="Применить цвет" aria-label="Применить цвет"></button>`).join('')}</div>
 <div class="photoColorSectionTitle">Градиент</div><canvas class="photoColorCanvas" width="228" height="128" aria-label="Градиент цветов"></canvas>
 <div class="photoColorFoot"><i class="photoColorPreview"></i><button type="button" class="small primary photoColorApply">Применить</button></div>`;
 const preview=pop.querySelector('.photoColorPreview');
 const renderValue=hex=>{photoColorDraft=hex;preview.style.background=hex;};
 const apply=()=>{pushStructure();ids.forEach(id=>{const p=photoById(id),g=typeof v18GroupFor==='function'?v18GroupFor(p):null;if(g){g.markColor=photoColorDraft;v18Members(g).forEach(m=>m.markColor=photoColorDraft)}else p.markColor=photoColorDraft});closePhotoColorPopover();sync()};
 renderValue(initial);
 const canvas=pop.querySelector('.photoColorCanvas'),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,grad=ctx.createLinearGradient(0,0,w,0);
 ['#ff0000','#ffff00','#00ff00','#00ffff','#0000ff','#ff00ff','#ff0000'].forEach((c,i)=>grad.addColorStop(i/6,c));ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 const shade=ctx.createLinearGradient(0,0,0,h);shade.addColorStop(0,'white');shade.addColorStop(.5,'#ffffff00');shade.addColorStop(.51,'#00000000');shade.addColorStop(1,'black');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
 pop.querySelectorAll('[data-photo-color]').forEach(b=>b.onclick=()=>{renderValue(b.dataset.photoColor);apply()});
 const hex=v=>'#'+[v[0],v[1],v[2]].map(n=>n.toString(16).padStart(2,'0')).join('');
 const pick=e=>{let r=canvas.getBoundingClientRect(),px=Math.max(0,Math.min(w-1,Math.round((e.clientX-r.left)*w/r.width))),py=Math.max(0,Math.min(h-1,Math.round((e.clientY-r.top)*h/r.height))),data=ctx.getImageData(px,py,1,1).data;renderValue(hex(data))};
 canvas.addEventListener('pointerdown',e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);pick(e);const move=ev=>pick(ev),up=ev=>{pick(ev);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);};canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up)});
 pop.querySelector('.photoColorApply').onclick=apply;
 pop.hidden=false;let px=Number.isFinite(x)?x:Math.round(innerWidth/2),py=Number.isFinite(y)?y:Math.round(innerHeight/2);
 requestAnimationFrame(()=>{let r=pop.getBoundingClientRect();pop.style.left=Math.max(6,Math.min(innerWidth-r.width-6,px+12))+'px';pop.style.top=Math.max(6,Math.min(innerHeight-r.height-6,py+8))+'px';});
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#photoColorPopover')&&!e.target.closest('#appContext')&&!v113PaletteAnchor?.contains(e.target))closePhotoColorPopover();},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePhotoColorPopover();},true);
// Manual QA entrypoint for selector state and palette without saving any data.
window.APP_DEBUG_V08={getMacroColorSelection:()=>[...deskColorSelection],getLibraryColorSelection:()=>[...librarySelection],openPhotoColorEditor};

