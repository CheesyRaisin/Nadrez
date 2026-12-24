'use strict';
/* v15: corrective iteration strictly on v14. Bank intentionally untouched. */

// Existing palette from the pull-off adhesion program. Apply directly to the
// colored square of the defect group; no duplicate native <input type=color>.
function v15DefectPalette(type, anchor){
 if(!v113PaletteToggle('defect:'+type,anchor))return;
 let pop=document.getElementById('photoColorPopover');
 if(!pop){pop=document.createElement('div');pop.id='photoColorPopover';pop.className='photoColorPopover';document.body.append(pop)}
 const preset=['#2F71B4','#CF7C0B','#168044','#8063D9','#B95B25','#287B83','#AA3077','#45546A'];
 pop.innerHTML='<div class="photoColorTitle">Цвет дефекта: '+h(v13TypeName(type))+'</div><div class="photoColorPresets">'+preset.map(c=>'<button type="button" class="photoColorPreset" data-photo-color="'+c+'" style="background:'+c+'" title="Применить цвет" aria-label="Применить цвет"></button>').join('')+'</div><div class="photoColorSectionTitle">Градиент</div><canvas class="photoColorCanvas" width="228" height="128"></canvas><div class="photoColorFoot"><i class="photoColorPreview"></i><button type="button" class="small primary photoColorApply">Применить</button></div>';
 let value=v13DefColor(type),preview=pop.querySelector('.photoColorPreview');
 const set=hex=>{value=hex;preview.style.background=hex};set(value);
 const apply=()=>{const id=current,s=[...librarySelection];pushStructure();project.settings.defectColors[type]=value;closePhotoColorPopover();current=id;librarySelection.clear();s.forEach(x=>librarySelection.add(x));renderSide();renderCanvas()};
 const cv=pop.querySelector('canvas'),cx=cv.getContext('2d'),w=cv.width,ht=cv.height,grad=cx.createLinearGradient(0,0,w,0);
 ['#ff0000','#ffff00','#00ff00','#00ffff','#0000ff','#ff00ff','#ff0000'].forEach((c,i)=>grad.addColorStop(i/6,c));cx.fillStyle=grad;cx.fillRect(0,0,w,ht);
 const sh=cx.createLinearGradient(0,0,0,ht);sh.addColorStop(0,'white');sh.addColorStop(.5,'#ffffff00');sh.addColorStop(.51,'#00000000');sh.addColorStop(1,'black');cx.fillStyle=sh;cx.fillRect(0,0,w,ht);
 const pick=e=>{let r=cv.getBoundingClientRect(),x=clamp(Math.round((e.clientX-r.left)*w/r.width),0,w-1),y=clamp(Math.round((e.clientY-r.top)*ht/r.height),0,ht-1),v=cx.getImageData(x,y,1,1).data;set('#'+[v[0],v[1],v[2]].map(n=>n.toString(16).padStart(2,'0')).join(''))};
 cv.onpointerdown=e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);pick(e)};cv.onpointermove=e=>{if(cv.hasPointerCapture(e.pointerId))pick(e)};
 pop.querySelectorAll('[data-photo-color]').forEach(b=>b.onclick=()=>{set(b.dataset.photoColor);apply()});pop.querySelector('.photoColorApply').onclick=apply;
 pop.hidden=false;const rect=anchor.getBoundingClientRect();requestAnimationFrame(()=>{const r=pop.getBoundingClientRect();pop.style.left=clamp(rect.left,5,innerWidth-r.width-5)+'px';pop.style.top=clamp(rect.bottom+5,5,innerHeight-r.height-5)+'px'});
}

