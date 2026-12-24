'use strict';
/* v46: one compact assessment panel and explicit measurement purpose. */
let v46MeasureTarget=null, v46FreeColor='#d98215',v46AltTarget=null;
window.v46SetAlt=(p,d)=>{v46AltTarget={photoId:p.id,id:d.id}};window.v46ClearAlt=()=>{v46AltTarget=null};window.v46AltHit=(p,pt)=>{if(v46MeasureTarget||!p||p.id!==v46AltTarget?.photoId||selectedDefect!==v46AltTarget.id)return null;const d=p.defects.find(x=>x.id===v46AltTarget.id);return d?v17DefectHit({defects:[d]},pt):null};
const v46BaseMeta=pmeta;
pmeta=function(p){return {...v46BaseMeta(p),v22ManualScores:p.v22ManualScores||{},v46Overall:p.v46Overall||{}}};
function v46BeginMeasure(p,purpose,kind,id=null){
 v53LastFinish=null;
 if(purpose==='free'&&v28Mode==='grid'&&v48Tab==='draw')v28ChooseMode('objects');v46AltTarget=null;v21GridEnabled=false;v19GridMode=false;window.v20PaintMode=false;
 v46MeasureTarget={photoId:p.id,purpose,id,type:v11DefectType};
 if(purpose==='defect')selectedDefect=id;
 if(purpose==='grid'){v28GridMeasuring=true;v21GridEnabled=false;v19GridMode=false;window.v20PaintMode=false;}
 window.v28Editing=false;tool=kind;draft=[];drawDrag=null;v20MeasureHover=null;v27Pointer=null;
 renderTools();renderSide();renderCanvas();
}
const v46OldChooseMode=v28ChooseMode;v28ChooseMode=function(...args){v46MeasureTarget=null;v46AltTarget=null;return v46OldChooseMode(...args)};
const v46OldEdit=v28SetEditing;v28SetEditing=function(...args){v46MeasureTarget=null;v46AltTarget=null;return v46OldEdit(...args)};
const v46OldTool=v27ActivateTool;v27ActivateTool=function(...args){v46MeasureTarget=null;v46AltTarget=null;return v46OldTool(...args)};
const v46OldSelect=v26SelectMark;v26SelectMark=function(...args){v46MeasureTarget=null;v46AltTarget=null;return v46OldSelect(...args)};
const v46OldSave=v20SaveMeasurement;
v20SaveMeasurement=function(points,closed){const p=selected();if(!p||points.length<(closed?3:2))return;
 const t=v46MeasureTarget?.photoId===p.id?v46MeasureTarget:{purpose:v28GridMeasuring?'grid':'free',type:v11DefectType};
 const d=t.purpose==='defect'&&p.defects.find(x=>x.id===t.id);if(t.purpose==='defect'&&!d){v46MeasureTarget=null;return toast('Выберите дефект заново')}
 pushHistoryFor(p);p.measures||=[];const m={id:uid('measure'),name:closed?'Площадь':tool==='measure-line'?'Линейный размер':'Ломаная',points:objCopy(points),closed:!!closed,defectId:d?d.id:null,v46Purpose:t.purpose};
 if(t.purpose==='free')m.v46Color=v46FreeColor;
 else m.v28Type=d?(v28Types(d).includes(t.type)?t.type:d.type):t.type;
 if(t.purpose==='grid'){m.v28GridKey='explicit';m.v46Typical=false;}
 p.measures.push(m);if(d&&v48Params(d,m.v28Type).v50TypicalSource==='mean')v50ApplyTypical(p,d,m.v28Type,'mean');draft=[];drawDrag=null;v20MeasureHover=null;v27Pointer=null;
 if(d){selectedDefect=d.id;}if(t.purpose==='grid'){v28GridMeasuring=false;v21GridEnabled=true;tool='none';v46MeasureTarget=null;}
 sync();};
