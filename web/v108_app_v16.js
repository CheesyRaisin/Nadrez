'use strict';
/* v16: targeted continuation of v15. Bank rendering is intentionally unchanged. */

// Save editing state in both history stacks and .ccproj. No changes to the ZIP schema.
const v16OldPmeta=pmeta;
pmeta=function(p){return {...v16OldPmeta(p),v15Orientation:p.v15Orientation||null,macroGroupId:p.macroGroupId||null};};

// Exact quarter-turn changes the raster dimensions; fine rotation, limited to
// +/- 45 degrees, fills the current (possibly swapped) frame. Both derive from
// the ORIGINAL bitmap so 90, -90 and Reset restore its entire contour.
function v16Quarter(st){return Number.isFinite(st.v108Quarter)?st.v108Quarter:Math.round(st.angle/90)}
function v16Dimensions(st){const q=v16Quarter(st),swap=Math.abs(q)%2===1;return {w:swap?st.h:st.w,h:swap?st.w:st.h};}
function v16Factor(st){let d=v16Dimensions(st),fine=(st.angle-v16Quarter(st)*90)*Math.PI/180;return v14CoverFactor(fine,d.w,d.h);}
function v16Project(pt,st){const d=v16Dimensions(st),a=st.angle*Math.PI/180,k=v16Factor(st),x=(pt.x-st.w/2)*(st.flipX?-1:1)*k,y=(pt.y-st.h/2)*(st.flipY?-1:1)*k;
 return {x:d.w/2+Math.cos(a)*x-Math.sin(a)*y,y:d.h/2+Math.sin(a)*x+Math.cos(a)*y};}
function v16Unproject(pt,st){const d=v16Dimensions(st),a=st.angle*Math.PI/180,k=v16Factor(st),x=pt.x-d.w/2,y=pt.y-d.h/2;
 return {x:st.w/2+(Math.cos(a)*x+Math.sin(a)*y)*(st.flipX?-1:1)/k,y:st.h/2+(-Math.sin(a)*x+Math.cos(a)*y)*(st.flipY?-1:1)/k};}
v15OrientationState=function(p){let st=p.v15Orientation;
 if(!st||!st.data||st.last!==v15Fingerprint(p.data)||(st.displayW??st.w)!==p.w||(st.displayH??st.h)!==p.h){st={data:p.data,w:p.w,h:p.h,angle:0,flipX:false,flipY:false,last:v15Fingerprint(p.data),displayW:p.w,displayH:p.h};p.v15Orientation=st;}
 return st;};
