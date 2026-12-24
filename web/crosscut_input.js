/* CrossCut input arbitration. Must load before platform capture handlers.
   Subject-specific gestures own events before legacy defect tooling. Native
   ruler, crop, calibration and middle-button pan still use platform handlers. */
'use strict';
for(const type of ['pointerdown','pointermove','pointerup','pointercancel','dblclick','contextmenu']){
    window.addEventListener(type,event=>{
        if(typeof ccRouteCanvasEvent==='function')ccRouteCanvasEvent(type,event);
    },true);
}
window.addEventListener('keydown',event=>{
    if(typeof ccRouteKey==='function')ccRouteKey(event);
},true);
