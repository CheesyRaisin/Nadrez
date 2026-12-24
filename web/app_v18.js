'use strict';
/* v18: spatial macro groups, original GOST examples, explicit and compact assessment.
 * The Bank workspace is deliberately not modified. Existing .ccproj values survive. */
const v18RefBlister=Array.from({length:4},(_,i)=>i+2).flatMap(s=>Array.from({length:4},(_,j)=>({size:s,score:j+2,url:`/ref/blister_p${j+2}_s${s}.png`,label:`П${j+2} (S${s})`,page:33+s})));
const v18RefRust=Array.from({length:5},(_,j)=>({score:j+1,url:`/ref/rust_k${j+1}.png`,label:`К${j+1} (Ri ${j+1})`,page:40+j}));
function v18GroupFor(p){return p?.macroGroupId?v16Groups().find(g=>g.id===p.macroGroupId&&g.sampleId===p.sampleId)||null:null}
function v18Members(g){return project.photos.filter(p=>p.sampleId===g.sampleId&&p.type==='macro'&&p.macroGroupId===g.id)}
function v18Leader(g){return v18Members(g)[0]||null}
function v18FixGroup(g){if(!g)return;
 const members=v18Members(g);if(!Array.isArray(g.v18Links)){
  const byOverview=new Map();for(const m of members)for(const link of (m.links||[])){if(link.overviewId&&!byOverview.has(link.overviewId))byOverview.set(link.overviewId,objCopy(link))}
  g.v18Links=[...byOverview.values()];
 }
 if(!g.markColor&&members[0]?.markColor)g.markColor=members[0].markColor;
 if(!g.markColor)g.markColor=v18OldPhotoColor(members[0]);
}
// Group photos are alternate magnifications of ONE physical place. The anchor is
// stored on the group, never on multiple member thumbnails.
const v18OldMacroLinks=macroLinksFor;
macroLinksFor=function(m,overviewId){const g=v18GroupFor(m);if(!g)return v18OldMacroLinks(m,overviewId);
 v18FixGroup(g);return v18Leader(g)?.id===m.id?g.v18Links.filter(l=>l.overviewId===overviewId&&l.kind!=='none'):[]};
const v18OldPhotoColor=safePhotoColor;
safePhotoColor=function(m){const g=v18GroupFor(m);return g?.markColor||v18OldPhotoColor(m)};
const v18OldMapCoordinates=mapAllCoordinates;
mapAllCoordinates=function(p,fn){v18OldMapCoordinates(p,fn);if(p?.type!=='overview')return;
 for(const g of v16Groups())for(const l of g.v18Links||[]){if(l.overviewId!==p.id)continue;if(l.kind==='point')l.point=fn(l.point);else if(Array.isArray(l.points))l.points=l.points.map(fn)};
};
function v18NormalizeGroups(){for(const g of v16Groups()){if(!g.id)continue;
 // Legacy nesting represented semantic subgroups; the new model only accepts
 // physical locations, so preserve old groups but do not silently merge photos.
 if(v18Members(g).length)v18FixGroup(g);
 }}
