'use strict';
/* v26 - единственный рабочий маршрут «разметка → измерения → результат».
   Исходные данные v25, формат .ccproj, обработчики инструментов и база сохраняются. */
let v26ActiveEditor = null;
let v26AdvancedOpen = false;
let v26GridExpanded = false;
let v26MeasureExpanded = false;
const v26Text = (value) => String(value==null?'':value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const v26NormLabel = (type,grade) => {
 const q=grade?.quantity,s=grade?.size;
 if(q==null || q==='') return 'Балл не определён';
 const prefix={corrosion:'К',blister:'П',crack:'Т',peeling:'С',weathering:'В'}[type]||v13TypeName(type).charAt(0);
 return prefix+q+(s!==''&&s!=null?' (S'+s+')':'');
};
function v26AllDefectTypes(p){const t=new Set((p.defects||[]).map(x=>x.type));
 Object.entries(v19GridStorage(p).byType||{}).forEach(([k,marks])=>{if(marks?.length)t.add(k)});
 Object.entries(p.normGrades||{}).forEach(([k,g])=>{if(g&&((g.quantity??'')!==''||(g.size??'')!==''))t.add(k)});
 return [...t];
}
function v26SelectMark(id){selectedDefect=id;const p=selected();if(!p)return;v26ActiveEditor=id;v26MeasureExpanded=false;renderSide();renderCanvas();}
function v26RenderMarks(p){const shell=document.createElement('div');shell.className='v26Marks';
 const sorted=new Map();(p.defects||[]).forEach(d=>{if(!sorted.has(d.type))sorted.set(d.type,[]);sorted.get(d.type).push(d)});
 if(!sorted.size){shell.innerHTML='<div class="v26Empty">Нет отдельных отметок. Выберите вид дефекта и начните разметку.</div>';return shell}
 for(const [type,ds] of sorted){const c=v13DefColor(type);const head=document.createElement('div');head.className='v26TypeHeader';head.innerHTML='<span class="v26TypeDot" style="background:'+c+'"></span><strong>'+v26Text(v13TypeName(type))+'</strong><span class="v26TypeCount">'+ds.length+'</span>';
 shell.append(head);
 ds.forEach((d,i)=>{const r=document.createElement('div');r.className='v26Mark'+(selectedDefect===d.id?' selected':'');r.dataset.markId=d.id;
 const indicators=[];if(Number.isFinite(d.count)&&d.count>0)indicators.push(d.count+' шт.');if(Number(d.sizeMm)>0)indicators.push(nfmt(Number(d.sizeMm),2)+' мм');
 const g=d.v16Grade||{};if(g.quantity!==undefined&&g.quantity!=='')indicators.push(v26NormLabel(type,g));
 r.innerHTML='<button type="button" class="v26MarkSelect"><b style="color:'+c+'">№'+(i+1)+'</b><span>'+v26Text(indicators.join(' · '))+'</span></button><button type="button" class="v26MarkRemove" title="Удалить разметку" aria-label="Удалить разметку №'+(i+1)+'">×</button>';
 r.querySelector('.v26MarkSelect').onclick=()=>v26SelectMark(d.id);
 r.querySelector('.v26MarkRemove').onclick=()=>{pushHistoryFor(p);p.defects=p.defects.filter(x=>x.id!==d.id);if(selectedDefect===d.id)selectedDefect=null;sync()};shell.append(r);
 });}
 return shell;
}
// Итоговая оценка - один результат на вид разрушения. Клетки разных
// видов учитываются независимо. Нет расчётной площади - нет фиктивного нуля.
let v26EditingScore = '';
function v26ComputedGrade(p,type){
 p.normGrades ||= {};const grade=p.normGrades[type] ||= {};
 const automatic=v22AutoGrade(p,type),manual=p.v22ManualScores?.[type]===true;
 const hasGridAssessment=Object.prototype.hasOwnProperty.call(v19GridStorage(p).byType||{},type);
 if(!hasGridAssessment){automatic.quantity=null;
  // Earlier versions could label a drawn, but not yet grid-assessed, defect as K0.
  if(!manual && grade.v22Automatic && grade.quantity==='0')grade.quantity='';
 }
 if(!manual){
  if(automatic.quantity!==null&&automatic.quantity!==undefined)grade.quantity=String(automatic.quantity);
  if(automatic.size!==null&&automatic.size!==undefined)grade.size=String(automatic.size);
  if(automatic.quantity!==null||automatic.size!==null)grade.standard ||= 'gost';
 }
 return {grade,automatic,manual};
}
function v26PopulateScores(p,container){
 if(!container)return;container.replaceChildren();
 const types=v26AllDefectTypes(p);
 if(!types.length){container.innerHTML='<p class="v26Empty">Разметьте участки и укажите размеры. Здесь появятся итоговые площадь и балл.</p>';return;}
 for(const type of types){
  const grid=v19GridValue(p,type),hasGrid=Object.prototype.hasOwnProperty.call(v19GridStorage(p).byType||{},type);
  const area=hasGrid && grid?.total?grid.percent:null;
  const {grade,automatic,manual}=v26ComputedGrade(p,type);
  const details=document.createElement('details');details.className='v26Score';details.open=v26EditingScore===type;
  const summary=document.createElement('summary');
  summary.innerHTML='<span class="v26TypeDot" style="background:'+v13DefColor(type)+'"></span><span class="v26ResultName">'+v26Text(v13TypeName(type))+'</span><span class="v26ResultArea">'+(area===null?'Площадь -':nfmt(area,2)+'%')+'</span><b>'+v26Text(v26NormLabel(type,grade))+'</b>';
  details.append(summary);
  const content=document.createElement('div');content.className='v26ScoreEditor';
  const choices=['<option value="">−</option>',...[0,1,2,3,4,5].map(n=>'<option value="'+n+'">'+n+'</option>')].join('');
  const sizes=['<option value="">−</option>',...[0,1,2,3,4,5].map(n=>'<option value="'+n+'">S'+n+'</option>')].join('');
  content.innerHTML='<label>Распространённость<select class="v26Quantity">'+choices+'</select></label><label>Типичный размер<select class="v26Size">'+sizes+'</select></label><small class="v26GradeNote"></small><button type="button" class="small v26AutoGrade">Пересчитать по разметке</button>';
  const q=content.querySelector('.v26Quantity'),z=content.querySelector('.v26Size');q.value=grade.quantity??'';z.value=grade.size??'';
  const note=content.querySelector('.v26GradeNote');
  const text=[];
  if(area!==null)text.push('Сетка: '+nfmt(area,2)+'% рабочей поверхности');
  if(type==='blister')text.push('Плотность вздутий - сравнение с эталоном ГОСТ');
  else if(automatic.quantity===null)text.push('Нет достаточных данных для балла распространённости');
  if(automatic.size===null)text.push('Размер определяют по типичным измерениям');
  note.textContent=text.join('. ')+'.';
  for(const el of [q,z])el.onchange=()=>{pushHistoryFor(p);p.v22ManualScores ||= {};p.v22ManualScores[type]=true;
   const g=p.normGrades[type] ||= {};g.quantity=q.value;g.size=z.value;g.standard='gost';v26EditingScore=type;renderSide();};
  content.querySelector('.v26AutoGrade').onclick=()=>{if(automatic.quantity===null && automatic.size===null){toast('Для расчёта нужны разметка или измерения');return}
   pushHistoryFor(p);p.v22ManualScores ||= {};p.v22ManualScores[type]=false;v26EditingScore=type;renderSide();};
  details.addEventListener('toggle',()=>{if(details.isConnected)v26EditingScore=details.open?type:(v26EditingScore===type?'':v26EditingScore)});
  details.append(content);container.append(details);
 }
}
function v26RefreshScores(){if(moduleName!=='analysis')return;
 const p=selected(),target=$('sideContents')?.querySelector('.v26Results');if(p&&target)v26PopulateScores(p,target);
}
function v26ConstructAnalysis(){const p=selected(),side=$('sideContents');if(!side||!p||moduleName!=='analysis')return;
 const old=[...side.children],findTitle=t=>old.find(el=>el.classList.contains('sideGroup')&&el.querySelector('h3')?.textContent.includes(t));
 const markGroup=findTitle('Отдельные дефекты и группы');if(!markGroup)return;
 const availableTools=markGroup.querySelector('.v11SideTools');const prevSelector=markGroup.querySelector('#v11DefectType');
 const oldGrid=markGroup.querySelector('.v22IntegratedGrid');
 const oldEditor=markGroup.querySelector('#defectEditor');const overall=side.querySelector('.v22Overall');
 const previousMeasure=side.querySelector('.v22Opacity')?.closest('#defectEditor');
 const newSide=document.createElement('section');newSide.className='v26Workflow';
 const first=document.createElement('div');first.className='v26Step';
 first.innerHTML='<div class="v26Heading"><strong>Разметка дефектов</strong><span class="v26Subheading">Выберите вид повреждения</span></div><div class="v26TypeChooser"></div><div class="v26Drawing"></div><div class="v26GridHolder"></div><div class="v26MarksTitle">Отмеченные участки <span>'+((p.defects||[]).length)+'</span></div>';
 newSide.append(first);
 const select=document.createElement('select');select.className='v26TypeSelect';select.id='v26DefectType';
 const options=[...prevSelector?.options||[]];const chosen=v11DefectType||p.normType||'corrosion';
 for(const o of options){const clone=document.createElement('option');clone.value=o.value;clone.textContent=o.textContent;select.append(clone)}
 if(!options.length){for(const [v,name] of defs){let o=document.createElement('option');o.value=v;o.textContent=name;select.append(o)}}
 select.value=chosen;select.onchange=()=>{const id=select.value;
  if(id==='__add_defect__'){select.value=v11DefectType;v47EditType(p);return;}
  v11DefectType=id;p.normType=id;v19GridType=id;renderSide();renderCanvas();};
 const typeHolder=first.querySelector('.v26TypeChooser');typeHolder.append(select);
 if(availableTools){first.querySelector('.v26Drawing').append(availableTools);
  for(const b of availableTools.querySelectorAll('button[data-v11-tool]')){b.title=b.textContent;}
 }
 if(oldGrid){oldGrid.classList.add('v26Grid');first.querySelector('.v26GridHolder').append(oldGrid);
  oldGrid.open=v26GridExpanded || !!v21GridEnabled;
  const sum=oldGrid.querySelector(':scope > summary');if(sum)sum.textContent='Сетка - площадь повреждений';
  oldGrid.addEventListener('toggle',()=>{if(oldGrid.isConnected)v26GridExpanded=oldGrid.open});
 }
 first.append(v26RenderMarks(p));
 const chosenMark=(p.defects||[]).find(d=>d.id===selectedDefect);
 if(chosenMark && oldEditor){const measure=document.createElement('div');measure.className='v26Step v26Selected';
  const typeColor=v13DefColor(chosenMark.type),number=(p.defects||[]).filter(x=>x.type===chosenMark.type).indexOf(chosenMark)+1;
  measure.innerHTML='<div class="v26Heading"><strong>Размеры выбранного дефекта</strong><span class="v26Subheading" style="color:'+typeColor+'">№'+number+'</span></div><div class="v26QuickMeasure"><button type="button" data-v26-measure="measure-line">Линейка</button><button type="button" data-v26-measure="measure-poly">Ломаная / площадь</button></div>';
  for(const btn of measure.querySelectorAll('[data-v26-measure]'))btn.onclick=()=>{selectedDefect=chosenMark.id;tool=btn.dataset.v26Measure;draft=[];v20MeasureHover=null;renderTools();renderCanvas()};
  const detail=document.createElement('details');detail.className='v26Detail';detail.open=v26MeasureExpanded && v26ActiveEditor===chosenMark.id;
  detail.innerHTML='<summary>Количество, типичный размер и измерения</summary>';detail.append(oldEditor);measure.append(detail);
  detail.addEventListener('toggle',()=>{if(detail.isConnected){v26ActiveEditor=chosenMark.id;v26MeasureExpanded=detail.open}});
  newSide.append(measure);
 }
 const result=document.createElement('div');result.className='v26Step v26Result';
 result.innerHTML='<div class="v26Heading"><strong>Результат оценки</strong><span class="v26Subheading">Площадь и балл</span></div><div class="v26Results"></div>';
 v26PopulateScores(p,result.querySelector('.v26Results'));
 newSide.append(result);
 const adv=document.createElement('details');adv.className='v26Advanced';adv.open=v26AdvancedOpen;adv.innerHTML='<summary>Дополнительные инструменты</summary>';
 adv.addEventListener('toggle',()=>{if(adv.isConnected)v26AdvancedOpen=adv.open});
 for(const child of old){if(child===markGroup)continue;
  if(child.classList.contains('v13Norm'))continue;
  adv.append(child);
 }
 side.replaceChildren(newSide,adv);
}
// Live updates while painting. Do not rebuild the full side panel: that would
// interrupt a held mouse button or reset the selected instrument.
const v26OldGridTotal=v20UpdateGridTotal;
v20UpdateGridTotal=function(){v26OldGridTotal();v26RefreshScores()};
const v26PreviousRenderSide=renderSide;
renderSide=function(){v26PreviousRenderSide();v26ConstructAnalysis()};
const v26PrevSetMode=setMode;
setMode=function(m){if(m!=='analysis'){v26GridExpanded=false;v26MeasureExpanded=false};v26PrevSetMode(m)};
window.APP_DEBUG_V26={version:'v26',state:()=>({moduleName,defects:selected()?.defects.length||0,gridActive:v21GridEnabled,types:selected()?v26AllDefectTypes(selected()):[]})};
$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида покрытий · v26</h3><p>Упрощённая последовательность: выбор типа дефекта, разметка площади сеткой, измерение размера выбранного дефекта, итоговая площадь и балл. Дополнительные инструменты свёрнуты. База и формат проекта без изменений.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
renderSide();
