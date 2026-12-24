'use strict';
/* v36: Preparation workflow. Keep the existing .ccproj model and brightness algorithm. */
let v36CropLock=null, v36ScaleHover=null, v36DrawStart=null, v36BrightChoice='all';
const v36Processing=()=>moduleName==='prep'&&prepSubmode==='process';
const v36Active=(stage)=>v36Processing()&&v13Stage===stage;
const v36CropRect=()=>tool==='crop'&&drawDrag?.tool==='crop'&&drawDrag?.done?normalizeRect(drawDrag.start,drawDrag.current):null;
const v36BoundPoint=(p,x,y)=>({x:clamp(x,0,p.w),y:clamp(y,0,p.h)});
function v36SetRect(rect){drawDrag={tool:'crop',start:{x:rect.x,y:rect.y},current:{x:rect.x+rect.w,y:rect.y+rect.h},done:true};}
function v36Dims(){const p=selected(),r=v36CropRect();return r?{w:Math.round(r.w),h:Math.round(r.h)}:p?{w:p.w,h:p.h}:{w:0,h:0};}
function v36SetCropLock(w,h){const p=selected();if(!p)return;
 w=Math.round(+w);h=Math.round(+h);if(!Number.isInteger(w)||!Number.isInteger(h)||w<20||h<20||w>p.w||h>p.h){toast('Введите размеры от 20 px до размеров фотографии');return;}
 const prev=v36CropRect();const mx=prev?prev.x+prev.w/2:p.w/2,my=prev?prev.y+prev.h/2:p.h/2;
 v36CropLock={photoId:p.id,w,h};v36SetRect({x:clamp(Math.round(mx-w/2),0,p.w-w),y:clamp(Math.round(my-h/2),0,p.h-h),w,h});
 renderSide();renderCanvas();toast('Размер закреплён. Переместите рамку; Esc - снять фиксацию.');
}
// The last item in the preparation switch is the independent brightness exclusion stage.
if(!v13Stages.some(row=>row[0]==='brightness'))v13Stages.push(['brightness','Засветка','bright-region-rect']);

const v36PreviousList=renderList;
renderList=function(){v36PreviousList();if(!v36Processing())return;
 const bar=$('processQuickActions');if(!bar)return;
 const create=bar.querySelector('[data-process-action="create"]');
 if(create){
  let row=bar.querySelector('.v35CreatePair');if(!row){row=document.createElement('div');row.className='v35CreatePair';bar.prepend(row)}
  row.prepend(create);create.classList.add('primary');create.textContent='Создать образец';
  let series=row.querySelector('#v35CreateSeries');if(!series){series=document.createElement('button');series.type='button';series.id='v35CreateSeries';row.append(series)}
  series.className='small primary';series.textContent='Создать серию';series.title='Создать несколько образцов с одинаковой маркировкой';series.onclick=e=>{e.preventDefault();e.stopPropagation();v30BulkSampleDialog()};
 }
 // No separate pencil button.  The name itself advertises inline editing on hover.
 for(const head of $('photoList')?.querySelectorAll('.sampleHeader[data-sample]')||[]){
  head.classList.add('v36SampleHeader');head.querySelectorAll('.sampleRename').forEach(el=>el.remove());
  const name=head.querySelector('.v35EditableSampleName');
  if(name){name.title='Двойной щелчок - изменить имя образца';name.ondblclick=e=>{e.stopPropagation();e.preventDefault();renameSample(head.dataset.sample)};}
  const macro=head.querySelector('.v35MacroLoupe');if(macro){macro.innerHTML=v35MagSvg;macro.title='Разметить участки макро';macro.setAttribute('aria-label','Разметить участки макро')}
 }
};

