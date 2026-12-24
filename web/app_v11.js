'use strict';
/* v0.11: compact workspace, defect types, Word-style photo adjustment, shared selection. */
let v11DefectType='corrosion',v11DefectCountExplicit=false,v11LastRangeAnchor=null;
const v11ExpandedSections=new Set(['Отдельные дефекты и группы']);
function v11EnsureDefectTypes(){project.settings=project.settings||{};project.settings.defectTypes=project.settings.defectTypes||[];for(const item of project.settings.defectTypes){const row=defs.find(q=>q[0]===item.id);if(row)row[1]=item.name;else defs.push([item.id,item.name]);}}
function v11Name(d){return d.name||defs.find(v=>v[0]===d.type)?.[1]||'Дефект'}
// Preserve the earlier anchor when extending another noncontiguous selection with Ctrl+Shift.
selectV05=function(id,e){let scope=e?.target?.closest?.('#photoList,#arrangeView'),isLib=!!e?.target?.closest?.('.batchLibrary'),inArr=!!e?.target?.closest?.('#arrangeView');
 let area=e?.target?.closest?.('.batchSamplesScroll'),tiles=isLib?[...scope.querySelectorAll('.batchLibrary .batchTile')]:area?[...scope.querySelectorAll('.batchSamplesScroll .batchTile')]:[...(scope?.querySelectorAll(inArr?'.batchTile[data-photo]':'.photoCard[data-photo]')||[])];
 let ids=tiles.map(t=>t.dataset.photo);if(!ids.includes(id))ids=visiblePhotoIds();let shift=!!e?.shiftKey,ctrl=!!(e?.ctrlKey||e?.metaKey);
 if(shift){let anchor=v11LastRangeAnchor||selectionAnchor||id;let a=ids.indexOf(anchor),b=ids.indexOf(id);if(a<0){const all=[...document.querySelectorAll('#arrangeView .batchTile[data-photo],#photoList .photoCard[data-photo]')].filter(el=>!el.closest('[hidden]')).map(el=>el.dataset.photo);let ia=all.indexOf(anchor),ib=all.indexOf(id);if(ia>=0&&ib>=0){ids=all;a=ia;b=ib;}}if(a<0){a=b;}if(!ctrl)librarySelection.clear();for(let k=Math.min(a,b);k<=Math.max(a,b);k++)librarySelection.add(ids[k]);
 }else if(ctrl||e?.fromCheck){if(librarySelection.has(id))librarySelection.delete(id);else librarySelection.add(id);selectionAnchor=id;v11LastRangeAnchor=id;
 }else{librarySelection.clear();librarySelection.add(id);selectionAnchor=id;v11LastRangeAnchor=id;}
 current=id;return librarySelection.size;};

// Toggle selections from one consistent command bar; make the created sample visible.
const v11CreateSample=createSampleV07;
createSampleV07=function(ids){v11CreateSample(ids);if(prepSubmode==='arrange')requestAnimationFrame(()=>{let el=$('arrangeView')?.querySelector('.batchSamplesScroll');if(el)el.scrollTop=0;});};
const v11OriginalRenderArrangement=renderArrangement;
renderArrangement=function(){v11OriginalRenderArrangement();let el=$('arrangeView');if(!el)return;let sampleCount=project.samples.length;let list=el.querySelector('.batchSamplesScroll');if(list){list.style.minHeight='155px';list.style.height='100%';}const count=el.querySelector('.batchSamples .batchTitleRow span');if(count)count.textContent=sampleCount;};

// Navigation: keep only the top-level module switcher; Prep submodes remain beneath it.
$('prepToAnalysis').remove();
$('prepProcess').addEventListener('click',()=>requestAnimationFrame(()=>{if(moduleName==='prep'&&prepSubmode==='process'){renderTools();renderSide();renderCanvas()}}));

// Move analysis and preparation actions from top of the image into right-hand groups.
const v11BeforeTools=renderTools;
renderTools=function(){v11BeforeTools();let h=$('toolHead');if(h){h.classList.add('v11HiddenTools');let hist=h.querySelector('[data-group="history"]');if(hist){hist.querySelector('strong')?.remove();let head=$('imagePanel')?.querySelector('.centerHead');if(head){head.querySelector('.v11History')?.remove();hist.classList.add('v11History');head.append(hist);}}}};

