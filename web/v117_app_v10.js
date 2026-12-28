'use strict';
/* v0.10: shared v99 mouse-first selection and controls, reversible visual corrections.
   Source pixels are never changed by display corrections. Export can bake them into a copy. */
let v10LastSelectionArea=null;
const v10SharpCache=new Map();
function appearanceParams(p){let x=p?.appearance||{};return {brightness:clamp(Number(x.brightness??100),0,200),contrast:clamp(Number(x.contrast??100),0,200),sharpness:clamp(Number(x.sharpness??0),0,100)}}
function appearanceCssFilter(p){let a=appearanceParams(p);return `brightness(${a.brightness}%) contrast(${a.contrast}%)`}
function appearanceSource(p,im,full=false){let a=appearanceParams(p);if(!a.sharpness)return im;
 let w=Math.max(1,Math.round(p.w)),h=Math.max(1,Math.round(p.h)),max=full?4096:1500,f=Math.min(1,max/Math.max(w,h));w=Math.max(1,Math.round(w*f));h=Math.max(1,Math.round(h*f));
 let key=p.id+'|'+p.w+'|'+p.h+'|'+a.sharpness+'|'+(full?'full':'preview');
 let cached=v10SharpCache.get(key);if(cached?.source===p.data)return cached.canvas;
 let src=document.createElement('canvas');src.width=w;src.height=h;let c=src.getContext('2d',{willReadFrequently:true});c.drawImage(im,0,0,w,h);
 try{let d=c.getImageData(0,0,w,h),o=new Uint8ClampedArray(d.data),pixels=d.data,fac=a.sharpness/100*.65,step=w*4;
  for(let y=1;y<h-1;y++){for(let x=1;x<w-1;x++){let i=(y*w+x)*4;for(let ch=0;ch<3;ch++){o[i+ch]=pixels[i+ch]*(1+4*fac)-fac*(pixels[i+ch-4]+pixels[i+ch+4]+pixels[i+ch-step]+pixels[i+ch+step]);}}}
  d.data.set(o);c.putImageData(d,0,0);
 }catch(e){console.warn('Коррекция резкости недоступна',e);return im;}
 v10SharpCache.set(key,{source:p.data,canvas:src});if(v10SharpCache.size>8)v10SharpCache.delete(v10SharpCache.keys().next().value);return src;
}
function v10PresetPreview(p,b,c,sh){let src=thumbOf(p)||p.data;return `<button type="button" class="appearancePreset" data-appearance-preset="${b},${c},${sh}" title="Яркость ${b}%, контрастность ${c}%, резкость ${sh}%"><img src="${src}" style="filter:brightness(${b}%) contrast(${c}%)" alt=""><span>${b===100&&c===100&&sh===0?'Исходное':b>100?'Светлее':b<100?'Темнее':sh>0?'Резче':'Контраст'}</span></button>`}
function mountAppearanceControls(){const side=$('sideContents'),p=selected();if(!p||moduleName!=='prep'||prepSubmode!=='process'||!side)return;
 const controls=document.createElement('section');controls.className='sideGroup appearanceBlock';controls.innerHTML=`<h3>Коррекция изображения <button class="help miniHelp" data-prep-help="appearance" aria-label="Справка по коррекции изображения">?</button></h3>
 <div class="appearancePresets">${[[100,100,0],[125,100,0],[145,90,0],[100,125,0],[100,100,55]].map(x=>v10PresetPreview(p,...x)).join('')}</div>
 <div class="appearanceSliders">${[['brightness','Яркость',0,200],['contrast','Контрастность',0,200],['sharpness','Резкость',0,100]].map(([id,label,min,max])=>`<label class="appearanceSlider"><span>${label}<strong id="appearanceLabel_${id}"></strong></span><input type="range" data-appearance="${id}" min="${min}" max="${max}" step="1" value="${appearanceParams(p)[id]}"></label>`).join('')}</div>
 <div class="appearanceActions"><button class="small" id="appearanceReset">Сбросить</button></div>`;
 const first=side.querySelector('.sideGroup');if(first)first.after(controls);else side.prepend(controls);
 const update=()=>{let cur=appearanceParams(p);for(let el of controls.querySelectorAll('[data-appearance]')){controls.querySelector('#appearanceLabel_'+el.dataset.appearance).textContent=(cur[el.dataset.appearance]||0)+'%';el.value=cur[el.dataset.appearance]}};update();
 const commit=(prop,val)=>{p.appearance={...appearanceParams(p),[prop]:val};update();renderCanvas()};
 let stored=false;const remember=()=>{if(!stored){pushHistoryFor(p);stored=true}};
 controls.querySelectorAll('[data-appearance]').forEach(el=>{
   el.addEventListener('pointerdown',()=>{stored=false;remember()});el.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End','PageDown','PageUp'].includes(e.key))remember()});
   el.oninput=()=>{remember();commit(el.dataset.appearance,Number(el.value))};el.onchange=()=>{stored=false};
 });
 controls.querySelectorAll('[data-appearance-preset]').forEach(btn=>btn.onclick=()=>{pushHistoryFor(p);let [brightness,contrast,sharpness]=btn.dataset.appearancePreset.split(',').map(Number);p.appearance={brightness,contrast,sharpness};update();renderCanvas()});
 controls.querySelector('#appearanceReset').onclick=()=>{pushHistoryFor(p);p.appearance={brightness:100,contrast:100,sharpness:0};update();renderCanvas()};
}
const v10PreviousRenderSide=renderSide;
renderSide=function(){v10PreviousRenderSide();mountAppearanceControls()};
// Same visual corrections are used for the exported copy; original p.data never changes.
const v10OriginalDownload=downloadSelectedPhoto;
downloadSelectedPhoto=function(){const p=selected();if(!p)return;let a=appearanceParams(p);if(a.brightness===100&&a.contrast===100&&a.sharpness===0){v10OriginalDownload();return;}
 const im=photoImage(p);if(!im){toast('Подождите загрузки фотографии');return;}
 let cv=document.createElement('canvas');cv.width=p.w;cv.height=p.h;let cc=cv.getContext('2d');cc.filter=appearanceCssFilter(p);cc.drawImage(appearanceSource(p,im,true),0,0,p.w,p.h);cc.filter='none';
 let link=document.createElement('a');link.download=(p.label||p.name).replace(/\.[^.]+$/,'')+'-коррекция.jpg';link.href=cv.toDataURL('image/jpeg',.95);document.body.append(link);link.click();link.remove();};