// Choose a free display colour for an independent macro location. Existing explicit
// colours are preserved; groups and standalone photos are different entities.
function v45FreeMacroColor(sampleId,avoid=[]){
 const used=new Set([...project.photos.filter(p=>p.sampleId===sampleId&&p.type==='macro').map(p=>safePhotoColor(p).toLowerCase()),...avoid.map(c=>String(c).toLowerCase())]);
 const free=photoPaletteV07.find(c=>!used.has(c.toLowerCase()));if(free)return free;
 for(let i=0;i<360;i++){const a=(i*137.508)%360*Math.PI/180;const c='#'+[0,2,4].map(k=>Math.round(135+80*Math.cos(a+k*Math.PI/3)).toString(16).padStart(2,'0')).join('');if(!used.has(c))return c;}
 return '#247b87';
}
function v18NewGroup(ids){const members=[...new Set(ids)].map(photoById).filter(p=>p?.type==='macro');
 if(members.length<2||new Set(members.map(p=>p.sampleId)).size!==1){toast('Выберите хотя бы два макроснимка одного образца');return}
 pushStructure();const groups=v16Groups(),sampleId=members[0].sampleId;
 const id=uid('mg');let n=1;while(groups.some(g=>g.sampleId===sampleId&&g.name==='Макроучасток №'+n))n++;
 const g={id,name:'Макроучасток №'+n,sampleId,parentId:null,markColor:v45FreeMacroColor(sampleId),v18Links:[]};
 for(const m of members){let prev=v18GroupFor(m);if(prev){v18FixGroup(prev);for(const l of prev.v18Links)if(!g.v18Links.some(x=>x.overviewId===l.overviewId))g.v18Links.push(objCopy(l))}
 else for(const l of m.links||[])if(!g.v18Links.some(x=>x.overviewId===l.overviewId))g.v18Links.push(objCopy(l));}
 groups.push(g);for(const m of members){m.macroGroupId=id;m.markColor=g.markColor;}
 project.settings.macroGroups=groups.filter(old=>old.id===id||v18Members(old).length>0);
 deskMacroId=members[0].id;deskColorSelection.clear();members.forEach(p=>deskColorSelection.add(p.id));deskSelectionAnchor=deskMacroId;
 sync();if(prepSubmode==='macrodesk')renderMacroDesk();toast('Группа объединена в одну пространственную привязку');return g;
}
v16MakeGroup=v18NewGroup;
function v18RemoveGroup(id,withPhotos=false){const g=v16Groups().find(g=>g.id===id);if(!g)return;
 const remove=()=>{pushStructure();const members=v18Members(g);
  if(withPhotos){const ids=new Set(members.map(m=>m.id));project.photos=project.photos.filter(p=>!ids.has(p.id));for(const d of project.photos)if(Array.isArray(d.macroIds))d.macroIds=d.macroIds.filter(id=>!ids.has(id));}
  else for(const p of members){const color=v45FreeMacroColor(p.sampleId);p.macroGroupId=null;p.markColor=color;p.links=objCopy(g.v18Links||[]);p.link=p.links.at(-1)||{kind:'none'}}
  project.settings.macroGroups=v16Groups().filter(x=>x.id!==id);librarySelection.clear();deskColorSelection.clear();deskMacroId=null;sync();if(prepSubmode==='macrodesk')renderMacroDesk()};
 if(withPhotos)ask('Удалить группу «'+g.name+'» вместе с '+v18Members(g).length+' фотографиями?',remove);else remove();
}
v16ClearGroup=function(id){v18RemoveGroup(id,false)};
function v18MemberTransfer(p,target){const g=v16Groups().find(g=>g.id===target);if(!g||p?.type!=='macro'||p.sampleId!==g.sampleId)return toast('Переносить можно только макро одного образца');
 if(p.macroGroupId===g.id)return;pushStructure();v18FixGroup(g);p.macroGroupId=g.id;p.markColor=g.markColor;
 project.settings.macroGroups=v16Groups().filter(x=>x.id===g.id||v18Members(x).length>0);
 sync();if(prepSubmode==='macrodesk')renderMacroDesk();toast('Макроснимок перемещён в группу «'+g.name+'»')}
// Placement of any group member relocates the group's spatial marker. Keep the
// selected member active, so it can be repeatedly placed.
const v18OldAttachV05=attachV05Link;
attachV05Link=function(m,ov,l){const group=v18GroupFor(m);if(!group)return v18OldAttachV05(m,ov,l);
 v18FixGroup(group);pushStructure();group.v18Links=group.v18Links.filter(x=>x.overviewId!==ov.id);group.v18Links.push({...objCopy(l),overviewId:ov.id});
 deskMacroId=m.id;deskActiveLinkId=null;deskPendingLink=null;deskColorSelection.clear();deskColorSelection.add(m.id);sync();if(prepSubmode==='macrodesk')renderMacroDesk();};
const v18OldRemoveExact=v13RemoveExactMacroLink;
v13RemoveExactMacroLink=function(m,ov,l){const group=v18GroupFor(m);if(!group)return v18OldRemoveExact(m,ov,l);
 pushStructure();group.v18Links=(group.v18Links||[]).filter(link=>link!==l&&link.overviewId!==ov.id);deskActiveLinkId=null;sync();if(prepSubmode==='macrodesk')renderMacroDesk();};
