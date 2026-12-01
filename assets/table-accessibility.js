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
    if (cards) {
      table.removeAttribute('aria-rowcount'); table.removeAttribute('aria-colcount');
      head.removeAttribute('role'); head.removeAttribute('aria-rowindex');
      body.removeAttribute('role'); return;
    }
    table.setAttribute('aria-rowcount', total + 1);
    table.setAttribute('aria-colcount', head.children.length);
    head.setAttribute('role', 'row'); head.setAttribute('aria-rowindex', '1');
    Array.from(head.children).forEach(function (cell, column) {
      if (cell.tagName === 'BUTTON') {
        var header = document.createElement('span'); header.className = 'accessible-column';
        var wasFocused = document.activeElement === cell;
        cell.replaceWith(header); header.appendChild(cell);
        if (wasFocused) cell.focus({preventScroll:true});
        cell = header;
      }
      cell.setAttribute('role', 'columnheader'); cell.setAttribute('aria-colindex', column + 1);
    });
    body.setAttribute('role', 'rowgroup');
    var index = first + 2;
    Array.from(body.children).forEach(function (row) {
      if (row.classList.contains('drawer')) {
        var detail = document.createElement('div'), cell = document.createElement('div');
        detail.className = 'detail-table-row'; cell.setAttribute('role', 'cell');
        cell.setAttribute('aria-colspan', head.children.length);
        row.replaceWith(detail); detail.appendChild(cell); cell.appendChild(row); row = detail;
      } else {
        Array.from(row.children).forEach(function (cell, column) { cell.setAttribute('role', 'cell'); cell.setAttribute('aria-colindex', column + 1); });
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
