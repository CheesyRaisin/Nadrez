'use strict';

function ccAreaValue(photo) {
    const area=ccValidRegion(photo) && ccMeasurement(photo).area;
    return area?.denominator ? 100*area.numerator/area.denominator : null;
}

// Observed maximum of manually drawn straight cross-widths; not a normative grade algorithm.
function ccWidthValue(photo){
    const scale=pxPerMm(photo);if(!Number.isFinite(scale)||scale<=0)return null;
    const values=(photo.measures||[]).filter(m=>!m.defectId&&!m.closed&&!m.v52Circle&&m.points?.length===2&&m.name!=='Ломаная').map(m=>Math.hypot(m.points[1].x-m.points[0].x,m.points[1].y-m.points[0].y)/scale).filter(v=>Number.isFinite(v)&&v>0);
    return values.length?Math.max(...values):null;
}
function ccMethodMetric(photo,method=ccMeasurement(photo).method){return method==='x'?ccWidthValue(photo):ccAreaValue(photo);}
function ccMetricLabel(method){return method==='x'?'Ширина отслоения, мм':'Площадь отслоения, %';}
function ccMetricText(photo,method=ccMeasurement(photo).method){const v=ccMethodMetric(photo,method);return v==null?'не измерена':ccFormat(v)+(method==='x'?' мм':' %');}

function ccReportPhotoCaption(photo){
    const method=ccMeasurement(photo).method,grade=ccGrade(photo);
    return 'Балл адгезии '+(method==='x'?'X-образным надрезом':'решётчатым надрезом')+': '+(grade==null?'не оценён':ccFormat(grade))+' · '+(method==='x'?'Ширина отслоения':'Площадь отслоения')+': '+ccMetricText(photo,method);
}

function ccExportFinal(sample,method) {
    if (method==='x') {
        return {value:project.settings.ccXFinal?.[sample.id]?.value??null,warning:'',mode:'Ручной итог исследования'};
    }
    const result=ccSeries(sample);
    return {value:result.effective,warning:result.warning,mode:result.source.manual==null?'Расчёт серии':'Ручной итог'};
}

function ccExportTable(samples,kind,name,o={}) {
    const method=kind.endsWith('Protect')?'grid':'x',details=kind.startsWith('detail');
    const withArea=method==='grid'?o.ccTableArea===true:o.ccTableWidth===true,withNotes=o.ccTableNotes===true,withFinal=o.ccTableFinal===true;
    const valid=samples.filter(s=>ccCuts(s.id,method).length);
    const note=p=>ccMeasurement(p).note||null;
    const sampleNote=photos=>photos.map(note).filter(Boolean).join('; ')||null;
    const value=p=>ccMethodMetric(p,method),metricLabel=ccMetricLabel(method);
    const range=photos=>{const values=photos.flatMap(p=>value(p)??[]);return values.length?(Math.min(...values)===Math.max(...values)?values[0]:ccFormat(Math.min(...values))+'–'+ccFormat(Math.max(...values))):null};
    if(o.orientation==='columns'){
        const groups=Map.groupBy(valid,v69Parent),tables=[];
        for(const items of groups.values())for(let start=0;start<items.length;start+=5){
            const batch=items.slice(start,start+5),photos=batch.map(s=>ccCuts(s.id,method)),rows=[];
            if(details){
                for(let i=0;i<Math.max(...photos.map(list=>list.length));i++){
                    rows.push(['Измерение '+(i+1),...photos.map(list=>list[i]?ccGrade(list[i]):null)]);
                    if(withArea)rows.push([metricLabel,...photos.map(list=>list[i]?value(list[i]):null)]);
                    if(withNotes)rows.push(['Примечание',...photos.map(list=>list[i]?note(list[i]):null)]);
                }
                if(withFinal)rows.push(['Результат испытания',...batch.map(s=>ccExportFinal(s,method).value)]);
            }else{
                rows.push(['Результат испытания',...batch.map(s=>ccExportFinal(s,method).value)]);
                if(withArea)rows.push([metricLabel,...photos.map(range)]);
                if(withNotes)rows.push(['Примечание',...photos.map(sampleNote)]);
            }
            tables.push({name:name+' · '+v69Path(batch[0]),headers:['Показатель',...batch.map(v69Name)],rows,kind:'crosscutColumns',samples:batch});
        }
        return tables;
    }
    const headers=['Группа','Образец',...(details?['Снимок']:[]),'Балл',...(withArea?[metricLabel]:[]),...(withNotes?['Примечание']:[])],rows=[];
    for(const sample of valid){
        const photos=ccCuts(sample.id,method),prefix=[v69Path(sample),v69Name(sample)];
        if(details){
            for(const p of photos)rows.push([...prefix,v69PhotoName(p),ccGrade(p),...(withArea?[value(p)]:[]),...(withNotes?[note(p)]:[])]);
            if(withFinal)rows.push([...prefix,'Результат испытания',ccExportFinal(sample,method).value,...(withArea?[null]:[]),...(withNotes?[null]:[])]);
        }else rows.push([...prefix,ccExportFinal(sample,method).value,...(withArea?[range(photos)]:[]),...(withNotes?[sampleNote(photos)]:[])]);
    }
    return rows.length?[{name,headers,rows,kind:'crosscut',samples:valid}]:[];
}

