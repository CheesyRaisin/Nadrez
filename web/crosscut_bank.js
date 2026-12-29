'use strict';

function ccCuts(sampleId, method) {
    return project.photos.filter(p=>ccPhotoCut(p) && p.sampleId===sampleId && (!method || ccMeasurement(p).method===method));
}

function ccGrade(photo) {
    const m=ccMeasurement(photo);
    return m.grades[m.method] ?? null;
}

function ccGradeDistribution(photos) {
    const counts=Array(6).fill(0);
    for (const p of photos) {
        const grade=ccGrade(p);
        if (Number.isInteger(grade) && grade>=0 && grade<counts.length) counts[grade]++;
    }
    return counts;
}

function ccRepresentative(sampleId, method) {return ccRepresentativeFor(ccCuts(sampleId,method),project.settings.ccRepresentative?.[sampleId]?.[method]);}
function ccRepresentativeFor(photos,chosen) {
    const manual=photos.find(photo=>photo.id===chosen);
    if (manual) return {photo:manual};
    const counts=ccGradeDistribution(photos);
    const max=Math.max(...counts);
    if (!max) return {photo:photos[0], note:'Экспертная оценка отсутствует'};
    const modes=counts.flatMap((n,grade)=>n===max?[grade]:[]);
    if (modes.length!==1) return {note:'Несколько баллов встречаются одинаково часто. Выберите снимок вручную.'};
    const candidates=photos.filter(photo=>ccGrade(photo)===modes[0]);
    const measured=candidates.flatMap(photo=>{
        const value=ccMethodMetric(photo);return value==null?[]:[{photo,ratio:value}];
    });
    if (!measured.length) return {photo:candidates[0]};
    const mean=measured.reduce((sum,item)=>sum+item.ratio,0)/measured.length;
    return measured.reduce((best,item)=>Math.abs(item.ratio-mean)<Math.abs(best.ratio-mean)?item:best);
}

function ccStoreSetting(key, id, patch) {
    pushStructure();
    const settings=project.settings[key] || {};
    project.settings[key]={...settings,[id]:{...settings[id],...patch}};
    renderBank();
}

function ccDistributionBlock(photos) {
    const counts=ccGradeDistribution(photos);
    const max=Math.max(1,...counts);
    const block=ccNode('div','cc-distribution');
    block.setAttribute('aria-label','Распределение индивидуальных оценок');
    for (const [grade,count] of counts.entries()) {
        const row=ccNode('div','v69BarRow');
        const track=ccNode('div','v69BarTrack');
        const bar=ccNode('div','v69Bar');
        bar.style.width=(100*count/max)+'%';
        track.append(bar);
        row.append(ccNode('span','',String(grade)),track,ccNode('b','',String(count)));
        block.append(row);
    }
    return block;
}

function ccSeries(sample) {
    const source=project.settings.ccSeries?.[sample.id] || {};
    // The series is derived from the ordered cuts, without another user-maintained list.
    const cuts=ccCuts(sample.id,'grid');
    const initial=cuts.slice(0,3).map(p=>p.id);
    const repeat=cuts.slice(3,6).map(p=>p.id);
    const grades=ids=>ids.map(id=>{
        const p=project.photos.find(photo=>photo.id===id && photo.sampleId===sample.id && ccPhotoCut(photo));
        return p && ccMeasurement(p).method==='grid' ? ccGrade(p) : null;
    });
    const first=grades(initial), second=grades(repeat);
    let warning='', automatic=null;
    if(new Set([...initial,...repeat]).size!==initial.length+repeat.length){
        warning='Один надрез указан несколько раз. Проверьте состав серии.';
    } else if (first.length!==3 || first.some(n=>n==null)) {
        warning='Для расчёта необходимы три оценённых надреза первой серии.';
    } else if (Math.max(...first)-Math.min(...first)<=1) {
        const majority=first.find(n=>first.filter(k=>k===n).length>=2);
        if (majority===undefined) warning='В первом наборе отсутствует большинство.';
        else automatic=majority;
    } else if (second.length!==3 || second.some(n=>n==null)) {
        warning='Требуются дополнительные надрезы или ручное задание итогового балла.';
    } else {
        const total=[...first,...second].reduce((sum,n)=>sum+n,0);
        automatic=Math.round(total/6);
    }
    return {source,initial,repeat,automatic,warning,effective:source.manual ?? automatic};
}

