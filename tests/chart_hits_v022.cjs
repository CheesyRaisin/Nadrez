const fs=require('fs'),vm=require('vm'),assert=require('assert'),cv=require('@napi-rs/canvas');
const dir=require('path').join(__dirname,'../web');
const src=fs.readFileSync(dir+'/runtime.crosscut.js','utf8');
const slice=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i,a);return src.slice(i,j)};
class Node{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.style={};this.events={};this.namespaceURI='svg'}append(c){this.children.push(c)}setAttribute(k,v){this.attrs[k]=String(v)}addEventListener(k,f){this.events[k]=f}}
const env={document:{createElement:()=>cv.createCanvas(1,1),createElementNS:(_,tag)=>new Node(tag)},E:tag=>new Node(tag),dec:v=>String(v),unique:a=>[...new Set(a)],isScoreAxis126:()=>true,chartSecond123:()=>false,chartColor123:()=>'123456'};
vm.createContext(env);
vm.runInContext(slice('function ccPreviewAxisLayout(','function excelChartPreview(')+slice('function graphPreview120(','function openExport()'),env);
const bs=[{name:'A01',color:'123456',samples:[{id:'a'}]},{name:'A02',color:'345678',samples:[{id:'b'}]},{name:'A03',color:'345678',samples:[{id:'c'}]}];
const series=[{label:'Балл',unit:'балл',data:[{lo:1,hi:1,rows:[{v:1}]},{lo:2,hi:2,rows:[{v:2}]},{lo:null,hi:null,rows:[]}],segments:[[0,1]]}];
for(const mode of ['bar','line']){
 const hits=[],model={name:'Контроль',bs,mode,series,scales:[{unit:'балл',min:0,max:5}],g:{values:true,legend:false,chartFont:10}};
 const svg=env.graphPreview120(model,19,10,b=>hits.push(b.samples[0].id)).children[0];
 const targets=svg.children.filter(c=>c.attrs.class?.split(' ').includes('cc-chart-hit'));assert.equal(targets.length,2);assert(targets.every(t=>t.tag==='g'&&t.children.some(c=>c.tag==='circle')&&!t.children.some(c=>c.attrs.fill==='transparent')));
 targets[0].events.click();targets[1].events.keydown({key:'Enter',preventDefault(){}});assert.deepEqual(hits,['a','b']);
 assert.equal(env.graphPreview120(model).children[0].children.filter(c=>c.attrs.class?.split(' ').includes('cc-chart-hit')).length,0);
}
console.log('PASS production bar/line SVG generated figure groups map to correct sample IDs, missing results excluded; click and keyboard callbacks; no hits in export. Simulated DOM, not browser.');
