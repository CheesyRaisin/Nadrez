'use strict';
/* v43: contextual macro menus, verified help, correction controls and exemplar. */

// Help strings are assigned, not text-replaced: old revisions left divergent
// explanations in different entry points.
prepHelpV06.photos=`<h3>Фотографии и образцы</h3><div class="prepHelpRows">
<b>ЛКМ</b><span>Открыть фотографию и выделить её</span>
<b>Ctrl + ЛКМ</b><span>Выбрать отдельные фотографии</span>
<b>Shift + ЛКМ</b><span>Выбрать диапазон фотографий</span>
<b>Ctrl + Shift + ЛКМ</b><span>Добавить ещё один диапазон</span>
<b>Перетаскивание</b><span>Переместить фотографии в существующий образец или изменить порядок снимков. Новый образец создаётся кнопкой «Создать образец».</span>
<b>⋯ / ПКМ</b><span>Открыть действия с фотографией или выбранными снимками</span>
</div>`;
prepHelpV06.macroselect=`<h3>Макрофотографии</h3><div class="prepHelpRows">
<b>Названия файлов</b><span>При включении показывается обозначение фотографии, а если оно не задано - исходное имя файла. Без галочки - «Макро 1», «Макро 2» и далее.</span>
<b>⋯ / ПКМ</b><span>Открыть одинаковое меню действий с выбранной макрофотографией</span>
<b>Цвет</b><span>Выбрать цвет отметки, связывающей макроснимок с обзорной фотографией</span>
<b>Назначить обзорной</b><span>Изменить вид макрофотографии на обзорную, если требуется</span>
</div>`;
prepHelpV06.macromarks=prepHelpV06.macromarks.replaceAll('Цвет привязки макро','Цвет');