v15ExecuteOrientation=async function(p,delta=0,mirror='',quarter=null){
 if(v14CommitBusy||!p)return;
 const owner=project,source=p.data,old=v15OrientationState(p);let raw=old.angle+Number(delta),angle=((raw+540)%360)-180;const q=quarter??(v16Quarter(old)+(Math.abs(delta)===90?Math.sign(delta):0));const next={...old,angle,v108Quarter:q+Math.round((angle-raw)/90)};
 if(mirror==='h')next.flipX=!next.flipX;
 if(mirror==='v')next.flipY=!next.flipY;
 const dims=v16Dimensions(next),tb=$('imagePanel')?.querySelector('.v12Orientation');v14CommitBusy=true;tb?.classList.add('v13Busy');
 try{
  let encoded=old.data;
  if(next.angle!==0||next.flipX||next.flipY){
   const im=new Image();im.src=old.data;await im.decode();const cv=document.createElement('canvas');cv.width=dims.w;cv.height=dims.h;
   const c=cv.getContext('2d',{alpha:false}),a=next.angle*Math.PI/180,k=v16Factor(next);
   c.fillStyle='#ededed';c.fillRect(0,0,cv.width,cv.height);c.translate(dims.w/2,dims.h/2);c.rotate(a);c.scale(k*(next.flipX?-1:1),k*(next.flipY?-1:1));c.drawImage(im,-old.w/2,-old.h/2,old.w,old.h);
   const mime=old.data.startsWith('data:image/png')?'image/png':old.data.startsWith('data:image/webp')?'image/webp':'image/jpeg';
   const b=await new Promise((resolve,reject)=>cv.toBlob(x=>x?resolve(x):reject(Error('Растр не создан')),mime,.96));encoded=await v13ToDataURL(b);
  }
  // Decode before swapping the active raster, so the canvas never sees a missing image.
  const decoded=new Image();decoded.src=encoded;await decoded.decode();
  if(project!==owner||!project.photos.includes(p)||p.data!==source)return false;
  pushRasterHistory(p);mapAllCoordinates(p,q=>v16Project(v16Unproject(q,old),next));
  p.data=encoded;p.w=dims.w;p.h=dims.h;p.cropped=!!(next.angle%90||p.cropped);p.rotation=((next.angle%360)+360)%360;
  next.displayW=p.w;next.displayH=p.h;next.last=v15Fingerprint(encoded);p.v15Orientation=next;
  if(v14SliderFrame){cancelAnimationFrame(v14SliderFrame);v14SliderFrame=0}previewAngle=0;v14NextAngle=0;v14LowResPreview.delete(p.id);resetImageCache(p);photoCache.set(p.id,decoded);
  drawDrag=null;sync();return true;
 }catch(e){previewAngle=0;v14NextAngle=0;renderSide();renderCanvas();toast('Ошибка поворота: '+e.message);return false}finally{v14CommitBusy=false;tb?.classList.remove('v13Busy')}
};
function v16ResetRotation(){const p=selected();if(!p)return;const st=v15OrientationState(p);if(!st.angle&&!st.flipX&&!st.flipY){v14PreviewRotation(0);return;}
 // If both reflections were used, restore the base directly and map all coordinates.
 const commit=()=>{if(!st.flipX&&!st.flipY){void v15ExecuteOrientation(p,-st.angle,'');return;}
  pushRasterHistory(p);const original={...st,angle:0,flipX:false,flipY:false};mapAllCoordinates(p,q=>v16Project(v16Unproject(q,st),original));
  p.data=st.data;p.w=st.w;p.h=st.h;p.rotation=0;p.v15Orientation={...original,displayW:st.w,displayH:st.h,last:v15Fingerprint(st.data)};previewAngle=0;v14NextAngle=0;resetImageCache(p);pan={x:0,y:0};sync();};
 if(p.surface||p.defects?.length||p.exclusions?.length||p.cal?.a){ask('Сбросить поворот вместе с координатами разметки?',commit)}else commit();
}
const v16OldOrientControls=v15OrientationControls;
v15OrientationControls=function(){v16OldOrientControls();if(moduleName!=='prep'||prepSubmode!=='process')return;
 const tb=$('imagePanel')?.querySelector('.v12Orientation');if(!tb)return;
 const s=tb.querySelector('#angleSlider');if(s){s.min='-45';s.max='45';s.step='0.1';s.value=String(previewAngle);s.oninput=e=>v14PreviewRotation(Number(e.target.value));s.onchange=()=>{};s.title='Точная подгонка от −45° до +45°. Поворот на 90° изменяет ширину и высоту кадра.';}
 let reset=tb.querySelector('#v16ResetRotation');if(!reset){reset=document.createElement('button');reset.id='v16ResetRotation';reset.type='button';reset.className='small';reset.title='Восстановить исходную ориентацию и полный контур';reset.textContent='Сброс';(tb.querySelector('#v14ApplyRotate')||s)?.after(reset)}reset.onclick=v16ResetRotation;
};
// Disable browser autoscroll when middle mouse is used for panning.
for(const el of [canvas,$('viewport')])if(el){el.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()},{capture:true});el.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault()},{capture:true});}