const v36OldSide=renderSide;
renderSide=function(){v36OldSide();const side=$('sideContents');if(!side)return;
 if(moduleName==='analysis'){
  // The same exclusions persist and affect Analysis calculations, but are configured in Preparation.
  for(const sec of side.querySelectorAll('.sideGroup'))if(sec.querySelector('h3')?.textContent.includes('Исключаемые участки'))sec.remove();
  return;
 }
 if(!v36Processing())return;
 const stageBar=side.querySelector('.v13PrepSwitch');if(stageBar){for(const b of stageBar.querySelectorAll('button')){
  if(b.classList.contains('brightness'))b.textContent='Засветка';
  if(b.classList.contains('boundary'))b.textContent='Контур';
 }}
 const p=selected();
 // Brightness is configured in Preparation, within the already calibrated working polygon.
 if(v13Stage==='brightness'){
  let shell=side.querySelector('.v15StageShell');if(!shell){shell=document.createElement('div');shell.className='v15StageShell';stageBar?.after(shell)}
  const holder=document.createElement('section');holder.className='sideGroup v36BrightnessStage v14CompactStage';shell.prepend(holder);
  if(p){p.brightness ||= {enabled:false,threshold:65,mode:'light',region:null,opacity:.36};const b=p.brightness;
  holder.innerHTML=`<h3 class="v36AlignedHead">Исключение засветки <button type="button" class="help" data-prep-help="brightness" title="Справка по исключению засветки">?</button></h3>
  <p class="minor">Исключение действует только внутри рабочей области и не считается дефектом.</p>
  <div class="v36ButtonModes"><button type="button" id="v36BrightToggle" class="small ${b.enabled?'primary':''}" aria-pressed="${!!b.enabled}">${b.enabled?'Исключение включено':'Исключать по яркости'}</button></div>
  <label class="field">Участки для выделения<select id="v36BrightMode"><option value="light" ${b.mode==='light'?'selected':''}>Светлые участки</option><option value="dark" ${b.mode==='dark'?'selected':''}>Тёмные участки</option></select></label>
  <label class="field">Порог яркости <div class="rangeLine"><input type="range" id="v36BrightThreshold" min="0" max="255" value="${b.threshold}"><output id="v36BrightThresholdLabel">${b.threshold}</output></div></label>
  <label class="field">Прозрачность выделения <div class="rangeLine"><input type="range" id="v36BrightOpacity" min="0" max="100" value="${Math.round(100*b.opacity)}"><output id="v36BrightOpacityLabel">${Math.round(100*b.opacity)}%</output></div></label>
  <label class="v36Label">Область применения</label><div class="v36ButtonModes v36BrightnessTools">
  <button type="button" class="small" data-v36-bright="all">Вся рабочая</button><button type="button" class="small" data-v36-bright="bright-region-rect">Рамка</button><button type="button" class="small" data-v36-bright="bright-region-poly">Контур</button><button type="button" class="small" data-v36-bright="exclude-poly">Полигон</button></div>
  <div class="v36ClearRow"><button type="button" class="small" id="v36ClearBrightRegion">Сбросить ограничение</button><button type="button" class="small" id="v36ClearManualExclusions">Удалить ручные (${p.exclusions.length})</button></div>
  ${p.surface?'':'<p class="v36Warning">Сначала задайте контур образца и рабочую область.</p>'}`;
  holder.querySelector('#v36BrightToggle').onclick=()=>{pushHistory();if(!b.enabled&&b.mode==='dark'&&b.threshold===65&&!b.region){b.mode='light';b.threshold=200;}b.enabled=!b.enabled;imageRasterCache.delete(p.id);renderSide();renderCanvas()};
  holder.querySelector('#v36BrightMode').onchange=e=>{pushHistory();b.mode=e.target.value;imageRasterCache.delete(p.id);renderCanvas()};
  holder.querySelector('#v36BrightThreshold').onpointerdown=()=>pushHistory();holder.querySelector('#v36BrightOpacity').onpointerdown=()=>pushHistory();
  holder.querySelector('#v36BrightThreshold').oninput=e=>{b.threshold=+e.target.value;holder.querySelector('#v36BrightThresholdLabel').textContent=e.target.value;imageRasterCache.delete(p.id);renderCanvas()};
  holder.querySelector('#v36BrightOpacity').oninput=e=>{b.opacity=+e.target.value/100;holder.querySelector('#v36BrightOpacityLabel').textContent=e.target.value+'%';renderCanvas()};
  holder.querySelectorAll('[data-v36-bright]').forEach(btn=>{const kind=btn.dataset.v36Bright;
   btn.classList.toggle('primary',kind===v36BrightChoice);
   btn.onclick=()=>{v36BrightChoice=kind;if(kind==='all'){pushHistory();b.region=null;b.enabled=true;imageRasterCache.delete(p.id);tool='bright-region-rect'}else{tool=kind;if(kind!=='exclude-poly')b.enabled=true;}draft=[];drawDrag=null;renderTools();renderSide();renderCanvas()};
  });
  holder.querySelector('#v36ClearBrightRegion').onclick=()=>{v36BrightChoice='all';pushHistory();b.region=null;imageRasterCache.delete(p.id);renderCanvas();renderSide()};
  holder.querySelector('#v36ClearManualExclusions').onclick=()=>ask('Удалить ручные исключения?',()=>{pushHistory();p.exclusions=[];sync()});
  }
  // Brightness controls replace, rather than duplicate, the publication correction in this stage.
  side.querySelectorAll('.v14OpenCorrection').forEach(el=>el.hidden=true);
 }
 if(v13Stage==='photo'){
  if(tool!=='crop'){tool='crop';draft=[];drawDrag=null;}
  const card=side.querySelector('.v13-photo');if(card&&p){
    const old=card.querySelector('#applyCrop');old?.remove();
    // Single tool in this stage - the redundant 'Обрезка' button is unnecessary.
    card.querySelectorAll('button').forEach(btn=>{if(btn.textContent.trim()==='Обрезка')btn.remove()});
    const d=v36Dims();const r=v36CropRect();
    const controls=document.createElement('div');controls.className='v36CropDims';
    controls.innerHTML=`<label>Размер по X, px<input id="v36Width" type="number" min="20" max="${p.w}" step="1" value="${d.w}"></label><label>Размер по Y, px<input id="v36Height" type="number" min="20" max="${p.h}" step="1" value="${d.h}"></label>
    <div class="v36DimsButtons"><button type="button" class="small" id="v36LockCrop">${v36CropLock?'Размер закреплён':'Задать точный размер'}</button>${v36CropLock?'<button type="button" class="small" id="v36UnlockCrop">Снять фиксацию</button>':''}</div>
    <button type="button" class="primary v36ApplyCrop" id="v36ApplyCrop" ${r?'':'disabled'}>Применить обрезку</button>
    <p class="minor">Shift - квадрат при построении; при изменении - сохранение пропорций. Esc - снять фиксацию размера; Enter - применить.</p>`;
    const anchor=card.querySelector('.v13TypeField')||card.querySelector('#photoType')?.closest('label');
    if(anchor)anchor.after(controls);else card.append(controls);
    controls.querySelector('#v36LockCrop').onclick=()=>v36SetCropLock(controls.querySelector('#v36Width').value,controls.querySelector('#v36Height').value);
    controls.querySelector('#v36UnlockCrop')?.addEventListener('click',()=>{v36CropLock=null;renderSide();renderCanvas()});
    controls.querySelector('#v36ApplyCrop').onclick=()=>applyCrop();
    for(const key of ['v36Width','v36Height'])controls.querySelector('#'+key).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();v36SetCropLock(controls.querySelector('#v36Width').value,controls.querySelector('#v36Height').value)}});
  }
 }
};
// Modifier keys must not activate the legacy global tools in Preparation.
const v36PreviousGesture=activeGesture;
activeGesture=function(e){
 if(v36Active('photo')&&tool==='crop'&&e.shiftKey)return 'crop';
 if(v36Active('brightness')&&['bright-region-rect','bright-region-poly','exclude-poly'].includes(tool))return tool;
 return v36PreviousGesture(e);
};
const v36OldTools=renderTools;
renderTools=function(){v36OldTools();if(moduleName==='analysis')document.querySelectorAll('#toolHead [data-group="exclude"]').forEach(el=>el.remove());if(!v36Processing())return;
 if(v13Stage==='photo')document.querySelectorAll('#toolHead [data-tool="crop"]').forEach(el=>el.remove());
 if(v13Stage==='brightness')document.querySelectorAll('#toolHead [data-group="crop"],#toolHead [data-group="scale"],#toolHead [data-group="surface"]').forEach(el=>el.remove());
};
// Reset precise dimensions only on photo switch, not on a redraw or stage change.
const v36PreviousSelectPhoto=selectPhoto;
selectPhoto=function(id){if(id!==current){v36CropLock=null;v36ScaleHover=null;}return v36PreviousSelectPhoto(id)};
const v36PreviousApplyCrop=applyCrop;
applyCrop=function(){if(v36CropRect()){v36CropLock=null;v36ScaleHover=null;}return v36PreviousApplyCrop()};