// Preserve the previous editor, metrics, and normative calculations but replace
// the chip cloud with one full-width editable ROW per annotation.
const v15PreviousGroupPanel=v13GroupPanel;
v13GroupPanel=function(){
 v15PreviousGroupPanel();if(moduleName!=='analysis')return;
 const p=selected(),root=$('sideContents');if(!p||!root)return;
 const groups=new Map();(p.defects||[]).forEach(d=>{if(!groups.has(d.type))groups.set(d.type,[]);groups.get(d.type).push(d)});
 for(const block of root.querySelectorAll('.v13DefGroup')){
  let type=block.dataset.type,items=groups.get(type)||[],head=block.querySelector('.v13DefGroupHead'),body=block.querySelector('.v13DefGroupBody');if(!head||!body)continue;
  const name=head.querySelector('strong');if(name)name.title=v13TypeName(type);
  head.querySelector('.v13GroupColor')?.remove();head.querySelector('.v13GroupQty')?.remove();
  let sw=head.querySelector('.v13DefSwatch');if(sw){sw.setAttribute('role','button');sw.setAttribute('tabindex','0');sw.title='Изменить цвет дефекта';sw.setAttribute('aria-label','Цвет дефекта '+v13TypeName(type));sw.onclick=e=>{e.stopPropagation();v15DefectPalette(type,sw)};sw.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();v15DefectPalette(type,sw)}}}
  const isOpen=v13GroupExpanded.has(type)||items.some(d=>d.id===selectedDefect);
  body.hidden=!isOpen;let toggle=head.querySelector('.v13GroupToggle');if(toggle){toggle.textContent=isOpen?'▾':'▸';toggle.setAttribute('aria-expanded',isOpen?'true':'false')}
  body.replaceChildren();
  items.forEach((d,i)=>{
   const row=document.createElement('div');row.className='v15DefectRow'+(d.id===selectedDefect?' chosen':'');row.dataset.defectId=d.id;
   const select=document.createElement('button');select.type='button';select.className='v15DefectSelect';select.innerHTML='<b>№'+(i+1)+'</b><span class="v15RowMetric">'+(v13SafeCount(d)?v13SafeCount(d)+' шт.':'')+'</span><span class="v15RowMetric">'+(Number(d.sizeMm)>0?nfmt(d.sizeMm,2)+' мм':'')+'</span>';
   select.title='Выбрать разметку и редактировать размер / количество';
   select.onclick=()=>{v13GroupExpanded.add(type);selectedDefect=d.id;v11DefectType=type;p.normType=type;renderSide();renderCanvas()};
   const cross=document.createElement('button');cross.type='button';cross.className='v15RowRemove';cross.textContent='×';cross.title='Удалить разметку №'+(i+1);cross.setAttribute('aria-label',cross.title);
   cross.onclick=e=>{e.stopPropagation();v13GroupExpanded.add(type);pushHistoryFor(p);p.defects=p.defects.filter(x=>x.id!==d.id);if(selectedDefect===d.id)selectedDefect=null;renderSide();renderCanvas()};
   row.append(select,cross);body.append(row);
  });
 }
 // The "delete type" command belongs IN the list itself. Native <option> does
 // not support an interactive ×, so provide a custom dropdown with one per row.
 root.querySelectorAll('.v13DefDelete,.v13RemoveType').forEach(el=>el.remove());
 const oldSelect=root.querySelector('#v11DefectType');if(oldSelect){
  const label=oldSelect.closest('label');if(label){oldSelect.classList.add('v15NativeDefectSelect');
   let wrap=document.createElement('div');wrap.className='v15TypeChooser';
   let trigger=document.createElement('button');trigger.type='button';trigger.className='v15TypeTrigger';trigger.textContent=v13TypeName(oldSelect.value==='__add_defect__'?v11DefectType:oldSelect.value)+' ▾';
   let menu=document.createElement('div');menu.className='v15TypeMenu';menu.hidden=true;
   for(const opt of oldSelect.options){if(opt.value==='__add_defect__')continue;
    let line=document.createElement('div');line.className='v15TypeOption';const b=document.createElement('button');b.type='button';b.textContent=opt.textContent;b.title='Выбрать тип дефекта';b.onclick=()=>{oldSelect.value=opt.value;oldSelect.dispatchEvent(new Event('change',{bubbles:true}));menu.hidden=true};line.append(b);
    let custom=project.settings?.defectTypes?.some(q=>q.id===opt.value);
    if(custom){const x=document.createElement('button');x.type='button';x.className='v15RemoveType';x.textContent='×';x.title='Удалить пользовательский вид';x.setAttribute('aria-label','Удалить '+opt.textContent);
     x.onclick=e=>{e.stopPropagation();let usage=project.photos.reduce((s,ph)=>s+(ph.defects||[]).filter(d=>d.type===opt.value).length,0);if(usage){toast('Нельзя удалить вид: имеются разметки ('+usage+'). Сначала удалите или измените их тип.');return}
      ask('Удалить вид «'+opt.textContent+'»?',()=>{pushStructure();project.settings.defectTypes=project.settings.defectTypes.filter(x=>x.id!==opt.value);let i=defs.findIndex(x=>x[0]===opt.value);if(i>=0)defs.splice(i,1);v11DefectType='corrosion';p.normType='corrosion';renderSide()})};line.append(x)}menu.append(line);
   }
   let add=document.createElement('button');add.type='button';add.className='v15AddType';add.textContent='+ Добавить дефект…';add.onclick=()=>{menu.hidden=true;editText('Название нового вида дефекта','',name=>{if(!name?.trim())return;pushStructure();project.settings.defectTypes||=[];let id=uid('dtype');project.settings.defectTypes.push({id,name:name.trim()});defs.push([id,name.trim()]);v11DefectType=id;p.normType=id;renderSide()})};menu.append(add);
   trigger.onclick=e=>{e.stopPropagation();document.querySelectorAll('.v15TypeMenu').forEach(x=>{if(x!==menu)x.hidden=true});menu.hidden=!menu.hidden};wrap.append(trigger,menu);label.append(wrap);
  }
 }
};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.v15TypeChooser'))document.querySelectorAll('.v15TypeMenu').forEach(el=>el.hidden=true)},true);