// One active macro stays selected after placement, even when replacing its old box.
attachV05Link=function(m,ov,link){if(!m||!ov||m.id===ov.id)return;
 let incoming=project.photos.some(q=>q.id!==m.id&&macroLinksFor(q,m.id).length);
 if(incoming){ask('Снимок используется как обзор. Изменить его вид на макро?',()=>{changeKind([m.id],'macro');attachMacroLink(m,ov,link);deskColorSelection.add(m.id);});return;}
 attachMacroLink(m,ov,link);deskMacroId=m.id;deskColorSelection.add(m.id);deskPendingLink=null;
};
finishDeskLink=function(link){const ov=currentDeskOverview(),m=photoById(deskMacroId);
 if(!ov||!m){deskPendingLink=null;toast('Один раз выберите макроснимок слева, затем размечайте его повторно');return;}
 if(m.id!==ov.id)attachV05Link(m,ov,link);
};
const v16BaseDesk=renderMacroDesk;
renderMacroDesk=function(){v16BaseDesk();if(moduleName!=='prep'||prepSubmode!=='macrodesk')return;
 const root=$('macroDesk');if(!root)return;
 root.querySelector('#deskPickState')?.remove();root.querySelector('#deskPickCancel')?.remove();
 let active=deskMacroId;if(active){deskColorSelection.add(active);refreshDeskColorSelection();}
 root.querySelectorAll('.deskMacroTile').forEach(tile=>{const p=photoById(tile.dataset.deskMacro);if(!p||p.type!=='macro')return;let badge=tile.querySelector('.deskLinkBadge,.deskColorDot');if(badge){badge.classList.add('v16DeskMacroIndex');badge.textContent=String(v15MacroNumber(p));badge.title='Макро №'+v15MacroNumber(p);}});
 // Switching overview should not clear selected macro either.
 root.querySelectorAll('[data-desk-overview]').forEach(btn=>{btn.onclick=()=>{deskOverviewId=btn.dataset.deskOverview;deskPendingLink=null;deskActiveLinkId=null;deskPan={x:0,y:0};deskZoom=1;deskDown=null;deskHidePreview();renderMacroDesk()}});
 v16DisplayMacroGroups(root);
};

// Create groups from selected macros in the macro desk; a group can become a
// child of a second group without duplicating photographs. Non-macros excluded.
function v16Groups(){project.settings=project.settings||{};return project.settings.macroGroups||(project.settings.macroGroups=[])}
function v16SelectedMacros(){return [...deskColorSelection].map(photoById).filter(p=>p?.type==='macro'&&p.sampleId===deskSampleId)}
function v16MakeGroup(ids){const photos=ids.map(photoById).filter(p=>p?.type==='macro');if(photos.length<2){toast('Выберите минимум два макроснимка одного образца');return;}
 if(new Set(photos.map(p=>p.sampleId)).size!==1){toast('Группа может содержать только макро одного образца');return;}
 const groups=v16Groups();pushStructure();const id=uid('mg'),n=groups.filter(g=>g.sampleId===photos[0].sampleId).length+1;
 groups.push({id,name:'Группа макро №'+n,sampleId:photos[0].sampleId,parentId:null});
 for(const p of photos){if(p.macroGroupId){const prev=groups.find(g=>g.id===p.macroGroupId);if(prev&&prev.id!==id&&prev.parentId!==id)prev.parentId=id;}else p.macroGroupId=id;}
 if(prepSubmode==='macrodesk')renderMacroDesk();else renderList();toast('Макроснимки объединены в группу');}
function v16ClearGroup(groupId){const group=v16Groups().find(x=>x.id===groupId);if(!group)return;pushStructure();for(const p of project.photos)if(p.macroGroupId===groupId)p.macroGroupId=null;
 for(const g of v16Groups())if(g.parentId===groupId)g.parentId=group.parentId||null;
 project.settings.macroGroups=project.settings.macroGroups.filter(x=>x.id!==groupId);if(prepSubmode==='macrodesk')renderMacroDesk();else renderList();}