function ccExportGraphSpecs(kind,g) {
    const out=[];
    const selected=[...(g.az?['grid']:[]),...(g.ad?['x']:[])];
    if (kind==='graphAD') {
        const metrics=selected.map(t=>({t,key:'ccFinal',label:ccMethodLabels[t],unit:'Оценка, балл'}));
        if (metrics.length) out.push({name:selected.length===1?'Балл адгезии '+(selected[0]==='grid'?'решётчатым надрезом':'X-образным надрезом'):'Балл адгезии',metrics,mode:g.plot,g});
    } else {
        for (const t of selected) {
            const metrics=[];
            if (g.metrics.includes('grade')) metrics.push({t,key:'ccGrade',label:'Балл',unit:'Оценка, балл'});
            if(t==='grid'&&g.metrics.includes('area'))metrics.push({t,key:'ccArea',label:'Площадь отслоения',unit:'%'});
            if(t==='x'&&g.metrics.includes('width'))metrics.push({t,key:'ccWidth',label:'Ширина отслоения',unit:'мм'});
            if (metrics.length) out.push({name:(!g.metrics.includes('grade')?(t==='grid'?'Площадь отслоения':'Ширина отслоения'):'Балл адгезии')+' '+(t==='grid'?'решётчатым надрезом':'X-образным надрезом'),metrics,mode:g.plot,g});
        }
    }
    return out;
}

function ccExportMetricSummary(block,metric) {
    const {t,key}=metric;
    const rows=block.samples.flatMap(s=>{
        if (key==='ccFinal') {
            const result=ccExportFinal(s,t);
            return result.value==null?[]:[{s,v:result.value}];
        }
        return ccCuts(s.id,t).map(p=>({p,s,v:key==='ccGrade'?ccGrade(p):key==='ccWidth'?ccWidthValue(p):ccAreaValue(p)})).filter(item=>item.v!=null);
    });
    return {rows,lo:rows.length?Math.min(...rows.map(r=>r.v)):null,hi:rows.length?Math.max(...rows.map(r=>r.v)):null};
}

function ccExportPhotoPlans(samples,options) {
    const plans=[];
    for (const sample of samples) {
        const all=ccCuts(sample.id);
        const overviews=project.photos.filter(p=>p.sampleId===sample.id && p.type==='overview');
        const picked=options.macroMode==='none'?[]:options.macroMode==='all'?all:
            Object.keys(ccMethodLabels).flatMap(method=>ccRepresentative(sample.id,method).photo||[]);
        const mapped=new Set();
        for(const [index,over] of overviews.entries()){
            const linked=all.filter(p=>p.ccPlacement?.overviewId===over.id && p.ccPlacement.raster===ccRaster(over));
            const shown=picked.filter(p=>linked.includes(p));
            if(options.photoMode==='all'||index===0||shown.length){plans.push({p:over,macros:shown,allMacros:linked,kind:'protect'});for(const q of shown)mapped.add(q.id);}
        }
        for (const p of picked.filter(p=>!mapped.has(p.id))) plans.push({p,macros:[],allMacros:[],kind:'protect',loose:true});
    }
    return plans;
}

