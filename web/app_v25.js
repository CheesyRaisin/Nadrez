'use strict';
/* v25 - сетка: ЛКМ добавляет, ПКМ стирает. Контекстное меню рабочей
 * фотографии не используется, существующие меню фототеки сохранены.
 * Основная модель сетки и формат .ccproj не изменяются. */

// Три компактных способа задания размера клетки. Поле произвольного
// размера всегда находится на той же строке вместо надписи «Своя».
const v25PreviousGridControls = v22GridControls;
v22GridControls = function(p, side) {
  v25PreviousGridControls(p, side);
  const grid = side.querySelector('.v22IntegratedGrid .v20IntegratedGrid');
  if (!grid) return;
  const old = grid.querySelector('.v24CellOptions');
  if (old) {
    const st = v19GridStorage(p), size = Number(st.cellMm);
    const selectedSize = size === 5 ? '5' : size === 10 ? '10' : 'custom';
    const row = document.createElement('div');
    row.className = 'v25CellOptions';
    row.innerHTML = '<span>Сторона клетки</span><div class="v25CellChoices" role="radiogroup" aria-label="Сторона клетки, мм">' +
      '<label><input type="radio" name="v25Cell" value="5">5 мм</label>' +
      '<label><input type="radio" name="v25Cell" value="10">10 мм</label>' +
      '<label class="v25CustomChoice"><input type="radio" name="v25Cell" value="custom">' +
      '<input class="v25CellValue" type="number" min="1" max="200" step="0.1" inputmode="decimal" aria-label="Произвольная сторона клетки в миллиметрах"><span>мм</span></label></div>';
    old.replaceWith(row);
    const edit = row.querySelector('.v25CellValue');
    edit.value = String(size);
    row.querySelector('input[type="radio"][value="' + selectedSize + '"]').checked = true;
    const own = row.querySelector('input[type="radio"][value="custom"]');
    const apply = value => {
      const num = Number(value);
      if (!Number.isFinite(num) || num < 1 || num > 200) {
        toast('Сторона клетки: от 1 до 200 мм');
        edit.value = String(v19GridStorage(p).cellMm);
        return;
      }
      v22SetCell(p, num);
    };
    for (const radio of row.querySelectorAll('input[type="radio"]')) {
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        if (radio.value === 'custom') {
          edit.focus();edit.select();
        } else apply(radio.value);
      });
    }
    edit.addEventListener('focus', () => {own.checked = true;});
    edit.addEventListener('input', () => {own.checked = true;});
    edit.addEventListener('change', () => apply(edit.value));
    edit.addEventListener('keydown', e => {
      if (e.key === 'Enter') {e.preventDefault();apply(edit.value);edit.blur();}
    });
  }
  // The legacy select remains hidden for old code which reads its value.
  // There is no persistent add/erase mode in the UI: the mouse button decides.
  grid.querySelector('.v24GridActions')?.remove();
  const oldMode = grid.querySelector('.v20Action');
  if (oldMode) oldMode.value = 'add';
  v20GridAction = 'add';
  const hint = grid.querySelector('.v22GridHint');
  if (hint) hint.textContent = 'ЛКМ: выделять клетки · ПКМ: стирать клетки выбранного вида. Удерживайте кнопку для кисти или свободного контура. Контур по точкам завершается Enter, Escape отменяет.';
  const small = grid.querySelector('.v20GridRow > small');
  if (small) small.textContent = 'ЛКМ + / ПКМ −';
};