function v16DisplayMacroGroups(root){const list=root.querySelector('.deskMacroList');if(!list)return;
 const groups=v16Groups().filter(x=>x.sampleId===deskSampleId);
 for(const g of groups){const members=project.photos.filter(p=>p.type==='macro'&&p.sampleId===deskSampleId&&p.macroGroupId===g.id);if(!members.length&&!groups.some(x=>x.parentId===g.id))continue;
 let box=document.createElement('div');box.className='v16MacroGroup';box.dataset.macroGroup=g.id;
 box.innerHTML='<div class="v16MacroGroupHead"><strong>'+h(g.name)+'</strong><span>'+members.length+' фото</span><button type="button" class="v16GroupMore" title="Действия с группой">⋯</button></div><div class="v16MacroGroupItems"></div>';
 box.querySelector('.v16GroupMore').onclick=e=>{e.stopPropagation();const r=e.target.getBoundingClientRect();contextMenu(r.left,r.bottom,[['Переименовать',()=>editText('Название группы макроснимков',g.name,n=>{pushStructure();g.name=n;renderMacroDesk()})],['Разгруппировать',()=>v16ClearGroup(g.id)]])};
 list.append(box);
 for(const p of members){const tile=[...list.querySelectorAll('[data-desk-macro]')].find(el=>el.dataset.deskMacro===p.id);if(tile)box.querySelector('.v16MacroGroupItems').append(tile)}
 }
 // Nest existing boxes by group parent references; cycles are ignored.
 for(const g of groups){if(!g.parentId||g.parentId===g.id)continue;let child=[...list.querySelectorAll('.v16MacroGroup')].find(x=>x.dataset.macroGroup===g.id),parent=[...list.querySelectorAll('.v16MacroGroup')].find(x=>x.dataset.macroGroup===g.parentId);if(child&&parent&&!child.contains(parent))parent.querySelector('.v16MacroGroupItems')?.append(child)}
 const old=list.querySelector('.v16GroupHint');if(old)old.remove();
 // The right-click uses the existing multi-select and does not alter photo type.
 list.querySelectorAll('[data-desk-macro]').forEach(tile=>tile.addEventListener('contextmenu',e=>{e.preventDefault();e.stopImmediatePropagation();const p=photoById(tile.dataset.deskMacro);if(!p)return;
 if(!deskColorSelection.has(p.id)){deskColorSelection.clear();deskColorSelection.add(p.id);deskMacroId=p.id;refreshDeskColorSelection()}
 v43ShowDeskPhotoMenu(p,[...deskColorSelection],e.clientX,e.clientY);
 },true));
}

// Readable, non-overlapping labels. Macro badges are solid blue, defects have
// white badges with a colored left edge. The point/rectangle glyph is not text.
function v16Badge(g,text,x,y,style,occupied,scale,w,h){const px=1/scale,size=12*px,pad=5*px,height=20*px;g.font=`650 ${size}px Segoe UI,Arial`;
 const width=Math.min(w-8*px,g.measureText(text).width+pad*2),left=clamp(x,4*px,Math.max(4*px,w-width-4*px));let top=clamp(y-height,3*px,Math.max(3*px,h-height-3*px));
 const clash=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 let rect={x:left,y:top,w:width,h:height};for(let i=0;i<30&&occupied.some(o=>clash(o,rect));i++){rect.y=clamp(top+(i%2===0?-1:1)*Math.ceil((i+1)/2)*height,2*px,Math.max(2*px,h-height-2*px));}
 occupied.push(rect);
 g.save();g.lineWidth=1.25*px;g.fillStyle=style.macro?'rgba(10,77,98,.92)':'rgba(250,253,255,.95)';g.strokeStyle=style.macro?'rgba(255,255,255,.95)':style.color;
 const r=4*px;g.beginPath();g.roundRect(rect.x,rect.y,rect.w,rect.h,r);g.fill();g.stroke();
 if(!style.macro){g.fillStyle=style.color;g.fillRect(rect.x+1*px,rect.y+1.5*px,3*px,rect.h-3*px)}
 g.fillStyle=style.macro?'#fff':'#24313d';g.textBaseline='middle';g.fillText(text,rect.x+pad+(style.macro?0:2*px),rect.y+rect.h/2,rect.w-pad*1.5);g.restore();}
