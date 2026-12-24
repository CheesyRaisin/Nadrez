'use strict';
/* v13 - additive fixes on top of the recovered v12 application. Keep .ccproj v1. */
const v13Stages=[['photo','Фотография','crop'],['scale','Масштаб','scale'],['boundary','Граница','surface-rect']];
let v13Stage='photo',v13OrientationBusy=false,v13SampleSelection=new Set(),v13LastMacroTap=0;
$('newProject')?.remove();

$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида покрытий · v13</h3><p>Локальная среда исследования поверхности. Подготовка, Анализ, База. Предварительная количественная оценка и экспертная классификация дефектов согласно выбранному стандарту.</p><p>Проект сохраняется как .ccproj. Фотографии и разметка остаются на вашем компьютере.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
// The old v12's History group was regenerated on each tool switch. Bind controls
// after relocation and update their state unconditionally, including the macro desk.
const v13OldUpdateUndo=updateUndo;
updateUndo=function(){v13OldUpdateUndo();for(let [id,ok] of [['undoAction',undoStack.length],['redoAction',redoStack.length],['bankUndo',undoStack.length],['bankRedo',redoStack.length],['deskUndo',undoStack.length],['deskRedo',redoStack.length]]){let el=$(id);if(el)el.disabled=!ok}};
const v13OldTools=renderTools;
renderTools=function(){v13OldTools();for(let [id,redo] of [['undoAction',false],['redoAction',true]]){let b=$(id);if(b){b.onclick=e=>{e.preventDefault();doUndo(redo)};b.title=(redo?'Повторить':'Отменить')+' (Ctrl+'+(redo?'Y':'Z')+')'}}updateUndo()};
// Keep per-photo evaluation data in the existing Undo/Redo mechanism.
const v13OldPmeta=pmeta;
pmeta=function(p){return {...v13OldPmeta(p),normGrades:p.normGrades||{}}};
// Async raster encoding eliminates the synchronous toDataURL freeze on rotate/flip.
// Geometry, ruler, defects and overview/macro links use the pre-existing coordinate mapper.
const v13ToDataURL=blob=>new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error||new Error('Ошибка чтения растра'));r.readAsDataURL(blob)});
async function v13RasterTransform(deg=0,mirror=''){
 const p=selected(),im=photoImage(p);if(!p||!im||v13OrientationBusy)return;
 const angle=((Number(deg)%360)+360)%360;const rad=angle*Math.PI/180;
 const c=Math.cos(rad),s=Math.sin(rad),ow=p.w,oh=p.h,cx=ow/2,cy=oh/2;
 const quarter=Math.round(angle/90),exact=Math.abs(angle-quarter*90)<1e-8;
 const w=exact?(quarter%2?oh:ow):Math.ceil(Math.abs(ow*c)+Math.abs(oh*s));
 const ht=exact?(quarter%2?ow:oh):Math.ceil(Math.abs(ow*s)+Math.abs(oh*c));
 const map=q=>{let x=q.x-cx,y=q.y-cy;if(mirror==='h')x=-x;if(mirror==='v')y=-y;return{x:w/2+x*c-y*s,y:ht/2+x*s+y*c}};
 const execute=async()=>{v13OrientationBusy=true;const toolbar=$('imagePanel')?.querySelector('.v12Orientation');toolbar?.classList.add('v13Busy');
  try{
   // Allow the active image to preview the requested angle before costly encoding.
   const cv=document.createElement('canvas');cv.width=w;cv.height=ht;
   const g=cv.getContext('2d',{alpha:false});g.fillStyle='#fff';g.fillRect(0,0,w,ht);g.translate(w/2,ht/2);g.rotate(rad);g.scale(mirror==='h'?-1:1,mirror==='v'?-1:1);g.drawImage(im,-cx,-cy);
   const mime=p.data.startsWith('data:image/png')?'image/png':'image/jpeg';
   const blob=await new Promise((resolve,reject)=>cv.toBlob(b=>b?resolve(b):reject(new Error('Не удалось обработать изображение')),mime,.94));
   const encoded=await v13ToDataURL(blob);
   pushRasterHistory(p);p.data=encoded;mapAllCoordinates(p,map);p.w=w;p.h=ht;p.cropped=true;p.rotation=((p.rotation||0)+Number(deg)+360)%360;
   resetImageCache(p);resetView();sync();toast('Преобразование выполнено');
  }catch(e){toast('Не удалось преобразовать фотографию: '+e.message)}finally{v13OrientationBusy=false;toolbar?.classList.remove('v13Busy')}
 };
 if(p.surface||p.exclusions?.length||p.defects?.length||p.cal?.a)ask('Преобразовать изображение и связанную разметку?',()=>{void execute()});else await execute();
}
transformPhoto=function(deg=0,mirror=''){return v13RasterTransform(deg,mirror)};
function v13Orientation(){const t=$('imagePanel')?.querySelector('.v12Orientation');if(!t)return;
 t.querySelectorAll('.v13Quarter').forEach(b=>b.remove());let el=document.createElement('button');el.type='button';el.className='small v13Quarter';el.textContent='90°';el.title='Повернуть на 90° вправо';el.onclick=()=>transformPhoto(90,'');t.insertBefore(el,t.querySelector('#flipHorizontal'));
 let el2=document.createElement('button');el2.type='button';el2.className='small v13Quarter';el2.textContent='−90°';el2.title='Повернуть на 90° влево';el2.onclick=()=>transformPhoto(-90,'');el.after(el2);
 const sl=t.querySelector('#angleSlider');if(sl){sl.onchange=()=>{let a=previewAngle;previewAngle=0;sl.value='0';let label=t.querySelector('#angleValue');if(label)label.textContent='0°';renderCanvas();if(a)transformPhoto(a,'')}}
}
function v13PreparePanels(){const side=$('sideContents');if(!side||moduleName!=='prep'||prepSubmode!=='process')return;
 const cards=[...side.querySelectorAll(':scope > .sideGroup')];const photo=cards.find(x=>x.querySelector('h3')?.textContent.trim().startsWith('Фотография'));
 const scale=cards.find(x=>x.querySelector('h3')?.textContent.trim().startsWith('Масштаб'));
 const bound=cards.find(x=>x.querySelector('h3')?.textContent.trim().startsWith('Граница образца'));
 if(!photo||!scale||!bound)return;
 let bar=document.createElement('div');bar.className='v13PrepSwitch';bar.setAttribute('role','group');bar.setAttribute('aria-label','Этапы подготовки');
 for(let [id,title,defaultTool] of v13Stages){let b=document.createElement('button');b.textContent=title;b.className='v13PrepTab '+id+(id===v13Stage?' selected':'');b.setAttribute('aria-pressed',id===v13Stage?'true':'false');b.onclick=()=>{v13Stage=id;tool=defaultTool;draft=[];drawDrag=null;renderTools();renderSide();renderCanvas()};bar.append(b)}
 side.prepend(bar);
 for(let [el,name] of [[photo,'photo'],[scale,'scale'],[bound,'boundary']]){el.classList.add('v13StagePanel','v13-'+name);el.hidden=v13Stage!==name;el.querySelector('h3')?.classList.add('v13StageHeading')}
 let crop=photo.querySelector('#applyCrop');if(crop){crop.classList.remove('full');crop.classList.add('small');crop.style.width='auto';crop.style.alignSelf='flex-start'}
 let type=photo.querySelector('#photoType');if(type){type.closest('label')?.classList.add('v13TypeField');}
 // Reuse publication correction directly under the photo card as a compact expandable control.
 const appearance=cards.find(x=>x.classList.contains('v11WordBlock'));if(appearance){appearance.classList.add('v13Additional');appearance.hidden=v13Stage!=='photo';if(v13Stage==='photo')photo.after(appearance)}
 for(let sec of cards){if(sec===photo||sec===scale||sec===bound||sec===appearance)continue;
  let ttl=sec.querySelector('h3')?.textContent||'';
  if(/Макроснимки этого образца/.test(ttl)){sec.remove();continue}
  sec.classList.add('v13Additional');sec.hidden=!/Макроснимок и обзор|Связь с обзорным снимком/.test(ttl);
 }
 v13Orientation();
}
// The original v12 already has a compact Analysis defect selector, but also
// keeps the old per-mark name input and duplicate macro list.
function v13AnalysisPanels(){const side=$('sideContents');if(!side||moduleName!=='analysis')return;
 for(let sec of [...side.querySelectorAll(':scope > .sideGroup')]){let title=sec.querySelector('h3')?.textContent||'';if(/Макроснимки этого образца/.test(title))sec.remove()}
 const name=side.querySelector('#defName');name?.closest('label')?.remove();
 const controls=side.querySelector('.v11DefectTools');if(controls){let add=controls.querySelector('#v11AddType');if(add){let del=document.createElement('button');del.type='button';del.className='small danger v13RemoveType';del.textContent='Удалить тип';del.title='Удалить созданный пользователем тип';add.after(del);del.onclick=()=>{
  const id=controls.querySelector('#v11DefectType')?.value,custom=(project.settings?.defectTypes||[]).find(d=>d.id===id);
  if(!custom)return toast('Встроенные типы дефектов удалить нельзя');let n=project.photos.reduce((s,p)=>s+p.defects.filter(d=>d.type===id).length,0);
  if(n)return toast('Сначала измените тип у '+n+' разметок');
  ask('Удалить пользовательский тип «'+custom.name+'»?',()=>{project.settings.defectTypes=project.settings.defectTypes.filter(d=>d.id!==id);let i=defs.findIndex(d=>d[0]===id);if(i>=0)defs.splice(i,1);v11DefectType='corrosion';sync()});
 };}}
 if(selected())v13NormSection(side,selected());
}
const v13OldSide=renderSide;
renderSide=function(){v13OldSide();v13PreparePanels();v13AnalysisPanels();updateUndo()};
// Support deletion on right-click directly on an existing point/polygon.
function v13HitDefect(p,pos){if(!p?.defects?.length)return null;let radius=Math.max(7,12/(mapping.scale||1));for(let d of [...p.defects].reverse()){if(d.point&&Math.hypot(pos.x-d.point.x,pos.y-d.point.y)<radius)return d;
  if(d.points?.length>=3){if(insidePoly(pos.x,pos.y,d.points))return d;for(let j=0;j<d.points.length;j++)if(distSeg(pos,d.points[j],d.points[(j+1)%d.points.length])<radius)return d;}}
 return null;
}
canvas.addEventListener('contextmenu',e=>{if(moduleName!=='analysis')return;e.preventDefault();e.stopImmediatePropagation();const p=selected(),pos=screenToPhoto(pathPoint(e)),d=v13HitDefect(p,pos);
 if(d){pushHistoryFor(p);p.defects=p.defects.filter(x=>x.id!==d.id);if(selectedDefect===d.id)selectedDefect=null;sync();toast('Разметка удалена. Ctrl+Z - отменить.');return}
 contextMenu(e.clientX,e.clientY,[['Точка / область',()=>selectTool('defect-rect')],['Контур дефекта',()=>selectTool('defect-poly')],['Отмена последнего действия',()=>doUndo()]]);
},true);
// An overview macro link has priority over a drawing action, so double-click
// cannot create an unintended defect while opening the linked macro image.
canvas.addEventListener('pointerdown',e=>{if(moduleName!=='analysis'||e.button!==0||(typeof v27DrawTools!=='undefined'&&v27DrawTools.has(tool))||window.v28Editing||v28Mode==='grid')return;let m=macroAt(selected(),screenToPhoto(pathPoint(e)));if(m&&e.detail>=2){e.stopImmediatePropagation();e.preventDefault();current=m.id;resetView();sync();}},true);
canvas.addEventListener('dblclick',e=>{if(moduleName!=='analysis'||(typeof v27DrawTools!=='undefined'&&v27DrawTools.has(tool))||window.v28Editing||v28Mode==='grid')return;let m=macroAt(selected(),screenToPhoto(pathPoint(e)));if(!m)return;e.preventDefault();e.stopImmediatePropagation();current=m.id;resetView();sync()},true);
// Reliable delayed dismissal of macro previews. Legacy handlers can schedule
// dismissal while the pointer travels from the overview to the floating window.
let v13PreviewInside=false,v13LastPointer={x:-1,y:-1};
const v13IsInsidePreview=()=>{let el=$('macroPreview');if(!el||el.hidden)return false;let r=el.getBoundingClientRect(),p=v13LastPointer;return p.x>=r.left&&p.x<=r.right&&p.y>=r.top&&p.y<=r.bottom};
document.addEventListener('pointermove',e=>{v13LastPointer={x:e.clientX,y:e.clientY};v13PreviewInside=!!e.target.closest('#macroPreview')||v13IsInsidePreview();if(v13PreviewInside)clearTimeout(v11NormalPreviewTimer)},true);
closeMacroPreview=function(){clearTimeout(macroHoverTimer);macroHoverTimer=null;clearTimeout(v11NormalPreviewTimer);const id=hoveredMacroId;
 v11NormalPreviewTimer=setTimeout(()=>{if(v13PreviewInside||v13IsInsidePreview())return;if(id!==hoveredMacroId)return;let el=$('macroPreview');if(el)el.hidden=true;hoveredMacroId=null},1000)};