// One grid pointer pipeline handles both physical mouse buttons. Remove old
// registered handlers, otherwise an RMB stroke would stop on the first move:
// the older pipeline checked only the left-button bit.
window.removeEventListener('pointerdown', v21GridDown, true);
window.removeEventListener('pointermove', v21GridMove, true);
let v25VertexErase = false;
function v25GridTarget(e) {
  return moduleName === 'analysis' && v21GridEnabled && e.target === canvas && !e.altKey && (e.button === 0 || e.button === 2);
}
function v25GridDown(e) {
  if (!v25GridTarget(e)) return;
  if(e.button===0){const point=screenToPhoto(pathPoint(e)),hit=v17HitLabel(v17LabelHits,point);if(hit&&e.shiftKey){v17DragStart(e,'label',hit.reference,point);return;}if(hit?.kind==='macro')return;}
  e.preventDefault();
  e.stopImmediatePropagation();
  const p = selected();
  if (!p) return;
  if (!v19GridGeometry(p)) {
    toast('Для сетки нужны масштаб и рабочая область');
    return;
  }
  const pt = v20PointAt(e);
  if (!pt) return;
  const mode = e.button === 2 ? 'erase' : 'add';
  if (v20Brush === 'vertices') {
    if (v53CloseHit(pt,v22Points,3,true)) {
      v53RememberFinish(pt,'grid');
      v22FinishVertices();
      return;
    }
    if (!v22Points.length&&v53RepeatFinish(pt,'grid'))return;
    if (!v22Points.length) {pushHistoryFor(p);v25VertexErase = mode === 'erase';}
    if(!v22Points.length||Math.hypot(pt.x-v22Points.at(-1).x,pt.y-v22Points.at(-1).y)*(mapping.scale||1)>2)v22Points.push(pt);
    v22Hover = pt;
    renderCanvas();
    return;
  }
  if (v21GridPointer) return;
  pushHistoryFor(p);
  v21GridPointer = {id: e.pointerId, button: e.button, mode,
    type: v20SelectedType(), kind: v20Brush, points: [pt], last: pt};
  try {canvas.setPointerCapture(e.pointerId);} catch (_) {}
  if (v20Brush === 'brush') v21CellUpdate(p, pt, mode, v21GridPointer.type);
  renderCanvas();
  v20UpdateGridTotal();
}
function v25GridMove(e) {
  const s = v21GridPointer;
  if (!s || moduleName !== 'analysis' || s.id !== e.pointerId) return;
  const pressed = s.button === 2 ? (e.buttons & 2) : (e.buttons & 1);
  if (!pressed) {v21GridEnd(e);return;}
  e.preventDefault();e.stopImmediatePropagation();
  const q = v20PointAt(e);
  if (!q) return;
  if (s.kind === 'brush') v21StrokeSegment(s.last, q);
  else if (Math.hypot(q.x - s.last.x, q.y - s.last.y) > Math.max(1, 2 / mapping.scale)) s.points.push(q);
  s.last = q;
  renderCanvas();
  v20UpdateGridTotal();
}
window.addEventListener('pointerdown', v25GridDown, true);
window.addEventListener('pointermove', v25GridMove, true);

// The polygon tool reads the historic action variable on Enter. Retain the
// button with which the polygon was begun, not the last button pressed.
const v25OldFinishVertices = v22FinishVertices;
v22FinishVertices = function() {
  v20GridAction = v25VertexErase ? 'erase' : 'add';
  try {return v25OldFinishVertices();}
  finally {v20GridAction = 'add';v25VertexErase = false;}
};

// No menu on empty photo area in Analysis. Preserve the useful historical
// RMB deletion when the cursor is over an existing defect outside grid mode.
window.addEventListener('contextmenu', e => {
  if (moduleName !== 'analysis' || !e.target.closest?.('#viewport')) return;
  if (!v21GridEnabled && e.target === canvas) {
    const p = selected();
    if (p && v13HitDefect(p, screenToPhoto(pathPoint(e)))) return;
  }
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  const menu = $('appContext');if (menu) menu.hidden = true;
}, true);

window.APP_DEBUG_V25 = {
  version: 'v25',
  buttons: () => ({left: 'add',right: 'erase'}),
  state: () => ({active: v21GridEnabled,stroke: v21GridPointer?.mode || null,
    tool: v20Brush,cell: selected() ? v19GridStorage(selected()).cellMm : null})
};
$('aboutBtn').onclick = e => {
  e.stopPropagation();
  $('helpBody').innerHTML = '<h3>Анализ внешнего вида покрытий · v25</h3><p>Сеточная разметка: ЛКМ добавляет, ПКМ стирает клетки. Правый щелчок по рабочей области не открывает контекстное меню. Размер клетки: 5 мм, 10 мм или произвольное значение.</p><p>Модуль «База» без изменений.</p>';
  positionPopup($('helpPanel'), $('aboutBtn'));
};
renderSide();