function ccFinalEditor(sample,method) {
    const final=ccExportFinal(sample,method);
    const dialog=ccNode('dialog','v69Compare cc-final-editor');
    const head=ccNode('div','v69DialogHead');
    head.append(ccNode('strong','',v69Name(sample)),ccBtn('×',()=>dialog.close(),'Закрыть'));
    dialog.append(head,ccNode('p','',final.warning||'Итоговый балл задаётся экспертом.'));
    const source=method==='grid'?ccSeries(sample).source:project.settings.ccXFinal?.[sample.id]||{};
    const key=method==='grid'?'manual':'value';
    const setting=method==='grid'?'ccSeries':'ccXFinal';
    const manual=ccSelect('Итоговый балл',[['','Автоматически / без итога'],...Array.from({length:6},(_,n)=>[String(n),String(n)])],source[key]==null?'':String(source[key]),v=>{
        dialog.close();ccStoreSetting(setting,sample.id,{[key]:v===''?null:Number(v)});
    });
    dialog.append(manual);
    dialog.onclose=()=>dialog.remove();v115Backdrop(dialog);
    document.body.append(dialog);dialog.showModal();
}
function ccFinalCell(items,method,grade){
    const box=ccNode('span','cc-final-cell',grade);
    for(const item of items){
        const editable=method==='x'||item.warning||item.mode?.startsWith('Ручной');
        if(!editable)continue;
        const b=ccBtn(item.warning?'!':'✎',()=>ccFinalEditor(item.sample,method),item.warning||'Задать итоговый балл');
        b.className=item.warning?'cc-warning-action':'cc-plain-action';
        box.append(b);
    }
    return box;
}

function ccPhotoCaption(photo){
    const method=ccMeasurement(photo).method,box=ccNode('div','cc-photo-caption');
    const line=(name,value)=>{const row=ccNode('div','cc-caption-line');row.append(ccNode('span','',name+': '),ccNode('strong','',value));return row;};
    box.append(line('Балл адгезии '+(method==='x'?'X-образным надрезом':'решётчатым надрезом'),String(ccGrade(photo)??'не задан')),line(method==='x'?'Ширина отслоения':'Площадь отслоения',ccMetricText(photo,method)));
    return box;
}

function ccChooseRepresentative(sample, method) {
    const candidates=ccCuts(sample.id,method);
    const {photo,note}=ccRepresentative(sample.id,method);
    const source=project.settings.ccRepresentative?.[sample.id]?.[method] || '';
    const box=ccNode('div','cc-controls');
    box.append(ccSelect('Репрезентативный снимок',[
        ['','Автоматический выбор'],...candidates.map(p=>[p.id,v69PhotoName(p)])
    ],source,chosen=>ccStoreSetting('ccRepresentative',sample.id,{[method]:chosen||null})));
    if (photo) {
        const card=ccNode('div','cc-representative-card');
        card.tabIndex=0;card.setAttribute('role','button');card.onclick=()=>ccSampleGallery(sample.id);card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();card.click();}};
        card.classList.add('cc-representative-card');
        card.append(ccBankImage(photo,true),ccNode('strong','',v69PhotoName(photo)),
            ccPhotoCaption(photo));
        box.append(card);
    }
    if (note) box.append(ccNode('p','muted',note));
    return box;
}