// The base of an orientation session is retained until another geometrical
// operation changes the raster. This makes +90 followed by -90 LOSSLESS.
const v15Fingerprint=s=>String(s?.length||0)+':'+(s||'').slice(0,64)+':'+(s||'').slice(-64);
function v15OrientationState(p){let st=p.v15Orientation;if(!st||st.last!==v15Fingerprint(p.data)||st.w!==p.w||st.h!==p.h){st={data:p.data,w:p.w,h:p.h,angle:0,flipX:false,flipY:false,last:v15Fingerprint(p.data)};p.v15Orientation=st}return st}
function v15MapTransform(x,y,st){let rad=st.angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),k=v14CoverFactor(rad,st.w,st.h),dx=(x-st.w/2)*(st.flipX?-1:1)*k,dy=(y-st.h/2)*(st.flipY?-1:1)*k;return{x:st.w/2+c*dx-s*dy,y:st.h/2+s*dx+c*dy}}
function v15InvertTransform(pt,st){let rad=st.angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),k=v14CoverFactor(rad,st.w,st.h),dx=pt.x-st.w/2,dy=pt.y-st.h/2;return{x:st.w/2+(c*dx+s*dy)/k*(st.flipX?-1:1),y:st.h/2+(-s*dx+c*dy)/k*(st.flipY?-1:1)}}
async function v15ExecuteOrientation(p,delta,mirror){
 if(v14CommitBusy||!p)return;
 let old=v15OrientationState(p),next={...old,angle:(((old.angle+delta+180)%360+360)%360)-180,flipX:old.flipX,flipY:old.flipY};
 if(mirror==='h')next.flipX=!next.flipX;if(mirror==='v')next.flipY=!next.flipY;
 const tb=$('imagePanel')?.querySelector('.v12Orientation');v14CommitBusy=true;tb?.classList.add('v13Busy');
 try{
  let result=old.data;
  if(next.angle!==0||next.flipX||next.flipY){
   let image=new Image();image.src=old.data;await image.decode();
   const cv=document.createElement('canvas');cv.width=old.w;cv.height=old.h;
   let c=cv.getContext('2d',{alpha:false}),rad=next.angle*Math.PI/180,k=v14CoverFactor(rad,old.w,old.h);
   c.fillStyle='#e9edf0';c.fillRect(0,0,old.w,old.h);c.translate(old.w/2,old.h/2);c.rotate(rad);c.scale(k*(next.flipX?-1:1),k*(next.flipY?-1:1));c.drawImage(image,-old.w/2,-old.h/2,old.w,old.h);
   let mime=old.data.startsWith('data:image/png')?'image/png':'image/jpeg';let blob=await new Promise((resolve,reject)=>cv.toBlob(b=>b?resolve(b):reject(Error('Ошибка кодирования')),mime,.96));result=await v13ToDataURL(blob);
  }
  if(!project.photos.some(ph=>ph.id===p.id))return;
  pushRasterHistory(p);
  const map=q=>v15MapTransform(v15InvertTransform(q,old),next);
  mapAllCoordinates(p,map);p.data=result;next.last=v15Fingerprint(result);p.v15Orientation=next;p.cropped=true;
  p.rotation=((p.rotation||0)+delta+3600)%360;
  previewAngle=0;v14NextAngle=0;v14LowResPreview.delete(p.id);resetImageCache(p);
  const sl=tb?.querySelector('#angleSlider');if(sl)sl.value='0';const lbl=tb?.querySelector('#angleValue');if(lbl)lbl.textContent='0°';sync();toast('Ориентация применена');
 }catch(e){toast('Ошибка поворота: '+e.message)}finally{v14CommitBusy=false;tb?.classList.remove('v13Busy')}
}
function v15CommitOrientation(angle=previewAngle,mirror=''){
 const p=selected();if(!p||(!angle&&!mirror))return;
 if(p.surface||p.exclusions?.length||p.defects?.length||p.cal?.a){ask('Преобразовать фотографию вместе с разметкой?',()=>{void v15ExecuteOrientation(p,angle,mirror)})}else void v15ExecuteOrientation(p,angle,mirror);
}
function v15OrientationControls(){if(moduleName!=='prep'||prepSubmode!=='process')return;
 const tb=$('imagePanel')?.querySelector('.v12Orientation');if(!tb)return;
 tb.querySelectorAll('.v13Quarter').forEach(b=>{let a=b.textContent.includes('−')?-90:90;b.onclick=()=>v15CommitOrientation(a)});
 for(let [id,mirror] of [['flipHorizontal','h'],['flipVertical','v']]){let b=tb.querySelector('#'+id);if(b)b.onclick=()=>v15CommitOrientation(previewAngle,mirror)}
 let apply=tb.querySelector('#v14ApplyRotate');if(apply)apply.onclick=()=>v15CommitOrientation();
}
// Equal-height modes: correction stays fixed immediately below the unified panel.
const v15PreviousSide=renderSide;
renderSide=function(){v15PreviousSide();v15OrientationControls();const side=$('sideContents');if(moduleName!=='prep'||prepSubmode!=='process'||!side)return;
 // Presets stay at ±40%, fine control covers the full -100..+100% range.
 for(const [id,cap] of [['v11BrightSlider','v11BrightLabel'],['v11ContrastSlider','v11ContrastLabel'],['v11SharpSlider','v11SharpLabel']]){
  const el=side.querySelector('#'+id);if(el){el.min='-100';el.max='100';el.step='1';}
 }
 const sharp=side.querySelector('#v11WordSharpness>strong');if(sharp)sharp.textContent='Резкость: шаблоны ±40%, ползунок ±100%';
 let bar=side.querySelector('.v14UnifiedSwitcher');if(!bar)return;
 let stage=document.createElement('div');stage.className='v15StageShell';
 const active=side.querySelector('.v13StagePanel:not([hidden])');if(active){bar.after(stage);stage.append(active)}
 const correction=side.querySelector('.v14OpenCorrection');if(correction){stage.after(correction);correction.hidden=false;}
};