function v11Section(side,title,fn){return [...side.querySelectorAll('.sideGroup')].find(g=>g.querySelector('h3')?.textContent.includes(title))||fn?.()||null;}
function v11MoveToolGroup(side,group,target){
 if(!target)return;
 const items={crop:[['crop','Обрезка']],scale:[['scale','По линейке']],surface:[['surface-rect','Прямоугольник'],['surface-poly','Многоугольник']],defects:[['defect-rect','Точка / область'],['defect-poly','Контур']],measure:[['measure-line','Линейка'],['measure-poly','Ломаная']],exclude:[['exclude-poly','Полигон'],['bright-region-rect','Порог: рамка'],['bright-region-poly','Порог: контур']],link:[['macro-link-point','Точка'],['macro-link-rect','Область']]};
 if(!items[group])return;
 let el=document.createElement('div');el.className='toolGroup v11SideTools';el.dataset.group=group;
 for(const [id,title] of items[group]){let b=document.createElement('button');b.type='button';b.className='small'+(tool===id?' active':'');b.textContent=title;b.dataset.v11Tool=id;b.onclick=()=>{tool=id;draft=[];drawDrag=null;renderTools();renderSide();renderCanvas();};el.append(b)}
 target.insertBefore(el,target.children[1]||null);
}
function v11HelpFor(group,id){let h3=group.querySelector('h3');if(!h3||h3.querySelector('.miniHelp'))return;h3.insertAdjacentHTML('beforeend',`<button class="help miniHelp" data-prep-help="${id}" title="Справка">?</button>`);}
function v11CompactPrep(side,p){
 let p0=v11Section(side,'Фотография и обрезка');if(p0){p0.querySelector('h3').textContent='Фотография';v11HelpFor(p0,'photo');p0.querySelector('#downloadPhoto')?.remove();p0.querySelector('#deleteSelectedPhoto')?.remove();p0.querySelectorAll('p').forEach(x=>x.remove());v11MoveToolGroup(side,'crop',p0);}
 let s=v11Section(side,'Калибровка масштаба');if(s){s.querySelector('h3').textContent='Масштаб';v11HelpFor(s,'scale');s.querySelectorAll('p').forEach(x=>x.remove());v11MoveToolGroup(side,'scale',s);}
 let border=v11Section(side,'Граница образца');if(border){v11HelpFor(border,'boundary');border.querySelectorAll('p').forEach(x=>x.remove());v11MoveToolGroup(side,'surface',border);}
 let orient=v11Section(side,'Ориентация снимка');if(orient){v11HelpFor(orient,'orientation');const apply=orient.querySelector('#applyAngle');apply?.remove();let slider=orient.querySelector('#angleSlider');if(slider){slider.oninput=e=>{previewAngle=+e.target.value;orient.querySelector('#angleValue').textContent=previewAngle+'°';renderCanvas()};slider.onchange=()=>{let a=previewAngle;if(a){previewAngle=0;transformPhoto(a,'');}};}const hf=orient.querySelector('#flipHorizontal'),vf=orient.querySelector('#flipVertical');if(hf){hf.textContent='↔';hf.title='Отразить по горизонтали';}if(vf){vf.textContent='↕';vf.title='Отразить по вертикали';}orient.querySelectorAll('p').forEach(x=>x.remove());}
 if(orient){let more=document.createElement('button');more.className='small v11Perspective';more.textContent='Перспектива';more.title='Обвести контур, завершить Enter';more.onclick=()=>{tool='perspective';draft=[];drawDrag=null;renderTools();renderSide();renderCanvas()};orient.append(more)}
 side.querySelectorAll('.sideInfo,.linkNotice').forEach(el=>{if(el.matches('.linkNotice'))el.remove()});
 const lnk=v11Section(side,'Макроснимок и обзор');if(lnk){lnk.classList.add('v11Secondary');lnk.querySelectorAll('p').forEach(x=>x.remove());v11MoveToolGroup(side,'link',lnk);}
 side.querySelectorAll('.macroPanel p').forEach(x=>x.remove());
 p0?.querySelector('#photoName')?.closest('label')?.remove();
 const priorities=['Фотография','Масштаб','Граница образца','Ориентация снимка','Коррекция для публикации','Разметка макроснимков','Сведения о снимке','Макроснимки этого образца','Связь с обзорным снимком'];
 let nodes=[...side.querySelectorAll(':scope > .sideGroup')];nodes.sort((a,b)=>{let f=x=>{let v=x.querySelector('h3')?.textContent||'';let i=priorities.findIndex(key=>v.includes(key));return i<0?100:i};return f(a)-f(b)});nodes.forEach(n=>side.append(n));
}
function v11DefectList(side,p){v11EnsureDefectTypes();let group=v11Section(side,'Отдельные дефекты и группы');if(!group)return;
 group.querySelectorAll('p').forEach(e=>e.remove());v11HelpFor(group,'defects');
 v11MoveToolGroup(side,'defects',group);
 let toolGroup=group.querySelector('[data-group="defects"]');if(toolGroup){let b=toolGroup.querySelector('[data-tool="defect-rect"]');if(b)b.textContent='Точка / область';}
 const controls=document.createElement('div');controls.className='v11DefectTools';let opts=defs.filter(x=>!['protect','decor','other_protect','other_decor'].includes(x[0]));controls.innerHTML=`<label class="field">Тип следующего дефекта<select id="v11DefectType">${opts.map(x=>`<option value="${h(x[0])}" ${x[0]===v11DefectType?'selected':''}>${h(x[1])}</option>`).join('')}</select></label><button id="v11AddType" class="small">Добавить тип дефекта</button>`;
 if(toolGroup)toolGroup.after(controls);else group.prepend(controls);
 controls.querySelector('#v11DefectType').onchange=e=>{v11DefectType=e.target.value;};
 controls.querySelector('#v11AddType').onclick=()=>editText('Название нового типа дефекта','',name=>{if(!name)return;project.settings=project.settings||{};let arr=project.settings.defectTypes||(project.settings.defectTypes=[]);let def={id:uid('dtype'),name};arr.push(def);defs.push([def.id,name]);v11DefectType=def.id;renderSide()});
 const rows=[...group.querySelectorAll('.annotationRow')].filter(row=>!row.closest('#defectEditor'));
 let list=document.createElement('div');list.className='v11DefectList';for(let row of rows)list.append(row);
 const ed=group.querySelector('#defectEditor');if(ed)group.insertBefore(list,ed);
 if(!rows.length)list.textContent='Разметки ещё не созданы';
 if(ed&&selectedDefect)ed.querySelector('h3')?.replaceChildren(document.createTextNode('Параметры разметки'));
}
function v11CompactAnalysis(side,p){
 // Put tools above the scrollable defect list but below the section header.
 v11DefectList(side,p);
 let excl=v11Section(side,'Исключаемые участки');if(excl){v11HelpFor(excl,'exclusion');excl.querySelectorAll('p').forEach(x=>x.remove());v11MoveToolGroup(side,'exclude',excl);}
 let meas=v11Section(side,'Измерения размеров');if(meas){meas.querySelectorAll('p').forEach(x=>x.remove());v11HelpFor(meas,'measure');v11MoveToolGroup(side,'measure',meas);}
 for(let sec of side.querySelectorAll('.sideGroup')){let title=sec.querySelector('h3')?.textContent||'';if(/Исключаемые участки|Площадь и расчёты|Измерения размеров/.test(title)){v11Collapse(sec,title);}}
 side.querySelectorAll('.macroPanel p').forEach(p=>p.remove());
}
function v11Collapse(section,title){let head=section.querySelector('h3');if(!head)return;let key=title.trim();head.classList.add('v11FoldHeader');let body=document.createElement('div');body.className='v11FoldBody';while(head.nextSibling)body.append(head.nextSibling);section.append(body);
 let b=document.createElement('button');b.type='button';b.className='v11FoldToggle';b.title='Раскрыть или свернуть раздел';b.textContent=v11ExpandedSections.has(key)?'▴':'▾';head.prepend(b);
 const change=()=>{let isOpen=v11ExpandedSections.has(key);if(isOpen)v11ExpandedSections.delete(key);else v11ExpandedSections.add(key);body.hidden=isOpen;b.textContent=isOpen?'▾':'▴';};head.addEventListener('click',e=>{if(e.target.closest('.help'))return;change()});body.hidden=!v11ExpandedSections.has(key);
}
const v11BeforeSide=renderSide;
renderSide=function(){v11BeforeSide();let side=$('sideContents'),p=selected();if(!side||!p)return; if(moduleName==='prep'&&prepSubmode==='process'){v11CompactPrep(side,p);}else if(moduleName==='analysis'){v11CompactAnalysis(side,p);}v11FixCenter()};
function v11FixCenter(){let tool=$('toolHead');if(tool){tool.classList.add('v11HiddenTools');}const hist=$('imagePanel').querySelector('.v11History');if(hist)hist.style.marginLeft='6px';}

