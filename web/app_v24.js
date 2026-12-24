'use strict';
/* v24: grid exclusion correctness, eraser, diagonal multi-type display, per-sample
   macro foldout, compact fully visible macro thumbnails. Bank is unchanged. */

// Grid denominator: only the usable coating surface counts. The original
// geometry already omits the 10 mm perimeter; manual exclusions and the
// activated brightness mask must also be omitted. Existing stored marks are
// intentionally retained so exclusions can be reversed without data loss.
const v24OriginalGridGeometry=v19GridGeometry;
const v24BrightnessImageCache=new WeakMap();
function v24IsExcludedByBrightness(mask,x,y){
 if(!mask)return false;
 let pixels=v24BrightnessImageCache.get(mask.canvas);
 if(!pixels){pixels=mask.canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,mask.w,mask.h).data;v24BrightnessImageCache.set(mask.canvas,pixels)}
 const cx=Math.max(0,Math.min(mask.w-1,Math.floor(x*mask.sc))),cy=Math.max(0,Math.min(mask.h-1,Math.floor(y*mask.sc)));
 return pixels[(cy*mask.w+cx)*4+3]>0;
}
v19GridGeometry=function(p){
 const g=v24OriginalGridGeometry(p);if(!g)return null;
 const excluded=(p.exclusions||[]).filter(a=>a?.points?.length>=3);
 const mask=p.brightness?.enabled?rasterMask(p):null;
 if(!excluded.length&&!mask)return {...g,excludedCount:0,allCount:g.cells.length};
 const total=g.cells.length;
 g.cells=g.cells.filter(c=>{
  const x=c.x+g.cell/2,y=c.y+g.cell/2;
  if(excluded.some(a=>insidePoly(x,y,a.points)))return false;
  return !v24IsExcludedByBrightness(mask,x,y);
 });
 return {...g,excludedCount:total-g.cells.length,allCount:total};
};

// A fold state belongs to a sample, not to every sample in the project.
const v24OpenSamples=new Set();
const v24OldList=renderList;
renderList=function(){v24OldList();const root=$('photoList');if(!root)return;
 root.querySelectorAll('.v19Sample').forEach(sample=>{
  const sid=sample.dataset.sampleBox,lane=sample.querySelector('.v19MacroSection');if(!lane)return;
  const expanded=moduleName!=='analysis'||v24OpenSamples.has(sid);
  lane.classList.toggle('v21CollapsedMacro',!expanded);
  const title=lane.querySelector(':scope > .v19LaneTitle');if(!title)return;
  title.setAttribute('aria-expanded',String(expanded));
  const icon=title.querySelector('.v21MacroExpand');if(icon){icon.textContent=expanded?'▾':'▸';icon.title=expanded?'Свернуть макро этого образца':'Раскрыть макро этого образца';icon.setAttribute('aria-expanded',String(expanded))}
 });
};
// Capture at WINDOW before legacy document listeners change their global flag.
window.addEventListener('click',e=>{
 if(moduleName!=='analysis')return;
 const title=e.target?.closest?.('#photoList .v19Sample .v19MacroSection > .v19LaneTitle');
 if(!title)return;
 const sample=title.closest('.v19Sample');if(!sample)return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 const key=sample.dataset.sampleBox;
 if(v24OpenSamples.has(key))v24OpenSamples.delete(key);else v24OpenSamples.add(key);
 renderList();
},true);

// The old v22 overlay split intersecting defect types into vertical strips.
// A pair is split by one diagonal; larger overlaps form diagonal sectors.
function v24FillCellPart(c,types,i,opacity){
 const n=types.length,x=c.x,y=c.y,w=c.cell,h=c.cell; // supplied by caller
 ctx.globalAlpha=opacity;
 ctx.fillStyle=v20GridColors(types[i]);ctx.beginPath();
 if(n===1){ctx.rect(x,y,w,h)}
 else if(n===2){
  if(i===0){ctx.moveTo(x,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w,y+h)}
  else{ctx.moveTo(x,y);ctx.lineTo(x,y+h);ctx.lineTo(x+w,y+h)}
  ctx.closePath();
 }else{
  const cx=x+w/2,cy=y+h/2;
  // Sectors meet at the centre, with diagonal boundaries for two types.
  const start=(-Math.PI*.75)+(2*Math.PI*i/n),end=start+2*Math.PI/n;
  ctx.moveTo(cx,cy);
  for(let j=0;j<=8;j++){
   const a=start+(end-start)*j/8;
   const dx=Math.cos(a),dy=Math.sin(a);
   const f=Math.min(dx>0?(x+w-cx)/dx:dx<0?(x-cx)/dx:Infinity,dy>0?(y+h-cy)/dy:dy<0?(y-cy)/dy:Infinity);
   ctx.lineTo(cx+dx*f,cy+dy*f);
  }
  ctx.closePath();
 }
 ctx.fill();
}
v20GridOverlay=function(){
 if(moduleName!=='analysis')return;
 const p=selected();if(!p||(!v21GridEnabled&&(!project.settings?.v51ShowGridMarks||!Object.values(p.v19Grid?.byType||{}).some(a=>a?.length))))return;const g=v19GridGeometry(p);if(!g)return;
 const st=v19GridStorage(p),eligible=new Set(g.cells.map(c=>c.r+':'+c.c)),typesByKey=new Map();
 for(const [type,keys] of Object.entries(st.byType||{}))for(const key of keys||[]){
  if(!eligible.has(key))continue;
  const arr=typesByKey.get(key)||[];if(!arr.includes(type))arr.push(type);typesByKey.set(key,arr);
 }
 const dpr=devicePixelRatio||1;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(mapping.x,mapping.y);ctx.scale(mapping.scale,mapping.scale);
 const global=Math.max(0,Math.min(100,Number(p.v22GridOpacity??38)))/100,local=p.v22TypeGridOpacity||{};
 ctx.lineWidth=.75/mapping.scale;
 if(!v21GridEnabled){v52PaintGrid(g,typesByKey,global,local);ctx.restore();return;}
 ctx.globalAlpha=0.45;ctx.strokeStyle='rgba(38,110,148,.55)';ctx.beginPath();for(const cell of g.cells)ctx.rect(cell.x,cell.y,g.cell,g.cell);ctx.stroke();ctx.globalAlpha=1;
 v52PaintGrid(g,typesByKey,global,local);
 ctx.globalAlpha=1;
 if(v21GridPointer?.points?.length>1&&v21GridPointer.kind==='region'){
  ctx.strokeStyle='#1886a7';ctx.lineWidth=2/mapping.scale;ctx.setLineDash([5/mapping.scale,3/mapping.scale]);ctx.beginPath();
  v21GridPointer.points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();ctx.stroke();ctx.setLineDash([]);
 }
 ctx.restore();
};