// Native macro numbering is per sample, not number of overview references.
function v15MacroNumber(p){if(!p||!p.sampleId)return 0;return project.photos.filter(ph=>ph.sampleId===p.sampleId&&ph.type==='macro').findIndex(ph=>ph.id===p.id)+1}
const v15PreviousQuickCard=quickCard;
quickCard=function(p){let html=v15PreviousQuickCard(p);if(p?.type==='macro')html=html.replace(/(<span class="batchLinkBadge"[^>]*>)[^<]*(<\/span>)/,(_,start,end)=>start+v15MacroNumber(p)+end);return html};
const v15PreviousList=renderList;
renderList=function(){v15PreviousList();const root=$('photoList');if(!root)return;
 for(const card of root.querySelectorAll('.photoCard[data-photo]')){const p=photoById(card.dataset.photo);if(!p||p.type!=='macro')continue;
  const n=v15MacroNumber(p);if(!n)continue;for(const el of card.querySelectorAll('.batchLinkBadge,.deskLinkBadge,.macroBadge,.v10LinkBadge,.photoLinkBadge')){el.textContent=String(n);el.title='Макро №'+n}
  let thumb=card.querySelector('img');if(!thumb)continue;let wrap=thumb.parentElement;if(!wrap.querySelector('.batchLinkBadge,.deskLinkBadge,.macroBadge,.v10LinkBadge,.photoLinkBadge')){let own=wrap.querySelector('.v15MacroBadge');if(!own){own=document.createElement('span');own.className='v15MacroBadge';wrap.append(own)}own.textContent=String(n);own.title='Макро №'+n;}
 }
};