// Selected-only export: allow one or multiple selected photos, without modifying originals.
const v11SingleDownload=downloadSelectedPhoto;
function v11BatchDownload(){const ids=[...librarySelection].filter(x=>photoById(x));let list=ids.length?ids:[current].filter(Boolean);if(!list.length)return toast('Выделите фотографии для выгрузки');if(list.length===1){let saved=current;current=list[0];v11SingleDownload();current=saved;return;}
 for(let i=0;i<list.length;i++){let p=photoById(list[i]);if(!p)continue;let a=document.createElement('a');let img=photoImage(p);let ap=appearanceParams(p);let src=p.data;if(img&&(ap.brightness!==100||ap.contrast!==100||ap.sharpness!==0)){let cv=document.createElement('canvas');cv.width=p.w;cv.height=p.h;let cc=cv.getContext('2d');cc.filter=appearanceCssFilter(p);cc.drawImage(appearanceSource(p,img,true),0,0,p.w,p.h);src=cv.toDataURL('image/jpeg',0.95)}a.href=src;a.download=(p.label||p.name).replace(/\.[^.]+$/,'')+'-экспорт.jpg';document.body.append(a);a.click();a.remove();}
 toast('Запрошена выгрузка '+list.length+' фотографий. Браузер может запросить разрешение на множественное скачивание.');}