// Overlay cursor-to-ruler line while the second known point is being chosen.
function v36SnapRuler(p,at,ev){const a=p?.cal?.a;if(!a)return at;const dx=at.x-a.x,dy=at.y-a.y,step=ev?.ctrlKey?Math.PI/2:ev?.shiftKey?Math.PI/4:0;
 if(!step||Math.hypot(dx,dy)<.001)return at;const angle=Math.round(Math.atan2(dy,dx)/step)*step,rad=Math.hypot(dx,dy);
 return v36BoundPoint(p,a.x+Math.cos(angle)*rad,a.y+Math.sin(angle)*rad);
}
const v36PreviousRenderCanvas=renderCanvas;
renderCanvas=function(){v36PreviousRenderCanvas();const p=selected();if(!p||!v36Processing())return;
 if(v13Stage==='photo'){
  const d=v36Dims();const w=$('v36Width'),h=$('v36Height');if(w&&document.activeElement!==w)w.value=d.w;if(h&&document.activeElement!==h)h.value=d.h;
 }
 if(v13Stage==='scale'&&tool==='scale'&&p.cal?.a&&!p.cal.b&&v36ScaleHover&&v36ScaleHover.photoId===p.id){
  const a=p.cal.a,z=v36ScaleHover.at;ctx.save();ctx.setTransform(devicePixelRatio||1,0,0,devicePixelRatio||1,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(mapping.scale,mapping.scale);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(z.x,z.y);ctx.strokeStyle='#169a73';ctx.lineWidth=2.5/mapping.scale;ctx.setLineDash([8/mapping.scale,5/mapping.scale]);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(z.x,z.y,4.3/mapping.scale,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.stroke();ctx.restore();
 }
};
canvas.addEventListener('pointerdown',e=>{if(!v36Processing()||e.button!==0)return;
 if(v13Stage==='photo'&&tool==='crop'&&v36CropLock){const p=selected(),d=v36CropRect(),pos=p?safePoint(screenToPhoto(pathPoint(e)),p):null;
  if(d&&pos&&pos.x>=d.x&&pos.x<=d.x+d.w&&pos.y>=d.y&&pos.y<=d.y+d.h){
   // Move the fixed-size crop without resizing it; v35 is allowed to handle the move.
   if(v35Target(p))return;
  }else if(d){e.stopImmediatePropagation();e.preventDefault();toast('Точный размер закреплён. Esc - снять фиксацию.');return}
 }
 if(v13Stage==='photo'&&tool==='crop'&&!v35Edit){v36DrawStart={photoId:selected()?.id,point:safePoint(screenToPhoto(pathPoint(e)),selected())}}
},true);
// Post-processing on pointermove refines the preview generated by the core handler.
canvas.addEventListener('pointermove',e=>{
 const p=selected();if(!p||!v36Processing())return;
 if(v13Stage==='scale'&&tool==='scale'&&p.cal?.a&&!p.cal.b){const at=safePoint(screenToPhoto(pathPoint(e)),p);v36ScaleHover={photoId:p.id,at:v36SnapRuler(p,at,e)};renderCanvas();return;}
 if(v13Stage==='photo'&&tool==='crop'&&drawDrag?.tool==='crop'&&!drawDrag.done&&e.shiftKey&&v36DrawStart?.photoId===p.id){
  const a=drawDrag.start,z=drawDrag.current;if(!a||!z)return;const edge=Math.max(Math.abs(z.x-a.x),Math.abs(z.y-a.y));drawDrag.current=v36BoundPoint(p,a.x+Math.sign(z.x-a.x||1)*edge,a.y+Math.sign(z.y-a.y||1)*edge);renderCanvas();
 }
},false);
canvas.addEventListener('pointerup',e=>{const p=selected();if(!p||!v36Processing())return;
 if(v13Stage==='photo'&&tool==='crop'&&drawDrag?.tool==='crop'&&drawDrag.done&&e.shiftKey&&v36DrawStart?.photoId===p.id){
  const a=drawDrag.start,z=drawDrag.current,edge=Math.min(Math.abs(z.x-a.x),Math.abs(z.y-a.y));if(edge>=8)drawDrag.current=v36BoundPoint(p,a.x+Math.sign(z.x-a.x||1)*edge,a.y+Math.sign(z.y-a.y||1)*edge);
  renderSide();renderCanvas();
 }
},false);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&v36CropLock&&v36Processing()){
 const editable=e.target?.matches?.('input,textarea,select');if(editable)return;
 e.preventDefault();e.stopImmediatePropagation();v36CropLock=null;renderSide();renderCanvas();toast('Фиксация размеров снята');
}},true);