const v15PreviousDesk=renderMacroDesk;
renderMacroDesk=function(){v15PreviousDesk();if(moduleName!=='prep'||prepSubmode!=='macrodesk')return;
 $('deskKindSwitch')?.remove();
 // A single macro may be repositioned on the same overview simply by selecting
 // it at left and drawing a replacement box. Do not ask to convert the photo type.
 let root=$('macroDesk');if(root){root.querySelectorAll('.deskLinkBadge').forEach(b=>{const tile=b.closest('[data-desk-macro]'),p=photoById(tile?.dataset.deskMacro);if(p){b.textContent=String(v15MacroNumber(p));b.title='Макро №'+v15MacroNumber(p)}})}
};
// Use normal click to hide a preview, consuming that click before creating any
// defect. A subsequent click can mark the surface normally.
document.addEventListener('pointerdown',e=>{if(moduleName!=='analysis'||e.button!==0||!e.target.closest('#surface'))return;
 const prev=$('macroPreview');if(!prev||prev.hidden)return;
 const p=selected(),mac=macroAt(p,screenToPhoto(pathPoint(e)));if(mac)return; // the link-opening handler wins
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();clearTimeout(v11NormalPreviewTimer);clearTimeout(macroHoverTimer);prev.hidden=true;hoveredMacroId=null;v13PreviewInside=false;
},true);

// Reproduce the help layout of the established adhesion program: left-hand
// action name, right-aligned explanatory text, no centered action column.
const v15HelpWas=positionPopup;
positionPopup=function(panel,anchor){v15HelpWas(panel,anchor);if(panel?.id==='helpPanel'){panel.classList.add('v15Help');panel.querySelectorAll('.prepHelpRows').forEach(el=>el.classList.add('v15HelpTable'))}};
prepHelpV06.macroselect=prepHelpV06.macroselect.replace('Количество обзорных снимков, на которых размещено макро','Порядковый номер макроснимка в образце');
prepHelpV06.macromarks=prepHelpV06.macromarks.replace('Количество обзорных снимков','Номер макроснимка');
$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида покрытий · v15</h3><p>Подготовка -> Анализ -> База. Поворот с сохранением исходного изображения, группировка дефектов, привязка макроснимков и экспертная оценка.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
window.APP_DEBUG_V15={version:'v15',rotationState:v15OrientationState,rotate:v15ExecuteOrientation,macroNumber:v15MacroNumber,group:()=>v13GroupExpanded};
renderSide();renderList();