// Naming: show group title on its single marker, not the photo index.
const v18OldV17Label=v17Label;
v17Label=function(c,text,anchor,options,used,scale,W,H){if(options?.macro){const group=v18GroupFor(options.owner);if(group)text=group.name;if((group?v18Members(group):[options.owner]).some(p=>p&&((p.defects||[]).length||Object.values(p.v19Grid?.byType||{}).some(keys=>Array.isArray(keys)&&keys.length))))text+='  ◆';options={...options,color:safePhotoColor(options.owner)};const alpha=(Number(project.settings?.macroOpacity??100))/100;c.save();c.globalAlpha*=alpha;try{return v18OldV17Label(c,text,anchor,options,used,scale,W,H)}finally{c.restore()}}
 return v18OldV17Label(c,text,anchor,options,used,scale,W,H)};
// Group gallery: a small index of alternate magnifications within one preview.
function v18PreviewPhotoIds(p){const g=v18GroupFor(p);return g?v18Members(g):[p]}
function v18PreviewEnhance(el,id){const p=photoById(id);if(!p)return;const g=v18GroupFor(p);if(!g)return;
 const photos=v18Members(g),stage=el.querySelector('img');if(!stage||photos.length<2)return;
 if(el.dataset.v18Group===g.id&&el.querySelector('.v18PreviewTabs'))return;
 el.dataset.v18Group=g.id;let header=el.querySelector('strong');if(header)header.textContent=g.name;
 const bar=document.createElement('div');bar.className='v18PreviewTabs';bar.innerHTML=photos.map((photo,i)=>`<button type="button" data-v18-preview-id="${h(photo.id)}" ${photo.id===id?'class="active"':''} title="${h(photo.name)}">${i+1}</button>`).join('');
 const host=el.querySelector('.v11PreviewImage')||stage;host.after(bar);
 bar.addEventListener('pointerdown',e=>e.stopPropagation(),true);bar.addEventListener('click',e=>{const button=e.target.closest('button[data-v18-preview-id]');if(!button)return;
  e.stopPropagation();const other=photoById(button.dataset.v18PreviewId);if(!other)return;
  stage.src=other.data;stage.style.transform='';el.dataset.v17Scale='1';el.dataset.v17PanX='0';el.dataset.v17PanY='0';bar.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b===button));},true);
}
const v18PreviewObserverSet=new WeakSet();
function v18ObservePreview(el,id){if(!el||v18PreviewObserverSet.has(el))return;
 v18PreviewObserverSet.add(el);
 const mo=new MutationObserver(()=>{if(el.hidden)return;const active=id==='macroPreview'?hoveredMacroId:deskHovered;if(!active)return;
  const g=v18GroupFor(photoById(active));if(g&&!el.querySelector('.v18PreviewTabs'))v18PreviewEnhance(el,active)});
 mo.observe(el,{childList:true,subtree:false});
}
v18ObservePreview($('macroPreview'),'macroPreview');
const v18PreviewOriginalDeskShow=deskShowPreview;
let v18PreviewPending=null;
deskShowPreview=function(hit,e){
  v18PreviewOriginalDeskShow(hit,e);
  clearTimeout(v18PreviewPending);
  if(!hit?.m)return;
  v18PreviewPending=setTimeout(()=>{
    const el=$('deskMacroPreview');if(!el||el.hidden)return;
    v18PreviewEnhance(el,hit.m.id);
  },410);
};