// Highly legible help illustrations: specimen with ruler, scale aligned to ticks,
// two surface outlines, and bright regions removed only inside the working area.
function v36Ruler(x=27,y=116,width=266){const n=20,part=width/n;let ticks='';for(let i=0;i<=n;i++){const xx=x+i*part;ticks+=`<path d="M${xx} ${y}v${i%5===0?17:i%2===0?12:7}" stroke="#465461" stroke-width="1.4"/>`;
 if(i%5===0)ticks+=`<text x="${xx}" y="${y+28}" text-anchor="middle" font-size="10" fill="#465461">${i}</text>`;}
 return `<rect x="${x-8}" y="${y-3}" width="${width+16}" height="37" rx="3" fill="#fdfdf8" stroke="#80939e"/>${ticks}`;
}
function v36HelpSvg(kind){const start='<svg class="v36HelpVisual" viewBox="0 0 345 173" role="img" aria-label="Пример разметки" xmlns="http://www.w3.org/2000/svg">';
 const outline='<rect x="44" y="15" width="257" height="92" rx="5" fill="#82a991" stroke="#4d7462" stroke-width="2"/>';
 if(kind==='photo')return start+`<rect x="8" y="6" width="329" height="157" rx="5" fill="#f0f3f5"/>${outline}${v36Ruler(38,118,263)}<rect x="32" y="9" width="281" height="135" fill="none" stroke="#1974b7" stroke-width="2.4" stroke-dasharray="5 3"/><circle cx="32" cy="9" r="4" fill="#fff" stroke="#1974b7"/><circle cx="313" cy="144" r="4" fill="#fff" stroke="#1974b7"/><text x="170" y="65" text-anchor="middle" font-size="13" fill="#204e38">Образец</text></svg>`;
 if(kind==='scale')return start+`<rect x="8" y="6" width="329" height="157" rx="5" fill="#f3f5f6"/>${v36Ruler(38,71,263)}<path d="M38 60 H301" stroke="#149879" stroke-width="3.3"/><path d="M38 54v12 M301 54v12" stroke="#149879" stroke-width="3"/><circle cx="38" cy="60" r="4.5" fill="white" stroke="#149879" stroke-width="2"/><circle cx="301" cy="60" r="4.5" fill="white" stroke="#149879" stroke-width="2"/><rect x="116" y="20" width="110" height="25" rx="5" fill="#e6fff4" stroke="#149879"/><text x="171" y="37" text-anchor="middle" font-size="15" fill="#13775e" font-weight="bold">20,00 мм</text><text x="171" y="147" text-anchor="middle" font-size="11" fill="#485d68">Отрезок точно между рисками 0 и 20</text></svg>`;
 if(kind==='boundary')return start+`<rect x="6" y="6" width="333" height="161" rx="4" fill="#f4f6f7"/><path d="M26 20 L135 18 151 97 31 100 Z" fill="#86a892" stroke="#1762a5" stroke-width="2.2"/><path d="M42 34 L121 32 133 82 46 84 Z" fill="none" stroke="#e58b20" stroke-width="2.4" stroke-dasharray="5 4"/><path d="M192 24 L286 20 316 80 288 102 207 95 182 55 Z" fill="#86a892" stroke="#1762a5" stroke-width="2.2"/><path d="M205 36 L278 34 299 78 283 88 217 83 196 57 Z" fill="none" stroke="#e58b20" stroke-width="2.4" stroke-dasharray="5 4"/>${[[26,20],[135,18],[151,97],[31,100],[192,24],[286,20],[316,80],[288,102],[207,95],[182,55]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.6" fill="white" stroke="#1762a5" stroke-width="2"/>`).join('')}<path d="M26 113h110 M191 113h125" stroke="#627e8c" stroke-width="1"/>${v36Ruler(31,117,110).replace(/(20)/,'20') /* schematic ruler below first example */}<text x="250" y="145" fill="#445967" text-anchor="middle" font-size="11">Сложный контур</text><text x="170" y="165" text-anchor="middle" fill="#ae6915" font-size="11">Отступ от границы по масштабу</text></svg>`;
 if(kind==='brightness'){
  const specimen=(x)=>`<rect x="${x}" y="23" width="138" height="111" rx="4" fill="#8eaa90" stroke="#416b55" stroke-width="2"/>`;
  const patches=(x,color)=>`<ellipse cx="${x+31}" cy="50" rx="17" ry="10" fill="${color}"/><ellipse cx="${x+98}" cy="88" rx="19" ry="13" fill="${color}"/><ellipse cx="${x+61}" cy="115" rx="13" ry="8" fill="${color}"/>`;
  return start+`<rect width="345" height="173" fill="#f3f5f6"/><text x="89" y="15" text-anchor="middle" font-size="12" fill="#465461">До</text><text x="258" y="15" text-anchor="middle" font-size="12" fill="#465461">После</text>${specimen(18)}${patches(18,'#fff9d4')}${specimen(190)}${patches(190,'#e99aa3')}<path d="M40 42 H136 V120 H40 Z M212 42 H308 V120 H212 Z" fill="none" stroke="#dc851a" stroke-width="2" stroke-dasharray="4 3"/><text x="172" y="159" text-anchor="middle" font-size="11" fill="#485d68">Маска только в рабочей области</text></svg>`;
 }
 return '';
}
const v36HelpRows=(pairs)=>'<div class="prepHelpRows">'+pairs.map(([k,v])=>`<b>${k}</b><span>${v}</span>`).join('')+'</div>';
prepHelpV06.photo=`<h3>Фотография: обрезка</h3><div class="v36HelpStory">${v36HelpSvg('photo')}<p>Чтобы впоследствии определить масштаб, оставьте в кадре <b>образец полностью и риски линейки</b>. Рамка должна немного выходить за контур образца и захватывать часть линейки.</p></div>`+v36HelpRows([['ЛКМ','Построить рамку обрезки; затем перемещать её и вершины'],['Shift','Квадрат при построении, сохранение пропорций при редактировании'],['X / Y, px','Ввести точный размер и закрепить его'],['Enter / Применить','Выполнить обрезку'],['Esc','Снять блокировку размера или отменить построение']]);
prepHelpV06.scale=`<h3>Масштаб по линейке</h3><div class="v36HelpStory">${v36HelpSvg('scale')}<p>Отметьте отрезок на <b>самих рисках</b> масштабной линейки. Например, если между выбранными рисками 20 мм, в поле расстояния должно стоять <b>20 мм</b>. После первой точки линия видна до второго щелчка.</p></div>`+v36HelpRows([['ЛКМ','Первая и вторая точки по рискам линейки'],['Ctrl','Ограничить горизонталью или вертикалью'],['Shift','Направления с шагом 45°']]);
prepHelpV06.boundary=`<h3>Контур образца и рабочая область</h3><div class="v36HelpStory">${v36HelpSvg('boundary')}<p><b>Синий контур</b> проходит по внешнему краю образца. <b>Оранжевый</b> отмечает внутреннюю рабочую область. Отступ задаётся в миллиметрах с учётом масштаба. Доступны прямоугольник и сложный многоугольник; вершины редактируются.</p></div>`+v36HelpRows([['ЛКМ','Построить контур, затем перемещать вершины'],['Enter','Завершить многоугольник'],['ПКМ','Убрать последнюю строящуюся вершину'],['Esc','Отменить построение']]);
prepHelpV06.brightness=`<h3>Исключение засветки из рабочей области</h3><div class="v36HelpStory">${v36HelpSvg('brightness')}<p>Светлые участки внутри рабочей зоны можно исключить из расчёта площади, не обозначая их как повреждения. <b>Порог яркости</b> регулирует отбор, <b>Прозрачность</b> - видимость маски. Размеры и положение самого контура не изменяются.</p></div>`+v36HelpRows([['Исключать по яркости','Включить или выключить маску'],['Вся рабочая','Применить порог внутри всей рабочей области'],['Рамка / Контур','Ограничить область применения порога'],['Полигон','Вручную исключить участок независимо от порога'],['Enter / ПКМ / Esc','Завершить контур / убрать вершину / отменить']]);
window.APP_DEBUG_V36={version:'v36',cropLock:()=>v36CropLock,cropRect:v36CropRect,scalePreview:()=>v36ScaleHover,stage:()=>v13Stage};
