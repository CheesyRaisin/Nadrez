// Transcribed from the provided original reference scans, not inferred from area.
const ccReferenceData={
    grid:[
        ['Края надрезов полностью гладкие; ни один из квадратов в решетке не отслоился',true],
        ['Отслоение мелких чешуек покрытия на пересечении надрезов. Площадь отслоений немного превышает 5 % площади решетки',true],
        ['Покрытие отслоилось вдоль краев и/или на пересечении надрезов. Площадь отслоений немного превышает 5 %, но не более 15 % площади решетки',true],
        ['Покрытие отслоилось вдоль краев надрезов частично или полностью широкими полосами и/или отслоилось частично или полностью на различных частях квадратов. Площадь отслоений превышает 15 %, но не более 35 % площади решетки',true],
        ['Покрытие отслоилось вдоль краев надрезов широкими полосами и/или некоторые квадраты отделились частично или полностью. Площадь отслоений превышает 35 %, но не более 65 % площади решетки',true],
        ['Любая степень отслаивания, которую нельзя классифицировать 4-ым баллом шкалы',false]
    ],
    x:[
        ['Отсутствие отслаивания или удаления покрытия',true],
        ['Следы отслаивания или удаления покрытия вдоль надрезов или в местах их пересечения',true],
        ['Выкрашивание покрытия вдоль любого из надрезов шириной до 1,5 мм',true],
        ['Выкрашивание покрытия на большом количестве надрезов шириной до 3,0 мм',true],
        ['Удаление покрытия с большей площади X-образного надреза',true],
        ['Удаление покрытия за пределами X-образного надреза',true]
    ]
};

// The reference set is complete: grid 0-4, X 0-5. Grid 5 has a description only.
function ccReferenceImage(method,grade) {
    const item=ccReferenceData[method]?.[grade];
    if(!item || !item[1]) return ccNode('span','cc-reference-empty','Нет рисунка');
    const image=document.createElement('img');
    image.className='cc-reference-art';
    image.alt='Эталон: '+ccMethodLabels[method]+', балл '+grade;
    image.loading='lazy';
    image.decoding='async';
    image.addEventListener('error',()=>{
        if(image.isConnected)image.replaceWith(ccNode('span','cc-reference-empty','Эталон недоступен'));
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