// Enhance both photo lists with explicit group affordances. Reuse existing
// group wrapping so the sample tree still owns every photo.
const v18OldRenderList=renderList;
renderList=function(){v18OldRenderList();if(!['analysis','prep'].includes(moduleName))return;
 for(const wrap of document.querySelectorAll('#photoList .v16PhotoMacroGroup')){
  const g=v16Groups().find(x=>x.id===wrap.dataset.macroGroup);if(!g)continue;
  wrap.classList.add('v18SpatialGroup');wrap.style.setProperty('--group-color',g.markColor||'#237e98');
  const head=wrap.querySelector('.v16PhotoGroupHeader');if(!head)continue;
  head.innerHTML=`<strong>${h(g.name)}</strong><span>${v18Members(g).length} макро · 1 участок</span><button class="v18GroupAction" title="Действия с группой">⋯</button>`;
  head.querySelector('button').onclick=e=>{e.stopPropagation();const r=e.target.getBoundingClientRect();v18GroupMenu(g,r.left,r.bottom)};
 }
};
function v18GroupMenu(g,x,y){contextMenu(x,y,[
 ['Переименовать',()=>editText('Название макроучастка',g.name,name=>{pushStructure();g.name=name;sync();if(prepSubmode==='macrodesk')renderMacroDesk()})],
 ['Удалить группу (фото оставить)',()=>v18RemoveGroup(g.id,false)],
 ['Удалить группу с фотографиями',()=>v18RemoveGroup(g.id,true)]
])}
// The original desk gallery is re-wrapped by v16, so decorate AFTER v17.
const v18OldDesk=renderMacroDesk;
renderMacroDesk=function(){v18OldDesk();v18ObservePreview($('deskMacroPreview'),'deskMacroPreview');if(prepSubmode!=='macrodesk')return;
 for(const wrap of document.querySelectorAll('#macroDesk .v16MacroGroup')){
  const g=v16Groups().find(x=>x.id===wrap.dataset.macroGroup);if(!g)continue;wrap.classList.add('v18SpatialGroup');wrap.style.setProperty('--group-color',g.markColor||'#237e98');
  const head=wrap.querySelector('.v16MacroGroupHead');const strong=head?.querySelector('strong');if(strong)strong.textContent=g.name;
  const menu=head?.querySelector('.v16GroupMore');if(menu)menu.onclick=e=>{e.stopPropagation();const r=e.target.getBoundingClientRect();v18GroupMenu(g,r.left,r.bottom)};
 }
};
const v18OldPhotoMenu=photoContextItems;
photoContextItems=function(p,ids=[p.id],at=null){const items=v18OldPhotoMenu(p,ids,at);
 const macros=[...new Set(ids)].map(photoById).filter(q=>q?.type==='macro');
 const allowed=macros.length===ids.length&&macros.every(q=>q.sampleId===p.sampleId);
 if(!allowed)return items;
 const own=v18GroupFor(p),others=v16Groups().filter(g=>g.sampleId===p.sampleId&&g.id!==own?.id);
 const header=[];
 if(macros.length>=2)header.push(['Сделать общий макроучасток ('+macros.length+' фото)',()=>v18NewGroup(ids)]);
 if(ids.length===1)header.push(...others.map(g=>['Переместить в группу: '+g.name,()=>v18MemberTransfer(p,g.id)]));
 if(own)header.push(['Действия с группой: '+own.name,()=>{const r=document.querySelector('#photoList [data-macro-group="'+own.id+'"]')?.getBoundingClientRect();v18GroupMenu(own,at?.x||r?.left||180,at?.y||r?.bottom||140)}]);
 return [...header,...items];
};
const v18OldProcessMenu=processPhotoContextItemsV10;
processPhotoContextItemsV10=function(p,ids,x,y){const items=v18OldProcessMenu(p,ids,x,y);if(p?.type!=='macro')return items;
 const macros=ids.map(photoById).filter(x=>x?.type==='macro');if(macros.length!==ids.length)return items;
 const groupItems=[];if(macros.length>=2)groupItems.push(['Сделать общий макроучасток ('+macros.length+' фото)',()=>v18NewGroup(ids)]);
 if(ids.length===1)for(const g of v16Groups().filter(g=>g.sampleId===p.sampleId&&g.id!==p.macroGroupId))groupItems.push(['Перенести в '+g.name,()=>v18MemberTransfer(p,g.id)]);
 return [...groupItems,...items];
};
// Defect resize cursor: corners visibly differ from moving the whole contour.
canvas.addEventListener('pointermove',e=>{if(moduleName!=='analysis'||v17Edit)return;const p=selected();if(!p)return;
 const at=screenToPhoto(pathPoint(e));const hit=v17DefectHit(p,at);
 if(hit&&hit.corner>=0)canvas.style.cursor=hit.defect.points?.length===4?(hit.corner%2?'nesw-resize':'nwse-resize'):'crosshair';
},false);
// Corner checks must win over old move cursors, which run during capture.
canvas.addEventListener('pointermove',e=>{if(moduleName!=='analysis'||v17Edit)return;const p=selected();if(!p)return;let hit=v17DefectHit(p,screenToPhoto(pathPoint(e)));
 if(hit?.corner>=0)queueMicrotask(()=>{if(!v17Edit&&moduleName==='analysis')canvas.style.cursor=hit.defect.points?.length===4?(hit.corner%2?'nesw-resize':'nwse-resize'):'crosshair'});
},true);
// Overlay toggles: hide ALL macro geometry and leader lines; opacity affects
// both stroke and fill while preserving the original photo's colors.
const v18OldV17CanvasLabels=v17CanvasLabels;
v17CanvasLabels=function(){if(project.settings?.macroVisible===false&&selected()?.type==='overview'){
 // Defect labels still need to be visible: temporarily use a filtered macro list.
 const before=macroLinksFor;macroLinksFor=()=>[];try{return v18OldV17CanvasLabels()}finally{macroLinksFor=before}
 }return v18OldV17CanvasLabels()};
