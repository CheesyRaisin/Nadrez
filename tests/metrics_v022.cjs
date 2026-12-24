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
vm.runInContext(slice(source,'Object.assign(v107Glyphs','function ccScheduleArea')+slice(source,'function ccAreaStatus','const ccHistogramViews')+
 slice(bank,'function ccCuts','function ccStoreSetting')+slice(bank,'function ccSeries(sample)','function ccFinalEditor')+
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
 const px=w('v117_v110_app_v95_base.js').match(/const pxPerMm=.*?;/)[0];
 vm.runInContext(px+slice(w('v117_app_v95_open03.js'),'function mmMeasure','function formatMeasure'),env);
 assert.equal(env.mmMeasure({cal:{a:{x:0,y:0},b:{x:100,y:0},mm:10}},{points:[{x:0,y:0},{x:30,y:0},{x:30,y:40}]}),7);
 assert.equal(env.mmMeasure({cal:{a:null,b:null,mm:10}},{points:[{x:0,y:0},{x:30,y:0}]}),null);
 console.log('PASS inherited calibrated segment/polyline scale: 70 px / 10 px/mm = 7 mm; no scale = no result.');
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
 // Legacy selectors must not affect the results across modules.
 const saved=p.settings.ccSeries[s.id],others=env.ccCuts(b06.id,'grid');
 const baseResult=env.ccSeries(s).automatic;
 p.settings.ccSeries[s.id]={initial:[others[0].id,others[1].id,others[2].id],repeat:[],manual:4};
 let r=env.ccSeries(s);assert.equal(r.automatic,baseResult);assert.equal(r.effective,4);
 p.settings.ccSeries[s.id]={initial:[],repeat:[],manual:null};
 assert.equal(env.ccSeries(s).automatic,baseResult);
 p.settings.ccSeries[s.id]=saved;
 const a01=p.samples.find(s=>s.name.startsWith('A01'));
 delete p.settings.ccSeries[a01.id];assert.equal(env.ccSeries(a01).effective,1);
 for(const prefix of ['A02','A03','A04']){
  const sm=p.samples.find(s=>s.name.startsWith(prefix)),r=env.ccSeries(sm);
  assert.equal(r.automatic,null);assert(r.warning,prefix);
 }
 // real input with 6 independent IDs; deliberately controlled score 2.5
 const sample=p.samples.find(s=>s.name.startsWith('B07')),list=env.ccCuts(sample.id,'grid');
 assert(list.length>=6);
 list.slice(0,6).forEach((photo,i)=>photo.crosscut.grades.grid=[0,3,3,3,3,3][i]);
 p.settings.ccSeries[sample.id]={initial:list.slice(0,3).map(p=>p.id),repeat:list.slice(3,6).map(p=>p.id),manual:null};
 assert.equal(env.ccSeries(sample).automatic,3);
 const rows=env.ccExportTable([s],'detailProtect','test',{format:'word',orientation:'rows',ccTableArea:true});
 assert.equal(rows[0].rows.length,3);assert.equal(rows[0].rows[0][4],0);
 const cols=env.ccExportTable([s],'detailProtect','test',{format:'word',orientation:'columns',ccTableArea:true});
 assert.equal(cols[0].rows.length,6);assert.equal(cols[0].rows[1][1],0);
 // No measured result vs measured zero retained in tables
 const b11=p.samples.find(s=>s.name.startsWith('B11'));
 assert.equal(env.ccExportTable([b11],'detailProtect','test',{format:'word',ccTableArea:true})[0].rows[0][4],null);

 const table=env.ccExportTable([s],'detailProtect','test',{format:'word'})[0];
 assert.equal(table.headers.length,4);assert.equal(table.rows[0].length,4);
 const note='Контрольное примечание';
 env.ccCuts(s.id,'grid')[0].crosscut.note=note;
 const extended=env.ccExportTable([s],'detailProtect','test',{format:'word',ccTableNotes:true,ccTableFinal:true,ccTableArea:true})[0];
 assert.equal(extended.rows.length,4);assert.equal(extended.rows[0][5],note);assert.equal(extended.rows[3][2],'Результат испытания');
 const final=env.ccExportTable([a01],'mainProtect','test',{format:'word',ccTableNotes:true})[0];
 assert.equal(final.rows[0][2],1);assert.equal(final.rows[0][3],null);
 console.log('PASS automatic series with unset legacy selectors; analysis notes and opt-in columns.');
 console.log('PASS isolated area, union, representative, series validation/rounding, both table orientations, null vs zero.');
 const b09=p.samples.find(s=>s.name.startsWith('B09')),xp=env.ccCuts(b09.id,'x')[0];
 xp.cal={a:{x:0,y:0},b:{x:100,y:0},mm:10};
 xp.measures=[{points:[{x:0,y:0},{x:30,y:0}]},{points:[{x:0,y:0},{x:50,y:0}]},{name:'Ломаная',points:[{x:0,y:0},{x:100,y:0}]},{points:[{x:0,y:0},{x:100,y:0},{x:100,y:100}]}];
 assert.equal(env.ccWidthValue(xp),5);assert.equal(env.ccMethodMetric(xp,'x'),5);
 const xr=env.ccExportTable([b09],'detailDecor','X',{ccTableWidth:true})[0];
 assert.equal(xr.headers[4],'Ширина отслоения, мм');assert.equal(xr.rows[0][4],5);
 const xc=env.ccExportTable([b09],'detailDecor','X',{orientation:'columns',ccTableWidth:true})[0];
 assert.equal(xc.rows[1][0],'Ширина отслоения, мм');assert.equal(xc.rows[1][1],5);
 assert.equal(env.ccExportTable([b09],'detailDecor','X',{ccTableArea:true})[0].headers.length,4);
 assert.equal(env.ccExportTable([s],'detailProtect','grid',{ccTableWidth:true})[0].headers.length,4);
 const specs=env.ccExportGraphSpecs('graphDetail',{az:true,ad:true,metrics:['grade','area','width'],plot:'bar'});
 assert.equal(specs[0].metrics[1].key,'ccArea');assert.equal(specs[1].metrics[1].key,'ccWidth');
 assert.equal(env.ccExportMetricSummary({samples:[b09]},specs[1].metrics[1]).hi,5);
 assert(env.ccReportPhotoCaption(xp).includes('Ширина отслоения: 5 мм'));assert(!env.ccReportPhotoCaption(xp).includes('%'));
 xp.cal=null;assert.equal(env.ccWidthValue(xp),null);assert(env.ccReportPhotoCaption(xp).includes('не измерена'));
 console.log('PASS X max measured width 5 mm, unrelated polyline excluded, no scale null, separate table settings and graph units, method-specific photo captions.');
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
