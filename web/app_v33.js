'use strict';
/* v33: consistent Overview/Macro disclosure, context-aware macro preview,
   one-click return from Alt editing to drawing. Project file format unchanged. */

// 1. The two photo classes share the same left-aligned disclosure indicator.
// The old macro button is redundant: the complete row already toggles in v24.
const v33PreviousRenderList = renderList;
renderList = function() {
  v33PreviousRenderList();
  if (moduleName !== 'analysis') return;
  const root = $('photoList'); if (!root) return;
  for (const sample of root.querySelectorAll('.v19Sample')) {
    for (const kind of ['Overview', 'Macro']) {
      const section = sample.querySelector('.v19' + kind + 'Section');
      const title = section?.querySelector(':scope > .v19LaneTitle');
      if (!title) continue;
      // The original macro toggle and new overview toggle both remain on the row.
      title.querySelectorAll('.v21MacroExpand, .v30FoldArrow, .v33FoldArrow').forEach(el => el.remove());
      const canFold = kind === 'Macro' || section.classList.contains('v30FoldOverview');
      const open = title.getAttribute('aria-expanded') === 'true';
      const arrow = document.createElement('span');
      arrow.className = 'v33FoldArrow' + (canFold ? '' : ' v33FoldSpacer');
      arrow.setAttribute('aria-hidden','true');
      arrow.textContent = canFold ? (open ? '▾' : '▸') : '';
      title.prepend(arrow);
      title.classList.add('v33LaneTitle');
      title.setAttribute('role', canFold ? 'button' : 'group');
      if (canFold) title.setAttribute('tabindex','0');
      else title.removeAttribute('tabindex');
    }
  }
};
// The two disclosure headers also support Enter/Space, not only a mouse click.
window.addEventListener('keydown', ev => {
  if (moduleName !== 'analysis' || !['Enter',' '].includes(ev.key)) return;
  const title = ev.target.closest?.('#photoList .v33LaneTitle[role="button"]');
  if (!title) return;
  ev.preventDefault(); title.click();
}, true);

// 2. Macro hover. If there is an OVERVIEW defect inside a macro link area,
// the preview must only appear over the small macro label. Clicking that label
// still opens the intentionally pinned/annotatable preview from v31.
function v33SegmentsIntersect(a,b,c,d) {
  const o=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  const s1=o(a,b,c),s2=o(a,b,d),s3=o(c,d,a),s4=o(c,d,b);
  if (s1*s2<0&&s3*s4<0) return true;
  const on=(p,q,r)=> Math.abs(o(p,q,r))<1e-7 && r.x>=Math.min(p.x,q.x)-1e-7 && r.x<=Math.max(p.x,q.x)+1e-7 && r.y>=Math.min(p.y,q.y)-1e-7 && r.y<=Math.max(p.y,q.y)+1e-7;
  return on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}