const v18OldV17DeskLabels=v17DeskLabels;
v17DeskLabels=function(){if(project.settings?.macroVisible===false){v17DeskLabelHits=[];return}return v18OldV17DeskLabels()};
// The base painter has its own geometry layer; skip it by filtering macro links
// during that drawing cycle instead of rewriting the entire canvas renderer.
const v18OldRenderCanvas=renderCanvas;
renderCanvas=function(){if(project.settings?.macroVisible===false){const orig=macroLinksFor;macroLinksFor=()=>[];try{v18OldRenderCanvas()}finally{macroLinksFor=orig}}else v18OldRenderCanvas()};
const v18OldDrawDesk=drawDeskCanvas;
drawDeskCanvas=function(){if(project.settings?.macroVisible===false){const old=deskLinks;deskLinks=()=>[];try{v18OldDrawDesk()}finally{deskLinks=old}}else v18OldDrawDesk()};
function v18MacroControls(){if(moduleName!=='analysis')return;const panel=document.querySelector('.v12OpacityGroup');if(!panel)return;
 panel.querySelectorAll('.v12OpacityLabel').forEach(x=>x.remove());
 if(panel.querySelector('.v18MacroOptions'))return;
 const visible=project.settings?.macroVisible!==false,opacity=Number(project.settings?.macroOpacity??100);
 let div=document.createElement('div');div.className='v18MacroOptions';div.innerHTML=`<div class="v18ToggleLine"><button type="button" class="small ${visible?'active':''}" data-v18-toggle="on">Показать</button><button type="button" class="small ${!visible?'active':''}" data-v18-toggle="off">Скрыть</button></div><label>Прозрачность отметок <span>${opacity}%</span><input type="range" min="0" max="100" step="5" value="${opacity}"></label><div class="v18ColorHint">Цвета отметок задаются у макроснимков и групп слева.</div>`;
 panel.append(div);const colors=panel.querySelector('.v12MacroColors');if(colors){panel.append(colors);colors.classList.add('v18ColorList')}div.querySelectorAll('[data-v18-toggle]').forEach(b=>b.onclick=()=>{project.settings.macroVisible=b.dataset.v18Toggle==='on';renderSide();renderCanvas()});
 div.querySelector('input').oninput=e=>{project.settings.macroOpacity=Number(e.target.value);div.querySelector('label span').textContent=e.target.value+'%';renderCanvas()};
}
// Original figures from the user's ГОСТ PDF, pages 35-38,40-44. No synthetic
// patterns: each thumbnail corresponds to exactly one published calibration.
let v18GalleryType='blister',v18GallerySize=4,v18GalleryFor='defect';
function v18StandardThumbs(type,size){if(type==='blister')return v18RefBlister.filter(x=>x.size===size);if(type==='corrosion')return v18RefRust;return []}
function v18SetMarkGrade(p,d,quantity,size){pushHistoryFor(p);d.v16Grade={...d.v16Grade,quantity:String(quantity),size:size==null?'':String(size),standard:'gost'};sync()}
function v18NormGallery(p,d){const type=d?.type||'blister',v=d?.v16Grade||{},norm=type==='blister'?'П':'К';
 const box=document.createElement('section');box.className='v18NormGallery';
 const s=type==='blister'?(Number(v.size)||4):null,items=v18StandardThumbs(type,s),note=type==='blister'?'ГОСТ 9.407-2015, рисунки Д.1-Д.4 (стр. 29-32).':'ГОСТ 9.407-2015, рисунки Ж.1-Ж.5 (стр. 34-38).';
 box.innerHTML=`<div class="v18NormTitle"><strong>Эталоны ГОСТ</strong><small>${h(note)}</small></div>${type==='blister'?`<label class="v18NormSizeLabel">Размер вздутий <select class="v18BlisterSize">${[2,3,4,5].map(i=>`<option ${s===i?'selected':''} value="${i}">S${i}</option>`).join('')}</select></label>`:''}<div class="v18NormSamples">${items.map(x=>`<button type="button" data-v18-grade="${x.score}" class="v18NormSample ${String(v.quantity)===String(x.score)?'selected':''}" title="Оригинальная таблица стандарта, стр. ${x.page}"><img src="${x.url}" loading="lazy" alt="${x.label}"><span>${x.label}</span></button>`).join('')}</div><small class="v18StandardFoot">Выберите изображение, наиболее близкое к исследуемому участку. Фотографии извлечены из загруженного экземпляра ГОСТ.</small>`;
 if(type==='blister')box.querySelector('.v18BlisterSize').onchange=e=>{v18GallerySize=+e.target.value;d.v16Grade={...d.v16Grade,size:String(v18GallerySize)};v18RefreshEditor()};
 box.querySelectorAll('[data-v18-grade]').forEach(b=>b.onclick=()=>v18SetMarkGrade(p,d,b.dataset.v18Grade,type==='blister'?s:v.size));
 return box;
}
function v18RefreshEditor(){renderSide();renderCanvas()}
function v18NewInspectionEditor(p,d,root){
 const old=root.querySelector('.v16Inspect');if(old)old.remove();
 const g=d.v16Grade||{};
 const wrap=document.createElement('section');wrap.className='v18Inspector';
 wrap.innerHTML=`<div class="v18InspectHead"><strong>Дефект №${p.defects.filter(x=>x.type===d.type).indexOf(d)+1}</strong><span>${h(v13TypeName(d.type))}</span></div><div class="v18MarkMeta"><label>Распространённость ${v16ScoreSelect(g.quantity,'quantity','v18Q')}</label><label>Размер ${v16ScoreSelect(g.size,'size','v18S')}</label></div><div class="v18Result">${h(v16Code(g.quantity,g.size,d.type,g.standard))||'Оценка не назначена'}</div>`;
 root.append(wrap);
 // A measured diameter/linear extent always belongs to the selected defect.
 const measureTitle=d.type==='blister'?'Диаметр пузыря':d.type==='corrosion'?'Линейный размер очага':d.type==='crack'?'Протяжённость трещины':'Линейный размер дефекта';
 const refs=(p.measures||[]).filter(m=>m.defectId===d.id&&m.points?.length>=2),mm=pxPerMm(p);
 let measure=document.createElement('div');measure.className='v18MeasureBlock';
 measure.innerHTML=`<strong>${measureTitle}</strong><div class="v18MeasureActions"><button type="button" class="small" data-v18-measure="measure-line">Линейка</button><button type="button" class="small" data-v18-measure="measure-poly">Ломаная</button></div><div class="v18MeasureList">${refs.length?refs.map(m=>`<div><span>${h(m.name||'Размер')}</span><b>${h(formatMeasure(p,m))}</b><button type="button" class="small" data-v18-use-measure="${h(m.id)}">Как типичный</button></div>`).join(''):'<small>Измерений этого дефекта пока нет.</small>'}</div><small>Сначала выберите дефект. Новая линейка или ломаная будет закреплена за ним.</small>`;
 wrap.append(measure);
 measure.querySelectorAll('[data-v18-measure]').forEach(b=>b.onclick=()=>{selectedDefect=d.id;tool=b.dataset.v18Measure;draft=[];drawDrag=null;renderTools();renderCanvas();toast('Измерение относится к выбранному дефекту')});
 measure.querySelectorAll('[data-v18-use-measure]').forEach(b=>b.onclick=()=>{let m=refs.find(x=>x.id===b.dataset.v18UseMeasure);if(!m)return;pushHistoryFor(p);d.sizeMm=mmMeasure(p,m);sync()});
 const save=()=>{pushHistoryFor(p);d.v16Grade={...d.v16Grade,quantity:wrap.querySelector('.v18Q').value,size:wrap.querySelector('.v18S').value,standard:'gost'};wrap.querySelector('.v18Result').textContent=v16Code(d.v16Grade.quantity,d.v16Grade.size,d.type,'gost')||'Оценка не назначена';v16RefreshGradeBadges()};
 wrap.querySelectorAll('select').forEach(s=>s.onchange=save);
 if(['blister','corrosion'].includes(d.type))wrap.append(v18NormGallery(p,d));
 if(d.points?.length){const image=document.createElement('div');image.className='v18SelectedPatch';image.innerHTML='<strong>Исследуемая область</strong><div>Обработка изображения…</div>';wrap.prepend(image);
   v16ActualPatch(p,d).then(src=>{if(!image.isConnected)return;const target=image.querySelector('div');target.replaceChildren();if(src){let im=new Image();im.src=src;im.alt='Область текущей разметки';target.append(im)}else target.textContent='Нет фотографии'}).catch(()=>{});
 }
}
function v18GroupSummaries(p){const side=$('sideContents');for(const block of side.querySelectorAll('.v13DefGroup')){
  const type=block.dataset.type,body=block.querySelector('.v13DefGroupBody');if(!body)continue;
  body.querySelectorAll('.v16GroupGrade').forEach(x=>x.remove());
  const g=p.normGrades?.[type]||{}, marks=p.defects.filter(x=>x.type===type),known=marks.map(x=>x.v16Grade).filter(x=>x?.quantity!==''&&x?.quantity!=null);
  let panel=document.createElement('div');panel.className='v18GroupScore';
  panel.innerHTML=`<strong>Общая оценка · ${h(v13TypeName(type))}</strong><div class="v18MarkMeta"><label>Площадь / распространённость ${v16ScoreSelect(g.quantity,'quantity','v18GroupQ')}</label><label>Типичный размер ${v16ScoreSelect(g.size,'size','v18GroupS')}</label></div><b class="v18GroupScoreCode">${h(v16Code(g.quantity,g.size,type,g.standard))||'Не задана'}</b><small>Локальные разметки: ${marks.length}; с отдельной оценкой: ${known.length}. Общая оценка устанавливается для осматриваемой поверхности, не как максимум всех локальных отметок.</small>`;
  panel.querySelectorAll('select').forEach(el=>el.onchange=()=>{pushHistoryFor(p);p.normGrades=p.normGrades||{};p.normGrades[type]={...p.normGrades[type],quantity:panel.querySelector('.v18GroupQ').value,size:panel.querySelector('.v18GroupS').value,standard:'gost'};panel.querySelector('.v18GroupScoreCode').textContent=v16Code(p.normGrades[type].quantity,p.normGrades[type].size,type,'gost')||'Не задана'});
  body.append(panel);
 }}
