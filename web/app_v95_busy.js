/* v90: delayed LOCAL status. Reuses the v78 matrix progress control. */
const v90Jobs=new Set();
function v89BeginBusy(label,host){
 const job={label,host,progress:null,panel:null};v90Jobs.add(job);
 function draw(){if(!job.panel)return;job.panel.querySelector('span').textContent=job.label+(job.progress==null?'':' '+Math.round(job.progress)+'%');const bar=job.panel.querySelector('progress');if(job.progress==null)bar.removeAttribute('value');else bar.value=Math.max(0,Math.min(100,job.progress))}
 {if(host&&moduleName==='bank'){const panel=v69El('div','v78MatrixLoading v90LocalLoading');panel.setAttribute('role','status');panel.setAttribute('aria-live','polite');const bar=document.createElement('progress');bar.max=100;panel.append(v69El('span',''),bar);host.append(panel);job.panel=panel;draw()}}
 return {update(text,progress=null){job.label=text;job.progress=progress;draw()},end(){v90Jobs.delete(job);job.panel?.remove()}};
}
function v89RunTasks(tasks,active,label,build,host,cancel=()=>{}){const status=v89BeginBusy(label,host);let i=0;status.update(label,0);function step(){if(!active()){status.end();cancel();return}try{const start=performance.now();while(i<tasks.length){tasks[i++]();if(performance.now()-start>=16)break}status.update(label,tasks.length?100*i/tasks.length:100);if(i<tasks.length){setTimeout(step,0);return}setTimeout(()=>{try{if(active())build();else cancel()}catch(e){cancel();toast('Ошибка загрузки: '+e.message);console.error(e)}finally{status.end()}},0)}catch(e){status.end();cancel();toast('Ошибка загрузки: '+e.message);console.error(e)}}requestAnimationFrame(()=>setTimeout(step,0))}
// Opening/import/saving retain v55WithBusy (disabled file controls). Raster loading is handled by the browser.
function v89WatchImages(host){}
window.APP_DEBUG_V90={begin:v89BeginBusy,jobs:()=>v90Jobs.size};
