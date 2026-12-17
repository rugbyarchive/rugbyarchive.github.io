/* Semantics for the existing virtual tables; no data or layout transformation. */
(function () {
  'use strict';
  window.RUGBY_TABLE = function (head, body, total, first, label, cards) {
    var table = head.closest('[data-rugby-table],.matchtable');
    if (!table) {
      table = document.createElement('div'); table.dataset.rugbyTable = '';
      head.parentNode.insertBefore(table, head);
      table.appendChild(head); table.appendChild(body.parentNode);
    }
    table.setAttribute('role', cards ? 'region' : 'table');
    table.setAttribute('aria-label', label);
    // The focusable scroll container is a direct child of the table.
    // It owns the row group. The inner positioning layer has no table role.
    var wrap = body.parentElement;
    var scrolling = wrap && wrap.classList.contains('tablewrap');
    if (cards) {
      if (scrolling) wrap.setAttribute('role', 'region');
      table.removeAttribute('aria-rowcount'); table.removeAttribute('aria-colcount');
      head.removeAttribute('role'); head.removeAttribute('aria-rowindex');
      body.removeAttribute('role'); return;
    }
    table.setAttribute('aria-rowcount', total + 1);
    var columnCount = head.children.length - (head.querySelector('.c-filler') ? 1 : 0);
    table.setAttribute('aria-colcount', columnCount);
    head.setAttribute('role', 'row'); head.setAttribute('aria-rowindex', '1');
    Array.from(head.children).forEach(function (cell, column) {
      if (cell.classList.contains('c-filler')) {
        cell.removeAttribute('role'); cell.setAttribute('aria-hidden', 'true'); return;
      }
      if (cell.tagName === 'BUTTON') {
        var header = document.createElement('span'); header.className = 'accessible-column';
        var wasFocused = document.activeElement === cell;
        cell.replaceWith(header); header.appendChild(cell);
        if (wasFocused) cell.focus({preventScroll:true});
        cell = header;
      }
      var sort = cell.querySelector('button[data-key],button[data-opp-sort]');
      if (sort && !sort.hasAttribute('aria-describedby')) {
        var hint = document.createElement('span');
        hint.id = head.id + '-sort-hint-' + column;
        hint.hidden = true;
        hint.textContent = sort.title;
        sort.setAttribute('aria-describedby', hint.id);
        if (sort.dataset.direction) cell.setAttribute('aria-sort', sort.dataset.direction);
        cell.appendChild(hint);
      }
      cell.setAttribute('role', 'columnheader'); cell.setAttribute('aria-colindex', column + 1);
    });
    if (scrolling) wrap.setAttribute('role', 'rowgroup');
    body.setAttribute('role', scrolling ? 'presentation' : 'rowgroup');
    var index = first + 2;
    Array.from(body.children).forEach(function (row) {
      if (row.classList.contains('drawer')) {
        var detail = document.createElement('div'), cell = document.createElement('div');
        detail.className = 'detail-table-row'; cell.setAttribute('role', 'cell');
        cell.setAttribute('aria-colspan', columnCount);
        row.replaceWith(detail); detail.appendChild(cell); cell.appendChild(row); row = detail;
      } else {
        Array.from(row.children).forEach(function (cell, column) {
          if (cell.classList.contains('c-filler')) {
            cell.removeAttribute('role'); cell.setAttribute('aria-hidden', 'true'); return;
          }
          cell.setAttribute('role', 'cell'); cell.setAttribute('aria-colindex', column + 1);
        });
      }
      row.setAttribute('role', 'row'); row.setAttribute('aria-rowindex', index++);
    });
    var spacer = body.parentNode.querySelector('.tablespacer');
    if (spacer) spacer.setAttribute('aria-hidden', 'true');
  };
})();

/* Keep the accessible state of segmented buttons in step with their visible selection. */
(function () {
  'use strict';
  function install() {
    document.querySelectorAll('.segbtns, #f-era.chips, #f-dow.chips').forEach(function (group) {
      var labels = {
        'f-era': 'Decade', 'f-dow': 'Day of week', 'f-wc': 'World Cup',
        'f-full': 'Full international', 'f-mclass': 'Sides', 'f-elig': 'Counts towards rankings',
        'f-view': 'Perspective', 'f-density': 'Row spacing', 'speed': 'Playback speed',
        'f-dormant': 'Teams with no recent match', 'f-basis': 'Scores shown', 'f-show': 'Matches shown'
      };
      var namedBy = {'f-side': 'side-label', 'f-result': 'result-label'}[group.id];
      if (namedBy) group.setAttribute('aria-labelledby', namedBy);
      else if (labels[group.id]) group.setAttribute('aria-label', labels[group.id]);
      if (group.hasAttribute('aria-label') || group.hasAttribute('aria-labelledby')) {
        group.setAttribute('role', 'group');
      }
      function sync() {
        group.querySelectorAll('button').forEach(function (button) {
          button.setAttribute('aria-pressed', String(button.classList.contains('on')));
        });
      }
      sync();
      new MutationObserver(sync).observe(group, {attributes:true, attributeFilter:['class'], childList:true, subtree:true});
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, {once:true});
  else install();
})();
