(function () {
  'use strict';
  // This script runs before deferred data: a hung data request must not delay it.
  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('[data-retry]');
    if (button) { location.reload(); return; }
    var skip = event.target.closest && event.target.closest('.skip-link, [data-jump-results]');
    if (!skip) return;
    if (skip.hasAttribute('data-jump-results')) {
      var matches = document.querySelector('[data-result-view=matches]');
      if (matches) matches.click();
    }
    var target = document.querySelector(skip.getAttribute('href'));
    if (target && !target.getClientRects().length && skip.getAttribute('href') === '#meetwrap') {
      var opponents = document.getElementById('oppwrap');
      target = opponents && opponents.getClientRects().length ? opponents : document.getElementById('app');
    }
    if (!target || target.hidden) { event.preventDefault(); return; }
    event.preventDefault();
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'nearest'});
  });
  // Leave the long virtual match list without tabbing through every fixture.
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    var list = document.getElementById('tablewrap');
    var controls = document.getElementById('match-controls');
    if (!list || !controls || !list.contains(event.target)) return;
    if (event.target.closest('input, textarea, select, [contenteditable="true"], dialog')) return;
    event.preventDefault();
    controls.focus();
    controls.scrollIntoView({block:'nearest'});
  });
  setTimeout(function () {
    var loading = document.getElementById('loading');
    var error = document.getElementById('dataerror');
    if (!loading || loading.hidden || !error) return;
    window.__dataFailed = true;
    loading.hidden = true;
    error.hidden = false;
    error.setAttribute('role', 'alert');
  }, 15000);
})();