function ccExportOverlay(item,o) {
    const p=item.a;
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    function append(tag,attributes) {
        const element=document.createElementNS(ns,tag);
        for (const [k,v] of Object.entries(attributes)) element.setAttribute(k,v);
        svg.append(element);
        return element;
    }
    svg.setAttribute('xmlns',ns);
    svg.setAttribute('width',p.w);
    svg.setAttribute('height',p.h);
    svg.setAttribute('viewBox','0 0 '+p.w+' '+p.h);
    const stroke=o.stroke*p.w/item.w*2.54/72;
    const polygon=(points,attrs)=>append('polygon',{points:points.map(q=>q.x+','+q.y).join(' '),'stroke-width':stroke,...attrs});
    const roi=ccValidRegion(p);
    if (roi) {
        if (o.layers.defects || o.layers.fill) {
            const points=roi.map(q=>q.x+','+q.y).join(' ');
            const path=document.createElementNS(ns,'clipPath');
            path.id='cc-export-roi';
            const outline=document.createElementNS(ns,'polygon');
            outline.setAttribute('points',points);
            path.append(outline);
            svg.append(path);
            for (const poly of ccMeasurement(p).polygons) polygon(poly,{
                stroke:o.layers.defects?ccMaskColor(ccMeasurement(p)):'none',fill:o.layers.fill?ccMaskColor(ccMeasurement(p)):'none','data-cc-fill':'',
                'fill-opacity':1-o.opacity/100,'clip-path':'url(#cc-export-roi)'
            });
        }
        if (o.layers.work) polygon(roi,{stroke:'#008ccc',fill:'none'});
    }
    if (o.macroMarks) for (const photo of item.macros||[]) {
        const pos=photo.ccPlacement;
        if (!pos || pos.overviewId!==p.id || pos.raster!==ccRaster(p)) continue;
        const x=pos.x*p.w,y=pos.y*p.h;
        const unit=p.w/Math.max(.1,item.w)*2.54/72;
        const font=Math.max(1,Number(o.labelFont)||10)*unit;
        const radius=Math.max(font*.72,(Number(o.ccMarkerSize)||18)*unit/2);
        const ring=(Number(o.ccMarkerStroke)||Number(o.border)||1.2)*unit;
        const color=o.macroBorder==='color'?safePhotoColor(photo):'#172c3c';
        append('circle',{cx:x,cy:y,r:radius,fill:'#fff',stroke:color,'stroke-width':ring,'data-cc-placement':photo.id});
        if(o.layers.labels) {
            const key='cc-placement:'+photo.id,loc=o.ccLocalPositions?.[key];
            const tx=loc?loc[0]*p.w+radius:x,ty=loc?loc[1]*p.h+radius:y;
            const g=append('g',{'data-label-key':key});
            const leader=document.createElementNS(ns,'line');for(const [k,v] of Object.entries({x1:x,y1:y,x2:tx,y2:ty,stroke:color,'stroke-width':Math.max(1,ring*.65)}))leader.setAttribute(k,v);g.append(leader);
            const tag=document.createElementNS(ns,'g');tag.setAttribute('transform',`translate(${tx-radius} ${ty-radius}) scale(1)`);g.append(tag);
            const rect=document.createElementNS(ns,'rect');rect.setAttribute('width',radius*2);rect.setAttribute('height',radius*2);rect.setAttribute('fill','transparent');tag.append(rect);
            const text=document.createElementNS(ns,'text');
            for(const [k,v] of Object.entries({x:radius,y:radius+font*.33,'text-anchor':'middle','font-size':font,'font-family':'Arial, sans-serif','font-weight':'600',fill:'#172c3c'}))text.setAttribute(k,v);
            text.textContent=String(ccCutNumber(photo));tag.append(text);
        }
    }
    return svg;
}
