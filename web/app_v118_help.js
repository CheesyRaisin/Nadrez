/* v116: shared anchor geometry, compact chart layout and scroll preservation. */
function v116AxisTitle(t,keys,labels={}){
 if(t==null)return keys.includes('ad')&&keys.includes('az')?'АД и АЗ, балл':keys.includes('ad')?'АД, балл':'АЗ, балл';
 const name=v13TypeName(t).replace(/\s*\([^()]+\)\s*$/,'');
 if(keys.includes('grid'))return name+' · доля площади по сетке, %';
 if(keys.includes('contour'))return name+' · доля площади по контурам, %';
 if(keys.includes('size')&&keys.includes('grade'))return name+', балл и размер S (баллы)';
 if(keys.includes('size'))return name+' · размер S, балл';
 if(keys.includes('grade'))return name+', балл';
 if(keys.includes('v94Delta'))return 'Цветовое различие ΔE*ab, безразмерное';
 if(keys.includes('v94Prints'))return 'Меление · среднее число отпечатков, шт.';
 return labels[keys[0]]||name;
}
var v116ChartObservers=new Set();
function v116ObserveChart(wrap,paint){let prev=-1;const ro=new ResizeObserver(()=>{if(!wrap.isConnected){ro.disconnect();v116ChartObservers.delete(ro);return}const w=wrap.clientWidth;if(w&&w!==prev){prev=w;paint()}});v116ChartObservers.add(ro);ro.observe(wrap)}
const v116RenderBankBase=renderBank;let v116ScrollRestore=null;
renderBank=function(...args){
 if(moduleName!=='bank')return v116RenderBankBase(...args);
 v116ScrollRestore?.();for(const ro of v116ChartObservers)ro.disconnect();v116ChartObservers.clear();
 const st=v69State(),mode=st.mode,owner=project,root=$('bankDetails'),same=st.v115ScrollMode===mode,top=v69Bottom.scrollTop;
 const positions=same?[...root.querySelectorAll('.v72ChartScroll,.v76CompactScroll,.v79DetailScroll')].map(e=>[e.scrollLeft,e.scrollTop]):[];
 // Reserve the previous scroll extent only while rebuilding/awaiting asynchronous contours.
 // Otherwise clearing the children clamps scrollTop to zero before the new plot exists.
 const oldMin=root.style.minHeight;if(same&&top>0)root.style.minHeight=Math.ceil(root.getBoundingClientRect().height)+'px';
 const result=v116RenderBankBase(...args);if(!same)return result;
 let active=true,mo=null,frame=0,timer=0;const still=()=>owner===project&&moduleName==='bank'&&v69State().mode===mode;
 const restore=()=>{if(!active||!still())return;v69Bottom.scrollTop=top;[...root.querySelectorAll('.v72ChartScroll,.v76CompactScroll,.v79DetailScroll')].forEach((e,i)=>{if(positions[i]){e.scrollLeft=positions[i][0];e.scrollTop=positions[i][1]}})};
 const stop=(final=false)=>{if(!active)return;active=false;mo?.disconnect();cancelAnimationFrame(frame);clearTimeout(timer);root.style.minHeight=oldMin;if(final&&still())v69Bottom.scrollTop=top;v69Bottom.removeEventListener('wheel',interrupt,true);v69Bottom.removeEventListener('pointerdown',interrupt,true);window.removeEventListener('keydown',keyInterrupt,true)};
 const interrupt=()=>stop(false),keyInterrupt=e=>{if(['PageUp','PageDown','Home','End','ArrowUp','ArrowDown',' '].includes(e.key))interrupt()};
 const settled=()=>{if(!active)return;restore();if(!root.querySelector('.v89PendingChart,.v90LocalLoading')){frame=requestAnimationFrame(()=>stop(true))}};
 v116ScrollRestore=interrupt;restore();mo=new MutationObserver(settled);mo.observe(root,{childList:true,subtree:true});frame=requestAnimationFrame(settled);v69Bottom.addEventListener('wheel',interrupt,true);v69Bottom.addEventListener('pointerdown',interrupt,true);window.addEventListener('keydown',keyInterrupt,true);timer=setTimeout(()=>stop(true),30000);return result
};
function v116PlacePopup(panel,anchor,dialog=null,maxWidth=600){if(!panel||!anchor?.isConnected)return;const r=anchor.getBoundingClientRect(),d=dialog?.getBoundingClientRect(),left=Math.max(8,d?d.left+8:8),right=Math.min(innerWidth-8,d?d.right-8:innerWidth-8),top=Math.max(8,d?d.top+8:8),bottom=Math.min(innerHeight-8,d?d.bottom-8:innerHeight-8);const set=(k,v)=>panel.style.setProperty(k,v,'important');set('position','fixed');set('max-width',Math.max(120,Math.min(maxWidth,right-left))+'px');set('max-height',Math.max(100,bottom-top)+'px');set('overflow-y','auto');set('transform','none');panel.style.visibility='hidden';panel.hidden=false;set('left',left+'px');set('top',top+'px');const w=panel.offsetWidth,h=panel.offsetHeight,below=Math.max(0,bottom-r.bottom-6),above=Math.max(0,r.top-6-top);let x=Math.max(left,Math.min(r.left,right-w)),y; if(h<=below||below>=above){set('max-height',Math.max(80,below)+'px');y=r.bottom+6}else{set('max-height',Math.max(80,above)+'px');y=r.top-6-panel.offsetHeight}if(Math.max(above,below)<100){set('max-height',Math.max(80,bottom-top)+'px');if(r.right+6+w<=right){x=r.right+6;y=top}else if(r.left-6-w>=left){x=r.left-6-w;y=top}else y=Math.max(top,Math.min(y,bottom-panel.offsetHeight))}set('left',x+'px');set('top',Math.max(top,Math.min(y,bottom-panel.offsetHeight))+'px');panel.style.visibility='visible';panel._v116Anchor=anchor;}