$('exportPhoto').onclick=()=>downloadSelectedPhoto();
// Older side controls were assigned directly in renderSide(); our export override is bound using capture.
document.addEventListener('click',e=>{if(e.target.closest('#downloadPhoto')){e.preventDefault();e.stopImmediatePropagation();downloadSelectedPhoto()}},true);
// Compact thumbnail filter. All actions, segmentation and stored image coordinates remain on unaltered originals.
const v10OriginalThumbImg=thumbImg;
thumbImg=function(p){let a=appearanceParams(p),filter=(a.brightness!==100||a.contrast!==100)?` style="filter:brightness(${a.brightness}%) contrast(${a.contrast}%)"`:'';
 return v10OriginalThumbImg(p).replace('<img ','<img '+filter+' ')};
function v10RefreshArrangementRegion(){let a=$('arrangeView');if(a&&!a.hidden){a.classList.toggle('photoDragActive',document.body.classList.contains('photoDraggingV10'))}}
document.addEventListener('dragstart',e=>{if(!e.target.closest('#arrangeView .batchTile,#photoList .photoCard'))return;document.body.classList.add('photoDraggingV10');v10RefreshArrangementRegion()},true);
document.addEventListener('dragend',()=>{document.body.classList.remove('photoDraggingV10');v10RefreshArrangementRegion()},true);
document.addEventListener('drop',()=>{document.body.classList.remove('photoDraggingV10');v10RefreshArrangementRegion()},true);
// Remember the list receiving focus, so Ctrl+A applies to that list (not the entire project).
document.addEventListener('pointerdown',e=>{const el=e.target.closest('.batchLibrary,.batchSample,.batchSamplesScroll,#photoList');if(el)v10LastSelectionArea=el},true);
document.addEventListener('keydown',e=>{if(moduleName!=='prep'||!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||e.key.toLowerCase()!=='a')return;
 if(e.target.closest('input,textarea,select,[contenteditable]'))return;
 let scope=v10LastSelectionArea;if(!scope||!document.contains(scope)){scope=$('arrangeView')?.hidden?$('photoList'):$('arrangeView .batchLibrary')}
 if(!scope)return;e.preventDefault();e.stopImmediatePropagation();librarySelection.clear();scope.querySelectorAll('.batchTile[data-photo],.photoCard[data-photo]').forEach(el=>librarySelection.add(el.dataset.photo));selectionUI();afterSelectionV05();},true);
