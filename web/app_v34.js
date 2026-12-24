'use strict';
/* v34. Unify gallery folding, put macro placement beside the Macro heading,
   and provide purposeful keyboard navigation in the macro-location workspace.
   Existing images, macro links, photo records and .ccproj format stay intact. */

// All nonempty overview galleries are foldable, not only galleries with 3+
// photos. Keep v30OverviewOpen as the single source of the expansion state.
// The two headings get exactly the same arrow, alignment and hit area.
const v34OriginalList = renderList;
renderList = function () {
  v34OriginalList();
  if (moduleName !== 'analysis') return;
  const root = $('photoList');
  if (!root) return;
  for (const group of root.querySelectorAll('.v19Sample[data-sample-box]')) {
    const sid = group.dataset.sampleBox;
    for (const kind of ['Overview', 'Macro']) {
      const section = group.querySelector('.v19' + kind + 'Section');
      const title = section?.querySelector(':scope > .v19LaneTitle');
      if (!title) continue;
      const arrow = title.querySelector('.v33FoldArrow');
      const count = section.querySelectorAll('.photoCard[data-photo]').length;
      const foldable = kind === 'Macro' || count > 0;
      if (kind === 'Overview') {
        section.classList.toggle('v30FoldOverview', foldable);
        const opened = v30OverviewOpen.has(sid);
        section.classList.toggle('v30FoldClosed', foldable && !opened);
        title.setAttribute('aria-expanded', String(opened));
        title.onclick = e => {
          e.preventDefault();
          e.stopPropagation();
          if (v30OverviewOpen.has(sid)) v30OverviewOpen.delete(sid);
          else v30OverviewOpen.add(sid);
          renderList();
        };
      }
      title.classList.add('v34LaneTitle');
      title.setAttribute('role', foldable ? 'button' : 'group');
      if (foldable) title.tabIndex = 0;
      else title.removeAttribute('tabindex');
      if (arrow) {
        const open = title.getAttribute('aria-expanded') === 'true';
        arrow.textContent = foldable ? (open ? '▾' : '▸') : '';
        arrow.classList.toggle('v33FoldSpacer', !foldable);
      }
    }
  }
};

// The location workspace is an existing application state; do not create a
// competing editor. Select the first *macro* photograph immediately on entry.
function v34MacroPhotos(sampleId) {
  return project.photos.filter(p => p.sampleId === sampleId && p.type === 'macro');
}
function v34OpenMacroAreas(sampleId, overviewId = null) {
  const candidates = v34MacroPhotos(sampleId);
  openMacroDesk(sampleId, overviewId);
  if (moduleName !== 'prep' || prepSubmode !== 'macrodesk') return;
  const first = candidates[0];
  deskPendingLink = null;
  deskActiveLinkId = null;
  deskMacroId = first?.id || null;
  deskColorSelection.clear();
  deskSelectionAnchor = deskMacroId;
  if (first) deskColorSelection.add(first.id);
  renderMacroDesk();
}
// The older Processing shortcut enters through openMacroDesk() directly.
// Initialise the first macro for every fresh entry, not only via the new icon.
const v34OriginalSubmodeUI = submodeUI;
let v34DeskWasOpen = false;
submodeUI = function () {
  const entering = moduleName === 'prep' && prepSubmode === 'macrodesk';
  if (entering && !v34DeskWasOpen && deskSampleId) {
    const first = v34MacroPhotos(deskSampleId)[0];
    deskMacroId = first?.id || null;
    deskColorSelection.clear();
    deskSelectionAnchor = deskMacroId;
    if (first) deskColorSelection.add(first.id);
  }
  const result = v34OriginalSubmodeUI();
  v34DeskWasOpen = moduleName === 'prep' && prepSubmode === 'macrodesk';
  return result;
};
// Menu from the sample's ellipsis or RMB uses the same operation as the
// magnifier in the expanded sample, instead of a differently named command.
const v34OldSampleMenu = sampleContextItemsV10;
sampleContextItemsV10 = function (id) {
  return v34OldSampleMenu(id).map(row =>
    row && /^(?:Разместить макро|Разметить макро|Разметить участки макро)$/.test(row[0])
      ? ['Разметить участки макро', () => v34OpenMacroAreas(id)]
      : row
  );
};

const v34OriginalArrangement = renderArrangement;
renderArrangement = function () {
  v34OriginalArrangement();
  if (moduleName !== 'prep' || prepSubmode !== 'arrange') return;
  const root = $('arrangeView');
  if (!root) return;
  for (const sample of root.querySelectorAll('.batchSample[data-drop-sample]')) {
    const sid = sample.dataset.dropSample;
    const macros = v34MacroPhotos(sid);
    const lane = sample.querySelector('.v19ArrangeMacro');
    const heading = lane?.querySelector(':scope > .v19LaneTitle');
    const free = lane?.querySelector('.v21FreeMacro');
    // A large dashed + tile is useful only until the first Macro is assigned.
    // Never remove the underlying drag/drop handlers of the macro lane.
    if (free) free.hidden = macros.length > 0;
    if (!heading) continue;
    heading.querySelectorAll('.v28MacroAction,.v34MacroAreasBtn').forEach(el => el.remove());
    if (!macros.length) continue;
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'v34MacroAreasBtn';
    action.title = 'Разметить участки макро';
    action.setAttribute('aria-label', 'Разметить участки макро для образца');
    action.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    const label = heading.querySelector('strong');
    if (label) label.after(action);
    else heading.prepend(action);
    action.onclick = ev => {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      v34OpenMacroAreas(sid);
    };
  }
};