function v33AreasOverlap(points,region) {
  if (!points?.length || !region?.length) return false;
  if (points.some(p=>insidePoly(p.x,p.y,region))) return true;
  if (region.some(p=>insidePoly(p.x,p.y,points))) return true;
  if(points.length>=2)for(let i=0;i<points.length;i++)for(let j=0;j<region.length;j++)if(v33SegmentsIntersect(points[i],points[(i+1)%points.length],region[j],region[(j+1)%region.length]))return true;
  return false;
}
function v33MacroHasOverviewMark(overview, macro) {
  if (overview?.type !== 'overview' || !macro) return false;
  const marks=overview.defects||[];
  if (!marks.length) return false;
  const links=macroLinksFor(macro,overview.id)||[];
  for (const l of links) {
    if (l.kind==='point' && l.point) {
      const radius=22/Math.max(mapping.scale||1,.001);
      for(const d of marks) {
        if(d.point&&Math.hypot(d.point.x-l.point.x,d.point.y-l.point.y)<=radius)return true;
        if(d.points?.length>=3 && insidePoly(l.point.x,l.point.y,d.points))return true;
        if(d.points?.some(q=>Math.hypot(q.x-l.point.x,q.y-l.point.y)<=radius))return true;
      }
    } else if(l.kind==='area'&&l.points?.length>=3) {
      for(const d of marks) {
        if(d.point&&insidePoly(d.point.x,d.point.y,l.points))return true;
        if(d.points?.length>=3&&v33AreasOverlap(d.points,l.points))return true;
      }
    }
  }
  return false;
}
function v33MacroLabelAt(photoPoint) {
  const hit=v17HitLabel(v17LabelHits,photoPoint);
  if(hit?.kind!=='macro')return null;
  const m=photoById(hit.id);
  return m?.type==='macro'?m:null;
}
const v33PreviousMacroAt=macroAt;
macroAt=function(photo,point) {
  const m=v33PreviousMacroAt(photo,point);
  if(!m)return null;
  return v33MacroHasOverviewMark(photo,m) && v33MacroLabelAt(point)?.id!==m.id?null:m;
};
function v33PreviewMacroLabel(m,e) {
  if(v31PopupLocked)return;
  const el=$('macroPreview');if(!el)return;
  if(m.id===hoveredMacroId && (!el.hidden||macroHoverTimer))return;
  clearTimeout(macroHoverTimer);
  if(typeof v23CancelNormal==='function')v23CancelNormal();
  hoveredMacroId=m.id;
  const x=e.clientX,y=e.clientY;
  macroHoverTimer=setTimeout(()=>{
    macroHoverTimer=null;
    if(hoveredMacroId!==m.id||moduleName!=='analysis'||v31PopupLocked)return;
    el.innerHTML='<div class="v11PreviewImage"><img src="'+h(m.data)+'" draggable="false" alt=""></div><div><strong>'+h(m.label||m.name)+'</strong></div>';
    el.hidden=false;
    if(typeof v18PreviewEnhance==='function')v18PreviewEnhance(el,m.id);
    el.style.left=Math.max(8,Math.min(innerWidth-el.offsetWidth-8,x+18))+'px';
    el.style.top=Math.max(8,Math.min(innerHeight-el.offsetHeight-8,y+18))+'px';
  },280);
}
// v30PreviousMacroHover is the original drawing-safe implementation from v28.
v28MacroHover=function(e) {
  if(v31PopupLocked||moduleName!=='analysis'||e.target!==canvas)return;
  const p=selected();if(!p||p.type!=='overview'||e.buttons)return;
  const photoPt=screenToPhoto(pathPoint(e));
  const labelMacro=v33MacroLabelAt(photoPt);
  if(labelMacro){v33PreviewMacroLabel(labelMacro,e);return;}
  // The filtered macroAt suppresses preview from the body of a marked area.
  // Otherwise keep the original behaviour and timeout.
  return v30PreviousMacroHover(e);
};
// The legacy bubble-phase hover also calls macroAt(), so it sees the same
// protection whenever the drawing pipeline does not consume pointermove.

// 3. The original v28 capture handler intentionally swallows clicks outside
// edited shapes. app_v28 delegates that case to us, and we reuse the SAME
// pointerdown in the pre-existing v27 drawing handler.
window.v33ReturnToDraw = function(ev,pt) {
  if(!window.v28Editing||v28Mode!=='objects'||moduleName!=='analysis'||ev.button!==0||ev.altKey||ev.shiftKey)return false;
  const p=selected();if(!p||v17DefectHit(p,pt))return false;
  // Clicking a macro label still opens its pinned small editor.
  if(v33MacroLabelAt(pt))return false;
  selectedDefect=null;
  v28SetEditing(false);
  // The v27 capture listener has already run for this event while editing
  // was enabled, so explicitly dispatch the original gesture once.
  if(v27DrawTools.has(tool))v27OnDown(ev);
  return true;
};
window.APP_DEBUG_V33={version:'v33',macroMarked:v33MacroHasOverviewMark,labels:()=>document.querySelectorAll('#photoList .v33LaneTitle').length};
