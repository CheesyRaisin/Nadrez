'use strict';
/* CrossCut contextual help contracts.
   Run: node tests/help_contract_v024.cjs
   Uses a minimal DOM simulation; not a substitute for Chromium/Windows T29. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const src=read('web/crosscut_help_audit.js');
const manifest=read('BUILD_SOURCES.txt'),runtime=read('web/runtime.crosscut.js');
const prep=read('web/v119_prep.js'),crosscut=read('web/crosscut.js'),css=read('web/crosscut.css');
assert.match(manifest,/crosscut_export_data\.js\ncrosscut_help_audit\.js\n/);
assert.equal(runtime.split(src).length-1,1,'active help source must be in runtime once');
assert(!prep.includes("header.append(v108Question('v108Preparation'"),'no second side help');
assert.match(prep,/header\.querySelectorAll\('\[data-prep-help="v108Preparation"\]'\)/);
assert.match(crosscut,/ctx\.fillText\(String\(ccCutNumber\(cut\)\),x,y\+1\.5\/mapping\.scale\)/);
assert(css.includes('button.help svg.cc-help-glyph'),'shared help glyph CSS');
assert(css.includes('#sideContents .cc-method-head>button.help'),'method alignment');
assert(css.includes('.v116HelpPanel .prepHelpRows>span'),'both popup variants styled');
assert(css.includes('text-align:left!important;text-align-last:auto!important'),'left-aligned help descriptions');
class Element {
 constructor(tag='button'){
  this.tag=tag;this.title='';this.dataset={};this.attrs={};this.children=[];this.removed=false;
  this.classList={add(){}};
 }
 querySelector(q){
  if(q===':scope > svg.cc-help-glyph')return this.children.find(x=>x.tag==='svg'&&x.attrs.class==='cc-help-glyph')||null;
  if(q==='button.help')return this._primary||null;
  return null;
 }
 querySelectorAll(q){return q==='[data-prep-help="v108Preparation"]'?this._duplicates||[]:[]}
 replaceChildren(...children){this.children=children;this.textContent=''}
 append(...children){this.children.push(...children)}
 removeAttribute(k){delete this.attrs[k]}
 setAttribute(k,v){this.attrs[k]=v}
 remove(){this.removed=true}
 closest(){return null}
}
const side=new Element('div'),permanent=new Element(),duplicate=new Element();
side._primary=permanent;side._duplicates=[duplicate];
const top=new Element(),left=new Element(),canvas=new Element(),selected=new Element(),bank=new Element(),crop=new Element(),method=new Element();
crop.dataset.prepHelp='photo';
const nodes={
 '#workspace .panel.side .panelHead .heading':side,
 '#prepModeBar button[data-prep-help="v108Modes"],#prepModeBar button[data-cc-help="module"]':top,
 '#workspace .panel.left .panelHead button.help':left,
 '#imagePanel .centerHead button.help':canvas,
 '#workspace .v37Selection button.help':selected,
 '#bankView .panel.bankTree .panelHead button.help':bank,
 '#sideContents .cc-method-head>.help':method
};
const document={
 querySelector:q=>nodes[q]||null,
 querySelectorAll:q=>q==='[data-prep-help]'?[crop]:[],
 createElementNS:(_ns,tag)=>new Element(tag)
};
let bindCount=0;
const bind=(el,title,body)=>{bindCount++;el.title=title;el._body=body;el.textContent='?';el.onclick=()=>body()};
const identity=v=>String(v),noop=()=>{};
const sandbox={document,h:identity,v117BaseBindHelp:bind,v116BindHelp:bind,moduleName:'prep',
 renderSide:noop,renderList:noop,renderTools:noop,renderArrangement:noop,renderBank:noop,renderMacroDesk:noop,window:{}};
vm.createContext(sandbox);
vm.runInContext(src,sandbox,{filename:'crosscut_help_audit.js'});
const api=sandbox.window.APP_DEBUG_CC_HELP;
assert(duplicate.removed,'second preparation button was not removed');
assert.equal(permanent.dataset.ccHelp,'preparation');
assert.equal(left.dataset.ccHelp,'library');
assert.equal(canvas.dataset.ccHelp,'canvasPrep');
assert.equal(crop.dataset.ccHelp,'crop');
assert.equal(top.dataset.ccHelp,'module');
assert.equal(bank.dataset.ccHelp,'bankTree');
assert(permanent.children.some(x=>x.tag==='svg'),'visible question glyph missing');
assert(!permanent._body().includes('<h3>'),'heading must not duplicate popup title');
const count=bindCount;api.refresh();assert.equal(bindCount,count,'repeated render must not duplicate listeners');
// A prior renderer may overwrite onclick on a retained button after we bind it.
left.onclick=()=>'<p>Устаревшая справка.</p>';
api.refresh();
assert(left._body().includes('Фотографии / Образцы'),'canonical library content must be restored');
assert.equal(left.onclick,left._ccHelpHandler,'canonical handler must be restored');
assert.equal(bindCount,count+1,'rebind only the overridden owner');
sandbox.moduleName='analysis';api.refresh();
assert.equal(left.dataset.ccHelp,'photosAnalysis');
assert.equal(canvas.dataset.ccHelp,'canvasAnalysis');
assert.equal(method.dataset.ccHelp,'method');
sandbox.moduleName='bank';api.refresh();
assert.equal(bank.dataset.ccHelp,'bankTree');
const allKeys=api.keys();
assert(allKeys.length>=31,'missing scope-specific help cards');
for(const key of allKeys){
 const content=vm.runInContext('ccHelpCatalog['+JSON.stringify(key)+']()',sandbox);
 assert(content.length>=70,key+' has an empty help');
 assert(!content.includes('<h3>'),key+' adds a duplicate heading');
 assert(!/защитных свойств|декоративных свойств|изменения цвета|меление|АО20|АЗ и АД|макрофотографии/i.test(content),key+' inherited appearance instructions');
}
for(const key of ['viewer','comparison','preview','exportScope','exportArchive','labels','exportPhotos','gallery'])assert(!vm.runInContext('ccHelpCatalog['+JSON.stringify(key)+']()',sandbox).includes('Рекомендации'),key+' unnecessary recommendations');
for(const key of ['preparation','method','area','bankTree','exportDocument'])assert(vm.runInContext('ccHelpCatalog['+JSON.stringify(key)+']()',sandbox).includes('<h4 class="v62MethodTitle">Рекомендации</h4>'),key+' missing recommendations');
assert(vm.runInContext('ccHelpCatalog.area()',sandbox).includes('Двойной щелчок по последней'),'polygon completion gesture');
assert(vm.runInContext('ccHelpCatalog.roi()',sandbox).includes('Границы снимка - рабочая область'),'actual ROI checkbox label');
assert(!vm.runInContext('ccHelpCatalog.results()',sandbox).includes('Репрезентативный снимок'),'general help must not duplicate local help');
assert(vm.runInContext('ccHelpCatalog.representatives()',sandbox).includes('Автоматический выбор') || vm.runInContext('ccHelpCatalog.representatives()',sandbox).includes('автоматический выбор'));
assert(vm.runInContext('ccHelpCatalog.studySummary()',sandbox).includes('0 означает назначенный балл'));
assert(vm.runInContext('ccHelpCatalog.grouping()',sandbox).includes('Рекомендации'));
assert(read('web/crosscut_bank.js').includes("v116BindHelp(repHelp,'Репрезентативные снимки'"));
assert(read('web/crosscut_bank.js').includes("v116BindHelp(summaryHelp,'Итоги исследования'"));
assert(vm.runInContext('ccHelpCatalog.exportTables()',sandbox).includes('Результат испытания в таблице измерений'));
const required=['Состав выгрузки','Состав результатов','Оформление фотографий','Снимки надрезов','Разметка защитных свойств','Архив изображений','Документ','Выборка результатов','Матрица испытаний','Управление фотографиями'];
for(const name of required)assert(vm.runInContext('!!ccHelpCatalog[ccHelpTitleMap['+JSON.stringify(name)+']]',sandbox),'missing '+name);
console.log('PASS CrossCut help: single owner, 31 cards, method, preparation, bank, export, icon, no legacy topics (simulated DOM)');