// Mouse-only rectangle selection, from blank space inside the photo or sample galleries.
let v10Marquee=null;
function v10Intersects(a,b){return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top}
function v10MarqueeArea(e){return e.target.closest('.batchLibraryScroll,.batchSamplesScroll')}
document.addEventListener('pointerdown',e=>{let area=v10MarqueeArea(e);if(!area||e.button!==0||e.target.closest('.batchTile,button,input,a,.batchSampleHead'))return;
 let r=area.getBoundingClientRect();let base=new Set((e.ctrlKey||e.metaKey)?librarySelection:[]);
 const overlay=document.createElement('div');overlay.className='photoSelectionRect';area.append(overlay);
 v10Marquee={area,overlay,startX:e.clientX,startY:e.clientY,base,pointerId:e.pointerId,active:false};
 area.setPointerCapture(e.pointerId);e.preventDefault();},true);
document.addEventListener('pointermove',e=>{let m=v10Marquee;if(!m||e.pointerId!==m.pointerId)return;const dx=e.clientX-m.startX,dy=e.clientY-m.startY;if(!m.active&&Math.hypot(dx,dy)<4)return;m.active=true;
 const a=m.area.getBoundingClientRect();let rect={left:Math.min(e.clientX,m.startX),top:Math.min(e.clientY,m.startY),right:Math.max(e.clientX,m.startX),bottom:Math.max(e.clientY,m.startY)};
 m.overlay.style.left=(rect.left-a.left+m.area.scrollLeft)+'px';m.overlay.style.top=(rect.top-a.top+m.area.scrollTop)+'px';m.overlay.style.width=(rect.right-rect.left)+'px';m.overlay.style.height=(rect.bottom-rect.top)+'px';
 librarySelection.clear();for(let id of m.base)librarySelection.add(id);
 for(let el of m.area.querySelectorAll('.batchTile[data-photo]')){let t=el.getBoundingClientRect();if(v10Intersects(rect,t))librarySelection.add(el.dataset.photo)}selectionUI();},true);
function v10FinishMarquee(e){if(!v10Marquee||e.pointerId!==v10Marquee.pointerId)return;let m=v10Marquee;v10Marquee=null;m.overlay.remove();if(m.area.hasPointerCapture(e.pointerId))m.area.releasePointerCapture(e.pointerId);if(m.active){e.preventDefault();e.stopPropagation();selectionUI()}}
document.addEventListener('pointerup',v10FinishMarquee,true);document.addEventListener('pointercancel',v10FinishMarquee,true);
function processPhotoContextItemsV10(p,ids,x,y){let s=sampleOf(p),count=ids.length,tail=count>1?' ('+count+' фото)':'';return [
 ['Создать образец из выбранных ('+count+')',()=>assignBatch(ids,null,true)],
 ['Назначить макро'+tail,()=>safeChangeKindV05(ids,'macro')],['Назначить обзор'+tail,()=>safeChangeKindV05(ids,'overview')],null,
 ['Разметить макро',()=>{if(s)openMacroDesk(s.id,p.type==='overview'?p.id:null);else toast('Сначала объедините фотографии в образец')}],
 ['Цвет отметок'+tail,()=>openPhotoColorEditor(ids,x,y)],
 ['Переименовать',()=>editText('Название фотографии',p.label||p.name,name=>{pushStructure();p.label=name;sync()})],null,
 ['Убрать из образца',()=>assignBatch(ids,null)],['Удалить фотографию',()=>{current=p.id;deleteSelectedPhoto()}]];}
