'use strict';
/* v37: one stable Processing toolbar; editable crop without locks;
   exclusion of nonworking regions by brightness or editable polygons. */
const v37Process=()=>moduleName==='prep'&&prepSubmode==='process';
let v37ExclusionMode='fill',v37LastStage=null,v37EditPolygon=null,v37BrightPreview=false;
let v38SuppressNextContext=false;
// Always rebuild the same toolbar, independent of whether samples have already been created.
const v37OldList=renderList;
renderList=function(){v37OldList();if(!v37Process())return;
 const bar=$('processQuickActions');if(!bar)return;
 bar.innerHTML='<div class="v37Creation"><button type="button" class="small primary" data-process-action="create">Создать образец</button><button type="button" class="small primary" id="v37CreateSeries">Создать серию</button></div><div class="v37Selection"><span id="processSelection">Выбрано: '+librarySelection.size+'</span><button class="help" type="button" data-prep-help="photos" title="Справка по фотографиям">?</button></div>';
 bar.querySelector('#v37CreateSeries').onclick=e=>{e.preventDefault();e.stopPropagation();v30BulkSampleDialog()};
 for(const head of $('photoList')?.querySelectorAll('.v19SampleHeader .sampleHeader[data-sample]')||[]){
  head.classList.add('v37SampleHeader');
  head.querySelectorAll('.sampleRename').forEach(el=>el.remove());
  let label=head.querySelector('.v35EditableSampleName');
  if(!label){const node=[...head.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(node){label=document.createElement('span');label.className='v35EditableSampleName';label.textContent=node.textContent.trim();node.replaceWith(label)}}
  if(label){label.title='Двойной щелчок - изменить название';label.ondblclick=e=>{e.preventDefault();e.stopPropagation();renameSample(head.dataset.sample)}}
  const loupe=head.querySelector('[data-process-desk]');if(loupe){loupe.innerHTML=v35MagSvg;loupe.classList.add('v35MacroLoupe');loupe.title='Разметить участки макро';loupe.setAttribute('aria-label','Разметить участки макро')}
  const more=head.querySelector('.v10SampleMore,[data-v10-more-sample]');if(more)more.classList.add('v37More');
 }
};
function v37SizeChange(axis,value){
 const p=selected();if(!p||!v37Process()||v13Stage!=='photo')return;
 const num=Number(value);if(!Number.isInteger(num)||num<20||num>(axis==='w'?p.w:p.h)){toast('Размер должен быть целым числом от 20 px до размеров фото');renderSide();return;}
 const d=v36CropRect()||{x:0,y:0,w:p.w,h:p.h};const w=axis==='w'?num:d.w,h=axis==='h'?num:d.h;
 const cx=d.x+d.w/2,cy=d.y+d.h/2;
 v36CropLock=null; // No freezing of subsequent vertex edits.
 v36SetRect({x:clamp(Math.round(cx-w/2),0,p.w-w),y:clamp(Math.round(cy-h/2),0,p.h-h),w,h});
 // Keep the input nodes alive so Tab moves naturally from X to Y.
 const controls=$('sideContents');const wx=controls?.querySelector('#v36Width'),hy=controls?.querySelector('#v36Height');
 if(wx&&document.activeElement!==wx)wx.value=String(Math.round(w));
 if(hy&&document.activeElement!==hy)hy.value=String(Math.round(h));
 renderCanvas();
}
function v37ModeSet(kind){
 if(!v37Process())return;
 const p=selected();v37ExclusionMode=kind;draft=[];drawDrag=null;
 if(p){p.brightness ||= {enabled:false,threshold:200,mode:'light',region:null,opacity:.36};
  // v107: changing drawing tool must not disable an already applied fill.
 }
 tool=kind==='fill'?'v37-bright-fill':'exclude-poly';renderTools();renderSide();renderCanvas();
}
function v37DrawBrightness(p){
 if(!p||p.brightness?.enabled||v37ExclusionMode!=='fill'||!v37Process()||v13Stage!=='brightness'||!p.surface)return;
 p.brightness.enabled=true;const mask=rasterMask(p);p.brightness.enabled=false;
 if(!mask)return;
 const cScale=devicePixelRatio||1;
 ctx.save();ctx.setTransform(cScale,0,0,cScale,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(mapping.scale,mapping.scale);
 ctx.globalAlpha=clamp(Number(p.brightness.opacity),0,1);ctx.save();const work=workingPoly(p);if(work.length>=3){tracePoly(ctx,work);ctx.clip();ctx.drawImage(typeof v107TintMask==='function'?v107TintMask(mask,p):mask.canvas,0,0,p.w,p.h)}ctx.restore();ctx.restore();
}
const v37OldSide=renderSide;
renderSide=function(){v37OldSide();if(!v37Process())return;
 const stage=v13Stage,side=$('sideContents');if(!side)return;
 if(v37LastStage!==stage){v37LastStage=stage;if(stage==='brightness'){v37ExclusionMode='fill';tool='v37-bright-fill';draft=[];drawDrag=null;const p=selected();if(p){p.brightness ||= {enabled:false,threshold:200,mode:'light',region:null,opacity:.36};if(p.brightness.mode==='dark'&&p.brightness.threshold===65&&!p.brightness.enabled){p.brightness.mode='light';p.brightness.threshold=200}}}}
 const stageButton=side.querySelector('.v13PrepTab.brightness');if(stageButton){stageButton.textContent='Исключение участков';stageButton.title='Исключение нерабочих участков из рабочей области'}
 if(stage==='photo'){
  const box=side.querySelector('.v36CropDims');if(box){
   box.querySelector('.v36DimsButtons')?.remove();
   for(const [inputId,axis] of [['v36Width','w'],['v36Height','h']]){
    const inp=box.querySelector('#'+inputId);if(!inp)continue;
    inp.onchange=e=>v37SizeChange(axis,e.target.value);
    inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();inp.blur()}};
   }
   const tip=box.querySelector('.minor');if(tip)tip.textContent='X и Y - ширина и высота рамки обрезки в пикселях. Shift: квадрат при создании, при изменении - сохранение текущих пропорций. Enter - обрезать.';
  }
  return;
 }
 if(stage!=='brightness')return;
 const shell=side.querySelector('.v15StageShell');if(!shell)return;
 shell.querySelectorAll('.v36BrightnessStage,.v37Exclusions').forEach(el=>el.remove());
 const p=selected();if(!p)return;
 const b=p.brightness ||= {enabled:false,threshold:200,mode:'light',region:null,opacity:.36};
 const holder=document.createElement('section');holder.className='sideGroup v37Exclusions';shell.prepend(holder);
 holder.innerHTML=`<h3 class="v37StageHeading">Исключение участков <button class="help" type="button" data-prep-help="brightness" title="Справка по исключению участков">?</button></h3>
 <p class="minor">Исключаются из расчёта только участки внутри рабочей области.</p>
 <div class="v37ModeButtons" role="group" aria-label="Тип разметки"><button class="small ${v37ExclusionMode==='fill'?'primary':''}" type="button" data-v37-mode="fill" aria-pressed="${v37ExclusionMode==='fill'}">Заливка</button><button class="small ${v37ExclusionMode==='polygon'?'primary':''}" type="button" data-v37-mode="polygon" aria-pressed="${v37ExclusionMode==='polygon'}">Полигон</button></div>
 <div class="v37FillControls" ${v37ExclusionMode==='polygon'?'hidden':''}>
 <label class="field">Тип выделения<select id="v37BrightSelect"><option value="light" ${b.mode==='light'?'selected':''}>Светлые участки</option><option value="dark" ${b.mode==='dark'?'selected':''}>Тёмные участки</option></select></label>
 <label class="field">Порог яркости<div class="rangeLine"><input type="range" id="v37Threshold" min="0" max="255" value="${b.threshold}"><output id="v37ThresholdValue">${b.threshold}</output></div></label>
 <label class="field">Прозрачность<div class="rangeLine"><input type="range" id="v37Opacity" min="0" max="100" value="${Math.round(b.opacity*100)}"><output id="v37OpacityValue">${Math.round(b.opacity*100)}%</output></div></label>
 <div class="v37Actions"><button type="button" class="small primary" id="v37ApplyFill">Применить</button><button type="button" class="small" id="v37RemoveFill" ${b.enabled?'':'disabled'}>Удалить заливку</button></div></div>
 <p class="minor v37PolygonGuide" ${v37ExclusionMode==='fill'?'hidden':''}>ЛКМ - вершины контура. Enter - завершить. После построения вершины можно перемещать, на ребре - добавлять. ПКМ по полигону - удалить.</p>
 ${p.surface?'':'<p class="v36Warning">Сначала обозначьте контур образца и рабочую область.</p>'}`;
 holder.querySelectorAll('[data-v37-mode]').forEach(el=>el.onclick=()=>v37ModeSet(el.dataset.v37Mode));
 const changeBrightness=()=>{imageRasterCache.delete(p.id);renderCanvas()};
 const mode=holder.querySelector('#v37BrightSelect');mode.onchange=e=>{pushHistory();b.mode=e.target.value;changeBrightness()};
 const threshold=holder.querySelector('#v37Threshold');threshold.onpointerdown=()=>pushHistory();threshold.oninput=e=>{b.threshold=Number(e.target.value);holder.querySelector('#v37ThresholdValue').textContent=e.target.value;changeBrightness()};
 const opacity=holder.querySelector('#v37Opacity');opacity.onpointerdown=()=>pushHistory();opacity.oninput=e=>{b.opacity=Number(e.target.value)/100;holder.querySelector('#v37OpacityValue').textContent=e.target.value+'%';renderCanvas()};
 holder.querySelector('#v37ApplyFill').onclick=()=>v37ApplyFill();
 holder.querySelector('#v37RemoveFill').onclick=()=>{pushHistory();b.enabled=false;b.region=null;imageRasterCache.delete(p.id);renderSide();renderCanvas()};
};
function v37ApplyFill(){const p=selected();if(!p||!v37Process()||v13Stage!=='brightness'||v37ExclusionMode!=='fill')return;
 if(!p.surface){toast('Сначала укажите контур образца');return;}
 pushHistory();if(!p.brightness.enabled&&!p.brightness.v107Color){p.brightness.v107Color=v107LastStyle.color;p.brightness.opacity=v107LastStyle.opacity}p.brightness.enabled=true;p.brightness.region=null;imageRasterCache.delete(p.id);renderSide();renderCanvas();toast('Исключение участков по яркости применено');
}
const v37OldCanvas=renderCanvas;
renderCanvas=function(){v37OldCanvas();const p=selected();if(!v37Process()||v13Stage!=='brightness'||!p)return;
 v37DrawBrightness(p);
 if(v37ExclusionMode!=='polygon'||!p.exclusions?.length)return;
 const dpr=devicePixelRatio||1;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(mapping.scale,mapping.scale);
 const rad=5.8/Math.max(.1,mapping.scale);for(const poly of p.exclusions){
  if(!poly.points?.length)continue;
  ctx.beginPath();for(let i=0;i<poly.points.length;i++){const z=poly.points[i];if(!i)ctx.moveTo(z.x,z.y);else ctx.lineTo(z.x,z.y)}ctx.closePath();ctx.strokeStyle=poly.v107Color||'#ce5160';ctx.lineWidth=2.4/mapping.scale;v60StrokePoly(ctx,poly.points,true);
  for(const z of poly.points){ctx.beginPath();ctx.arc(z.x,z.y,rad,0,Math.PI*2);ctx.fillStyle='white';ctx.fill();ctx.stroke();}
 }ctx.restore();
};
// Poly editing: vertex move, edge insertion, shape move, right-click deletion.
const v37Coords=e=>{const p=selected();return p?safePoint(screenToPhoto(pathPoint(e)),p):null};
function v37PolyHit(pos){const p=selected();if(!p||!pos)return null;const t=11/Math.max(.16,mapping.scale);
 for(let ii=p.exclusions.length-1;ii>=0;ii--){const poly=p.exclusions[ii],pts=poly.points||[];
  for(let j=0;j<pts.length;j++)if(Math.hypot(pos.x-pts[j].x,pos.y-pts[j].y)<t)return{idx:ii,kind:'vertex',point:j};
  for(let j=0;j<pts.length;j++){const a=pts[j],b=pts[(j+1)%pts.length],dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy||1;const u=clamp(((pos.x-a.x)*dx+(pos.y-a.y)*dy)/d2,0,1);const q={x:a.x+dx*u,y:a.y+dy*u};if(Math.hypot(q.x-pos.x,q.y-pos.y)<t*.75)return{idx:ii,kind:'edge',point:j+1,at:q};}
  if(insidePoly(pos.x,pos.y,pts))return{idx:ii,kind:'move'};
 }return null;
}
function v37PolyActive(){return v37Process()&&v13Stage==='brightness'&&v37ExclusionMode==='polygon'&&tool==='exclude-poly'}
canvas.addEventListener('pointerdown',e=>{if(!v37PolyActive()||e.button!==0||draft.length)return;
 const p=selected(),pos=v37Coords(e),hit=v37PolyHit(pos);if(!hit||!p)return;
 e.preventDefault();e.stopImmediatePropagation();pushHistory();let poly=p.exclusions[hit.idx];v107ExcludedSelection=poly.id;if(hit.kind==='edge'){poly.points.splice(hit.point,0,hit.at);hit.kind='vertex'}
 v37EditPolygon={photoId:p.id,polyId:poly.id,hit,origin:pos,before:poly.points.map(z=>({...z}))};canvas.setPointerCapture(e.pointerId);renderCanvas();
},true);
canvas.addEventListener('pointermove',e=>{const d=v37EditPolygon,p=selected();if(!d||!p||p.id!==d.photoId)return;
 e.preventDefault();e.stopImmediatePropagation();const poly=p.exclusions.find(q=>q.id===d.polyId);if(!poly)return;
 const pos=v37Coords(e),dx=pos.x-d.origin.x,dy=pos.y-d.origin.y;
 if(d.hit.kind==='vertex'){poly.points=d.before.map((q,i)=>i===d.hit.point?v36BoundPoint(p,q.x+dx,q.y+dy):{...q})}
 else{const xs=d.before.map(q=>q.x),ys=d.before.map(q=>q.y);const cx=clamp(dx,-Math.min(...xs),p.w-Math.max(...xs)),cy=clamp(dy,-Math.min(...ys),p.h-Math.max(...ys));poly.points=d.before.map(q=>({x:q.x+cx,y:q.y+cy}))}
 renderCanvas();
},true);
const v37ReleasePoly=e=>{if(!v37EditPolygon)return;e.preventDefault();e.stopImmediatePropagation();const p=selected(),poly=p?.exclusions?.find(q=>q.id===v37EditPolygon.polyId);if(poly&&area(poly.points)<=1e-7){poly.points=v37EditPolygon.before;toast('У контура нет площади. Изменение отменено.')}v37EditPolygon=null;renderSide();renderCanvas()};
canvas.addEventListener('pointerup',v37ReleasePoly,true);canvas.addEventListener('pointercancel',v37ReleasePoly,true);
canvas.addEventListener('pointerdown',e=>{if(!v37PolyActive()||e.button!==2)return;v38SuppressNextContext=false;const p=selected(),hit=v37PolyHit(v37Coords(e));if(!p||!hit||draft.length)return;
 v38SuppressNextContext=true;e.preventDefault();e.stopImmediatePropagation();pushHistory();p.exclusions.splice(hit.idx,1);draft=[];drawDrag=null;renderSide();renderCanvas();toast('Полигон исключения удалён');
},true);
canvas.addEventListener('contextmenu',e=>{if(!v37PolyActive())return;
 // The polygon was already removed on pointerdown: consume that right-click.
 if(v38SuppressNextContext){v38SuppressNextContext=false;e.preventDefault();e.stopImmediatePropagation();$('appContext').hidden=true;return;}
 if(draft.length)return;const hit=v37PolyHit(v37Coords(e));if(hit){e.preventDefault();e.stopImmediatePropagation()}},true);
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||!v37Process()||v13Stage!=='brightness'||v37ExclusionMode!=='fill')return;
 if(e.target?.closest?.('input,textarea,select,button'))return;e.preventDefault();e.stopImmediatePropagation();v37ApplyFill();
},true);
// A single stage remembers its mode. Activating its tab always offers Fill first.
document.addEventListener('click',e=>{if(v37Process()&&e.target.closest?.('.v13PrepTab.brightness')){v37LastStage=null;v37ExclusionMode='fill'}},true);
window.APP_DEBUG_V37={version:'v37',getExclusionMode:()=>v37ExclusionMode,polyHit:v37PolyHit,setDimension:v37SizeChange,apply:v37ApplyFill};