function v16Overlays(){if(moduleName!=='analysis'&&moduleName!=='prep')return;if($('workspace').hidden)return;
 const p=selected();if(!p||!photoCache.has(p.id))return;
 const dpr=devicePixelRatio||1,scale=mapping.scale||1,used=[];
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(scale,scale);
 if(p.type==='overview')for(const mac of project.photos.filter(q=>q.sampleId===p.sampleId&&q.type==='macro'))for(const link of macroLinksFor(mac,p.id)){
  const q=link.kind==='point'?link.point:link.points?.[0];if(!q)continue;
  const label=deskLabel(mac);
  v16Badge(ctx,label,q.x+5/scale,q.y-6/scale,{macro:true},used,scale,p.w,p.h);
 }
 if(moduleName==='analysis'){const nums=new Map();for(const d of p.defects||[]){const q=d.points?.[0]||d.point;if(!q)continue;const n=(nums.get(d.type)||0)+1;nums.set(d.type,n);
  v16Badge(ctx,v13TypeName(d.type)+' №'+n,q.x+5/scale,q.y-5/scale,{macro:false,color:v13DefColor(d.type)},used,scale,p.w,p.h);
 }}ctx.restore();}
const v16BaseRenderCanvas=renderCanvas;
renderCanvas=function(){v16BaseRenderCanvas();v16Overlays();};
const v16BaseDrawDesk=drawDeskCanvas;
drawDeskCanvas=function(){v16BaseDrawDesk();if(moduleName!=='prep'||prepSubmode!=='macrodesk')return;
 const cv=$('deskCanvas'),ov=currentDeskOverview(),mp=deskMap;if(!cv||!ov||!mp)return;
 const g=cv.getContext('2d'),dpr=devicePixelRatio||1,used=[];g.save();g.setTransform(dpr,0,0,dpr,0,0);g.translate(mp.x,mp.y);g.scale(mp.scale,mp.scale);
 for(const {m,l} of deskLinks()){const q=l.kind==='point'?l.point:l.points?.[0];if(!q)continue;v16Badge(g,deskLabel(m),q.x+4/mp.scale,q.y-5/mp.scale,{macro:true},used,mp.scale,ov.w,ov.h)}
 g.restore();};

// Per-mark and group ratings live in their respective editors, not in a separate
// modal that requires storing a screenshot first. Annotations retain ratings
// through the ordinary photo JSON save/undo. No Bank UI changes in this release.
function v16Code(q,s,type,std='gost'){if(q==null||q==='')return '';const mark=std==='iso'?'':(v13NormDefs?.[type]?.code||'');return mark+q+(s!=null&&s!==''?'(S'+s+')':'')}
function v16ScoreSelect(value,kind,cls){return '<select class="'+cls+'" aria-label="'+(kind==='quantity'?'Распространённость':'Размер')+'"><option value="">−</option>'+[0,1,2,3,4,5].map(n=>'<option value="'+n+'" '+(String(value)===String(n)?'selected':'')+'>'+((kind==='size'?'S':'')+n)+'</option>').join('')+'</select>'}
function v16Criteria(q,s,type){
 const count=['отсутствуют','очень мало','мало','умеренное количество','значительное количество','плотная структура'];
 const sizes=['невидим при увеличении ×10','видим только при ×10','едва видим глазом','видим, размер до 0,5 мм','0,5–5 мм','более 5 мм'];
 let lines=[];
 if(q!=='')lines.push('Количество '+q+': '+count[Number(q)]);
 if(s!=='')lines.push('S'+s+': '+sizes[Number(s)]);
 if(type==='blister')lines.push('Балл вздутий определяют по фотоэталонам.');
 if(type==='delamination'||type==='flaking')lines.push('Для отслаивания учитывают площадь и максимальный размер по специальным таблицам стандарта.');
 return lines.join(' · ');
}
function v16QuickSchematic(canvas,kind,grade){if(!canvas)return;let c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;c.fillStyle='#f2f2f2';c.fillRect(0,0,w,h);c.strokeStyle='#c9c9c9';c.strokeRect(.5,.5,w-1,h-1);
 const val=grade===''?0:Number(grade);if(!Number.isFinite(val)||!val)return;
 const count=kind==='quantity'?[0,2,6,14,26,45][val]:10;
 const radius=kind==='quantity'?3:[0,1,2,3.5,6.5,11][val];c.fillStyle='#737373';
 for(let i=0;i<count;i++){let x=10+((i*43+Math.floor(i/9)*17)%(w-20)),y=10+((i*29+Math.floor(i/8)*13)%(h-20));c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill()}
 c.fillStyle='rgba(255,255,255,.82)';c.fillRect(0,h-14,w,14);c.fillStyle='#777';c.font='9px Segoe UI';c.fillText('ИЛЛЮСТРАЦИЯ, не эталон',3,h-4);
}
function v16SelectionBox(p,d){let pts=d.points?.length>=3?d.points:(d.point?[{x:d.point.x-40,y:d.point.y-40},{x:d.point.x+40,y:d.point.y+40}]:null);if(!pts)return null;
 let minX=clamp(Math.floor(Math.min(...pts.map(q=>q.x))),0,p.w-1),minY=clamp(Math.floor(Math.min(...pts.map(q=>q.y))),0,p.h-1),maxX=clamp(Math.ceil(Math.max(...pts.map(q=>q.x))),0,p.w),maxY=clamp(Math.ceil(Math.max(...pts.map(q=>q.y))),0,p.h);return {x:minX,y:minY,w:Math.max(1,maxX-minX),h:Math.max(1,maxY-minY),pts};}