// Example: two densely perforated plates, holes actually showing the same pale
// background as the scene, without coloured outlines. The red mask is clipped
// to the orange work area; holes beyond it remain unchanged.
function v43PerforationDiagram(){
 const scene='#d4eaf3',plate='#ad9f83',frame='#282d2f',mask='#dc858a';
 const xLeft=16,xRight=376,y=43, width=325,height=250,workY=70,workH=185,workInset=31;
 const holes=[];for(let row=0;row<6;row++)for(let col=0;col<10;col++){
  let cx=23+col*32.3+(row%2)*15,cy=75+row*36;
  holes.push([cx,cy]);
 }
 function sample(x,after){
  const holeSvg=holes.map(([cx,cy])=>`<circle cx="${(x+cx).toFixed(1)}" cy="${cy}" r="14.6" fill="${scene}"/>`).join('');
  const recolour=after?`<g clip-path="url(#v43WorkClip)">${holes.map(([cx,cy])=>`<circle cx="${(x+cx).toFixed(1)}" cy="${cy}" r="14.6" fill="${mask}"/>`).join('')}</g>`:'';
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="4" fill="${frame}"/><rect x="${x+8}" y="${y+7}" width="${width-16}" height="${height-14}" rx="2" fill="${plate}"/>${holeSvg}${recolour}<rect x="${x+workInset}" y="${workY}" width="${width-workInset*2}" height="${workH}" fill="none" stroke="#dd851a" stroke-width="3" stroke-dasharray="8 6"/>`;
 }
 return `<svg class="v43PerforatedDiagram" viewBox="0 0 720 322" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="До и после исключения участков из расчётов: сквозные отверстия показаны в обеих перфорированных пластинах">
 <defs><clipPath id="v43WorkClip"><rect x="${xRight+workInset}" y="${workY}" width="${width-workInset*2}" height="${workH}"/></clipPath></defs>
 <rect x="0" y="0" width="720" height="322" rx="6" fill="${scene}"/>
 <text x="179" y="29" text-anchor="middle" font-size="20" font-weight="600" fill="#36556a">До</text>
 <text x="539" y="29" text-anchor="middle" font-size="20" font-weight="600" fill="#36556a">После</text>
 ${sample(xLeft,false)}${sample(xRight,true)}
 </svg>`;
}
prepHelpV06.brightness=`<h3>Исключение участков из рабочей области</h3>
<div class="v37HelpContent">${v43PerforationDiagram()}
<p>Участки, выбранные по яркости или вручную <b>внутри рабочей области</b>, исключаются из расчётов. Оранжевый пунктир обозначает рабочую область.</p>
<div class="v37HelpKeys">
<div class="v37HelpKey"><span>Заливка</span><p>Предпросмотр исключения по яркости; «Применить» или Enter подтверждает маску</p></div>
<div class="v37HelpKey"><span>Полигон</span><p>Ручное исключение: построить, переместить, уточнить вершины или добавить точку на ребре</p></div>
<div class="v37HelpKey"><span>ПКМ</span><p>Удалить полигон, если курсор над ним; вне полигона открыть контекстное меню</p></div>
<div class="v37HelpKey"><span>Удалить заливку</span><p>Убрать подтверждённую маску яркостного отбора</p></div>
</div></div>`;

// Photo menus: do not offer an action that sets the type the photo already has.
function v43FilterPhotoMenu(rows,photos){
 const actual=(photos||[]).filter(Boolean);const sameType=actual.length&&actual.every(q=>q.type===actual[0].type)?actual[0].type:null;
 return (rows||[]).filter(row=>{
  if(!Array.isArray(row))return true;
  const title=String(row[0]||'');
  if(sameType==='macro'&&/^Назначить (?:макро|макрофотографией)(?:\b|\s|$)/i.test(title))return false;
  if(sameType==='overview'&&/^Назначить (?:обзор|обзорной)(?:\b|\s|$)/i.test(title))return false;
  return true;
 }).map(row=>{
  if(!Array.isArray(row))return row;
  const text=String(row[0]||'')
   .replace(/^Цвет привязки макро/i,'Цвет')
   .replace(/^Цвет отметок/i,'Цвет')
   .replace(/^Назначить обзор(?=\s|$)/i,'Назначить обзорной')
   .replace(/^Назначить макро(?=\s|$)/i,'Назначить макрофотографией');
  return [text,...row.slice(1)];
 });
}
const v43OrigPhotoContextItems=photoContextItems;
photoContextItems=function(p,ids=[p?.id],at=null){return v43FilterPhotoMenu(v43OrigPhotoContextItems(p,ids,at),(ids||[]).map(photoById));};
const v43OrigProcessContext=processPhotoContextItemsV10;
processPhotoContextItemsV10=function(p,ids,x,y){return v43FilterPhotoMenu(v43OrigProcessContext(p,ids,x,y),ids.map(photoById));};

// The bulk photo menu used in Grouping has its own implementation.
// Apply the same one-direction type rule there as in per-photo menus.
v30PhotoMenu=function(ids,x,y){
 const items=[['Добавить в образец ▸',()=>v30AddToSampleMenu(ids,x,y)],
  ...(ids.some(id=>photoById(id)?.sampleId)?[['Убрать из образца',()=>assignBatch(ids,null)]]:[]),
  null,['Назначить обзорной',()=>v29ChangePhotoKind(ids,'overview')],
  ['Назначить макрофотографией',()=>v29ChangePhotoKind(ids,'macro')]];
 contextMenu(x,y,v43FilterPhotoMenu(items,ids.map(photoById)));
};

// An explicit ellipsis duplicates the right-click menu for every macro tile.
function v43ShowDeskPhotoMenu(p,ids,x,y){
 if(!p)return;
 const photos=[...new Set(ids||[p.id])].map(photoById).filter(Boolean);
 if(!deskColorSelection.has(p.id)){deskColorSelection.clear();deskColorSelection.add(p.id);deskMacroId=p.id;refreshDeskColorSelection()}
 let actions=[];
 if(photos.length>=2&&photos.every(q=>q.type==='macro'&&q.sampleId===deskSampleId))actions.push(['Объединить в группу',()=>v16MakeGroup(photos.map(q=>q.id))]);
 if(photos.some(q=>q.macroGroupId))actions.push(['Извлечь из группы',()=>v19Ungroup(photos.map(q=>q.id))]);
 actions.push(['Цвет',()=>openPhotoColorEditor(photos.map(q=>q.id),x,y)]);
 if(photos.length&&photos.every(q=>q.type==='macro'))actions.push(['Назначить обзорной',()=>safeChangeKindV05(photos.map(q=>q.id),'overview')]);
 else if(photos.length&&photos.every(q=>q.type==='overview'))actions.push(['Назначить макрофотографией',()=>safeChangeKindV05(photos.map(q=>q.id),'macro')]);
 contextMenu(x,y,actions);
}
const v43KebabSvg='<svg viewBox="0 0 18 18" aria-hidden="true" focusable="false"><circle cx="4" cy="9" r="1.6"/><circle cx="9" cy="9" r="1.6"/><circle cx="14" cy="9" r="1.6"/></svg>';
function v43TreeKebab(){
 for(const btn of document.querySelectorAll('#v14ListActions, #photoList .v10SampleMore, #photoList .v10ProcessMore, #photoList .v37More')){
  if(btn.dataset.v43Glyph)return;btn.dataset.v43Glyph='1';btn.innerHTML=v43KebabSvg;btn.classList.add('v43Kebab');
 }
}
function v43DeskPolish(){
 if(moduleName!=='prep'||prepSubmode!=='macrodesk')return;
 const root=document.getElementById('macroDesk');if(!root)return;
 root.querySelectorAll('.deskMacros .deskPartTitle>span, .deskCenter .deskPartTitle>span').forEach((el,i)=>{el.textContent=i===0?'Макрофотографии':'Обзорные фотографии'});
 root.querySelectorAll('.deskMacroTile[data-desk-macro]').forEach(tile=>{
  if(tile.querySelector('.v43MacroMore'))return;
  const btn=document.createElement('button');btn.type='button';btn.className='v43MacroMore v43Kebab';btn.title='Действия с макрофотографией';btn.setAttribute('aria-label',btn.title);btn.innerHTML=v43KebabSvg;
  btn.onclick=e=>{e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();const p=photoById(tile.dataset.deskMacro);if(!p)return;
   const r=btn.getBoundingClientRect();const ids=deskColorSelection.has(p.id)?[...deskColorSelection]:[p.id];v43ShowDeskPhotoMenu(p,ids,r.left,r.bottom)};
  tile.append(btn);
 });
}
// The general menu at the top of the photo tree gets the same baseline-correct icon.
function v43PhotoTreePolish(){
 v43TreeKebab();
 if(moduleName==='analysis'){
  document.querySelectorAll('#photoList .v19SampleCount,#photoList .v19LaneTitle small,#photoList .v19SampleHeader .muted').forEach(el=>el.remove());
  const total=document.getElementById('photoCount');if(total)total.textContent='';
 }
}
function v43PrepHeaderCorrection(){
 const header=document.querySelector('.panel.side .panelHead');if(!header)return;
 const btn=document.querySelector('#sideContents #v42CorrectionOpen');
 header.querySelector('#v42CorrectionOpen')?.remove();
 if(btn){header.append(btn);btn.classList.add('v43CorrectionHeader');}
 const input=document.getElementById('v42PhotoCaption');if(input){input.removeAttribute('placeholder');input.removeAttribute('title');}
}

const v43PrevRenderMacroDesk=renderMacroDesk;
renderMacroDesk=function(...args){const r=v43PrevRenderMacroDesk(...args);v43DeskPolish();return r};
const v43PrevRenderList=renderList;
renderList=function(...args){const r=v43PrevRenderList(...args);v43PhotoTreePolish();return r};
const v43PrevRenderSide=renderSide;
renderSide=function(...args){const r=v43PrevRenderSide(...args);v43PrepHeaderCorrection();return r};
const v43PrevSetMode=setMode;
setMode=function(...args){const r=v43PrevSetMode(...args);v43PhotoTreePolish();v43PrepHeaderCorrection();return r};

const v43About=document.getElementById('aboutBtn');if(v43About){v43About.textContent='О программе · v43';v43About.title='Рабочая версия v43';v43About.onclick=e=>{e.stopPropagation();document.getElementById('helpBody').innerHTML='<h3>Анализ внешнего вида ЛКП · v43</h3><p>Подсказки, цвет и действия макроснимков, управление коррекцией, справка по исключению участков.</p>';positionPopup(document.getElementById('helpPanel'),v43About)};}
document.title='Анализ внешнего вида ЛКП · v43';
window.APP_DEBUG_V43={version:'v43',help:()=>prepHelpV06.macroselect,photoHelp:()=>prepHelpV06.photos,diagram:v43PerforationDiagram,menu:v43FilterPhotoMenu};
renderList();renderSide();