const ccBankTabs=new WeakMap();
v69Results=function(root,samples){
    const state=ccBankTabs.get(project)||{method:'grid',detail:null,mode:'samples'};
    ccBankTabs.set(project,state);
    const allMethods=Object.keys(ccMethodLabels).filter(method=>samples.some(s=>ccCuts(s.id,method).length));
    if (!allMethods.includes(state.method) && allMethods.length) state.method=allMethods[0];
    if(['width','area'].includes(state.metric))state.metric=state.method==='x'?'width':'area';
    const sampleList=samples.filter(s=>ccCuts(s.id,state.method).length);
    const top=ccNode('section','v69Block v72MainChart cc-study-summary');
    const head=ccNode('div','v72BlockHead');
    const tabBar=ccNode('div','v71Tabs v72Tabs');
    for (const [method,label] of Object.entries(ccMethodLabels)) {
        const button=v69Button(label,()=>{state.method=method;state.detail=null;if(['width','area'].includes(state.metric))state.metric=method==='x'?'width':'area';renderBank();});
        button.classList.toggle('active',state.method===method);
        button.disabled=!allMethods.includes(method);
        tabBar.append(button);
    }
    const views=ccNode('div','v71Tabs v72Tabs');
    for(const [mode,label] of [['samples','По образцам'],['groups','По группам']]){
        const button=v69Button(label,()=>{state.mode=mode;renderBank();});
        button.classList.toggle('active',mode===state.mode);
        views.append(button);
    }
    const filters=ccNode('div','cc-study-filters');filters.append(tabBar,views);head.append(ccNode('h3','','Итоги исследования'),filters);
    const summaryHelp=ccNode('button','help','?');summaryHelp.type='button';head.append(summaryHelp);v116BindHelp(summaryHelp,'Итоги исследования',()=>ccHelpCatalog.studySummary());
    top.append(head);
    if (!sampleList.length) {
        top.append(ccNode('p','muted','В выбранных образцах нет надрезов этого метода.'));
        root.append(top);
        return;
    }
    const [table,body]=v69Table([state.mode==='samples'?'Образец':'Группа','Балл','Измерения',ccMetricLabel(state.method)]);
    const records=sampleList.map(sample=>({sample,photos:ccCuts(sample.id,state.method),...ccExportFinal(sample,state.method)}));
    const grouped=state.mode==='samples'?records.map(item=>[item]):[...Map.groupBy(records,item=>v69Parent(item.sample)).values()];
    const valueRange=values=>values.length?(Math.min(...values)===Math.max(...values)?ccFormat(values[0]):ccFormat(Math.min(...values))+'–'+ccFormat(Math.max(...values))):'—';
    for (const items of grouped) {
        const {sample}=items[0];
        const photos=items.flatMap(item=>item.photos);
        const title=state.mode==='samples'?v69Path(sample)+' / '+v69Name(sample):v69Path(sample);
        const name=ccNode('span','cc-table-name',state.mode==='samples'?v69Name(sample):title.split(' / ').at(-1));
        name.title=title;
        const scored=photos.filter(photo=>ccGrade(photo)!=null).length;
        const grade=valueRange(items.flatMap(item=>item.value==null?[]:[item.value]));
        v69Row(body,[name,ccFinalCell(items,state.method,grade),String(scored),valueRange(photos.flatMap(p=>ccMethodMetric(p,state.method)??[]))]);
    }
    const graph=ccNode('details','v69Block');
    graph.open=!!state.graph;
    graph.ontoggle=()=>{state.graph=graph.open;};
    graph.append(ccNode('summary','','Распределение индивидуальных баллов · выбранные образцы'),
        ccDistributionBlock(records.flatMap(item=>item.photos)));
    table.classList.add('cc-summary-table');
    const chart=ccNode('section','cc-results-chart');
    const modes=ccNode('div','v71Tabs v72Tabs');
    for(const [mode,caption] of [['bar','Гистограмма'],['line','Кривая'],['matrix','Матрица']]){
        const b=v69Button(caption,()=>{state.plot=mode;renderBank();});
        b.classList.toggle('active',(state.plot||'bar')===mode);modes.append(b);
    }
    const metric=ccSelect('Показатель',[['final','Итоговый балл'],['grade','Индивидуальные баллы'],[state.method==='x'?'width':'area',ccMetricLabel(state.method)]],state.metric||'final',v=>{state.metric=v;renderBank();});
    const chartTools=ccNode('div','cc-chart-tools');chartTools.append(metric,modes);chart.append(chartTools);
    const g={plot:state.plot||'bar',bySample:state.mode==='samples',ad:state.method==='x',az:state.method==='grid',
        metrics:[state.metric||'grade'],legend:true,chartFont:12,values:true};
    const output=window.APP_DEBUG_V120;
    const spec=output.graphSpecs(!state.metric||state.metric==='final'?'graphAD':'graphProtect',g)[0];
    const model=spec&&output.graphModel(sampleList,spec);
    if(!model)chart.append(ccNode('p','muted','Нет результатов для выбранного показателя.'));
    else if(g.plot==='matrix'){
        const [matrix,body]=v69Table([state.mode==='samples'?'Образец':'Группа',...model.series.map(m=>m.label)]);matrix.classList.add('cc-result-matrix');
        for(const [i,b] of model.bs.entries())v69Row(body,[b.name,...model.series.map(m=>{
            const {lo,hi}=m.data[i];const cell=ccNode('span','cc-matrix-value',lo==null?'—':lo===hi?ccFormat(lo):ccFormat(lo)+'–'+ccFormat(hi));if(hi!=null){cell.style.background=ccSeverityColor(hi,state.metric==='area'?100:state.metric==='width'?model.scales.find(s=>s.unit==='мм')?.max||1:5);cell.tabIndex=0;cell.classList.add('cc-result-hit');cell.setAttribute('role','button');cell.title='Открыть результаты '+b.name;cell.onclick=()=>ccOpenGraphResults(b,state.method);cell.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();cell.click()}};}return cell;
        })]);
        chart.append(matrix);
    }else chart.append(output.graphPreview(model,19,10,b=>ccOpenGraphResults(b,state.method)));
    const layout=ccNode('div','cc-results-layout');
    const summary=ccNode('div','cc-summary-slot');summary.append(table);
    layout.append(summary,chart);
    top.append(layout,graph);
    root.append(top);
    const details=ccNode('section','v69Block cc-representatives');
    const repHead=ccNode('div','cc-rep-help-head');
    const repHelp=ccNode('button','help','?');repHelp.type='button';
    repHead.append(ccNode('h3','','Репрезентативные снимки'),repHelp);details.append(repHead);v116BindHelp(repHelp,'Репрезентативные снимки',()=>ccHelpCatalog.representatives());
    for(const [group,items] of Map.groupBy(records,item=>v69Parent(item.sample))){
        const section=ccNode('section','cc-rep-group');
        section.append(ccNode('h4','',v69Path(items[0].sample)));
        const groupCards=ccNode('div','cc-rep-grid');
        const units=state.mode==='samples'?items.map(i=>[i]):[items];
        for(const unit of units){
            const sample=unit[0].sample,photos=unit.flatMap(i=>i.photos),card=ccNode('article','cc-rep-item');
            const grouped=state.mode==='groups';
            if(!grouped)card.append(ccNode('h4','',v69Name(sample)));
            const [table,rows]=v69Table([grouped?'Образец / снимок':'Снимок','Балл',ccMetricLabel(state.method)]);
            table.classList.add('cc-measures-table');
            for(const item of unit)for(const p of item.photos)v69Row(rows,[grouped?v69Name(item.sample)+' / '+v69PhotoName(p):v69PhotoName(p),ccGrade(p)??'—',ccMethodMetric(p,state.method)==null?'–':ccFormat(ccMethodMetric(p,state.method))]);
            const inner=ccNode('div','cc-rep-card-body'),left=ccNode('div','cc-rep-measurements');left.append(table);
            if(!grouped)inner.append(left,ccChooseRepresentative(sample,state.method));
            else{
                const key=group||'unassigned',method=state.method,source=project.settings.ccGroupRepresentative?.[key]?.[method]||'';
                const rep=ccRepresentativeFor(photos,source),box=ccNode('div','cc-controls');
                box.append(ccSelect('Репрезентативный снимок',[['','Автоматический выбор'],...photos.map(p=>[p.id,v69PhotoName(p)])],source,id=>ccStoreSetting('ccGroupRepresentative',key,{[method]:id||null})));
                if(rep.photo){const img=ccBankImage(rep.photo,true);img.onclick=()=>ccSampleGallery(rep.photo.sampleId);img.style.cursor='pointer';box.append(img,ccNode('strong','',v69PhotoName(rep.photo)),ccPhotoCaption(rep.photo))}
                if(rep.note)box.append(ccNode('p','muted',rep.note));inner.append(left,box);
            }
            card.append(inner);groupCards.append(card);
        }
        section.append(groupCards);details.append(section);
    }
    root.append(details);

};