// Large horizontal diagrams: a visual first, explanation and key descriptions below.
function v37Visual(kind){
 const top='<svg class="v37Diagram" viewBox="0 0 720 340" role="img" xmlns="http://www.w3.org/2000/svg" aria-label="Схема работы">';
 const ruler=(x,y,width=525)=>{let ticks='';for(let i=0;i<=20;i++){const at=x+width*i/20;ticks+=`<path d="M${at} ${y}v${i%5===0?21:i%2===0?14:9}" stroke="#354a5d" stroke-width="1.5"/>`;if(i%5===0)ticks+=`<text x="${at}" y="${y+34}" text-anchor="middle" font-size="13" fill="#30485e">${i}</text>`;}
 return `<rect x="${x-9}" y="${y-4}" width="${width+18}" height="48" rx="4" fill="#fffef6" stroke="#8ba0ae" stroke-width="2"/>${ticks}`;
 };
 if(kind==='photo')return top+`<rect x="10" y="8" width="700" height="322" rx="10" fill="#eef2f5"/><rect x="64" y="44" width="592" height="191" rx="12" fill="#6eaa81" stroke="#3b7854" stroke-width="5"/>${ruler(87,246,525)}<rect x="42" y="28" width="640" height="232" rx="3" fill="none" stroke="#1b74be" stroke-width="4" stroke-dasharray="12 7"/>${[[42,28],[682,28],[42,260],[682,260]].map(([x,y])=>`<rect x="${x-5}" y="${y-5}" width="10" height="10" fill="white" stroke="#1b74be" stroke-width="2"/>`).join('')}<text x="362" y="142" text-anchor="middle" font-size="26" fill="#164d32" font-weight="600">Образец</text><text x="362" y="321" text-anchor="middle" font-size="15" fill="#496070">Рамка охватывает образец целиком и заходит на риски линейки</text></svg>`;
 if(kind==='scale')return top+`<rect x="10" y="8" width="700" height="322" rx="10" fill="#eef2f5"/>${ruler(98,148,524)}<path d="M98 118 H622" stroke="#138d6b" stroke-width="5"/><path d="M98 108v22 M622 108v22" stroke="#138d6b" stroke-width="4"/><circle cx="98" cy="118" r="10" fill="white" stroke="#138d6b" stroke-width="4"/><circle cx="622" cy="118" r="10" fill="white" stroke="#138d6b" stroke-width="4"/><rect x="278" y="54" width="166" height="48" rx="9" fill="#e2fbef" stroke="#138d6b" stroke-width="2"/><text x="361" y="85" font-size="26" font-weight="600" text-anchor="middle" fill="#11785e">20,00 мм</text><path d="M98 206v27 M622 206v27" stroke="#677e8f" stroke-dasharray="6 4" stroke-width="2"/><text x="362" y="276" font-size="18" text-anchor="middle" fill="#304b5c">Совпадение концов линии с рисками 0 и 20</text><text x="362" y="310" font-size="15" text-anchor="middle" fill="#526a78">После первой точки линия движется за указателем мыши</text></svg>`;
 if(kind==='boundary'){
 const left=[[55,58],[322,67],[297,230],[86,230]],li=[[85,83],[292,88],[270,204],[110,204]];
 const right=[[408,60],[600,46],[662,106],[624,224],[468,244],[391,164]],ri=[[432,84],[585,73],[636,111],[604,199],[481,212],[422,163]];
 const path=points=>points.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join('')+'Z';
 const marks=pts=>pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="7" fill="white" stroke="#196bb3" stroke-width="3"/>`).join('');
 const dimension=(a,b,c,d,t,labelDX=15,labelDY=-13)=>{
  const x1=a[0]+(b[0]-a[0])*t,y1=a[1]+(b[1]-a[1])*t;
  const x2=c[0]+(d[0]-c[0])*t,y2=c[1]+(d[1]-c[1])*t;
  const length=Math.hypot(x2-x1,y2-y1)||1,nx=-(y2-y1)/length,ny=(x2-x1)/length;
  const cap=(x,y)=>`<path d="M${(x-nx*7).toFixed(2)} ${(y-ny*7).toFixed(2)}L${(x+nx*7).toFixed(2)} ${(y+ny*7).toFixed(2)}" stroke="#315c76" stroke-width="2.4"/>`;
  const tx=(x1+x2)/2+labelDX,ty=(y1+y2)/2+labelDY;
  return `<path d="M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}" stroke="#315c76" stroke-width="2.7"/>${cap(x1,y1)}${cap(x2,y2)}<rect x="${tx-22}" y="${ty-12}" width="44" height="20" rx="4" fill="white" opacity=".97"/><text x="${tx}" y="${ty+2}" text-anchor="middle" font-size="14" fill="#2e526d">15 мм</text>`;
 };
 return top+`<rect x="7" y="7" width="706" height="326" rx="9" fill="#edf2f5"/>
 <path d="${path(left)}" fill="#81ad8f" stroke="#1763a9" stroke-width="4"/>
 <path d="${path(li)}" fill="none" stroke="#dc851f" stroke-width="3.5" stroke-dasharray="10 7"/>
 <path d="${path(right)}" fill="#81ad8f" stroke="#1763a9" stroke-width="4"/>
 <path d="${path(ri)}" fill="none" stroke="#dc851f" stroke-width="3.5" stroke-dasharray="10 7"/>
 ${dimension(left[0],left[1],li[0],li[1],.47,44,-2)}
 ${dimension(left[0],left[3],li[0],li[3],.57,22,-7)}
 ${dimension(right[0],right[1],ri[0],ri[1],.51,44,-2)}
 ${dimension(right[0],right[5],ri[0],ri[5],.55,23,-5)}
 ${marks(left)}${marks(right)}${ruler(88,267,205)}${ruler(415,267,205)}
 <text x="185" y="329" text-anchor="middle" font-size="15" fill="#385567">Четырёхугольный контур</text>
 <text x="515" y="329" text-anchor="middle" font-size="15" fill="#385567">Сложный контур</text></svg>`;
 }
 if(kind==='brightness'){
  const positions=[[26,63,19],[74,77,21],[112,53,20],[157,68,23],[201,63,21],[260,58,26],[311,78,25],[57,140,22],[104,150,24],[156,153,23],[212,135,21],[265,155,26],[320,140,23],[26,215,26],[85,212,20],[138,222,22],[195,217,26],[245,209,23],[308,218,25],[105,245,22],[285,258,26]];
  const circles=(off,fill)=>positions.map(([x,y,r])=>`<circle cx="${x+off}" cy="${y}" r="${r}" fill="${fill}" stroke="#6b9ca8" stroke-width="1.1"/>`).join('');
  return top+`<defs><clipPath id="v37WorkClip"><rect x="406" y="68" width="242" height="177"/></clipPath></defs><rect x="6" y="7" width="708" height="328" rx="8" fill="#eef2f5"/><text x="178" y="33" text-anchor="middle" font-size="22" font-weight="600" fill="#39566a">До</text><text x="539" y="33" text-anchor="middle" font-size="22" font-weight="600" fill="#39566a">После</text><rect x="13" y="44" width="329" height="250" rx="5" fill="#8caf8d"/><rect x="374" y="44" width="329" height="250" rx="5" fill="#8caf8d"/>${circles(13,'#acd8e6')}${circles(374,'#acd8e6')}<g clip-path="url(#v37WorkClip)">${circles(374,'#e4a0a4')}</g><rect x="45" y="68" width="242" height="177" fill="none" stroke="#df811b" stroke-width="3.5" stroke-dasharray="9 7"/><rect x="406" y="68" width="242" height="177" fill="none" stroke="#df811b" stroke-width="3.5" stroke-dasharray="9 7"/><text x="178" y="320" font-size="16" text-anchor="middle" fill="#486273">Все отверстия видны</text><text x="539" y="320" font-size="16" text-anchor="middle" fill="#486273">Исключено только внутри рабочей области</text></svg>`;
 }
 return '';
}
function v37Help(kind,title,paragraph,controls){
 const actions=controls.map(([key,explanation])=>`<div class="v37HelpKey"><span>${key}</span><p>${explanation}</p></div>`).join('');
 return `<h3>${title}</h3><div class="v37HelpContent">${v37Visual(kind)}<p>${paragraph}</p><div class="v37HelpKeys">${actions}</div></div>`;
}
prepHelpV06.photo=v37Help('photo','Фотография: обрезка',
 'Для определения масштаба при обрезке сохраняйте <b>весь образец и масштабную линейку</b>. Рамка выходит немного за край образца и частично захватывает риски линейки.',
 [['ЛКМ','Построить рамку; затем перетаскивать вершины или всю рамку'],['Shift','Квадрат при построении; сохранение исходных пропорций при редактировании'],['X / Y','Ширина и высота рамки обрезки, пиксели'],['Enter','Применить обрезку']]);
prepHelpV06.scale=v37Help('scale','Масштаб по линейке',
 'Наложите масштабную линию <b>точно на риски линейки на фотографии</b>: между выбранными рисками должно быть именно указанное расстояние, например 20 мм. После первого нажатия видна линия до курсора.',
 [['ЛКМ','Первое нажатие задаёт начало, второе завершает линию'],['Ctrl','Ограничить горизонтальным или вертикальным направлением'],['Shift','Строить по направлениям с шагом 45°']]);
prepHelpV06.boundary=v37Help('boundary','Контур образца и рабочая область',
 '<b>Синий контур</b> следует фактическому краю образца, <b>оранжевый пунктир</b> показывает рабочую область. Расстояние от внешнего края до внутренней области задаётся в миллиметрах по масштабу. В примерах показаны четырёхугольник и сложный контур; линейка остаётся на обрезанном снимке.',
 [['ЛКМ','Задать вершины, после построения перетаскивать их'],['Enter','Завершить многоугольник'],['ПКМ','Удалить последнюю незавершённую вершину'],['Esc','Отменить построение']]);
prepHelpV06.brightness=v37Help('brightness','Исключение участков из рабочей области',
 '<b>До</b> - голубые отверстия видны на всей фотографии. <b>После</b> - только части отверстий внутри оранжевого пунктирного контура окрашены красным и исключены из расчёта. За пределами рабочей области кружки остаются голубыми.',
 [['Заливка','По порогу яркости предварительно показать исключения, подтвердить «Применить» или Enter'],['Полигон','Нарисовать вручную; после построения перемещать его и вершины, добавлять точки на ребре'],['ПКМ','Удалить выбранный полигон'],['Удалить заливку','Убрать применённое выделение по яркости']]);

// v38: after project loading and state changes, the one approved preparation
// toolbar must be present even if an earlier version rebuilt only its container.
const v38PreviousSync=sync;
sync=function(...args){const result=v38PreviousSync(...args);if(v37Process()&&!$('processQuickActions')?.querySelector('.v37Creation'))renderList();return result};
// Visible build identity distinguishes fresh v38 windows from old background EXEs.
const v38About=$('aboutBtn');if(v38About){v38About.textContent='О программе · v38';v38About.title='Рабочая версия v38'}
document.title='Анализ внешнего вида ЛКП · v38';
window.APP_DEBUG_V38={version:'v38',getAssetBuild:()=>document.title,mode:()=>v37ExclusionMode};