const v16PatchCache=new Map();
async function v16ActualPatch(p,d){let rect=v16SelectionBox(p,d);if(!rect)return null;
 const key=p.id+'|'+v15Fingerprint(p.data)+'|'+d.id+'|'+JSON.stringify(rect);if(v16PatchCache.has(key))return v16PatchCache.get(key);
 const im=new Image();im.src=p.data;await im.decode();const k=Math.min(1,450/Math.max(rect.w,rect.h)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(rect.w*k));cv.height=Math.max(1,Math.round(rect.h*k));
 const g=cv.getContext('2d');g.scale(k,k);if(d.points?.length>=3){g.beginPath();d.points.forEach((q,i)=>i?g.lineTo(q.x-rect.x,q.y-rect.y):g.moveTo(q.x-rect.x,q.y-rect.y));g.closePath();g.clip();}g.drawImage(im,rect.x,rect.y,rect.w,rect.h,0,0,rect.w,rect.h);
 let result=cv.toDataURL('image/png');if(v16PatchCache.size>25)v16PatchCache.clear();v16PatchCache.set(key,result);return result;}
function v16ReferenceLinks(type){const iso=type==='blister'?'https://www.iso.org/standard/66399.html':'https://www.iso.org/search.html?q=ISO%204628';return '<a href="https://base.garant.ru/71276792/" target="_blank" rel="noopener noreferrer">ГОСТ 9.407-2015</a> · <a href="'+iso+'" target="_blank" rel="noopener noreferrer">ISO 4628</a>';}
function v16InspectionEditor(p,d,root){const type=d.type,g=d.v16Grade||{};
 const section=document.createElement('div');section.className='v16Inspect';section.innerHTML=`<div class="v16InspectTitle"><strong>Выделенный участок · №${(p.defects||[]).filter(x=>x.type===type).indexOf(d)+1}</strong><span>${h(v13TypeName(type))}</span></div>
 <div class="v16StudyImage"><div class="v16Patch" title="Текущая выделенная область"><span>Загрузка выделения…</span></div></div>
 <label class="v16StdLine">Оценка по <select class="v16MarkStandard"><option value="gost" ${g.standard!=='iso'?'selected':''}>ГОСТ 9.407-2015</option><option value="iso" ${g.standard==='iso'?'selected':''}>ISO 4628</option></select></label>
 <div class="v16RatingGrid"><label>Распространённость ${v16ScoreSelect(g.quantity,'quantity','v16MarkQuantity')}</label><label>Размер ${v16ScoreSelect(g.size,'size','v16MarkSize')}</label></div>
 <div class="v16SchematicGrid"><div><canvas width="123" height="74" data-v16-pattern="quantity"></canvas><span>Схема плотности</span></div><div><canvas width="123" height="74" data-v16-pattern="size"></canvas><span>Схема размера</span></div></div>
 <div class="v16Criteria" aria-live="polite"></div>
 <div class="v16GradeResult">${h(v16Code(g.quantity,g.size,type,g.standard))||'Балл не назначен'}${g.confirmed?' · подтверждено':''}</div>
 <label class="check"><input type="checkbox" class="v16Confirm" ${g.confirmed?'checked':''}> Подтверждено экспертом</label>
 <div class="v16RefFoot">Ориентировочные схемы - не нормативные эталоны. Сравнение выполняется по оригинальным изображениям стандарта: ${v16ReferenceLinks(type)}.</div>`;
 root.append(section);
 const show=()=>{const q=section.querySelector('.v16MarkQuantity').value,s=section.querySelector('.v16MarkSize').value,std=section.querySelector('.v16MarkStandard').value;v16QuickSchematic(section.querySelector('[data-v16-pattern="quantity"]'),'quantity',q);v16QuickSchematic(section.querySelector('[data-v16-pattern="size"]'),'size',s);section.querySelector('.v16GradeResult').textContent=v16Code(q,s,type,std)||'Балл не назначен';section.querySelector('.v16Criteria').textContent=v16Criteria(q,s,type)};
 const persist=()=>{pushHistoryFor(p);d.v16Grade={quantity:section.querySelector('.v16MarkQuantity').value,size:section.querySelector('.v16MarkSize').value,standard:section.querySelector('.v16MarkStandard').value,confirmed:section.querySelector('.v16Confirm').checked};show();v16RefreshGradeBadges()};
 section.querySelectorAll('select,input[type=checkbox]').forEach(el=>el.onchange=persist);show();
 v16ActualPatch(p,d).then(src=>{if(!section.isConnected)return;const c=section.querySelector('.v16Patch');c.replaceChildren();if(src){const img=new Image();img.src=src;img.alt='Текущая размеченная область';c.append(img)}else c.textContent='Для просмотра выделите область или точку';}).catch(()=>{if(section.isConnected)section.querySelector('.v16Patch').textContent='Не удалось построить фрагмент'});
}
function v16RefreshGradeBadges(){const p=selected();if(!p)return;for(const row of $('sideContents').querySelectorAll('.v15DefectRow')){const d=p.defects.find(q=>q.id===row.dataset.defectId);if(!d)continue;
 let tag=row.querySelector('.v16MiniGrade');if(!tag){tag=document.createElement('span');tag.className='v16MiniGrade';row.querySelector('.v15DefectSelect')?.append(tag)}tag.textContent=v16Code(d.v16Grade?.quantity,d.v16Grade?.size,d.type,d.v16Grade?.standard);
 row.style.setProperty('--defect-color',v13DefColor(d.type));const label=row.querySelector('.v15DefectSelect b');if(label)label.style.color=v13DefColor(d.type);
}}
function v16GroupGrades(p){for(const block of $('sideContents').querySelectorAll('.v13DefGroup')){const type=block.dataset.type,body=block.querySelector('.v13DefGroupBody');if(!body)continue;
 const g=p.normGrades?.[type]||{};
 let panel=document.createElement('div');panel.className='v16GroupGrade';panel.innerHTML='<strong>Вся группа</strong><div class="v16GroupScoring"><label>Плотность '+v16ScoreSelect(g.quantity,'quantity','v16GroupQuantity')+'</label><label>Размер '+v16ScoreSelect(g.size,'size','v16GroupSize')+'</label></div><span class="v16GroupCode">'+h(v16Code(g.quantity,g.size,type,g.standard))+'</span>';
 body.append(panel);
 panel.querySelectorAll('select').forEach(s=>s.onchange=()=>{pushHistoryFor(p);p.normGrades=p.normGrades||{};let meta=p.normGrades[type]||(p.normGrades[type]={});meta.quantity=panel.querySelector('.v16GroupQuantity').value;meta.size=panel.querySelector('.v16GroupSize').value;meta.standard=meta.standard||'gost';meta.confirmed=false;panel.querySelector('.v16GroupCode').textContent=v16Code(meta.quantity,meta.size,type,meta.standard);});
}}
let v16ExtraLinksOpen=false;
const v16OldDefEditor=renderDefectEditor;
renderDefectEditor=function(p){v16OldDefEditor(p);const extra=$('defectEditor')?.querySelector('details.v11DefectExtra');if(extra){extra.open=v16ExtraLinksOpen;extra.addEventListener('toggle',()=>{if(extra.isConnected)v16ExtraLinksOpen=extra.open});extra.querySelectorAll('[data-attach-macro]').forEach(ch=>ch.addEventListener('change',()=>{v16ExtraLinksOpen=true},true));}}
const v16OldSide=renderSide;
renderSide=function(){v16OldSide();v15OrientationControls();if(moduleName!=='analysis')return;const p=selected();if(!p)return;
 // Unused old workflow and duplicate comparison modal controls.
 const side=$('sideContents');side.querySelectorAll('#v13SaveArea,#v13CompareArea,.v13EvidencePanel,#v13Compare,.v13ToBank').forEach(x=>x.remove());
 const old=side.querySelector('.v13Norm');if(old)old.hidden=true; // Group and per-mark grades now live beside the annotations.
 v16RefreshGradeBadges();v16GroupGrades(p);
 const ed=side.querySelector('#defectEditor'),d=p.defects.find(x=>x.id===selectedDefect);
 if(ed&&d)v16InspectionEditor(p,d,ed);
};
$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида покрытий · v16</h3><p>Подготовка - Анализ - База. Подготовка и анализ обновлены; база не перерабатывалась.</p><p>Оценки распространённости и размера вводятся независимо и подтверждаются экспертом. Ориентировочные схемы не являются эталонами ГОСТ/ISO.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
window.APP_DEBUG_V16={version:'v16',rotation:v15OrientationState,project:v16Project,unproject:v16Unproject,reset:v16ResetRotation,selectedMacro:()=>deskMacroId,macroGroups:v16Groups,grade:d=>d?.v16Grade||null};
renderSide();

