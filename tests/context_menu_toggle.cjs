/* Active runtime: opener toggles, other opener replaces, RMB and outside click remain distinct. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../web/runtime.crosscut.js'),'utf8');
const range=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)+1));
const menu={hidden:true,style:{},offsetWidth:100,offsetHeight:100,items:[],set innerHTML(x){this.items=[]},append(x){this.items.push(x)}};
const help={hidden:true},make=()=>({contains:x=>x===a}),a={},b={},anchorA=make(),anchorB={contains:x=>x===b};
const ctx={$:id=>id==='appContext'?menu:help,document:{createElement:()=>({}),addEventListener:(name,fn)=>ctx[name]=fn},innerWidth:1000,innerHeight:800,moduleName:'prep',v41OpenExport:()=>{},ccRelabel:()=>{}};
vm.createContext(ctx);
vm.runInContext(range('let contextMenuAnchor=null;', '\nfunction closeModal'),ctx);
vm.runInContext(range("document.addEventListener('pointerdown',e=>{if(!$('helpPanel')","\nwindow.addEventListener('scroll'"),ctx);
vm.runInContext(range('const v41PrevContextMenu=contextMenu;', '\n'),ctx); // declaration only
const v41=src.match(/contextMenu=function\(x,y,items,anchor=null\)\{return v41PrevContextMenu[^\n]+/)[0];vm.runInContext(v41,ctx);
vm.runInContext(range('const v42BeforeContext=contextMenu;', 'const v42OldRenderList'),ctx);
vm.runInContext(range('const ccPreviousContextMenu=contextMenu;', 'function ccDeletePhotos'),ctx);
let called=0;const items=[['Action',()=>called++]];
const hit=x=>({button:0,target:Object.assign(x,{closest:()=>null})});
ctx.contextMenu(5,5,items,anchorA);assert(!menu.hidden);
ctx.pointerdown(hit(a));assert(!menu.hidden);ctx.contextMenu(5,5,items,anchorA);assert(menu.hidden);
ctx.contextMenu(5,5,items,anchorA);ctx.pointerdown(hit(b));assert(menu.hidden);
ctx.contextMenu(5,5,items,anchorB);assert(!menu.hidden);menu.items[0].onclick();assert(menu.hidden&&called===1);
ctx.contextMenu(5,5,items,anchorA);ctx.contextMenu(5,5,items);assert(!menu.hidden);ctx.pointerdown(hit(a));assert(menu.hidden);
ctx.moduleName='analysis';ctx.contextMenu(5,5,[['Экспорт фотографии',()=>{}],...items],anchorA);assert.equal(menu.items.length,1);ctx.contextMenu(5,5,items,anchorA);assert(menu.hidden);
console.log('PASS context-menu opener, outside click, action, RMB, analysis filter');