// ⋯ photo and sample actions in both Preparation modes; identical to right-click menus.
document.addEventListener('click',e=>{let b=e.target.closest('[data-v10-more-sample],[data-v10-more-photo]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();let r=b.getBoundingClientRect();
 if(b.dataset.v10MoreSample){contextMenu(r.right,r.bottom,sampleContextItemsV10(b.dataset.v10MoreSample),b);return;}
 let p=photoById(b.dataset.v10MorePhoto);if(p)contextMenu(r.right,r.bottom,b.closest('#photoList')?processPhotoContextItemsV10(p,selectedIdsFor(p.id),r.right,r.bottom):photoContextItems(p,selectedIdsFor(p.id),{x:r.right,y:r.bottom}),b);},true);
// Same sample menu from right-click and the ellipsis in Processing.
document.addEventListener('contextmenu',e=>{let head=e.target.closest('#photoList .sampleHeader[data-sample]');if(!head)return;e.preventDefault();e.stopImmediatePropagation();contextMenu(e.clientX,e.clientY,sampleContextItemsV10(head.dataset.sample));},true);
// Refresh processing gallery with its own ⋯ menus and preserve selections without extra visible text.
const v10OriginalQuickCard=quickCard;
quickCard=function(p){return v10OriginalQuickCard(p).replace('</div></div></div>',`</div><button type="button" class="v10ProcessMore" data-v10-more-photo="${h(p.id)}" aria-label="Действия с фотографией" title="Действия с фотографией">⋯</button></div></div>`)};
const v10OriginalRenderList=renderList;
renderList=function(){v10OriginalRenderList();const nodes=$('photoList')?.querySelectorAll('.sampleHeader[data-sample]')||[];
 for(let el of nodes){if(el.querySelector('[data-v10-more-sample]'))continue;let b=document.createElement('button');b.className='v10SampleMore';b.dataset.v10MoreSample=el.dataset.sample;b.textContent='⋯';b.title='Действия с образцом';b.setAttribute('aria-label','Действия с образцом');el.append(b)} };
// Help follows the original v99 action-description format.
prepHelpV06.photos=prepHelpV06.photos.replace('</div>', '<b>Ctrl + Shift + ЛКМ</b><span>Добавить второй диапазон</span><b>Ctrl + A</b><span>Выделить фотографии текущей области</span><b>⋯ / ПКМ</b><span>Действия с фотографией или выделенной группой</span></div>');
prepHelpV06.arrangement=prepHelpV06.arrangement.replace('</div>', '<b>Ctrl + A</b><span>Выделить все фотографии в текущем списке</span><b>Рамка ЛКМ</b><span>Выделить несколько снимков мышью в пустом месте фототеки</span></div>');
prepHelpV06.appearance='<h3>Коррекция изображения</h3><div class="prepHelpRows"><b>Быстрые варианты</b><span>Применить готовую комбинацию настроек</span><b>Яркость</b><span>Осветлить или затемнить фотографию</span><b>Контрастность</b><span>Изменить различие светлых и тёмных участков</span><b>Резкость</b><span>Усилить границы деталей изображения</span><b>Сбросить</b><span>Вернуть исходное отображение</span><b>Экспортировать фотографию</b><span>Сохранить отдельную копию с коррекцией, не изменяя оригинал в проекте</span></div>';
window.APP_DEBUG_V10={appearanceParams,appearanceSource,openColor:openPhotoColorEditor,selection:()=>[...librarySelection],marquee:()=>!!v10Marquee};