// Do not hide the drop target itself when the dashed + tile is removed. A
// single existing macro must still be able to accept more photographs.

const v34DeskTab = $('prepMacrodesk');
if (v34DeskTab) v34DeskTab.textContent = 'Разметить участки макро';
const v34OriginalDesk = renderMacroDesk;
renderMacroDesk = function () {
  v34OriginalDesk();
  if (moduleName !== 'prep' || prepSubmode !== 'macrodesk') return;
  const root = $('macroDesk');
  root?.querySelector('.deskTop strong')?.replaceChildren('Разметка участков макро');
  const help = root?.querySelector('.deskTop [data-prep-help="macrodesk"]');
  if (help) help.setAttribute('aria-label', 'Разметка участков макро: управление и клавиши');
  const chosen = deskMacroId && root?.querySelector('[data-desk-macro="' + CSS.escape(deskMacroId) + '"]');
  chosen?.setAttribute('aria-current', 'true');
};
// Updated in-place in the existing '?' help system.
prepHelpV06.macrodesk = `<h3>Разметка участков макро</h3><div class="prepHelpRows">
<b>ЛКМ по макро</b><span>Выбрать макрофотографию для нанесения на обзор</span>
<b>Tab</b><span>Следующая макрофотография (только в этом режиме)</span>
<b>Ctrl + Tab</b><span>Предыдущая макрофотография; в браузере сочетание может переключать вкладки</span>
<b>Shift + Tab</b><span>Предыдущая макрофотография, если Ctrl + Tab перехватывает браузер</span>
<b>ЛКМ по обзору</b><span>Точечная привязка, протягивание - выделение области</span>
<b>Перетаскивание</b><span>Перенести выбранное макро на обзор</span>
<b>Колесо / СКМ</b><span>Масштабировать / перемещать обзор</span>
</div>`;
prepHelpV06.macrolinks = prepHelpV06.macrolinks.replace(/Разметить макро/g, 'Разметить участки макро');

// In the location workspace Tab is an explicit photo navigator, not focus
// cycling. All other workspaces preserve ordinary browser Tab behaviour.
function v34SelectDeskMacro(delta) {
  const photos = v34MacroPhotos(deskSampleId);
  if (!photos.length) return false;
  const index = photos.findIndex(p => p.id === deskMacroId);
  const next = index < 0 ? (delta > 0 ? 0 : photos.length - 1)
    : (index + delta + photos.length) % photos.length;
  deskPendingLink = null;
  deskMacroId = photos[next].id;
  deskActiveLinkId = null;
  deskSelectionAnchor = deskMacroId;
  deskColorSelection.clear();
  deskColorSelection.add(deskMacroId);
  renderMacroDesk();
  $('macroDesk')?.querySelector('.deskMacroTile.selected')?.scrollIntoView({block:'nearest',inline:'nearest'});
  return true;
}
window.addEventListener('keydown', ev => {
  if (moduleName !== 'prep' || prepSubmode !== 'macrodesk' || ev.key !== 'Tab' || ev.altKey || ev.metaKey) return;
  if (document.querySelector('dialog[open],#modal:not([hidden])')) return;
  const target = ev.target;
  if (target?.closest?.('input,textarea,select,[contenteditable="true"]')) return;
  if (ev.ctrlKey) return; // Browser Ctrl+Tab is reserved for tab switching.
  const delta = ev.shiftKey ? -1 : 1;
  if (!v34SelectDeskMacro(delta)) return;
  ev.preventDefault();
  ev.stopPropagation();
  ev.stopImmediatePropagation();
}, true);

// Replace the long original label in the preparation sidebar if it appears.
const v34OldRenderSide = renderSide;
renderSide = function () {
  v34OldRenderSide();
  if (moduleName !== 'prep') return;
  const button = $('openDeskFromProcess');
  if (button) {
    button.textContent = 'Разметить участки макро';
    const p = selected();
    const sampleId = p?.sampleId;
    if (sampleId) button.onclick = () => v34OpenMacroAreas(sampleId, p.type === 'overview' ? p.id : null);
  }
};

window.APP_DEBUG_V34 = {
  version: 'v34',
  cycle: v34SelectDeskMacro,
  open: v34OpenMacroAreas,
  macroIds: v34MacroPhotos,
  overviewOpen: v30OverviewOpen,
  getMacroId: () => deskMacroId
};
