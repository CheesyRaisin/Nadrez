/* Isolated execution of actual production data/geometry functions. No browser claims.
   npm install @napi-rs/canvas jszip (or set NODE_PATH to existing installation). */
const fs=require('fs'),path=require('path'),assert=require('assert'),vm=require('vm');
const cv=require('@napi-rs/canvas'),JSZip=require('jszip');
const root=path.resolve(__dirname,'..'),w=n=>fs.readFileSync(path.join(root,'web',n),'utf8');
const source=w('crosscut.js'),bank=w('crosscut_bank.js'),ex=w('crosscut_export_data.js'),base=w('v116_bankbase.js');
const slice=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b));
class SvgNode {constructor(tag){this.tag=tag;this.attrs={};this.children=[];}setAttribute(k,v){this.attrs[k]=String(v)}append(child){this.children.push(child);}}
const loadImg=async data=>{const im=await cv.loadImage(data);if(!im.naturalWidth)Object.defineProperty(im,'naturalWidth',{value:im.width});if(!im.naturalHeight)Object.defineProperty(im,'naturalHeight',{value:im.height});return im};
const env={console,document:{createElement:()=>cv.createCanvas(1,1),createElementNS:(_,tag)=>new SvgNode(tag)},loadImg,safePhotoColor:()=> '#345678',v107Glyphs:{},$:()=>null,
 v15Fingerprint:s=>String(s?.length||0)+':'+(s||'').slice(0,64)+':'+(s||'').slice(-64),project:null};
vm.createContext(env);
vm.runInContext(slice(source,'Object.assign(v107Glyphs','function ccScheduleArea')+slice(source,'function ccAreaStatus','function ccHistogramPanel')+
 slice(bank,'function ccCuts','function ccStoreSetting')+slice(bank,'function ccSeries(sample)','function ccSeriesBlock')+
 ex.slice(ex.indexOf('function ccAreaValue'))+slice(w('v128_export.js'),'async function raster','function editLocalPhoto')+
 slice(base,'function v69Data','function v69State')+slice(base,'function v69Name','function v69Selected')+
 slice(base,'function v69PhotoName','function v69PhotoName')+'\nfunction v69PhotoName(p){return p.label||p.name||"Фотография"}',env);