$('macroPreview').onmouseenter=()=>{v13PreviewInside=true;clearTimeout(v11NormalPreviewTimer)};
$('macroPreview').onmouseleave=()=>{v13PreviewInside=false;closeMacroPreview()};
// Group selection includes empty samples. Clicking the chevron itself must not
// trigger the nested header click a second time.
const v13BeforeArrangement=renderArrangement;
renderArrangement=function(){v13BeforeArrangement();v13DecorateArrangement()};
function v13ChosenSamples(){return project.samples.filter(s=>v13SampleSelection.has(s.id)||v12ChosenSamples().some(q=>q.id===s.id))}
function v13DecorateArrangement(){const root=$('arrangeView');if(!root||root.hidden)return;
 for(let check of root.querySelectorAll('.batchSampleCheck')){let id=check.dataset.checkSample;check.hidden=false;check.disabled=false;let ids=project.photos.filter(p=>p.sampleId===id).map(p=>p.id);let checked=v13SampleSelection.has(id)||ids.length&&ids.every(x=>librarySelection.has(x));check.classList.toggle('checked',!!checked);check.textContent=checked?'✓':'';check.setAttribute('aria-pressed',String(!!checked));check.onclick=e=>{e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();let next=!v13SampleSelection.has(id);if(next)v13SampleSelection.add(id);else v13SampleSelection.delete(id);ids.forEach(x=>next?librarySelection.add(x):librarySelection.delete(x));selectionUI();v13DecorateArrangement()}}
 for(let chevron of root.querySelectorAll('.sampleChevron')){chevron.onclick=e=>{e.preventDefault();e.stopImmediatePropagation();let id=chevron.dataset.toggleSample;if(arrangementExpanded.has(id))arrangementExpanded.delete(id);else arrangementExpanded.add(id);renderArrangement()}}
 const del=root.querySelector('#v12DeleteSamples');if(del){let count=v13ChosenSamples().length;del.hidden=count===0;del.textContent='Удалить образцы ('+count+')';del.onclick=()=>{let chosen=v13ChosenSamples();if(!chosen.length)return;ask('Удалить '+chosen.length+' образцов? Фотографии останутся в фототеке.',()=>{pushStructure();let ids=new Set(chosen.map(s=>s.id));project.photos.forEach(p=>{if(ids.has(p.sampleId)){p.sampleId=null;p.type='overview';p.link={kind:'none'};p.links=[];}});project.samples=project.samples.filter(s=>!ids.has(s.id));v13SampleSelection.clear();librarySelection.clear();arrangementExpanded.clear();sync()})}}
}
document.addEventListener('click',e=>{if(e.target.id==='batchSelectClear')v13SampleSelection.clear()},true);
const v13BeforeSelectUI=selectionUI;
selectionUI=function(){v13BeforeSelectUI();if(prepSubmode==='arrange')v13DecorateArrangement()};
// Expert rating: the physical area, defect count/density and typical dimensions
// remain separate data. Percentage alone NEVER maps to an ISO/GOST density grade.
const v13NormDefs={blister:{code:'П',standard:'ГОСТ 9.407-2015, п. 9.4 / ISO 4628-2:2016',ref:'5-8'},corrosion:{code:'К',standard:'ГОСТ 9.407-2015 / ISO 4628-3',ref:'коррозия'},crack:{code:'Т',standard:'ГОСТ 9.407-2015 / ISO 4628-4',ref:'растрескивание'},peeling:{code:'С',standard:'ГОСТ 9.407-2015 / ISO 4628-5',ref:'отслаивание'},chalking:{code:'М',standard:'ГОСТ 9.407-2015 / ISO 4628-6',ref:'меление'}};
const v13RatingTypes=()=>defs.filter(x=>!['protect','decor','other_protect','other_decor'].includes(x[0]));
function v13NormPercent(p,type){let marks=(p.defects||[]).filter(d=>d.type===type&&d.useBoundaryAsDefect&&d.points?.length>=3),work=workingPoly(p);let estimated=false;
 if(work.length<3){work=[{x:0,y:0},{x:p.w,y:0},{x:p.w,y:p.h},{x:0,y:p.h}];estimated=true;}
 let minX=Math.min(...work.map(q=>q.x)),minY=Math.min(...work.map(q=>q.y)),maxX=Math.max(...work.map(q=>q.x)),maxY=Math.max(...work.map(q=>q.y));
 let sx=(maxX-minX)/170,sy=(maxY-minY)/170;if(sx<=0||sy<=0)return {percent:null,estimated,areas:marks.length};
 let den=0,num=0;for(let j=0;j<170;j++)for(let i=0;i<170;i++){let x=minX+(i+.5)*sx,y=minY+(j+.5)*sy;if(!insidePoly(x,y,work))continue;if(p.exclusions?.some(d=>d.points?.length>=3&&insidePoly(x,y,d.points)))continue;den++;if(marks.some(d=>insidePoly(x,y,d.points)))num++}
 return {percent:den?100*num/den:null,estimated,areas:marks.length};
}
function v13NormSection(side,p){let sec=document.createElement('section');sec.className='sideGroup v13Norm';const activeType=p.normType||p.defects?.[0]?.type||v11DefectType||'blister';let type=v13RatingTypes().some(x=>x[0]===activeType)?activeType:'blister';let grades=p.normGrades||(p.normGrades={});let grade=grades[type]||{};
 let marks=(p.defects||[]).filter(d=>d.type===type),count=marks.reduce((n,d)=>n+(Number.isInteger(d.count)&&d.count>0?d.count:1),0),sizes=marks.map(d=>Number(d.sizeMm)).filter(x=>x>0).sort((a,b)=>a-b),size=grade.typicalMm??(sizes.length?sizes[Math.floor(sizes.length/2)]:null);
 const pct=v13NormPercent(p,type),meta=v13NormDefs[type]||{code:'',standard:'ГОСТ 9.407-2015 / соответствующая часть ISO 4628',ref:'типовые дефекты'};
 const sizeGuess=(size===null||!(size>0))?'':size>5?'5':size>=0.5?'4':size>0?'2/3':'';
 sec.innerHTML=`<h3>Оценка дефектов <button class="help miniHelp" data-prep-help="defects" title="Оценка по ГОСТ и ISO">?</button></h3>
 <label class="field">Вид дефекта<select id="v13NormType">${v13RatingTypes().map(x=>`<option value="${h(x[0])}" ${type===x[0]?'selected':''}>${h(x[1])}</option>`).join('')}</select></label>
 <div class="v13Metrics"><div><span>Разметки</span><strong>${marks.length}</strong></div><div><span>Количество*</span><strong>${count||0}</strong></div><div><span>Площадь**</span><strong>${pct.percent===null?'Не задана':nfmt(pct.percent,2)+'%'}</strong></div></div>
 <label class="field">Типичный размер, мм<input id="v13NormSize" inputmode="decimal" placeholder="Не определён" value="${size===null?'':h(String(size).replace('.',','))}"></label>
 ${sizeGuess?`<div class="minor">Ориентир размера по таблице А.2: S${sizeGuess}. Для окончательной оценки подтвердите категорию.</div>`:''}
 <div class="v13NormSelects"><label>Плотность / балл<select id="v13NormGrade"><option value="">Не определён</option>${[0,1,2,3,4,5].map(x=>`<option value="${x}" ${String(grade.quantity)===String(x)?'selected':''}>${x}</option>`).join('')}</select></label><label>Размер<select id="v13NormS"><option value="">Не определён</option>${[0,1,2,3,4,5].map(x=>`<option value="${x}" ${String(grade.size)===String(x)?'selected':''}>S${x}</option>`).join('')}</select></label></div>
 <label class="field">Нормативный документ<select id="v13NormStd"><option value="gost" ${grade.standard!=='iso'?'selected':''}>ГОСТ 9.407-2015</option><option value="iso" ${grade.standard==='iso'?'selected':''}>ISO 4628</option></select></label>
 <div class="v13NormResult">${v13Label(meta,grade)} <span>${grade.confirmed?'Подтверждено экспертом':'Предварительно'}</span></div>
 <label class="check"><input type="checkbox" id="v13NormConfirm" ${grade.confirmed?'checked':''}> Оценка подтверждена сравнением с эталоном</label>
 <div class="v13NormActions"><button class="small" id="v13Compare">Сравнить с эталоном</button><button class="small primary" id="v13NormSave">Сохранить оценку</button></div>
 <div class="minor v13NormNote">${h(meta.standard)}. * Количество - сумма явно заданных чисел или число размеченных объектов. ** Площадь - объединение контуров с включённым учётом площади; ${pct.estimated?'граница образца не задана, расчёт относительно фото':'относительно рабочей области'}. Балл распространённости выбирают по критериям стандарта.</div>`;
 side.append(sec);
 const getEntry=()=>{let num=sec.querySelector('#v13NormSize').value.trim().replace(',','.');let mm=num===''?null:Number(num);if(mm!==null&&(!(mm>0)||!Number.isFinite(mm)))throw new Error('Размер должен быть положительным');return{quantity:sec.querySelector('#v13NormGrade').value,size:sec.querySelector('#v13NormS').value,standard:sec.querySelector('#v13NormStd').value,typicalMm:mm,confirmed:sec.querySelector('#v13NormConfirm').checked}};
 sec.querySelector('#v13NormType').onchange=e=>{p.normType=e.target.value;renderSide()};
 sec.querySelector('#v13NormSave').onclick=()=>{try{let next=getEntry();if(next.confirmed&&next.quantity==='')return toast('Для подтверждения выберите балл распространённости');pushHistoryFor(p);p.normGrades[type]=next;sync();toast('Нормативная оценка сохранена')}catch(e){toast(e.message)}};
 sec.querySelector('#v13Compare').onclick=()=>v13ReferenceDialog(type,meta,p);
}
function v13Label(meta,g){let q=g.quantity,s=g.size;if(q===''||q===null||q===undefined)return '<b>Балл не установлен</b>';
 let first=(g.standard==='iso'?'':meta.code)+q;return `<b>${h(first+(s!==''&&s!==undefined&&s!==null?' (S'+s+')':''))}</b>`;}
