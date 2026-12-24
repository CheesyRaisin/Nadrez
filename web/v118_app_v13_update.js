'use strict';
/* v13 follow-up on v12: grouped annotations, evidence, macro geometry and workflow. */
const v13TypePalette=['#B45428','#2969AB','#238058','#9556A6','#CF4768','#AE791B','#297F91','#7658B5','#6A7A29','#C65F90'];
const v13GroupExpanded=new Set();
function v13TypeName(id){return defs.find(x=>x[0]===id)?.[1]||id}
function v13DefColor(type){project.settings=project.settings||{};const map=project.settings.defectColors||(project.settings.defectColors={});let idx=defs.findIndex(x=>x[0]===type);let color=map[type]||v13TypePalette[(idx<0?0:idx)%v13TypePalette.length];return /^#[0-9a-f]{6}$/i.test(color)?color:v13TypePalette[0]}
function v13Tint(hex,alpha=.1){const n=parseInt(hex.slice(1),16);return `rgba(${n>>16},${n>>8&255},${n&255},${alpha})`}
function v13SafeCount(d){return Number.isInteger(d.count)&&d.count>0?String(d.count):''}
function v13GroupPanel(){const side=$('sideContents'),p=selected();if(moduleName!=='analysis'||!p||!side)return;
 const old=side.querySelector('.v11DefectList');if(!old)return;
 let sec=old.closest('.sideGroup');if(!sec)return;
 // Group by type, not creation order. Stable indices are positional within type and change on deletion.
 const groups=new Map();for(const d of p.defects||[]){if(!groups.has(d.type))groups.set(d.type,[]);groups.get(d.type).push(d)}
 let fresh=document.createElement('div');fresh.className='v13GroupedDefects';fresh.setAttribute('aria-label','Группы размеченных дефектов');
 for(const [type,items] of groups){const color=v13DefColor(type),isOpen=v13GroupExpanded.has(type)||items.some(d=>d.id===selectedDefect);
  let block=document.createElement('div');block.className='v13DefGroup';block.dataset.type=type;
  let header=document.createElement('div');header.className='v13DefGroupHead';header.innerHTML=`<button type="button" class="v13GroupToggle" aria-expanded="${isOpen}">${isOpen?'▾':'▸'}</button><span class="v13DefSwatch" style="background:${color}"></span><strong title="${h(v13TypeName(type))}">${h(v13TypeName(type))}</strong><span class="v13GroupQty" title="${items.length} размеченных областей">${items.map((_,i)=>'№'+(i+1)).join(' · ')}</span><input type="color" class="v13GroupColor" title="Цвет отметок этого типа" value="${color}"><button type="button" class="v13GroupAdd" title="Новая разметка данного вида">+</button>`;
  block.append(header);
  let body=document.createElement('div');body.className='v13DefGroupBody';body.hidden=!isOpen;
  items.forEach((d,i)=>{let b=document.createElement('button');b.type='button';b.className='v13DefChip'+(selectedDefect===d.id?' chosen':'');b.dataset.defectId=d.id;b.title=`${v13TypeName(type)} №${i+1}`;b.innerHTML=`<b>№${i+1}</b>${v13SafeCount(d)?`<span>${v13SafeCount(d)} шт.</span>`:''}${d.sizeMm?`<span>${nfmt(d.sizeMm,2)} мм</span>`:''}<span class="v13ChipCross" aria-label="Удалить">×</span>`;
   b.onclick=e=>{if(e.target.closest('.v13ChipCross')){pushHistoryFor(p);p.defects=p.defects.filter(x=>x.id!==d.id);if(selectedDefect===d.id)selectedDefect=null;sync();return;}selectedDefect=d.id;v11DefectType=d.type;p.normType=d.type;renderSide();renderCanvas()};body.append(b)});
  block.append(body);fresh.append(block);
  header.querySelector('.v13GroupToggle').onclick=()=>{if(v13GroupExpanded.has(type))v13GroupExpanded.delete(type);else v13GroupExpanded.add(type);renderSide()};
  header.querySelector('.v13DefSwatch').onclick=header.querySelector('.v13GroupToggle').onclick;
  header.querySelector('.v13GroupColor').onchange=e=>{const oldCurrent=current,oldSelection=new Set(librarySelection);pushStructure();project.settings.defectColors[type]=e.target.value;sync();current=oldCurrent;librarySelection.clear();oldSelection.forEach(x=>librarySelection.add(x));afterSelectionV05();};
  header.querySelector('.v13GroupAdd').onclick=()=>{v11DefectType=type;p.normType=type;tool='defect-rect';draft=[];drawDrag=null;renderTools();renderSide();renderCanvas();toast('Разметьте следующий дефект выбранного типа на фотографии')};
 }
 if(!groups.size)fresh.innerHTML='<div class="minor">Разметок пока нет. Выберите тип дефекта и выделите область или поставьте точку.</div>';
 old.replaceWith(fresh);
 const control=sec.querySelector('.v11DefectTools');if(control){const select=control.querySelector('#v11DefectType'),add=control.querySelector('#v11AddType');
  if(select){select.closest('label')?.querySelector('select')?.setAttribute('aria-label','Тип дефекта');select.onchange=e=>{v11DefectType=e.target.value;const d=p.defects.find(x=>x.id===selectedDefect);if(d&&d.type!==e.target.value){pushHistoryFor(p);d.type=e.target.value;p.normType=d.type;sync();}else{p.normType=v11DefectType;renderSide()}};
   let ext=control.querySelector('#v13AddDefectOption');if(!ext){const op=document.createElement('option');op.id='v13AddDefectOption';op.value='__add_defect__';op.textContent='+ Добавить дефект…';select.append(op)}
   select.addEventListener('change',e=>{if(e.target.value!=='__add_defect__')return;e.stopImmediatePropagation();const previous=v11DefectType;select.value=previous;editText('Название нового вида дефекта','',name=>{if(!name?.trim())return;project.settings.defectTypes=project.settings.defectTypes||[];const typeId=uid('dtype');project.settings.defectTypes.push({id:typeId,name:name.trim()});defs.push([typeId,name.trim()]);v11DefectType=typeId;p.normType=typeId;renderSide()})},true);
  }
  if(add)add.remove();const del=control.querySelector('.v13RemoveType');if(del){del.textContent='Удалить вид';del.classList.add('v13DefDelete');}
 }
 const ed=side.querySelector('#defectEditor');if(ed&&ed.children.length){let d=p.defects.find(x=>x.id===selectedDefect);if(d){
  const children=p.defects.filter(x=>x.parentId===d.id);if(children.length){let label=document.createElement('div');label.className='minor v13NestedCounter';label.textContent='Отметок внутри выделения: '+children.length;ed.prepend(label)}
  const name=ed.querySelector('#defName');name?.closest('label')?.remove();
  const size=ed.querySelector('#defSize');if(size){size.closest('label').querySelector('input').placeholder='Не задан';}
  let tools=document.createElement('div');tools.className='v13EvidenceTools';tools.innerHTML=`<button type="button" id="v13SaveArea" class="small">В базу как пример</button><button type="button" id="v13CompareArea" class="small">Сравнить с эталонами</button>`;ed.append(tools);
  tools.querySelector('#v13SaveArea').onclick=()=>v13RecordExample(p,d);
  tools.querySelector('#v13CompareArea').onclick=async()=>{if(!p.normGrades?.[d.type]?.evidence?.some(x=>x.defectId===d.id))await v13RecordExample(p,d,false);v13DualReferences(d.type,p)};
 }}
 const met=side.querySelector('.v13Metrics');if(met){const type=p.normType||v11DefectType;const selectedMarks=p.defects.filter(d=>d.type===type);let counts=selectedMarks.map(d=>d.count).filter(x=>Number.isInteger(x)&&x>0);let field=met.children[1]?.querySelector('strong');if(field)field.textContent=!counts.length?'Не задано':`${counts.reduce((x,y)=>x+y,0)}${counts.length<selectedMarks.length?' + ?':''}`;}
 const evalPanel=side.querySelector('.v13Norm');if(evalPanel)v13EvidencePanel(evalPanel,p);
}
function v13DrawTypes(){let p=selected(),im=photoImage(p);if(!p||!im||moduleName!=='analysis'||!photoCache.has(p.id))return;
 const scale=mapping.scale||1,dpr=devicePixelRatio||1;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(scale,scale);
 const counters=new Map();for(const d of p.defects){let num=(counters.get(d.type)||0)+1;counters.set(d.type,num);const color=v13DefColor(d.type),q=d.points?.[0]||d.point;ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=(selectedDefect===d.id?3.8:2.5)/scale;
  if(d.points?.length>=3){ctx.beginPath();ctx.moveTo(q.x,q.y);d.points.slice(1).forEach(x=>ctx.lineTo(x.x,x.y));ctx.closePath();ctx.fillStyle=v13Tint(color,d.useBoundaryAsDefect?.18:.04);ctx.fill();v60StrokePoly(ctx,d.points,true);ctx.fillStyle=color}
  if(d.point){ctx.beginPath();ctx.arc(d.point.x,d.point.y,5/scale,0,Math.PI*2);ctx.fill()}
  if(q){ctx.font=`600 ${12/scale}px Segoe UI`;ctx.strokeStyle='#fff';ctx.lineWidth=3/scale;let tag=`${v13TypeName(d.type)} №${num}`;/* v16 centralized label layer */}
 }
 ctx.restore();}
const v13BeforeDrawColors=renderCanvas;renderCanvas=function(){v13BeforeDrawColors();v13DrawTypes()};
// Persisted compact evidence only. Keeps the raw image untouched and makes the selected patch available in the Bank.
async function v13CropEvidence(p,d){let qs=d.points?.length>=3?d.points:(d.point?[{x:d.point.x-22,y:d.point.y-22},{x:d.point.x+22,y:d.point.y+22}]:null);if(!qs)return null;
 let x=Math.max(0,Math.floor(Math.min(...qs.map(a=>a.x)))),y=Math.max(0,Math.floor(Math.min(...qs.map(a=>a.y))));let r=Math.min(p.w,Math.ceil(Math.max(...qs.map(a=>a.x)))),b=Math.min(p.h,Math.ceil(Math.max(...qs.map(a=>a.y))));let w=r-x,ht=b-y;if(w<2||ht<2)return null;
 let img=await new Promise((resolve,reject)=>{let im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Не удалось открыть снимок'));im.src=p.data});let factor=Math.min(1,720/Math.max(w,ht)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(w*factor));cv.height=Math.max(1,Math.round(ht*factor));cv.getContext('2d').drawImage(img,x,y,w,ht,0,0,cv.width,cv.height);
 let blob=await new Promise(resolve=>cv.toBlob(resolve,'image/jpeg',.83));return blob?await v13ToDataURL(blob):null;
}
async function v13RecordExample(p,d,notify=true){try{const data=await v13CropEvidence(p,d);if(!data){toast('Для сохранения примера укажите область или точку дефекта');return false}pushHistoryFor(p);p.normGrades=p.normGrades||{};const grade=p.normGrades[d.type]||(p.normGrades[d.type]={});grade.evidence=grade.evidence||[];
 const old=grade.evidence.findIndex(e=>e.defectId===d.id),it={defectId:d.id,image:data,savedAt:new Date().toISOString(),count:d.count??null,sizeMm:d.sizeMm??null};if(old>=0)grade.evidence[old]=it;else grade.evidence.push(it);
 if(notify)toast('Выделенный участок сохранён как пример дефекта для базы');renderSide();return true}catch(e){toast('Не удалось сохранить пример: '+e.message);return false}}
function v13EvidencePanel(sec,p){const t=sec.querySelector('#v13NormType')?.value||p.normType||v11DefectType,g=p.normGrades?.[t];let matches=g?.evidence||[];let wrap=document.createElement('div');wrap.className='v13EvidencePanel';wrap.innerHTML=`<div class="v13EvidenceHeader"><strong>Примеры для базы</strong><span>${matches.length}</span></div><div class="v13EvidenceItems">${matches.map(e=>`<button class="v13EvidenceItem" data-evidence="${h(e.defectId)}" title="Открыть сопоставление"><img src="${h(e.image)}" alt="Пример дефекта"><small>${h(v13TypeName(t))}</small></button>`).join('')||'<span class="minor">Выделите разметку и нажмите «В базу как пример».</span>'}</div><button type="button" class="small" id="v13OpenDualCompare">Сопоставить два эталона</button>`;
 sec.append(wrap);wrap.querySelectorAll('[data-evidence]').forEach(b=>b.onclick=()=>v13DualReferences(t,p,b.dataset.evidence));wrap.querySelector('#v13OpenDualCompare').onclick=()=>v13DualReferences(t,p);
 const compare=sec.querySelector('#v13Compare');if(compare){compare.textContent='Сравнить с эталонами';compare.onclick=()=>v13DualReferences(t,p)};
}
function v13DualReferences(type,p,evidenceId=null){const g=p.normGrades?.[type]||{},s=project.settings||(project.settings={});s.standardRefsV13=s.standardRefsV13||{};const all=s.standardRefsV13;const evidence=g.evidence?.find(x=>x.defectId===evidenceId)||g.evidence?.at(-1);const overlay=$('modal');overlay.hidden=false;$('modalTitle').textContent='Сопоставление: '+v13TypeName(type);
 const q=g.quantity??'',z=g.size??'',qkey=`${type}:qty:${q}`,skey=`${type}:size:${z}`,qimage=all[qkey]||'',simage=all[skey]||'';
 const options=(sel)=>'<option value="">Не выбран</option>'+[0,1,2,3,4,5].map(x=>`<option value="${x}" ${String(sel)===String(x)?'selected':''}>${x}</option>`).join('');
 $('modalBody').innerHTML=`<div class="v13TwoReferences"><div class="v13EvidenceBig"><h4>Исследуемый участок</h4><img src="${h(evidence?.image||p.data)}" alt="Исследуемый участок"><small>${evidence?'Сохранённый пример дефекта':'Вся фотография (пример не выбран)'}</small></div><div class="v13RefColumn"><h4>Распространённость / плотность</h4><select data-ref-grade="qty">${options(q)}</select><div class="v13RefPane">${qimage?`<img src="${h(qimage)}">`:'Загрузите эталон распространённости'}</div><label>Изображение эталона<input type="file" data-upload-ref="qty" accept="image/png,image/jpeg,image/webp"></label></div><div class="v13RefColumn"><h4>Размер (S)</h4><select data-ref-grade="size">${options(z)}</select><div class="v13RefPane">${simage?`<img src="${h(simage)}">`:'Загрузите эталон размера'}</div><label>Изображение эталона<input type="file" data-upload-ref="size" accept="image/png,image/jpeg,image/webp"></label></div></div><p class="minor">Эталоны распространённости и размера выбираются независимо. Подставляются изображения, загруженные пользователем из стандарта. Программа не создаёт и не подменяет нормативные эталоны.</p>`;
 $('modalCancel').textContent='Закрыть';$('modalConfirm').textContent='Закрыть';modalOnDone=null;
 for(let sel of $('modalBody').querySelectorAll('[data-ref-grade]'))sel.onchange=e=>v13DualReferencesFromValues(type,p,evidenceId,sel.dataset.refGrade,e.target.value);
 for(let input of $('modalBody').querySelectorAll('[data-upload-ref]'))input.onchange=async e=>{let f=e.target.files?.[0];if(!f)return;if(f.size>8e6)return toast('Изображение должно быть не больше 8 МБ');let data=await v13ToDataURL(f);let selectedScore=$('modalBody').querySelector('[data-ref-grade="'+input.dataset.uploadRef+'"]').value;if(!selectedScore)return toast('Сначала выберите категорию эталона');let k=type+':'+(input.dataset.uploadRef==='qty'?'qty:':'size:')+selectedScore;all[k]=data;v13DualReferences(type,p,evidenceId)};
}
function v13DualReferencesFromValues(type,p,evidenceId,k,value){p.normGrades=p.normGrades||{};let g=p.normGrades[type]||(p.normGrades[type]={});g[k==='qty'?'quantity':'size']=value;g.confirmed=false;v13DualReferences(type,p,evidenceId);}
// Keep the proof attachments when saving other grade fields (the first v13 overwrote the whole record).
const v13BeforeGradePanel=v13NormSection;
v13NormSection=function(side,p){v13BeforeGradePanel(side,p);let sec=side.querySelector('.v13Norm');const save=sec?.querySelector('#v13NormSave');if(save){const old=save.onclick;save.onclick=()=>{let type=sec.querySelector('#v13NormType').value,attachments=p.normGrades?.[type]?.evidence?.slice()||[];old();if(p.normGrades?.[type]&&attachments.length){p.normGrades[type].evidence=attachments;renderSide()}}}};
// Keep the active photo open and photo selection unchanged when a color is applied.
const v13OriginalPhotoPalette=openPhotoColorEditor;
openPhotoColorEditor=function(ids,x,y){const remembered=current,sel=[...librarySelection];v13OriginalPhotoPalette(ids,x,y);let pop=$('photoColorPopover');if(!pop||pop.hidden)return;const save=()=>{if(remembered&&photoById(remembered)){current=remembered;librarySelection.clear();sel.filter(photoById).forEach(id=>librarySelection.add(id));renderList();renderSide();renderCanvas()}};
 pop.querySelectorAll('.photoColorPreset,.photoColorApply').forEach(btn=>btn.addEventListener('click',save));};
// Count point or contour annotations inside a selected parent without switching the parent after every click.
let v13ParentAnchor=null;
const v13BeforeNestedCommit=commitShape;
commitShape=function(kind,points){const p=selected(),n=p?.defects?.length||0,parent=v13ParentAnchor||selectedDefect;v13BeforeNestedCommit(kind,points);
 if(kind==='defect'&&nestedDefectMode&&p?.defects?.length>n&&parent){const child=p.defects.at(-1);if(child.id!==parent){child.parentId=parent;selectedDefect=parent;renderSide();renderCanvas()}}};
const v13BeforeNestedSide=renderSide;
renderSide=function(){v13BeforeNestedSide();if(moduleName!=='analysis')return;const cb=$('nestedMode');if(!cb)return;
 cb.onchange=e=>{nestedDefectMode=e.target.checked;v13ParentAnchor=nestedDefectMode?selectedDefect:null;if(nestedDefectMode&&!v13ParentAnchor){nestedDefectMode=false;cb.checked=false;toast('Сначала выберите разметку, внутри которой нужно подсчитать дефекты')}};
 if(nestedDefectMode&&v13ParentAnchor){const d=selected()?.defects?.find(x=>x.id===v13ParentAnchor);if(!d){nestedDefectMode=false;v13ParentAnchor=null;cb.checked=false}}
};
canvas.addEventListener('pointerup',e=>{if(moduleName!=='analysis'||!nestedDefectMode||!v13ParentAnchor||e.button!==0)return;
 const p=selected(),last=p?.defects?.at(-1);if(!last||last.id===v13ParentAnchor||!last.point||last.parentId===v13ParentAnchor)return;
 // A newly created point from the legacy short-click handler is the most recent object.
 if(Math.hypot(last.point.x-screenToPhoto(pathPoint(e)).x,last.point.y-screenToPhoto(pathPoint(e)).y)>3)return;
 last.parentId=v13ParentAnchor;selectedDefect=v13ParentAnchor;renderSide();renderCanvas();},false);
// Reuse the existing Actions (right-click) menu from a visible ellipsis in Preparation and Analysis.
const v13BeforeListMore=renderList;
renderList=function(){v13BeforeListMore();let root=$('photoList');if(!root)return;
 for(let box of root.querySelectorAll('.photoCard[data-photo]')){if(box.querySelector('[data-v10-more-photo]'))continue;let b=document.createElement('button');b.type='button';b.className='v10ProcessMore';b.dataset.v10MorePhoto=box.dataset.photo;b.textContent='⋯';b.title='Действия с фотографией';box.append(b)}
 for(let head of root.querySelectorAll('.sampleHeader[data-sample]')){if(head.querySelector('[data-v10-more-sample]'))continue;let b=document.createElement('button');b.type='button';b.className='v10SampleMore';b.dataset.v10MoreSample=head.dataset.sample;b.textContent='⋯';b.title='Действия с образцом';head.append(b)}
 if(moduleName==='analysis'){let add=$('addPhotos');if(add)add.hidden=true;let quick=$('processQuickActions');if(quick)quick.hidden=true;for(const el of root.querySelectorAll('[data-process-desk],[data-rename]'))el.hidden=true;for(const card of root.querySelectorAll('.photoCard[draggable]'))card.draggable=false;}else{let add=$('addPhotos');if(add)add.hidden=false;let quick=$('processQuickActions');if(quick)quick.hidden=false;}
 const foot=root.closest('.panel.left')?.querySelector('.panelFoot');if(foot){let del=foot.querySelector('#removePhoto');if(del){del.textContent='Удалить фото';del.disabled=!selected();}let exp=foot.querySelector('#exportPhoto');if(exp){exp.textContent='Выгрузить выбранные';exp.disabled=!project.photos.length}};
};
// One link per macro+overview from this release onward. The older project may contain extra links; keep them until edited.
attachMacroLink=function(m,ov,link){if(!m||!ov||m.id===ov.id||ov.type!=='overview')return;
 pushStructure();m.sampleId=ov.sampleId;if(!m.markColor)m.markColor=photoPaletteV07[project.photos.filter(x=>x.sampleId===ov.sampleId&&x.type==='macro').indexOf(m)%photoPaletteV07.length]||photoPaletteV07[0];m.type='macro';m.links=(m.links||[]).filter(l=>l.overviewId!==ov.id);m.links.push({...objCopy(link),overviewId:ov.id});m.link=objCopy(m.links.at(-1));deskMacroId=m.id;deskActiveLinkId=null;deskOverviewId=ov.id;deskPendingLink=null;sync()};
function v13RemoveExactMacroLink(m,ov,lk){if(!m||!ov||!lk)return;pushStructure();let index=(m.links||[]).indexOf(lk);if(index>=0)m.links.splice(index,1);else m.links=(m.links||[]).filter(l=>l.overviewId!==ov.id);m.link=m.links.at(-1)?objCopy(m.links.at(-1)):{kind:'none'};deskActiveLinkId=null;deskMacroId=null;sync();toast('Привязка удалена; цвет макроснимка сохранён')}
let v13MacroEdit=null;
const v13PreviousDesk=renderMacroDesk;
renderMacroDesk=function(){v13PreviousDesk();if(prepSubmode!=='macrodesk'||moduleName!=='prep')return;const cv=$('deskCanvas');if(!cv)return;
 let origDown=cv.onpointerdown,origMove=cv.onpointermove,origUp=cv.onpointerup;
 cv.onpointerdown=e=>{if(e.button===0&&!e.altKey){let ov=currentDeskOverview(),point=deskPoint(ov,e),hit=v14DeskHit(point);if(hit){let rect=hit.l.points||[],corner=-1,rad=13/(deskMap?.scale||1);if(hit.l.kind==='area')corner=rect.findIndex(q=>Math.hypot(point.x-q.x,point.y-q.y)<=rad);
    v13MacroEdit={hit,start:point,before:objCopy(hit.l),corner,started:false,pointer:e.pointerId};deskActiveLinkId=hit.m.id;deskMacroId=hit.m.id;cv.setPointerCapture(e.pointerId);e.preventDefault();deskHidePreview();drawDeskCanvas();return;}}
  origDown?.call(cv,e)};
 cv.onpointermove=e=>{if(v13MacroEdit){let item=v13MacroEdit,point=deskPoint(currentDeskOverview(),e),dx=point.x-item.start.x,dy=point.y-item.start.y;
    if(!item.started&&Math.hypot(dx,dy)*(deskMap?.scale||1)<3)return;
    if(!item.started){pushStructure();item.started=true;}
    const ov=currentDeskOverview(),l=item.hit.l,b=item.before;
    if(l.kind==='point'){l.point={x:clamp(b.point.x+dx,0,ov.w),y:clamp(b.point.y+dy,0,ov.h)};}
    else if(l.kind==='area'&&b.points){if(item.corner>=0&&b.points.length===4){const opposite=b.points[(item.corner+2)%4],moving={x:clamp(b.points[item.corner].x+dx,0,ov.w),y:clamp(b.points[item.corner].y+dy,0,ov.h)};const rect=normalizeRect(opposite,moving);l.points=rectPoints(rect);}else{let bx=Math.min(...b.points.map(q=>q.x)),by=Math.min(...b.points.map(q=>q.y)),xx=Math.max(...b.points.map(q=>q.x)),yy=Math.max(...b.points.map(q=>q.y));dx=clamp(dx,-bx,ov.w-xx);dy=clamp(dy,-by,ov.h-yy);l.points=b.points.map(q=>({x:q.x+dx,y:q.y+dy}))}};
    drawDeskCanvas();return}
  origMove?.call(cv,e)};
 cv.onpointerup=e=>{if(v13MacroEdit){let ed=v13MacroEdit;v13MacroEdit=null;try{cv.releasePointerCapture(e.pointerId)}catch{};if(ed.started){ed.hit.m.link=objCopy(ed.hit.l);sync()}else{drawDeskCanvas()}return;}origUp?.call(cv,e)};
 cv.onpointercancel=e=>{v13MacroEdit=null;deskDown=null;drawDeskCanvas()};
};
deskContextMenu=function(e){if(prepSubmode!=='macrodesk'||!e.target.closest('#deskCanvas'))return;let hit=deskHit(deskPoint(currentDeskOverview(),e));if(!hit)return;deskHidePreview();let m=hit.m,ov=currentDeskOverview(),lk=hit.l;contextMenu(e.clientX,e.clientY,[['Открыть макроснимок',()=>{current=m.id;prepSubmode='process';setMode('prep')}],['Переместить / изменить размер',()=>toast('Перетащите отметку; за углы можно изменить размер рамки')],['Заменить область',()=>{deskMacroId=m.id;deskActiveLinkId=null;toast('Укажите новую область или точку')}],['Удалить эту привязку',()=>v13RemoveExactMacroLink(m,ov,lk)]])};
// Populate all contextual ? buttons with useful action/description pairs.
Object.assign(prepHelpV06,{
 defects:'<h3>Разметка дефектов</h3><div class="prepHelpRows"><b>Тип дефекта</b><span>Выбрать вид и цвет разметки</span><b>Точка / область</b><span>Поставить отдельную отметку или обвести группу</span><b>№1, №2…</b><span>Выбрать конкретную разметку внутри группы</span><b>Количество</b><span>Указывается только при известном числе дефектов</span><b>В базу как пример</b><span>Сохранить выделенную область для последующего сравнения с двумя эталонами</span><b>ПКМ</b><span>Удалить дефект на фотографии</span></div>',
 exclusion:'<h3>Исключаемые участки</h3><div class="prepHelpRows"><b>Полигон</b><span>Отметить фон, отверстия или перфорацию для исключения из рабочей площади</span><b>Порог по яркости</b><span>Выделить локальные тёмные или светлые области</span><b>Прозрачность</b><span>Настроить видимость маски</span></div>',
 measure:'<h3>Измерение размеров</h3><div class="prepHelpRows"><b>Линейка</b><span>Измерить расстояние по двум точкам после калибровки</span><b>Ломаная</b><span>Измерить последовательность отрезков</span><b>Типичный размер</b><span>Присвоить выбранному дефекту измеренное значение</span></div>',
 area:'<h3>Площадь и расчёты</h3><div class="prepHelpRows"><b>Рабочая область</b><span>Площадь за вычетом исключений</span><b>Площадь дефектов</b><span>Объединённая площадь отмеченных контуров, включённых в подсчёт</span><b>Балл</b><span>Устанавливается экспертом по совокупности результатов оценки</span></div>',
 norm:'<h3>ГОСТ / ISO</h3><div class="prepHelpRows"><b>Распространённость</b><span>Сопоставить с эталоном плотности</span><b>Размер</b><span>Сопоставить с отдельным эталоном размера</span><b>Пример дефекта</b><span>Сохраняется в базе вместе с фотографией и оценкой</span><b>Подтвердить</b><span>Фиксировать экспертный выбор после сопоставления</span></div>',
 macromarks:prepHelpV06.macromarks.replace('</div>','<b>ЛКМ по отметке</b><span>Выбрать и переместить привязку</span><b>Перетаскивание угла</b><span>Изменить размеры прямоугольной привязки</span><b>ПКМ по отметке</b><span>Удалить одну привязку без удаления макроснимка и его цвета</span></div>')
});
const v13BeforeHelpSide=renderSide;
renderSide=function(){v13BeforeHelpSide();if(moduleName!=='analysis')return;const side=$('sideContents');for(const sec of side.querySelectorAll(':scope > .sideGroup')){let title=sec.querySelector('h3')?.textContent||'';let helpId=/Исключаемые участки/.test(title)?'exclusion':/Отдельные дефекты/.test(title)?'defects':/Измерения размеров/.test(title)?'measure':/Площадь и расчёты/.test(title)?'area':/Оценка дефектов/.test(title)?'norm':/Отметки макро/.test(title)?'macromarks':null;if(helpId){const b=sec.querySelector('h3 .help');if(b)b.dataset.prepHelp=helpId;}}v13GroupPanel()};

const v13BeforeFinalSide=renderSide;
renderSide=function(){v13BeforeFinalSide();if(moduleName!=='analysis'||!selected())return;const p=selected(),panel=$('sideContents')?.querySelector('.v13Norm');if(!panel)return;
 const actions=panel.querySelector('.v13NormActions');if(!actions)return;let btn=document.createElement('button');btn.type='button';btn.className='small v13ToBank';btn.textContent=p.bankApproved?'В базе ✓':'Передать в базу';btn.title='Зафиксировать готовность оценки и открыть базу';actions.append(btn);
 btn.onclick=()=>{let evaluated=Object.values(p.normGrades||{}).some(g=>g.confirmed&&g.quantity!==''&&g.quantity!==undefined);if(!evaluated)return toast('Сначала подтвердите хотя бы одну нормативную оценку');pushStructure();p.bankApproved=true;setMode('bank');renderBank();toast('Оценка отмечена как готовая в базе')};
};
const v13BeforeBankEvidence=renderBank;
renderBank=function(){v13BeforeBankEvidence();let details=$('bankDetails');const p=selected();if(!p||!details)return;let all=Object.entries(p.normGrades||{}).flatMap(([t,g])=>(g.evidence||[]).map(e=>({type:t,e})));if(!all.length){const th=$('bankView')?.querySelector('thead tr'),rows=$('resultRows');if(th&&!th.querySelector('.v13StatusHeader')){let e=document.createElement('th');e.className='v13StatusHeader';e.textContent='Статус';th.append(e)}if(rows)for(let tr of rows.querySelectorAll('tr[data-row]')){let p=photoById(tr.dataset.row);if(!tr.querySelector('.v13StatusCell')){let td=document.createElement('td');td.className='v13StatusCell';td.textContent=p?.bankApproved?'Готово':'Черновик';tr.append(td)}}return;}
 let div=document.createElement('section');div.className='v13BankEvidence';
 const refs=project.settings?.standardRefsV13||{};
 div.innerHTML=`<h3>Сохранённые примеры дефектов <small>${all.length}</small></h3><div class="v13BankEvidenceGrid">${all.map(({type,e})=>{let grade=p.normGrades?.[type]||{},q=refs[type+':qty:'+grade.quantity],sz=refs[type+':size:'+grade.size];return `<button class="v13BankEvidenceItem" data-bankevidence="${h(e.defectId)}" data-banktype="${h(type)}"><span class="v13BankEvidenceTriptych"><img src="${h(e.image)}" title="Исследуемый дефект"><span>${q?`<img src="${h(q)}" title="Эталон распространённости">`:'Плотность: нет эталона'}</span><span>${sz?`<img src="${h(sz)}" title="Эталон размера">`:'Размер: нет эталона'}</span></span><strong>${h(v13TypeName(type))}</strong><span>${grade.quantity!==undefined&&grade.quantity!==''?`${h(String(grade.quantity))}${grade.size!==undefined&&grade.size!==''?' (S'+h(String(grade.size))+')':''}`:'Балл не установлен'}</span></button>`}).join('')}</div>`;
 details.append(div);div.querySelectorAll('[data-bankevidence]').forEach(b=>b.onclick=()=>v13DualReferences(b.dataset.banktype,p,b.dataset.bankevidence));
 const th=$('bankView')?.querySelector('thead tr'),rows=$('resultRows');if(th&&!th.querySelector('.v13StatusHeader')){let e=document.createElement('th');e.className='v13StatusHeader';e.textContent='Статус';th.append(e)}
 if(rows)for(let tr of rows.querySelectorAll('tr[data-row]')){if(tr.querySelector('.v13StatusCell'))continue;let x=photoById(tr.dataset.row),td=document.createElement('td');td.className='v13StatusCell';td.textContent=x?.bankApproved?'Готово':'Черновик';tr.append(td)}
};
window.APP_DEBUG_V13_EXT={typeColor:v13DefColor,groupCounts:()=>Object.fromEntries(new Map((selected()?.defects||[]).map(d=>[d.type,selected().defects.filter(x=>x.type===d.type).length]))),evidence:(type)=>selected()?.normGrades?.[type]?.evidence||[]};
renderSide();renderCanvas();
