'use strict';
/* v32 - grouped batch actions, restored linked-macro hover, reliable shape editing. */
const v32OldArrangement=renderArrangement;
renderArrangement=function(){
 v32OldArrangement();
 const root=$('arrangeView');if(!root)return;
 const create=root.querySelector('[data-batch-action="create"]'),bulk=root.querySelector('#v30BulkCreate');
 if(create&&bulk){create.after(bulk);bulk.classList.add('primary','v32SeriesButton');create.classList.add('v32SingleButton')}
};
// v30 had incorrectly disabled detection of spatial macro links for every
// drawing mode. The small pinned editor still owns the popup while open.
macroAt=function(p,at){if(v31PopupLocked)return null;return v30RealMacroAt(p,at)};
v28MacroHover=function(e){if(v31PopupLocked)return;return v30PreviousMacroHover(e)};
// Alt+click selects a saved shape and activates the established edit gesture.
// Once selected, a normal drag of its vertices/inside cannot draw a new shape.
window.APP_DEBUG_V32={version:'v32',editing:()=>window.v28Editing,macro:()=>v31PopupId};