async function read(name){
 const zip=await JSZip.loadAsync(fs.readFileSync(path.join(root,'Engineering/v017/inputs',name)));
 const data=JSON.parse(await zip.file('project.json').async('string'));
 for(const p of data.photos){const f=p.archivePath;if(f){let ext=f.split('.').pop();if(ext==='jpg')ext='jpeg';p.data='data:image/'+ext+';base64,'+await zip.file(f).async('base64');delete p.archivePath}}
 return data;
}
(async()=>{
 for(const file of ['CC015_Test_Session.ccproj','CC015_Test_Results.ccbank']){
  env.project=await read(file);
  assert.equal(env.project.photos.length,61);assert.equal(env.project.samples.length,12);
  let n=0,placements=0;
  for(const p of env.project.photos){
   if(p.ccPlacement){const o=env.project.photos.find(x=>x.id===p.ccPlacement.overviewId);assert(o);assert.equal(vm.runInContext('ccRaster(project.photos.find(p=>p.id==='+JSON.stringify(o.id)+'))',env),p.ccPlacement.raster);placements++;}
   if(!p.crosscut?.area)continue;
   const im=await cv.loadImage(p.data);Object.defineProperty(im,'complete',{value:true});if(!im.naturalWidth)Object.defineProperty(im,'naturalWidth',{value:p.w});
   const result=env.ccEvaluate(p,im);assert(result,p.label);
   assert.equal(result.numerator,p.crosscut.area.numerator,p.label+' numerator');assert.equal(result.denominator,p.crosscut.area.denominator,p.label+' denominator');
   const opaque=result.exportOverlay.getContext('2d').getImageData(0,0,p.w,p.h).data;
   let union=0;for(let i=3;i<opaque.length;i+=4)if(opaque[i]===255)union++;
   assert.equal(union,result.numerator);n++;
   console.log(file,p.label,100*result.numerator/result.denominator+'%');
  }
  console.log(file,'verified areas',n,'placements',placements);
 }
 const p=env.project,s=p.samples.find(s=>s.name.startsWith('B05'));
 assert.deepStrictEqual(Array.from(env.ccCuts(s.id).map(env.ccAreaValue)),[0,15,30]);
 assert.equal(env.ccRepresentative(s.id,'grid').photo.label,'B05-02');
 for(const prefix of ['B11','B12']){
  const sm=p.samples.find(s=>s.name.startsWith(prefix)),rep=env.ccRepresentative(sm.id,'grid');
  assert.equal(rep.photo.label,prefix+'-01');assert.equal(env.ccAreaValue(rep.photo),null);
  if(prefix==='B12')assert.equal(env.ccGrade(rep.photo),null);
 }
 const b06=p.samples.find(s=>s.name.startsWith('B06'));
 const b06ph=env.ccCuts(b06.id);
 const patch=JSON.parse(JSON.stringify(b06ph[1]));
 const im=await cv.loadImage(patch.data);Object.defineProperty(im,'complete',{value:true});if(!im.naturalWidth)Object.defineProperty(im,'naturalWidth',{value:patch.w});
 patch.crosscut.color.mode='none';
 assert.equal(100*env.ccEvaluate(patch,im).numerator/env.ccEvaluate(patch,im).denominator,20);
 // check dependent series cannot use another sample or duplicate IDs; manual result remains visible
 const saved=p.settings.ccSeries[s.id],others=env.ccCuts(b06.id,'grid');
 p.settings.ccSeries[s.id]={initial:[others[0].id,others[1].id,others[2].id],repeat:[],manual:2};
 let r=env.ccSeries(s);assert.equal(r.automatic,null);assert(r.warning);assert.equal(r.effective,2);
 p.settings.ccSeries[s.id]={initial:[saved.initial[0],saved.initial[0],saved.initial[1]],repeat:[],manual:null};
 r=env.ccSeries(s);assert.equal(r.automatic,null);assert(r.warning.includes('несколько'));
 p.settings.ccSeries[s.id]=saved;
 // real input with 6 independent IDs; deliberately controlled score 2.5
 const sample=p.samples.find(s=>s.name.startsWith('B07')),list=env.ccCuts(sample.id,'grid');
 assert(list.length>=6);
 list.slice(0,6).forEach((photo,i)=>photo.crosscut.grades.grid=[0,3,3,3,3,3][i]);
 p.settings.ccSeries[sample.id]={initial:list.slice(0,3).map(p=>p.id),repeat:list.slice(3,6).map(p=>p.id),manual:null};
 assert.equal(env.ccSeries(sample).automatic,3);
 const rows=env.ccExportTable([s],'detailProtect','test',{format:'word',orientation:'rows'});
 assert.equal(rows[0].rows.length,3);assert.equal(rows[0].rows[0][4],0);
 const cols=env.ccExportTable([s],'detailProtect','test',{format:'word',orientation:'columns'});
 assert.equal(cols[0].rows.length,6);assert.equal(cols[0].rows[1][1],0);
 // No measured result vs measured zero retained in tables
 const b11=p.samples.find(s=>s.name.startsWith('B11'));
 assert.equal(env.ccExportTable([b11],'detailProtect','test',{format:'word'})[0].rows[0][4],null);
 console.log('PASS isolated area, union, representative, series validation/rounding, both table orientations, null vs zero.');
 // The empty colour range must not paint the entire ROI, even after switching from pipette.
 patch.crosscut.color.mode='range';patch.crosscut.color.intervals=[[],[],[]];
 let empty=env.ccEvaluate(patch,im);assert.equal(100*empty.numerator/empty.denominator,20);
 // No unwanted upscaling for archives, actual production raster function with native Canvas.
 const high=cv.createCanvas(2400,1600),g=high.getContext('2d');g.fillStyle='#eee';g.fillRect(0,0,2400,1600);
 for(let x=0;x<2400;x+=5){g.fillStyle='#234';g.fillRect(x,0,1,1600)}
 for(const [data,expected] of [[patch.data,[400,400,400]],[high.toDataURL('image/png'),[800,1800,2400]]]){
  for(const [i,limit] of [800,1800,0].entries()){
   const canvas=await env.raster({a:{data},w:10},{archiveLimit:limit},false,true);
   assert.equal(canvas.width,expected[i]);
   const a=canvas.toBuffer('image/jpeg',90),b=canvas.toBuffer('image/jpeg',100);assert(a.length>0&&b.length>0);
   console.log('raster limit',limit,'size',canvas.width,canvas.height,'jpeg90/100',a.length,b.length);
  }
 }
 const over=p.photos.find(o=>o.type==='overview'&&p.photos.some(q=>q.ccPlacement?.overviewId===o.id));
 const links=p.photos.filter(q=>q.ccPlacement?.overviewId===over.id);
 const options={stroke:1,macroMarks:true,macroBorder:'color',layers:{labels:true},labelFont:10,ccMarkerSize:18,ccMarkerStroke:1};
 const o1=env.ccExportOverlay({a:over,w:10,macros:links},options);
 const o2=env.ccExportOverlay({a:over,w:10,macros:links},{...options,ccMarkerSize:30,ccMarkerStroke:2,ccLocalPositions:{['cc-placement:'+links[0].id]:[.1,.2]}});
 const marker=o=>o.children.find(e=>e.tag==='circle');
 assert(Number(marker(o2).attrs.r)>Number(marker(o1).attrs.r));assert(Number(marker(o2).attrs['stroke-width'])>Number(marker(o1).attrs['stroke-width']));
 const label=o=>o.children.find(e=>e.tag==='g').children.find(e=>e.tag==='g').attrs.transform;
 assert.notEqual(label(o1),label(o2));
 console.log('PASS empty colour ranges, source resolution limits, configurable marker geometry/local label displacement (isolated).');
})().catch(e=>{console.error(e);process.exit(1)});