let v116ModalHelp=null;
function v116CloseHelp(){if(v116ModalHelp){v116ModalHelp._v116Anchor?.setAttribute('aria-expanded','false');v116ModalHelp.remove();v116ModalHelp=null}const p=$('helpPanel');if(p&&!p.hidden){p._v116Anchor?.setAttribute('aria-expanded','false');p.hidden=true}}
function v116BindHelp(btn,title,body){btn.type='button';btn.classList.add('help','v46Help');btn.title=title;btn.textContent='?';btn.setAttribute('aria-label','Справка: '+title);btn.setAttribute('aria-expanded','false');btn.onclick=e=>{e.stopPropagation();const d=btn.closest('dialog[open]'),p=$('helpPanel');if((v116ModalHelp?._v116Anchor===btn&&v116ModalHelp.isConnected)||(!p.hidden&&p._v116Anchor===btn)){v116CloseHelp();return}v116CloseHelp();const content=typeof body==='function'?body():body;if(d){const panel=v69El('div','v116HelpPanel');panel.append(v69El('h3','',title));const close=v69Button('×',v116CloseHelp,'Закрыть справку');close.classList.add('v115CloseWindow');panel.append(close);const inner=v69El('div');inner.innerHTML=content;panel.append(inner);d.append(panel);v116ModalHelp=panel;d.addEventListener('close',()=>{if(v116ModalHelp===panel)v116CloseHelp()},{once:true});v116PlacePopup(panel,btn,d,480)}else{p.dataset.owner='v116:'+title;$('helpBody').innerHTML='<h3>'+h(title)+'</h3>'+content;v116PlacePopup(p,btn)}btn.setAttribute('aria-expanded','true')}}
const v116PopupBase=positionPopup;positionPopup=function(panel,anchor){if(panel?.id==='helpPanel')return v116PlacePopup(panel,anchor);return v116PopupBase(panel,anchor)};
v110Place=function(el,btn){el.style.zIndex='370';v116PlacePopup(el,btn,null,330)};
v46Help=function(btn,title,body){if(title==='Гистограмма цвета')title='Распределение цветовых координат';if(title==='Измерения дефектов')title='Связанные измерения';v116BindHelp(btn,title,()=>moduleName==='analysis'&&v110HelpText[title]?v110HelpText[title]():body)};
const v116BuilderHelp=$('treeBuilder').querySelector('.helpDot');if(v116BuilderHelp){const original=v116BuilderHelp.onclick;v116BindHelp(v116BuilderHelp,'Матрица испытаний',()=>{original({stopPropagation(){}});const panel=$('treeBuilder').querySelector('.v71BuilderHelp');if(!panel)return '<p>Введите структуру и проверьте предпросмотр.</p>';const html=panel.querySelector('.mh')?.outerHTML||'';panel.remove();return html+'<p>Перетаскивайте разделитель между областями и правый нижний угол окна. Клик за пределами окна закрывает его без создания структуры.</p>'})}
document.addEventListener('pointerdown',e=>{const p=v116ModalHelp?.isConnected?v116ModalHelp:null;if(p&&!p.contains(e.target)&&!p._v116Anchor?.contains(e.target))v116CloseHelp()},true);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&(v116ModalHelp?.isConnected||!$('helpPanel').hidden)){v116CloseHelp();e.preventDefault();e.stopImmediatePropagation()}},true);
function v116RefreshHelp(){const p=v116ModalHelp?.isConnected?v116ModalHelp:!$('helpPanel').hidden?$('helpPanel'):null;if(p?._v116Anchor?.isConnected)v116PlacePopup(p,p._v116Anchor,p.closest('dialog[open]'),p.id==='helpPanel'?600:480);else if(p)v116CloseHelp()}
window.addEventListener('resize',v116RefreshHelp);document.addEventListener('scroll',e=>{const p=v116ModalHelp?.isConnected?v116ModalHelp:!$('helpPanel').hidden?$('helpPanel'):null;if(p&&!p.contains(e.target))v116RefreshHelp()},true);