const v18OldSide=renderSide;
renderSide=function(){v18OldSide();if(moduleName!=='analysis')return;
 v18MacroControls();const p=selected();if(!p)return;
 // Remove the v16 miniature and the checkbox that asked for an unnecessary sign-off.
 const root=$('sideContents');root.querySelectorAll('.v16Inspect,.v16GroupGrade,.v17StandardRefs').forEach(x=>x.remove());
 const editor=root.querySelector('#defectEditor'),d=p.defects?.find(x=>x.id===selectedDefect);
 if(editor&&d)v18NewInspectionEditor(p,d,editor);
 v18GroupSummaries(p);
 for(const section of root.querySelectorAll(':scope > .sideGroup'))if(/^Измерения размеров/.test(section.querySelector('h3')?.textContent||''))section.hidden=!!d;
};
// Caption and set mode show current version.
$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида покрытий · v18</h3><p>Один макроучасток может содержать несколько макроснимков при разных увеличениях. На обзоре для группы отображается одна привязка с общим названием. Оригинальные калибровочные изображения ГОСТ включены из предоставленного пользователем экземпляра.</p><p>Оценка локального дефекта и общая оценка образца выполняются раздельно; модуль «База» пока не изменяется.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
window.APP_DEBUG_V18={version:'v18',groups:v16Groups,members:v18Members,links:macroLinksFor,makeGroup:v18NewGroup,removeGroup:v18RemoveGroup,refs:{blister:v18RefBlister,rust:v18RefRust}};
v18NormalizeGroups();renderSide();renderCanvas();