// The same restrained group outline appears in the ordinary photo list.
const v16OldList=renderList;
renderList=function(){v16OldList();const list=$('photoList');if(!list)return;
 const groups=v16Groups();for(const group of groups){const members=project.photos.filter(p=>p.macroGroupId===group.id&&p.type==='macro');if(!members.length)continue;
  let first=[...list.querySelectorAll('.photoCard[data-photo]')].find(x=>members.some(p=>p.id===x.dataset.photo));if(!first)continue;
  let wrapper=document.createElement('div');wrapper.className='v16PhotoMacroGroup';wrapper.dataset.macroGroup=group.id;
  wrapper.innerHTML='<div class="v16PhotoGroupHeader">'+h(group.name)+' <span>'+members.length+' макро</span></div>';
  first.parentNode.insertBefore(wrapper,first);for(let m of members){let item=[...list.querySelectorAll('.photoCard[data-photo]')].find(x=>x.dataset.photo===m.id);if(item)wrapper.append(item)}
 }
};
// The built-in photo context menu offers grouping only for selected macros.
const v16OldPhotoMenu=processPhotoContextItemsV10;
processPhotoContextItemsV10=function(p,ids,x,y){let list=v16OldPhotoMenu(p,ids,x,y);const macros=ids.map(photoById).filter(q=>q?.type==='macro');
 if(macros.length>=2&&macros.length===ids.length&&new Set(macros.map(q=>q.sampleId)).size===1)list.splice(1,0,['Объединить '+macros.length+' макроснимка в группу',()=>v16MakeGroup(ids)]);
 if(p.macroGroupId)list.splice(1,0,['Убрать макро из группы',()=>{pushStructure();p.macroGroupId=null;renderList()}]);
 return list;};
