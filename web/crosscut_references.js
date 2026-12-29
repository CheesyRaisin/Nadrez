const ccReferenceSources={
    grid:['/ref/cc-grid-source.png',584,479],
    xA:['/ref/cc-x-source-a.png',835,645],
    xB:['/ref/cc-x-source-b.png',838,345]
};
// Transcribed from the provided reference scans in web/ref, not inferred from area.
const ccReferenceData={
    grid:[
        ['Края надрезов полностью гладкие; ни один из квадратов в решетке не отслоился','grid',[455,74,89,67]],
        ['Отслоение мелких чешуек покрытия на пересечении надрезов. Площадь отслоений немного превышает 5 % площади решетки','grid',[457,146,85,66]],
        ['Покрытие отслоилось вдоль краев и/или на пересечении надрезов. Площадь отслоений немного превышает 5 %, но не более 15 % площади решетки','grid',[454,218,87,72]],
        ['Покрытие отслоилось вдоль краев надрезов частично или полностью широкими полосами и/или отслоилось частично или полностью на различных частях квадратов. Площадь отслоений превышает 15 %, но не более 35 % площади решетки','grid',[455,294,86,76]],
        ['Покрытие отслоилось вдоль краев надрезов широкими полосами и/или некоторые квадраты отделились частично или полностью. Площадь отслоений превышает 35 %, но не более 65 % площади решетки','grid',[455,373,86,74]],
        ['Любая степень отслаивания, которую нельзя классифицировать 4-ым баллом шкалы',null,null]
    ],
    x:[
        ['Отсутствие отслаивания или удаления покрытия','xA',[92,67,103,244]],
        ['Следы отслаивания или удаления покрытия вдоль надрезов или в местах их пересечения','xA',[452,67,103,244]],
        ['Выкрашивание покрытия вдоль любого из надрезов шириной до 1,5 мм','xA',[72,355,102,241]],
        ['Выкрашивание покрытия на большом количестве надрезов шириной до 3,0 мм','xA',[440,355,108,241]],
        ['Удаление покрытия с большей площади X-образного надреза','xB',[69,26,100,229]],
        ['Удаление покрытия за пределами X-образного надреза','xB',[413,25,181,232]]
    ]
};

function ccReferenceLegacyImage(method,grade) {
    const [,source,view]=ccReferenceData[method][grade];
    if (!source) return ccNode('span','cc-reference-empty','Нет рисунка');
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    const image=document.createElementNS(ns,'image');
    const [href,width,height]=ccReferenceSources[source];
    const [, , cropWidth,cropHeight]=view;
    svg.setAttribute('viewBox','0 0 '+cropWidth+' '+cropHeight);
    const crop=document.createElementNS(ns,'svg');
    crop.setAttribute('viewBox',view.join(' '));
    crop.setAttribute('width',cropWidth);
    crop.setAttribute('height',cropHeight);
    crop.setAttribute('overflow','hidden');

    svg.setAttribute('aria-hidden','true');
    image.setAttribute('href',href);
    image.setAttribute('width',width);
    image.setAttribute('height',height);
    crop.append(image);
    svg.append(crop);
    return svg;
}

// High-quality reconstructions supplied by the user. Original GIF-based reference scans
// remain the fallback until the eleven SVG files have been added to web/ref.
function ccReferenceImage(method,grade) {
    const item=ccReferenceData[method]?.[grade];
    if(!item || !item[1]) return ccReferenceLegacyImage(method,grade);
    const image=document.createElement('img');
    image.className='cc-reference-art';
    image.alt='Эталон: '+ccMethodLabels[method]+', балл '+grade;
    image.loading='lazy';
    image.decoding='async';
    image.addEventListener('error',()=>{
        if(image.isConnected)image.replaceWith(ccReferenceLegacyImage(method,grade));
    },{once:true});
    image.src='/ref/cc-'+method+'-'+grade+'.svg';
    return image;
}

function ccOpenReferences(method) {
    const existing=document.querySelector('#ccReferences');
    if(existing){existing._ccSetMethod(method);return;}
    const dialog=ccNode('section','v44Floating cc-references');
    dialog.id='ccReferences';dialog.setAttribute('role','dialog');
    const header=ccNode('div','v44Head');
    const heading=ccNode('strong','','Фотоэталоны · '+ccMethodLabels[method]);
    header.append(heading,ccBtn('×',()=>dialog.remove(),'Закрыть'));
    const body=ccNode('div','cc-reference-body');
    function draw(grade=null){
        body.replaceChildren(ccNode('p','muted',method==='grid'?'ГОСТ 31149-2014, таблица 1':'ГОСТ 32702.2-2014, приложение А'));
        if(grade!=null){
            const back=ccBtn('‹ Все эталоны',()=>draw(),'Вернуться к списку');
            const detail=ccNode('div','cc-reference-detail');
            const picture=ccNode('div','cc-reference-zoomviewport');
            const canvas=ccNode('div','cc-reference-zoomcanvas');
            canvas.append(ccReferenceImage(method,grade));
            picture.append(canvas);
            let scale=1;
            const zoomLabel=ccNode('span','cc-reference-zoomlabel','100%');
            const setScale=value=>{
                scale=Math.max(1,Math.min(4,value));
                canvas.style.width=Math.round(scale*100)+'%';
                canvas.style.height=Math.round(scale*100)+'%';
                zoomLabel.textContent=Math.round(scale*100)+'%';
                zoomOut.disabled=scale<=1;
                zoomIn.disabled=scale>=4;
            };
            const zoomOut=ccBtn('−',()=>setScale(scale-0.5),'Уменьшить эталон');
            const zoomIn=ccBtn('+',()=>setScale(scale+0.5),'Увеличить эталон');
            const zoomControls=ccNode('div','cc-reference-zoomcontrols');
            zoomControls.append(zoomOut,zoomLabel,zoomIn);
            detail.append(back,ccNode('strong','','Балл '+grade),zoomControls,picture,ccNode('p','',ccReferenceData[method][grade][0]));
            setScale(1);
            body.append(detail);return;
        }
        const grid=ccNode('div','cc-reference-grid');
        for(const [grade,[description,asset]] of ccReferenceData[method].entries()){
            const card=ccBtn('',()=>draw(grade),'Балл '+grade);card.className='cc-reference-card';
            card.append(ccNode('strong','','Балл '+grade),ccReferenceImage(method,grade));
            // Even grade 5 without an illustration opens its description in detail.
            card.setAttribute('aria-label','Балл '+grade+(asset?'':' · Описание'));
            grid.append(card);
        }
        body.append(grid);
    }
    dialog._ccSetMethod=next=>{if(dialog.dataset.method===next)return;method=next;dialog.dataset.method=next;heading.textContent='Фотоэталоны · '+ccMethodLabels[next];draw();};
    dialog._ccSetMethod(method);
    dialog.append(header,body);
    document.body.append(dialog);
    const width=Math.min(612,innerWidth-24),height=Math.min(704,innerHeight-30);
    v44Bounds(dialog,24,(innerHeight-height)/2,width,height);
    v44Floating(dialog,header);
    dialog.addEventListener('keydown',event=>{if(event.key==='Escape')dialog.remove();});
    const fit=()=>{if(!dialog.isConnected){window.removeEventListener('resize',fit);return;}const r=dialog.getBoundingClientRect();v44Bounds(dialog,r.left,r.top,r.width,r.height);};
    window.addEventListener('resize',fit);
    header.querySelector('button').focus();
}