function v13ReferenceDialog(type,meta,p,quantity=null,size=null){
 const panel=$('modal');panel.hidden=false;$('modalTitle').textContent='Сравнение с эталоном · '+(defs.find(x=>x[0]===type)?.[1]||type);
 const g=p.normGrades?.[type]||{};
 const q=String(quantity??g.quantity??'3'),z=String(size??g.size??'4');
 const refs=project.settings?.standardRefs||{};const key=type+':'+q+':'+z,src=refs[key]||refs[type]||'';
 const slots=[2,3,4,5].flatMap(sz=>[2,3,4,5].map(n=>{let k=type+':'+n+':'+sz;return '<button type="button" data-qt="'+n+'" data-sz="'+sz+'" class="'+(q===String(n)&&z===String(sz)?'selected ':'')+(refs[k]?'loaded':'')+'">'+n+'(S'+sz+')</button>'})).join('');
 $('modalBody').innerHTML=`<div class="v13Reference"><div><h4>Фотография образца</h4><img src="${h(p.data)}" draggable="false"></div><div><h4>Эталоны (плотность / размер)</h4><div class="v13RefSlots">${slots}</div><div class="v13RefImage">${src?`<img src="${h(src)}" alt="Эталон стандарта">`:'<span>Изображение эталона не загружено</span>'}</div><label class="v13UploadRef">Загрузить эталон ${q}(S${z})<input type="file" id="v13RefInput" accept="image/png,image/jpeg,image/webp"></label></div></div><p class="minor">${h(meta.standard)}. Оригинальные эталоны стандарта импортирует пользователь. Наличие изображения отмечено точкой рядом с обозначением. Плотность и размер определяются сравнением, а не прямым переводом площади в балл.</p>`;
 $('modalCancel').textContent='Закрыть';$('modalConfirm').textContent='Закрыть';modalOnDone=null;
 $('modalBody').querySelectorAll('[data-qt]').forEach(b=>b.onclick=()=>v13ReferenceDialog(type,meta,p,b.dataset.qt,b.dataset.sz));
 $('modalBody').querySelector('#v13RefInput').onchange=async e=>{let f=e.target.files[0];if(!f)return;if(f.size>8*1024*1024)return toast('Эталон должен быть не больше 8 МБ');let url=await v13ToDataURL(f);project.settings=project.settings||{};project.settings.standardRefs=project.settings.standardRefs||{};project.settings.standardRefs[key]=url;v13ReferenceDialog(type,meta,p,q,z)};
}
// Keep the Bank as a unified results location: preserve all v12 columns, add an
// independent expert rating column without silently treating measurements as grades.
function v13GradeCodes(p){let out=[];for(let [type,g] of Object.entries(p.normGrades||{})){
 const meta=v13NormDefs[type]||{code:''};if(g?.quantity!==''&&g?.quantity!==undefined&&g?.quantity!==null){let label=(g.standard==='iso'?'':meta.code)+g.quantity+(g.size!==''&&g.size!==undefined&&g.size!==null?' (S'+g.size+')':'');out.push({label,type,confirmed:!!g.confirmed})}}
 return out;
}
const v13BeforeBank=renderBank;
renderBank=function(){v13BeforeBank();const th=$('bankView')?.querySelector('thead tr'),rows=$('resultRows');
 if(th&&!th.querySelector('.v13GradeHeader')){let e=document.createElement('th');e.className='v13GradeHeader';e.textContent='Оценка ГОСТ/ISO';th.append(e)}
 if(rows){for(let tr of rows.querySelectorAll('tr[data-row]')){const p=photoById(tr.dataset.row);if(!p||tr.querySelector('.v13GradeCell'))continue;
  let td=document.createElement('td');td.className='v13GradeCell';let codes=v13GradeCodes(p);td.textContent=codes.map(x=>x.label+(x.confirmed?' ✓':'')).join('; ')||'—';td.title='Галочка - экспертная оценка подтверждена';tr.append(td)}}
 let details=$('bankDetails');if(details&&selected()){let codes=v13GradeCodes(selected());let div=document.createElement('div');div.className='v13BankGrades';div.innerHTML='<b>Нормативные оценки</b><p>'+(codes.length?codes.map(x=>h(x.label)+' · '+(x.confirmed?'Подтверждено':'Предварительно')).join('; '):'Не установлены')+'</p>';details.append(div)}
};
$('exportCSV').onclick=()=>{let rows=[['Образец','Фотография','Тип снимка','Масштаб px/мм','Разметки','Исключения','Исключенная площадь %','Площадь размеченных дефектов %','Привязка','Оценки ГОСТ/ISO','Статус оценки']];
 for(let p of project.photos){let m=sampleCountMask(p);rows.push([sampleOf(p)?.name,p.name,p.type==='macro'?'Макро':'Обзор',pxPerMm(p)?nfmt(pxPerMm(p),3):'',p.defects.length,p.exclusions.length+(p.brightness?.enabled?1:0),m?nfmt(m.excludedPct,2):'',m?nfmt(m.defPct,2):'',p.link?.kind||'',v13GradeCodes(p).map(x=>x.label+(x.confirmed?' подтверждено':' предварительно')).join('; '),p.bankApproved?'Готово':'Черновик'])}
 let csv='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(';')).join('\r\n');let url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));let a=document.createElement('a');a.href=url;a.download='surface_results_v13.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};

const v13OldMode=setMode;
setMode=function(m){v13OldMode(m);if(m==='prep'&&prepSubmode==='process')renderSide();updateUndo()};
window.APP_DEBUG_V13={getProject:()=>project,activeStage:()=>v13Stage,setStage:s=>{v13Stage=s;renderSide()},selectedSamples:v13ChosenSamples,grade:(id,type)=>photoById(id)?.normGrades?.[type],normPercent:v13NormPercent};
renderTools();renderSide();