// A temporary Alt selection must not have its pointer movements intercepted by the drawing pipeline.
// Persistent mode stays unchanged. Existing v17 geometry handler owns the drag.
const v46OldList=renderList;
renderList=function(...a){const list=$('photoList'),top=list?.scrollTop||0,left=list?.scrollLeft||0;const r=v46OldList(...a);if(list){list.scrollTop=top;list.scrollLeft=left;}
 if(moduleName==='analysis'){
 const more=$('v14ListActions');if(more)more.onclick=e=>{e.preventDefault();e.stopPropagation();const p=librarySelection.has(current)?selected():photoById([...librarySelection][0])||selected();if(!p)return;const r=more.getBoundingClientRect();v46PhotoMenu(p,r.right,r.bottom)};
 for(const head of list.querySelectorAll('.v16PhotoGroupHeader')){const label=head.querySelector('strong'),count=head.querySelector('span');if(label)label.title=label.textContent;if(count){count.textContent=count.textContent.replace(/макро\s*·\s*1 участок/,'фото');count.title='Количество фотографий одного макроучастка';}}
 }return r;};
function v46PhotoMenu(p,x,y){const ids=selectedIdsFor(p.id);contextMenu(x,y,processPhotoContextItemsV10(p,ids,x,y));}
// Both top ellipsis and per-card ellipses use the exact same menu as RMB.
// Avoid a different selection when the active photo is not one of the checked items.
const v46OldListMenu=processPhotoContextItemsV10;
processPhotoContextItemsV10=function(p,ids,x,y){if(moduleName!=='analysis')return v46OldListMenu(p,ids,x,y);
 return photoContextItems(p,ids,{x,y}).filter(row=>!row||!/Выгрузить|Скачать/.test(row[0]));};
// Scroll preservation around full tree reconstruction; intermediate renders collapse the content.
// CSS overflow-anchor is disabled for this list to avoid the browser moving to a newly created node.
const v46OldSetMode=setMode;setMode=function(m){v46MeasureTarget=null;return v46OldSetMode(m)};
const v46OldSelectPhoto=selectPhoto;selectPhoto=function(id){if(current!==id)v46MeasureTarget=null;return v46OldSelectPhoto(id)};
// Remove the repeated evaluation panels; the compact editor is authoritative.
const v46Protect=new Set(['corrosion','blister','crack','peeling','weathering']);
const v46Decor=new Set(['gloss','color','chalking','dirt']);
const v46OldAll=v26AllDefectTypes;v26AllDefectTypes=function(p){const out=v46OldAll(p);if(moduleName==='analysis'&&p===selected()&&v11DefectType&&!out.includes(v11DefectType))out.push(v11DefectType);return out.filter(x=>!['protect','decor'].includes(x))};
function v46Summary(p){let az=null,ad=null,parts=[];const max=(a,b)=>a==null?b:Math.max(a,b);
 for(const type of v26AllDefectTypes(p)){const g=p.normGrades?.[type];if(!g||g.quantity===''||g.quantity==null||!Number.isFinite(Number(g.quantity)))continue;
 const q=Number(g.quantity),size=g.size===''||g.size==null?null:Number(g.size);if(q<0||q>5)continue;
 if(v46Protect.has(type))az=max(az,q===0?0:Math.max(q,Number.isFinite(size)?size:0));else if(v46Decor.has(type))ad=max(ad,q);else continue;
 parts.push(v46Code(type,g));}
 const overrides=p.v46Overall||{};const a=overrides.ad==null||overrides.ad===''?ad:Number(overrides.ad),z=overrides.az==null||overrides.az===''?az:Number(overrides.az);return {az:z,ad:a,calculatedAz:az,calculatedAd:ad,parts,code:[a==null?'АД -':'АД'+a,z==null?'АЗ -':'АЗ'+z].join(', ')};}
