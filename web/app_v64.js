/* v64: reference overlay color. The original source and alpha mask remain unchanged. */
const v64FilterNS='http://www.w3.org/2000/svg';
function v64TintFilter(color,relief){
 let svg=document.getElementById('v64TintSVG');
 if(!svg){svg=document.createElementNS(v64FilterNS,'svg');svg.id='v64TintSVG';svg.setAttribute('width','0');svg.setAttribute('height','0');svg.style.cssText='position:absolute;pointer-events:none';svg.innerHTML='<defs><filter id="v64TintFilter" color-interpolation-filters="sRGB"><feColorMatrix type="matrix"/></filter></defs>';document.body.append(svg)}
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);
 // Retain distinct highlight/shadow tones for relief masks; preserve opacity exactly.
 const rows=rgb.map(c=>relief?[.2126*(.45*c+.25),.7152*(.45*c+.25),.0722*(.45*c+.25),0,.55*c]:[0,0,0,0,c]);
 svg.querySelector('feColorMatrix').setAttribute('values',[...rows,[0,0,0,1,0]].flat().join(' '));
 return 'url(#v64TintFilter)';
}
const v64OldPaint=v44PaintReference;
v44PaintReference=function(...args){const result=v64OldPaint(...args),el=v44Refs;if(!el)return result;const control=el.querySelector('#v64Tint'),bg=el.querySelector('#v61Background'),label=control?.closest('label'),enabled=!!(v44Overlay&&bg?.checked&&v44Reference?.overlaySrc);if(label)label.hidden=!enabled;if(control)control.disabled=!enabled;const img=view.querySelector('.v45ReferenceBox img');if(img)img.style.filter=enabled&&control?v64TintFilter(control.value,v44Reference.overlayKind==='experimental'):'none';return result};
const v64About=$('aboutBtn'),v64OldAbout=v64About.onclick;v64About.textContent='О программе · v64';v64About.title='Рабочая версия v64';v64About.onclick=e=>{v64OldAbout(e);if(!$('helpPanel').hidden)$('helpBody').innerHTML=$('helpBody').innerHTML.replace(/· v\d+/g,'· v64')};
renderSide();