function ccSeverityColor(value,max=5){
    const t=Math.max(0,Math.min(1,value/max));
    return window.v113Intensity?window.v113Intensity(value,max):'rgb(255,'+Math.round(255-150*t)+','+Math.round(255-150*t)+')';
}
function ccBankImage(p,full=true){
    const image=v69Image(p,new Set(),full);image.querySelector('img').loading='lazy';
    if(p.type==='overview'){
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 '+p.w+' '+p.h);
        svg.setAttribute('class','cc-photo-markers');
        for(const cut of ccSampleCuts(p.sampleId)){
            const pos=cut.ccPlacement;
            if(pos?.overviewId!==p.id||pos.raster!==ccRaster(p))continue;
            const radius=Math.min(p.w,p.h)*.035,x=pos.x*p.w,y=pos.y*p.h;
            const circle=document.createElementNS(svg.namespaceURI,'circle');
            for(const [k,v] of Object.entries({cx:x,cy:y,r:radius,fill:'white',stroke:safePhotoColor(cut),'stroke-width':radius*.2}))circle.setAttribute(k,v);
            const label=document.createElementNS(svg.namespaceURI,'text');
            for(const [k,v] of Object.entries({x,y:y+radius*.38,'text-anchor':'middle','font-size':radius*1.1,fill:'#16466b','font-weight':'700'}))label.setAttribute(k,v);
            label.textContent=String(ccCutNumber(cut));svg.append(circle,label);
        }
        image.append(svg);
    }
    return image;
}
function ccPhotoFrame(p,view={}){
    const frame=ccNode('div','v69Frame v73Frame v83ZoomFrame cc-zoom-frame');
    const im=ccBankImage(p,true);
    frame.append(im);window.v96MountZoom(frame,im,p,view);
    return frame;
}
function ccDialog(title,cls){
    const dlg=ccNode('dialog','v69Compare v71SampleCompare '+cls);
    const head=ccNode('div','v69DialogHead');
    const close=ccBtn('×',()=>dlg.close(),'Закрыть');close.classList.add('cc-dialog-close');
    head.append(ccNode('strong','',title),close);dlg.append(head);
    v115Backdrop(dlg);document.body.append(dlg);
    dlg.addEventListener('close',()=>dlg.remove());
    return dlg;
}
function ccOpenGraphResults(block,method){
    const samples=block.samples.filter(s=>ccCuts(s.id,method).length);
    if(samples.length===1){ccSampleGallery(samples[0].id,method);return;}
    if(!samples.length)return;
    const dlg=ccDialog(block.name+' · '+ccMethodLabels[method],'cc-sample-gallery');
    const body=ccNode('div','cc-gallery-body'),[table,rows]=v69Table(['Образец','Итог, балл',ccMetricLabel(method)]);
    for(const sample of samples){
        const values=ccCuts(sample.id,method).map(p=>ccMethodMetric(p,method)).filter(v=>v!=null);
        const range=values.length?(Math.min(...values)===Math.max(...values)?ccFormat(values[0]):ccFormat(Math.min(...values))+'–'+ccFormat(Math.max(...values))):'—';
        const btn=ccBtn(v69Name(sample),()=>{dlg.close();ccSampleGallery(sample.id,method)},'Открыть результаты образца');
        v69Row(rows,[btn,ccExportFinal(sample,method).value??'—',range]);
    }
    body.append(table);dlg.append(body);dlg.showModal();
}
function ccSampleGallery(id,methodFilter=null){
    const sample=project.samples.find(s=>s.id===id);if(!sample)return;
    const dlg=ccDialog(v69Name(sample),'cc-sample-gallery');
    const body=ccNode('div','cc-gallery-body');
    const overviews=project.photos.filter(p=>p.sampleId===id&&p.type==='overview');
    const overs=ccNode('div','cc-gallery-overviews');
    for(const p of overviews)overs.append(ccPhotoFrame(p));
    if(overviews.length)body.append(overs);
    for(const [method,label] of Object.entries(ccMethodLabels)){
        if(methodFilter&&method!==methodFilter)continue;const cuts=ccCuts(id,method);if(!cuts.length)continue;
        const section=ccNode('section','v69Block');
        section.append(ccNode('h3','',label),ccDistributionBlock(cuts));
        const grid=ccNode('div','cc-gallery-grid');
        for(const p of cuts){
            const card=ccNode('article','cc-gallery-detail');
            card.append(ccNode('strong','',v69PhotoName(p)),ccPhotoFrame(p),ccPhotoCaption(p));grid.append(card);
        }
        section.append(grid);body.append(section);
    }
    dlg.append(body);dlg.showModal();v89WatchImages(dlg);
    dlg.querySelectorAll('.cc-zoom-frame').forEach(f=>f._v89Fit?.());
}
function ccViewer(initialIds,initialPhotos={}){
    const samples=project.samples.filter(s=>project.photos.some(p=>p.sampleId===s.id));
    if(!samples.length)return;
    const windows=[...new Set(initialIds)].filter(id=>samples.some(s=>s.id===id)).slice(0,2).map(id=>({sample:id,photo:initialPhotos[id],views:{}}));
    while(windows.length<2){const s=samples.find(s=>!windows.some(w=>w.sample===s.id))||samples[0];windows.push({sample:s.id,views:{}});}
    const dlg=ccDialog('Сравнение образцов','cc-compare v83Compare v90Compare');
    const grid=ccNode('div','v69CompareGrid cc-compare-grid');dlg.append(grid);
    const resize=new ResizeObserver(()=>grid.querySelectorAll('.cc-zoom-frame').forEach(f=>f._v89Fit?.()));
    dlg.addEventListener('close',()=>resize.disconnect());
    const select=(pairs,value,change)=>v69Select(pairs,value,change);
    function render(){
        const scroll=grid.scrollLeft;resize.disconnect();grid.replaceChildren();grid.style.gridTemplateColumns='repeat('+windows.length+',max(min(265px,80vw),calc((100% - 66px) / 2))) 46px';
        for(const state of windows){
            const sample=samples.find(s=>s.id===state.sample)||samples[0],photos=ccSampleCuts(sample.id);
            const all=photos.length?photos:project.photos.filter(p=>p.sampleId===sample.id);
            const method=ccCuts(sample.id,'grid').length?'grid':'x';
            const p=all.find(p=>p.id===state.photo)||ccRepresentative(sample.id,method).photo||all[0];
            const card=ccNode('section','v69CompareCard cc-compare-card'),bar=ccNode('div','cc-compare-tools');
            const sampleLine=ccNode('div','v83PhotoHead cc-compare-line');
            sampleLine.append(select(samples.map(s=>[s.id,v69Name(s)]),sample.id,id=>{state.sample=id;state.photo=null;render()}));
            if(windows.length>1){const remove=ccBtn('×',()=>{windows.splice(windows.indexOf(state),1);render()},'Убрать образец');remove.className='cc-remove-action';sampleLine.append(remove)}
            const nav=ccNode('div','cc-compare-line');
            const step=d=>{state.photo=all[(all.indexOf(p)+d+all.length)%all.length]?.id;render()};
            const prev=ccBtn('‹',()=>step(-1),'Предыдущий надрез'),next=ccBtn('›',()=>step(1),'Следующий надрез');prev.disabled=next.disabled=all.length<2;
            nav.append(prev,select(all.map(p=>[p.id,v69PhotoName(p)]),p?.id||'',id=>{state.photo=id;render()}),next);
            bar.append(sampleLine,nav);card.append(bar);
            if(p){const frame=ccPhotoFrame(p,state.views[p.id]||={});card.append(frame);resize.observe(frame);if(ccPhotoCut(p))card.append(ccPhotoCaption(p))}
            for(const [method,label] of Object.entries(ccMethodLabels)){
                const cuts=ccCuts(sample.id,method);if(!cuts.length)continue;
                const f=ccExportFinal(sample,method);
                const row=ccNode('div','cc-compare-caption');row.append(ccNode('strong','',label+' · итог'),ccFinalCell([{sample,...f}],method,String(f.value??'—')));
                card.append(row,ccDistributionBlock(cuts));
            }
            grid.append(card);
        }
        const add=ccBtn('+',()=>{const s=samples.find(s=>!windows.some(w=>w.sample===s.id))||samples[0];windows.push({sample:s.id,views:{}});render();grid.scrollLeft=grid.scrollWidth},'Добавить окно сравнения');
        add.className='v89AddSlot cc-add-comparison';grid.append(add);
        grid.scrollLeft=scroll;grid.querySelectorAll('.cc-zoom-frame').forEach(f=>f._v89Fit?.());
    }
    dlg.showModal();render();v89WatchImages(dlg);
}
v71ComparisonIds=function(samples){const set=v69State().sampleSet;return samples.filter(s=>(!set.size||set.has(s.id))&&project.photos.some(p=>p.sampleId===s.id)).map(s=>s.id)};
v71CompareSamples=ccViewer;
v69Compare=function(ids){const p=project.photos.find(p=>p.id===ids[0]);if(p?.sampleId)ccSampleGallery(p.sampleId)};
v69PhotoMode=function(root,samples){
    const grid=ccNode('div','cc-gallery-grid');
    for(const sample of samples){
        const card=ccNode('article','v69Block cc-gallery-card');
        card.append(ccNode('h3','',v69Name(sample)));
        const overview=project.photos.find(p=>p.sampleId===sample.id&&p.type==='overview');
        if(overview)card.append(ccBankImage(overview,true));
        else card.append(ccNode('p','muted','Нет общего вида'));
        for(const method of Object.keys(ccMethodLabels)){
            const photo=ccRepresentative(sample.id,method).photo;
            if(photo)card.append(ccBankImage(photo,true),ccPhotoCaption(photo));
        }
        card.tabIndex=0;card.setAttribute('role','button');card.onclick=()=>ccSampleGallery(sample.id);card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();card.click()}};
        grid.append(card);
    }
    root.append(grid);
};