function v46Code(type,g){const code=({weathering:'В',gloss:'Б',color:'Ц',dirt:'Г'}[type]||v13NormDefs?.[type]?.code||v13TypeName(type)+' ');return code+g.quantity+(v46Protect.has(type)&&g.size!=null&&g.size!==''?'(S'+g.size+')':'');}
function v46Help(btn,title,body){btn.type='button';btn.className='help v46Help';btn.textContent='?';btn.title=title;btn.onclick=e=>{e.stopPropagation();const popup=$('helpPanel'),owner='v49:'+title;if(!popup.hidden&&popup.dataset.owner===owner){popup.hidden=true;return}popup.dataset.owner=owner;$('helpBody').innerHTML='<h3>'+title+'</h3>'+body;positionPopup(popup,btn)};}
const v46GridDiagram=(()=>{const base='<rect x="8" y="8" width="90" height="90" fill="#c9c7be"/><path d="M30 31 Q46 26 55 32 Q61 42 59 52 Q54 60 45 59 Q32 54 30 43Z" fill="#765050"/>';const lines='<g stroke="#526579" stroke-width=".7">'+[8,26,44,62,80,98].map(x=>'<path d="M'+x+' 8V98 M8 '+x+'H98"/>').join('')+'</g>';const marks=[[1,1],[2,1],[1,2],[2,2]].map(([x,y])=>`<rect x="${8+x*18}" y="${8+y*18}" width="18" height="18" fill="#cf424b" fill-opacity=".50"/>`).join('');return '<svg viewBox="0 0 300 100" class="v46HelpDiagram">'+base+lines+'<path d="M124 53H165l-10 -8m10 8 -10 8" stroke="#5c7384" fill="none" stroke-width="2"/><g transform="translate(174 0)">'+base+marks+lines+'</g></svg>'})();
const v46ObjectDiagram='<svg viewBox="0 0 300 100" class="v46HelpDiagram"><rect x="5" y="5" width="290" height="90" rx="3" fill="#b9b4a8"/><circle cx="45" cy="45" r="5" fill="#a44148"/><rect x="82" y="23" width="65" height="54" fill="#ae526640" stroke="#a44148" stroke-width="2"/><path d="M180 24L235 16L268 49L230 83L176 68Z" fill="#ae526640" stroke="#a44148" stroke-width="2"/>'+[[180,24],[235,16],[268,49],[230,83],[176,68]].map(([x,y])=>`<rect x="${x-2}" y="${y-2}" width="4" height="4" fill="white" stroke="#a44148"/>`).join('')+'</svg>';
const v46DrawHelp='<b>Сетка</b>'+v46GridDiagram+'<p>ЛКМ отмечает целые клетки; ПКМ снимает отметки выбранного вида. Кисть отмечает клетки при движении мыши. Вершины: щелчками задайте область, завершите Enter, повторным щелчком по последней вершине или щелчком по первой вершине. Площадь по ГОСТ А.2: доля отмеченных клеток. Показывайте отмеченные участки вне сетки через «Отображение». Нажмите подпись участка: добавление или удаление повреждения, объединение подписей и ограничение разметки. Для объединения выберите вторую подпись того же состава. Shift + ЛКМ перемещает подпись. Снять ограничение можно в панели сетки.</p><b>Отдельные дефекты</b>'+v46ObjectDiagram+'<p>Щелчок ставит точку, перетаскивание строит прямоугольник. Многоугольник завершается Enter или замыканием. В режиме «Изменить» или с Alt перетаскивайте фигуру или её вершины. Выберите отметку для связанных измерений. Линейка, ломаная, площадь и круг доступны в «Разметке» и «Параметрах». Alt + ЛКМ редактирует измерение; Shift + ЛКМ перемещает подпись.</p>';
const v46ScoreHelp='<p>ГОСТ 9.407-2015: распространённость, размер или интенсивность задаются по виду повреждения. Сетка даёт долю отмеченных клеток; для коррозии, растрескивания, отслаивания и выветривания по ней предлагается балл. Вздутия сравнивают с фотоэталонами. Типичный размер задают по характерным измерениям.</p><p>АД — максимум оценок декоративных свойств; АЗ — обобщённый защитный балл с учётом площади и размера типичного дефекта (п. 10.2, пример К3 (S4) → АЗ4). Баллы можно уточнить вручную. Оценка формируется для текущего снимка.</p>';
function v46UpdateSummary(p,root){if(!root)return;const s=v46Summary(p),editing=root.querySelector('details')?.open;root.innerHTML='<div class="v46TotalCode">'+h(s.code)+'</div><div class="v46FullCode">'+h(s.parts.join(', ')||'Нет оценённых видов')+'</div><small>По оценённым видам текущего снимка'+(p.v46Overall?.ad!=null||p.v46Overall?.az!=null?' · есть ручная оценка':'')+'</small><details class="v46OverallEdit"><summary>Уточнить АД / АЗ</summary><div class="v46ButtonPair"><label>АД <select data-overall="ad"></select></label><label>АЗ <select data-overall="az"></select></label></div></details>';root.querySelector('details').open=!!editing;for(const sel of root.querySelectorAll('select')){const k=sel.dataset.overall,val=k==='ad'?s.calculatedAd:s.calculatedAz;sel.innerHTML='<option value="">Расчёт'+(val==null?'':': '+val)+'</option>'+[0,1,2,3,4,5].map(n=>'<option value="'+n+'">'+n+'</option>').join('');sel.value=p.v46Overall?.[k]??'';sel.onchange=()=>{pushHistoryFor(p);p.v46Overall||={};if(sel.value==='')delete p.v46Overall[k];else p.v46Overall[k]=Number(sel.value);v46UpdateSummary(p,root)}}}
// Explicitly selected typical grid sizes are eligible. Free measurements are never considered.
const v46AutoGrade=v22AutoGrade;v22AutoGrade=function(p,type){const a=v46AutoGrade(p,type);if(v46Protect.has(type)){
 const marks=(p.defects||[]).filter(d=>v28Types(d).includes(type)).map(d=>v48Params(d,type));const grid=(p.measures||[]).filter(m=>m.v46Purpose==='grid'&&m.v28Type===type&&m.v46Typical&&!m.closed).map(m=>({sizeMm:mmMeasure(p,m),count:1}));a.size=v19ProposeTypicalSize([...marks,...grid]);
 }else a.size=null;return a;};