$('exportPhoto').onclick=v11BatchDownload;
const v11BeforeList=renderList;
renderList=function(){v11BeforeList();let foot=$('photoList')?.parentElement?.querySelector('.panelFoot');if(foot&&!foot.querySelector('#v11SelectAll')){let wrap=document.createElement('label');wrap.className='v11SelectAll';wrap.innerHTML=`<input id="v11SelectAll" type="checkbox" title="Выделить все фотографии"> Выгрузить выделенное`;foot.prepend(wrap);wrap.querySelector('input').onchange=e=>{librarySelection.clear();if(e.target.checked)project.photos.forEach(p=>librarySelection.add(p.id));afterSelectionV05();};}
 if(foot){let button=foot.querySelector('#exportPhoto');if(button){button.textContent='Выгрузить выбранные';button.disabled=!project.photos.length;button.onclick=v11BatchDownload;}}
};

// Defect editor: a point or a group of defects need not have a count. Custom naming is always editable.
renderDefectEditor=function(p){let ed=$('defectEditor'),d=p?.defects?.find(x=>x.id===selectedDefect);if(!ed||!d)return;v11EnsureDefectTypes();
 let avail=defs.filter(x=>!['protect','decor','other_protect','other_decor'].includes(x[0]));
 let c=d.count===null||d.count===undefined?'':d.count;
 ed.innerHTML=`<h3>Параметры разметки</h3><label class="field">Тип дефекта<select id="defType">${avail.map(x=>`<option value="${h(x[0])}" ${d.type===x[0]?'selected':''}>${h(x[1])}</option>`).join('')}</select></label><label class="field">Название разметки<input id="defName" value="${h(d.name||'')}"></label><label class="check"><input id="v11CountCheck" type="checkbox" ${c!==''?'checked':''}> Указать количество дефектов</label><label class="field" id="v11CountLine" ${c===''?'hidden':''}>Количество<input id="defCount" type="number" min="1" step="1" value="${h(c)}"></label><label class="field">Типичный размер, мм<input id="defSize" inputmode="decimal" value="${h(d.sizeMm||'')}"></label><label class="check"><input id="defAsArea" type="checkbox" ${d.useBoundaryAsDefect?'checked':''}> Учитывать площадь размеченной области</label>`;

 const related=(p.measures||[]).filter(m=>m.defectId===d.id&&mmMeasure(p,m)!==null);
 const macros=project.photos.filter(m=>m.type==='macro'&&m.sampleId===p.sampleId);
 if(macros.length||related.length){let details=document.createElement('details');details.className='v11DefectExtra';details.innerHTML=`<summary>Дополнительные связи</summary>${macros.length?`<span class="minor">Макроснимки дефекта</span>${macros.map(m=>`<label class="check"><input type="checkbox" data-attach-macro="${h(m.id)}" ${(d.macroIds||[]).includes(m.id)?'checked':''}> ${h(m.label||m.name)}</label>`).join('')}`:''}${related.length?`<span class="minor">Измеренные размеры</span>${related.map(m=>`<button class="small" data-measure-size="${h(m.id)}">${nfmt(mmMeasure(p,m),2)} мм</button>`).join('')}`:''}`;
 ed.append(details);
 details.querySelectorAll('[data-attach-macro]').forEach(ch=>ch.onchange=e=>{pushHistory();let ids=new Set(d.macroIds||[]);e.target.checked?ids.add(ch.dataset.attachMacro):ids.delete(ch.dataset.attachMacro);d.macroIds=[...ids];sync()});
 details.querySelectorAll('[data-measure-size]').forEach(b=>b.onclick=()=>{let m=related.find(q=>q.id===b.dataset.measureSize);if(m){pushHistory();d.sizeMm=mmMeasure(p,m);sync()}});
 }
 ed.querySelector('#defType').onchange=e=>{pushHistory();d.type=e.target.value;v11DefectType=d.type;sync()};ed.querySelector('#defName').onchange=e=>{pushHistory();d.name=e.target.value.trim();sync()};ed.querySelector('#v11CountCheck').onchange=e=>{pushHistory();d.count=e.target.checked?1:null;sync()};ed.querySelector('#defCount').onchange=e=>{let n=Number(e.target.value);if(!Number.isInteger(n)||n<1)return toast('Введите положительное целое число');pushHistory();d.count=n;sync()};ed.querySelector('#defSize').onchange=e=>{let n=e.target.value.trim()?Number(e.target.value.replace(',','.')):null;if(n!==null&&!(n>0))return toast('Размер должен быть положительным');pushHistory();d.sizeMm=n;sync()};ed.querySelector('#defAsArea').onchange=e=>{pushHistory();d.useBoundaryAsDefect=e.target.checked;sync()};
};
const v11OldCommit=commitShape;
commitShape=function(kind,points){let p=selected(),n=p?.defects?.length||0;v11OldCommit(kind,points);if(kind==='defect'&&p?.defects?.length>n){let d=p.defects.at(-1);d.type=v11DefectType;d.count=null;d.name='';sync();}};
// A short click creates a point only in Analysis when the "point/area" tool is selected.
canvas.addEventListener('pointerup',e=>{if(moduleName!=='analysis'||tool!=='defect-rect'||!drawDrag?.start||drawDrag.tool!=='defect-rect')return;let p=selected();if(!p)return;let r=normalizeRect(drawDrag.start,safePoint(screenToPhoto(pathPoint(e)),p));if(r.w>=5&&r.h>=5)return;e.preventDefault();e.stopImmediatePropagation();pushHistoryFor(p);let pt={...drawDrag.start};let parent=nestedDefectMode?selectedDefect:null;p.defects.push({id:uid('def'),type:v11DefectType,name:'',points:[],point:pt,count:null,sizeMm:null,useBoundaryAsDefect:false,parentId:parent,macroIds:[]});selectedDefect=p.defects.at(-1).id;drawDrag=null;sync();},true);
const v11OldRenderCanvas=renderCanvas;
renderCanvas=function(){if($('workspace').hidden)return;v11OldRenderCanvas();let p=selected();if(!p||!p.defects?.some(d=>d.point)||!photoCache.has(p.id))return;let dpr=devicePixelRatio||1;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(mapping.scale,mapping.scale);for(let d of p.defects){if(!d.point)continue;let q=d.point,r=5/mapping.scale;ctx.lineWidth=2/mapping.scale;ctx.fillStyle='#9c4fca';ctx.strokeStyle='white';ctx.beginPath();ctx.arc(q.x,q.y,r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.font=`${12/mapping.scale}px Segoe UI`;/* v16 centralized label layer */;}ctx.restore();};
// Word's relative %-grid; both directions use the same signed increments.
appearanceParams=function(p){let x=p?.appearance||{};return{brightness:clamp(Number(x.brightness??100),0,200),contrast:clamp(Number(x.contrast??100),0,200),sharpness:clamp(Number(x.sharpness??0),-100,100)}};
const v11OldAppearanceSource=appearanceSource;
appearanceSource=function(p,im,full=false){let ap=appearanceParams(p);if(ap.sharpness>=0)return v11OldAppearanceSource(p,im,full);let size=Math.max(1,Math.abs(ap.sharpness)/25*1.1),cv=document.createElement('canvas');cv.width=full?p.w:Math.min(p.w,1500);cv.height=Math.max(1,Math.round(p.h*cv.width/p.w));let c=cv.getContext('2d');c.filter=`blur(${size}px)`;c.drawImage(im,0,0,cv.width,cv.height);return cv;};
const v11BeforeAppearance=mountAppearanceControls;
mountAppearanceControls=function(){const side=$('sideContents'),p=selected();if(!p||moduleName!=='prep'||prepSubmode!=='process')return;
 // v10 keeps the irreversible-independent image adjustments; replace its presentation only.
 const old=side.querySelector('.appearanceBlock');if(old)old.remove();let b=document.createElement('section');b.className='sideGroup v11WordBlock';b.innerHTML=`<h3>Коррекция для публикации <button class="help miniHelp" data-prep-help="appearance" title="Справка">?</button></h3><div class="v11WordButtons"><button class="small" id="v11AdjustOpen">Коррекция изображения ▾</button></div><div id="v11WordPopup" class="v11WordPopover" hidden><div id="v11WordBrightness"></div><div id="v11WordSharpness"></div></div>`;
 let first=side.querySelector('.sideGroup');if(first)first.after(b);else side.prepend(b);
 const menu=b.querySelector('#v11WordBrightness'),sharp=b.querySelector('#v11WordSharpness'),popup=b.querySelector('#v11WordPopup');
 const fill=()=>{let a=appearanceParams(p),src=thumbOf(p)||p.data;menu.innerHTML=`<strong>Яркость → / Контрастность ↓</strong><div class="v11WordGrid">${[-40,-20,0,20,40].flatMap(c=>[-40,-20,0,20,40].map(br=>`<button type="button" class="v11WordCell ${br===a.brightness-100&&c===a.contrast-100?'active':''}" data-v11-b="${100+br}" data-v11-c="${100+c}" title="Яркость ${br>=0?'+':''}${br}%, контрастность ${c>=0?'+':''}${c}%"><img src="${src}" style="filter:brightness(${100+br}%) contrast(${100+c}%)"></button>`)).join('')}</div><div class="v11WordLabels"><span>−40%</span><span>0%</span><span>+40%</span></div><label>Яркость: <span id="v11BrightLabel">${a.brightness-100}%</span><input type="range" min="-100" max="100" step="1" id="v11BrightSlider" value="${a.brightness-100}"></label><label>Контраст: <span id="v11ContrastLabel">${a.contrast-100}%</span><input type="range" min="-100" max="100" step="1" id="v11ContrastSlider" value="${a.contrast-100}"></label>`;
 sharp.innerHTML=`<strong>Резкость: шаблоны от −40% до +40%</strong><div class="v11WordSharpGrid">${[-40,-20,0,20,40].map(s=>`<button type="button" class="v11WordCell ${s===a.sharpness?'active':''}" data-v11-sh="${s}" title="Резкость ${s}%"><img src="${src}" style="filter:${s<0?'blur('+(-s/25)+'px)':'contrast('+(100+s/4)+'%)'}"></button>`).join('')}</div><div class="v11WordLabels"><span>−40%</span><span>0%</span><span>+40%</span></div><label>Резкость: <span id="v11SharpLabel">${a.sharpness}%</span><input type="range" min="-100" max="100" step="1" id="v11SharpSlider" value="${a.sharpness}"></label>`;
 };
 const commit=(key,val)=>{p.appearance={...appearanceParams(p),[key]:val};renderCanvas();let label=b.querySelector(key==='brightness'?'#v11BrightLabel':key==='contrast'?'#v11ContrastLabel':'#v11SharpLabel');if(label)label.textContent=(key==='sharpness'?val:val-100)+'%';};
 fill();b.querySelector('#v11AdjustOpen').onclick=()=>{popup.hidden=!popup.hidden;};
 b.addEventListener('click',e=>{let c=e.target.closest('[data-v11-b]');if(c){pushHistoryFor(p);p.appearance={...appearanceParams(p),brightness:+c.dataset.v11B,contrast:+c.dataset.v11C};renderCanvas();fill();}let sh=e.target.closest('[data-v11-sh]');if(sh){pushHistoryFor(p);commit('sharpness',+sh.dataset.v11Sh);fill();}});
 let v11DragSaved=false;b.addEventListener('pointerdown',e=>{if(e.target.matches('input[type=range]')){pushHistoryFor(p);v11DragSaved=true}});b.addEventListener('input',e=>{let el=e.target;if(!el.matches('input[type=range]'))return;if(!v11DragSaved){pushHistoryFor(p);v11DragSaved=true}if(el.id==='v11BrightSlider')commit('brightness',100+(+el.value));else if(el.id==='v11ContrastSlider')commit('contrast',100+(+el.value));else if(el.id==='v11SharpSlider')commit('sharpness',+el.value)});b.addEventListener('change',e=>{if(e.target.matches('input[type=range]')){v11DragSaved=false;fill()}});
 let hovered=null, baseAppearance=null;
 const restore=()=>{if(baseAppearance){p.appearance=baseAppearance;baseAppearance=null;hovered=null;renderCanvas()}};
 b.addEventListener('pointerover',e=>{let target=e.target.closest('[data-v11-b],[data-v11-sh]');if(!target||target===hovered)return;
  if(!baseAppearance)baseAppearance={...appearanceParams(p)};hovered=target;
  p.appearance={...baseAppearance,...(target.dataset.v11B?{brightness:+target.dataset.v11B,contrast:+target.dataset.v11C}:{sharpness:+target.dataset.v11Sh})};renderCanvas()});
 b.addEventListener('pointerout',e=>{let tile=e.target.closest('[data-v11-b],[data-v11-sh]');if(tile&&!tile.contains(e.relatedTarget))restore()});
 b.addEventListener('pointerleave',restore);
 b.addEventListener('click',e=>{if(e.target.closest('[data-v11-b],[data-v11-sh]'))restore()},true);

};
// v10 called this through its renderSide wrapper; preserve that callback by changing the function binding above.

// Macro previews: double-size, interactive zoom/pan, delayed dismissal.
let v11PreviewHideTimer=null;
deskHidePreview=function(){clearTimeout(deskHoverTimer);deskHoverTimer=null;clearTimeout(v11PreviewHideTimer);v11PreviewHideTimer=setTimeout(()=>{deskHovered=null;let el=$('deskMacroPreview');if(el)el.hidden=true;},1000);};
deskShowPreview=function(hit,e){let id=hit?.m?.id;if(id===deskHovered&&$('deskMacroPreview')&&!$('deskMacroPreview').hidden){clearTimeout(v11PreviewHideTimer);return;}
 clearTimeout(deskHoverTimer);clearTimeout(v11PreviewHideTimer);if(!hit){deskHidePreview();return;}deskHovered=id;
 let x=e.clientX,y=e.clientY;deskHoverTimer=setTimeout(()=>{if(deskHovered!==id||prepSubmode!=='macrodesk')return;let el=$('deskMacroPreview'),p=photoById(id),wrap=$('deskCanvas')?.parentElement,b=wrap?.getBoundingClientRect();if(!el||!p||!b)return;
 el.innerHTML=`<div class="v11PreviewImage"><img src="${p.data}" draggable="false" alt=""><span class="v11PreviewZoom">100%</span></div><strong>${h(deskLabel(p))}</strong>`;el.hidden=false;el.style.left=Math.max(5,Math.min(innerWidth-el.offsetWidth-5,x+16))+'px';el.style.top=Math.max(5,Math.min(innerHeight-el.offsetHeight-5,y+18))+'px';
 let scale=1,panX=0,panY=0,last=null,img=el.querySelector('img'),label=el.querySelector('.v11PreviewZoom');let update=()=>{img.style.transform=`translate(${panX}px,${panY}px) scale(${scale})`;label.textContent=Math.round(scale*100)+'%'};
 el.onmouseenter=()=>clearTimeout(v11PreviewHideTimer);el.onmouseleave=()=>deskHidePreview();el.onwheel=ev=>{ev.preventDefault();ev.stopPropagation();scale=clamp(scale*(ev.deltaY<0?1.15:1/1.15),1,8);update()};el.onpointerdown=ev=>{if(ev.button!==0)return;ev.stopPropagation();last={x:ev.clientX,y:ev.clientY,px:panX,py:panY};el.setPointerCapture(ev.pointerId)};el.onpointermove=ev=>{if(!last)return;panX=last.px+ev.clientX-last.x;panY=last.py+ev.clientY-last.y;update()};el.onpointerup=()=>last=null;
 },300);
};

// UI feedback uses font centering and compact right controls, old handlers stay intact.
window.APP_DEBUG_V11={getProject:()=>project,defectType:()=>v11DefectType,selectedIds:()=>[...librarySelection]};
renderTools();renderSide();
// The same hover-preview interaction is available over the normal image canvas.
let v11NormalPreviewTimer=null,v11NormalPreviewScale=1,v11NormalPreviewPan={x:0,y:0},v11NormalDrag=null;
closeMacroPreview=function(){clearTimeout(macroHoverTimer);macroHoverTimer=null;let previous=hoveredMacroId;clearTimeout(v11NormalPreviewTimer);v11NormalPreviewTimer=setTimeout(()=>{if(previous!==hoveredMacroId)return;$('macroPreview').hidden=true;hoveredMacroId=null;},1000)};
const v11NormalPreview=$('macroPreview');
function v11NormalPreviewUpdate(){let img=v11NormalPreview.querySelector('img');if(img)img.style.transform=`translate(${v11NormalPreviewPan.x}px,${v11NormalPreviewPan.y}px) scale(${v11NormalPreviewScale})`;}
v11NormalPreview.onmouseenter=()=>{clearTimeout(v11NormalPreviewTimer)};
v11NormalPreview.onmouseleave=()=>closeMacroPreview();
v11NormalPreview.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();v11NormalPreviewScale=clamp(v11NormalPreviewScale*(e.deltaY<0?1.15:1/1.15),1,8);v11NormalPreviewUpdate()},{passive:false});
v11NormalPreview.onpointerdown=e=>{if(e.button!==0)return;e.stopPropagation();v11NormalDrag={x:e.clientX,y:e.clientY,pan:{...v11NormalPreviewPan}};v11NormalPreview.setPointerCapture(e.pointerId)};
v11NormalPreview.onpointermove=e=>{if(!v11NormalDrag)return;v11NormalPreviewPan={x:v11NormalDrag.pan.x+e.clientX-v11NormalDrag.x,y:v11NormalDrag.pan.y+e.clientY-v11NormalDrag.y};v11NormalPreviewUpdate()};
v11NormalPreview.onpointerup=()=>v11NormalDrag=null;
const v11PreviewObserver=new MutationObserver(()=>{v11NormalPreviewScale=1;v11NormalPreviewPan={x:0,y:0};});
v11PreviewObserver.observe(v11NormalPreview,{childList:true});
