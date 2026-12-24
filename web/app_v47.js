
/* v47: type colours, compact multi-type labels and explicit custom codes. */
function v47TypeAbbr(type){const builtin={corrosion:'К',blister:'П',crack:'Т',peeling:'С',weathering:'В',gloss:'Б',color:'Ц',chalking:'М',dirt:'Г'};const item=(project.settings?.defectTypes||[]).find(x=>x.id===type);return builtin[type]||item?.abbr?.trim()||((item?.name||v13TypeName(type)).trim().split(/\s+/).map(x=>x[0]).join('').slice(0,4).toUpperCase());}
function v47LabelText(d,text){let base=d.v28Name?.trim()||text;const custom=(project.settings?.defectTypes||[]).find(x=>x.id===d.type);if(custom){const abbr=v47TypeAbbr(d.type);base+= ' ('+abbr+')';}const extra=v28Types(d).slice(1).map(v47TypeAbbr);return [base,...extra].join(' + ');}
function v47EditType(p,item=null,initial=null){
 const modal=$('modal'),body=$('modalBody');modal.hidden=false;$('modalTitle').textContent=item?'Вид дефекта':'Новый вид дефекта';$('modalConfirm').textContent='Сохранить';
 body.innerHTML='<div class="v48TypeFields"><label for="modalText">Название дефекта</label><label for="v47TypeAbbr">Сокращение</label><input id="modalText" type="text" autocomplete="off" required><input id="v47TypeAbbr" type="text" maxlength="12" autocomplete="off" required></div>';
 const nameInput=$('modalText'),abbrInput=$('v47TypeAbbr');nameInput.value=initial?.name??item?.name??'';abbrInput.value=initial?.abbr??(item?v47TypeAbbr(item.id):'');
 // Capture the element, not a separately cached input value: the shared modal
 // removes the fields immediately before calling the confirmation callback.
 modalOnDone=value=>{const name=(value||'').trim(),abbr=abbrInput.value.trim();if(!name||!abbr){toast(!name?'Введите название дефекта':'Введите сокращённое обозначение');v47EditType(p,item,{name,abbr});return;}
  pushStructure();project.settings.defectTypes||=[];const id=item?.id||uid('dtype');if(item){const target=project.settings.defectTypes.find(x=>x.id===id);if(target){target.name=name;target.abbr=abbr;}}else project.settings.defectTypes.push({id,name,abbr});
  const def=defs.find(x=>x[0]===id);if(def)def[1]=name;else defs.push([id,name]);v11DefectType=id;p.normType=id;v19GridType=id;renderSide();renderCanvas();};
 abbrInput.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('modalConfirm').click()}};nameInput.focus();nameInput.select();
}
const v47Side=renderSide;renderSide=function(...a){const r=v47Side(...a);if(moduleName==='analysis'){const detail=document.querySelector('.v26Selected details.v26Detail');if(detail&&!detail.querySelector(':scope > summary')){const section=document.createElement('div');section.className=detail.className;while(detail.firstChild)section.append(detail.firstChild);detail.replaceWith(section);}const chooser=document.querySelector('.v26TypeChooser');if(chooser&&!chooser.querySelector('.v47DefectColor')){const b=document.createElement('button');b.type='button';b.className='v47DefectColor';b.title='Изменить цвет выбранного вида дефекта';b.setAttribute('aria-label','Цвет дефекта');b.style.background=v13DefColor(v11DefectType);b.onclick=()=>v15DefectPalette(v11DefectType,b);chooser.append(b);}}return r;};
window.APP_DEBUG_V47={abbr:v47TypeAbbr,label:v47LabelText};renderSide();