const v46OldPopulate=v26PopulateScores;v26PopulateScores=function(p,container){v46OldPopulate(p,container);if(!container)return;
 const types=v26AllDefectTypes(p);[...container.querySelectorAll('.v26Score')].forEach((el,i)=>{const type=types[i];if(!type)return;
 const {grade,automatic,manual}=v26ComputedGrade(p,type);const code=el.querySelector('summary b');if(code)code.textContent=grade.quantity==null||grade.quantity===''?'—':v46Code(type,grade);
 const z=el.querySelector('.v26Size');if(!v46Protect.has(type)&&z)z.closest('label').hidden=true;
 const q=el.querySelector('.v26Quantity');if(v46Decor.has(type)&&q)q.closest('label').firstChild.textContent='Интенсивность';
 const note=el.querySelector('.v26GradeNote'),parts=[];if(automatic.quantity!=null)parts.push('Сетка '+nfmt(automatic.percent,2)+'% → '+automatic.quantity);if(automatic.size!=null)parts.push('S'+automatic.size);if(note){note.textContent=parts.length?'Расчёт: '+parts.join(' · '):'Расчётного предложения нет';if(manual)note.textContent+=' · вручную';}
 const b=el.querySelector('.v26AutoGrade');if(b){b.textContent='По разметке';b.disabled=automatic.quantity==null&&automatic.size==null;b.title=b.disabled?'Нужна размеченная сетка или типичный размер':'Применить доступное расчётное предложение';}
 });let total=container.parentElement?.querySelector('.v46OverallSummary');if(!total){total=document.createElement('div');total.className='v46OverallSummary';container.after(total);}v46UpdateSummary(p,total);
};
function v46MeasurePanel(p,first,flow){const d=p.defects?.find(x=>x.id===selectedDefect),chosen=flow.querySelector('.v26Selected');
 if(chosen&&d){chosen.querySelector('.v26Heading strong').textContent='Параметры и размеры дефекта';chosen.querySelector('.v26Detail').open=true;chosen.querySelector('.v26Detail > summary')?.remove();
 for(const b of chosen.querySelectorAll('[data-v26-measure]')){b.classList.toggle('active',v46MeasureTarget?.purpose==='defect'&&tool===b.dataset.v26Measure);b.onclick=()=>v46BeginMeasure(p,'defect',b.dataset.v26Measure,d.id)}
 const old=chosen.querySelector('.v20MeasureHeader');old?.remove();chosen.querySelector('.v20Measurements > small')?.remove();
 for(const b of chosen.querySelectorAll('[data-v20-typical]'))if(!b.disabled)b.onchange=()=>{const id=b.dataset.v20Typical;pushHistoryFor(p);const ids=new Set(d.v20TypicalMeasureIds||[]);b.checked?ids.add(id):ids.delete(id);d.v20TypicalMeasureIds=[...ids];const lengths=p.measures.filter(m=>ids.has(m.id)&&!m.closed).map(m=>mmMeasure(p,m)).filter(v=>v>0);if(lengths.length){d.sizeMm=lengths.reduce((a,b)=>a+b,0)/lengths.length;d.v46SizeSource='typical'}else if(d.v46SizeSource){d.sizeMm=null;delete d.v46SizeSource}renderSide()};
 for(const b of chosen.querySelectorAll('[data-v20-delete-measure]'))b.onclick=()=>{const id=b.dataset.v20DeleteMeasure;pushHistoryFor(p);p.measures=p.measures.filter(m=>m.id!==id);d.v20TypicalMeasureIds=(d.v20TypicalMeasureIds||[]).filter(x=>x!==id);if(d.v46SizeSource){const lengths=p.measures.filter(m=>d.v20TypicalMeasureIds.includes(m.id)&&!m.closed).map(m=>mmMeasure(p,m)).filter(v=>v>0);d.sizeMm=lengths.length?lengths.reduce((a,b)=>a+b,0)/lengths.length:null;if(!lengths.length)delete d.v46SizeSource}sync()};
 // Keep measurements and checkboxes visible. Choosing a typical length remains explicit.
 }
 const gm=flow.querySelector('.v28GridMeasure');if(gm){gm.querySelector('button').onclick=()=>{if(v28GridMeasuring){v28GridMeasuring=false;v21GridEnabled=true;tool='none';v46MeasureTarget=null;draft=[];renderSide();renderCanvas()}else v46BeginMeasure(p,'grid','measure-line')};gm.querySelectorAll('span,small').forEach(x=>x.remove());const ms=(p.measures||[]).filter(m=>m.v46Purpose==='grid'&&m.v28Type===v11DefectType);for(const m of ms){const r=document.createElement('div');r.className='v46MeasureRow';r.innerHTML='<span>'+h(formatMeasure(p,m))+'</span><label><input type="checkbox" '+(m.v46Typical?'checked':'')+'> типичный</label><button>×</button>';r.querySelector('input').onchange=e=>{pushHistoryFor(p);m.v46Typical=e.target.checked;renderSide()};r.querySelector('button').onclick=()=>{pushHistoryFor(p);p.measures=p.measures.filter(x=>x!==m);sync()};gm.append(r);}}
 const adv=$('sideContents').querySelector('.v26Advanced');if(!adv)return;
 for(const section of [...adv.querySelectorAll(':scope > .sideGroup')]){const title=section.querySelector('h3')?.textContent||'';if(/Измерения размеров/.test(title))section.remove();else if(/Площадь и расчёты/.test(title)){const res=flow.querySelector('.v26Result');res.append(section);}}
 flow.querySelector('.v28Orphans')?.remove();
 const free=document.createElement('div');free.className='v46FreeMeasures';free.innerHTML='<div class="v46FreeHead"><strong>Вспомогательные измерения</strong><input aria-label="Цвет измерения" type="color" value="'+v46FreeColor+'"></div><div class="v46ButtonPair"><button data-kind="measure-line">Линейка</button><button data-kind="measure-poly">Ломаная / площадь</button></div>';
 free.querySelector('input').oninput=e=>{v46FreeColor=e.target.value};for(const b of free.querySelectorAll('[data-kind]')){b.classList.toggle('active',v46MeasureTarget?.purpose==='free'&&tool===b.dataset.kind);b.onclick=()=>v46BeginMeasure(p,'free',b.dataset.kind)}
 const items=(p.measures||[]).filter(m=>!m.defectId&&!m.v28GridKey&&m.v46Purpose!=='grid');for(const m of items){const r=document.createElement('div');r.className='v46MeasureRow';r.innerHTML='<input type="color" aria-label="Цвет измерения" value="'+h(m.v46Color||'#00a5a4')+'"><span>'+h(formatMeasure(p,m))+'</span><button title="Удалить измерение">×</button>';r.querySelector('input').onchange=e=>{pushHistoryFor(p);m.v46Color=e.target.value;renderCanvas()};r.querySelector('button').onclick=()=>{pushHistoryFor(p);p.measures=p.measures.filter(x=>x!==m);sync()};free.append(r)}adv.append(free);
}
const v46OldSide=renderSide;
renderSide=function(...a){const side=$('sideContents'),scroll=side?.scrollTop||0;const r=v46OldSide(...a);if(moduleName!=='analysis')return r;const p=selected(),flow=side.querySelector('.v26Workflow'),first=flow?.querySelector('.v26Step');if(!p||!first)return r;if(v46MeasureTarget&&v46MeasureTarget.photoId!==p.id)v46MeasureTarget=null;
 const heading=first.querySelector('.v26Heading'),type=first.querySelector('.v26TypeChooser'),mode=first.querySelector('.v28ModeSwitch');if(type&&mode)mode.before(type);heading.querySelector('.v26Subheading')?.remove();const help=document.createElement('button');v46Help(help,'Разметка дефектов',v46DrawHelp);heading.append(help);
 first.querySelectorAll('.v28Hint,.v30ToolHelp').forEach(x=>x.remove());
 const grid=first.querySelector('.v22IntegratedGrid');if(grid){grid.open=true;grid.querySelector(':scope > summary')?.remove();grid.querySelectorAll('.v22GridHint,.v20GridRow > small,.v20IntegratedGrid > small').forEach(x=>x.remove());const brush=grid.querySelector('.v20Brush');if(brush){if(v20Brush==='region'){v20Brush='vertices';brush.value='vertices';}const row=document.createElement('div');row.className='v46ButtonPair v46GridBrush';for(const [v,title] of [['brush','Кисть'],['vertices','Вершины']]){const b=document.createElement('button');b.type='button';b.textContent=title;b.classList.toggle('active',brush.value===v);b.onclick=()=>{brush.value=v;brush.dispatchEvent(new Event('change',{bubbles:true}));row.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b))};row.append(b)}brush.closest('label')?.replaceWith(row);}grid.querySelector('.v20GridSwitch')?.remove();const shell=document.createElement('div');shell.className=grid.className;shell.setAttribute('open','');while(grid.firstChild)shell.append(grid.firstChild);grid.replaceWith(shell);}
 const result=flow.querySelector('.v26Result');if(result){if(v28Mode!=='grid'&&!Object.values(p.v19Grid?.byType||{}).some(a=>a?.length))result.querySelector('.v30GridResult')?.remove();const head=result.querySelector('.v26Heading');head.querySelector('.v26Subheading')?.remove();const refs=first.querySelector('#v44RefBtn');if(refs)head.append(refs);const hbtn=document.createElement('button');v46Help(hbtn,'Сводка по видам дефектов',v46ScoreHelp);head.append(hbtn);}
 side.querySelectorAll('.v22Overall,.v26Overall').forEach(x=>x.remove());v46MeasurePanel(p,first,flow);side.scrollTop=scroll;return r;
};
$('aboutBtn').textContent='О программе · v47';$('aboutBtn').title='Рабочая версия v47';$('aboutBtn').onclick=e=>{e.stopPropagation();$('helpBody').innerHTML='<h3>Анализ внешнего вида ЛКП · v47</h3><p>Подготовка, анализ и база. Разметка сеткой и отдельными фигурами, связанные и вспомогательные измерения, оценка по видам и обобщённая оценка АД/АЗ. Фотоэталоны с перемещением, масштабом и поворотом.</p>';positionPopup($('helpPanel'),$('aboutBtn'))};
window.APP_DEBUG_V46={summary:v46Summary,measureTarget:()=>v46MeasureTarget,beginMeasure:v46BeginMeasure};renderList();renderSide();
