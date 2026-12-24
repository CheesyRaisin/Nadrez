'use strict';
/* v45: macro groups and reference overlay interaction. */
const v45Desk=renderMacroDesk;
renderMacroDesk=function(...args){const r=v45Desk(...args);if(moduleName!=='prep'||prepSubmode!=='macrodesk')return r;
 const list=$('macroDesk')?.querySelector('.deskMacroList');if(!list)return r;
 refreshDeskColorSelection();if(list.querySelector('.v16MacroGroup')){const zone=document.createElement('div');zone.className='v45FreeMacro';zone.textContent='Вне группы';zone.title='Перетащите сюда выбранные макрофотографии, чтобы извлечь их из группы';list.append(zone)}return r};
// Keep bulk extraction available in Processing and the photo tree as well.
function v45ExtractMenu(items,p,ids){if(!ids.some(id=>photoById(id)?.macroGroupId))return items;return [['Извлечь из группы',()=>v19Ungroup(ids)],...items.filter(row=>!row||!/^Извлечь из группы/.test(row[0]))]}
const v45PhotoMenu=photoContextItems;photoContextItems=function(p,ids=[p.id],at=null){return v45ExtractMenu(v45PhotoMenu(p,ids,at),p,ids)};
const v45ProcessMenu=processPhotoContextItemsV10;processPhotoContextItemsV10=function(p,ids,x,y){return v45ExtractMenu(v45ProcessMenu(p,ids,x,y),p,ids)};
// Explain new desk operations in its contextual help.
prepHelpV06.macroselect=prepHelpV06.macroselect.replace('</div>','<b>Группы</b><span>Выберите несколько макроснимков (Ctrl или Shift), объедините через ⋯ / ПКМ либо перетащите на другой макроснимок. Перетаскивание на группу добавляет снимки; «Вне группы» извлекает выбранные. Цвет новой группы или извлечённых снимков назначается автоматически.</span></div>');
window.APP_DEBUG_V45={version:'v45',group:v18NewGroup,ungroup:v19Ungroup,put:v19PutIntoGroup,overlay:()=>v45ReferencePositions.get(current)};
renderList();renderSide();