// Clear presets instead of two unlabeled numerical buttons, and provide
// one-click visible erasing. All writes use the existing grid model.
const v24OldGridControls=v22GridControls;
v22GridControls=function(p,side){
 v24OldGridControls(p,side);
 const shell=side.querySelector('.v22IntegratedGrid'),grid=shell?.querySelector('.v20IntegratedGrid');if(!grid)return;
 const hint=grid.querySelector('.v20GridRow > small');if(hint)hint.textContent='5 / 10 / своя';
 const original=grid.querySelector('.v22GridWidths');
 if(original){
  const st=v19GridStorage(p),size=Number(st.cellMm),preset=size===5?'5':size===10?'10':'custom';
  const section=document.createElement('div');section.className='v24CellOptions';
  section.innerHTML='<span>Сторона клетки</span><div class="v24CellChoices" role="group" aria-label="Размер клетки в миллиметрах"><label><input type="radio" name="v24Cell" value="5">5 мм</label><label><input type="radio" name="v24Cell" value="10">10 мм</label><label><input type="radio" name="v24Cell" value="custom">Своя</label></div><label class="v24CustomSize"><input type="number" min="1" max="200" step="0.1" aria-label="Своя сторона клетки, мм"><span>мм</span></label>';
  original.replaceWith(section);
  const number=section.querySelector('.v24CustomSize'),edit=number.querySelector('input');
  edit.value=String(size);section.querySelector(`[value="${preset}"]`).checked=true;
  number.hidden=preset!=='custom';
  for(const radio of section.querySelectorAll('input[type="radio"]'))radio.onchange=()=>{
   if(!radio.checked)return;
   number.hidden=radio.value!=='custom';
   if(radio.value==='custom'){edit.focus();edit.select();return}
   v22SetCell(p,radio.value);
  };
  edit.onchange=()=>v22SetCell(p,edit.value);
 }
 const action=grid.querySelector('.v20Action');
 if(action){
  const tools=document.createElement('div');tools.className='v24GridActions';
  tools.innerHTML='<span>Разметка клеток</span><div class="v24ActionButtons"><button type="button" data-mode="add">Добавлять</button><button type="button" data-mode="erase">Стирать</button></div>';
  const row=action.closest('label');(row||action).after(tools);if(row)row.hidden=true;else action.hidden=true;
  const setMode=mode=>{v20GridAction=mode;action.value=mode;for(const button of tools.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.mode===mode))};
  for(const button of tools.querySelectorAll('button'))button.onclick=()=>setMode(button.dataset.mode);
  setMode(v20GridAction);
 }
 const total=grid.querySelector('.v20GridTotals');const g=v19GridGeometry(p);
 if(g&&total){const explain=document.createElement('small');explain.className='v24ExclusionsNote';explain.textContent=`Исключено из сетки: ${g.excludedCount} клеток. Исключения не входят ни в знаменатель, ни в число повреждённых клеток.`;total.after(explain)}
};
// Complete thumbnails must be legible; the CSS constrains both axes.
window.APP_DEBUG_V24={version:'v24',excluded:p=>{const g=v19GridGeometry(p);return g?{total:g.cells.length,excluded:g.excludedCount}:null},openSamples:v24OpenSamples,mode:()=>v20GridAction};
$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида покрытий · v24</h3><p>Сеточная оценка учитывает исключения, добавлены отдельное стирание клеток, переключатели 5/10/своя, диагональные пересечения, независимое раскрытие макроснимков и миниатюры без обрезки.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
renderList();renderSide();
