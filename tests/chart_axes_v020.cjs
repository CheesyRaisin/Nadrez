const fs=require('fs'),vm=require('vm'),assert=require('assert'),cv=require('@napi-rs/canvas');
const src=fs.readFileSync(require('path').join(__dirname,'../web/runtime.crosscut.js'),'utf8');
const a=src.indexOf('function ccPreviewAxisLayout('), b=src.indexOf('function excelChartPreview(',a);
assert(a>=0&&b>a);const context={document:{createElement:()=>cv.createCanvas(1,1)}};vm.createContext(context);vm.runInContext(src.slice(a,b),context);
const test=labels=>context.ccPreviewAxisLayout(labels,570,300,10,48,18,30,25);
assert.equal(test(['A01','A02','A03']).angle,0);
for(const n of [12,35,100]){
 const labels=Array.from({length:n},(_,i)=>'Образец '+i+' — контрольное исследование решётчатого надреза');
 const q=test(labels),m=cv.createCanvas(1,1).getContext('2d');m.font='10px Segoe UI, sans-serif';const max=Math.max(...labels.map(x=>m.measureText(x).width)),rad=Math.abs(q.angle)*Math.PI/180;
 assert(q.angle<0);assert(q.l>=max*Math.cos(rad));assert(q.labelHeight>=max*Math.sin(rad));assert(q.step*Math.sin(rad)>=10);assert(q.base>30);assert(q.h>q.base);
 console.log('PASS',n,'длинных подписей; угол',q.angle,'шаг',q.step.toFixed(1),'viewBox',q.w+'x'+q.h);
}
assert(src.includes('layout=ccPreviewAxisLayout(labels.map')&&src.includes('step}=ccPreviewAxisLayout(labels,pxW'));
console.log('PASS Word and Excel preview use one measured label layout; no DOM/Office render performed.');
