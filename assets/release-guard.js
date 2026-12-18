(function () {
  'use strict';
  // This small recovery bootstrap does not interpret archive data. Keep it compatible
  // across releases so an old page can explain a rejected script and reload.
  var framedReport = self !== top && /\/report\.html$/.test(location.pathname);
  var failed = false, optionalFailures = Object.create(null), failedResources = Object.create(null);
  function showDirectReport() {
    if (!framedReport) return false;
    var form = document.getElementById('report-form'); if (form) form.remove();
    var loading = document.getElementById('report-loading');
    if (loading && !document.getElementById('report-open-direct')) {
      loading.hidden = false;
      loading.textContent = 'Open this page directly to send feedback to the archive.';
      var link = document.createElement('a'); link.id = 'report-open-direct';
      link.href = location.href; link.target = '_blank'; link.rel = 'noopener noreferrer';
      link.className = 'ghostbtn'; link.textContent = 'Open feedback form in a new tab';
      loading.appendChild(document.createElement('br')); loading.appendChild(link);
    }
    return true;
  }
  function show() {
    if (!document.body || document.getElementById('release-error')) return;
    var box = document.createElement('div');
    box.id = 'release-error'; box.setAttribute('role', 'alert');
    box.style.cssText = 'padding:16px;background:#fff;color:#111;border:2px solid #173b60;font:16px/1.5 sans-serif;position:relative;z-index:10000';
    box.appendChild(document.createTextNode('Some page files could not load together. Refresh to get a matching version. Your saved links and filters will be kept. '));
    var button = document.createElement('button'); button.type = 'button';
    button.textContent = 'Refresh page';
    button.style.cssText = 'font:inherit;min-height:44px;padding:8px 12px;margin:4px;--t-accent:#173b60;color:#111;background:#f2f2f2;border:1px solid #333';
    button.addEventListener('click', async function () {
      button.disabled = true; button.textContent = 'Refreshing…';
      // Replace failed HTTP-cache entries before a new document tries the
      // same asset URLs. These responses are never executed or interpreted.
      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 8000);
      await Promise.allSettled(Object.keys(failedResources).map(function (src) {
        return fetch(src, {cache:'reload', credentials:'same-origin', signal:controller.signal})
          .then(function (response) { return response.arrayBuffer(); });
      }));
      clearTimeout(timer);
      var url = new URL(location.href); url.searchParams.set('reload', String(Date.now()));
      location.replace(url.href);
    });
    box.appendChild(button); document.body.insertBefore(box, document.body.firstChild);
  }
  function block() {
    if (!failed) return;
    ['app', 'loading', 'dataerror', 'report-form', 'report-loading'].forEach(function (id) {
      var element = document.getElementById(id); if (element) element.hidden = true;
    });
  }
  window.RUGBY_RELEASE_ERROR = function (optional, url) {
    if (framedReport) { showDirectReport(); return; }
    if (!optional) failed = true;
    else optionalFailures[url || "unknown"] = true;
    show(); block();
  };
  window.RUGBY_RELEASE_RECOVERED = function (url) {
    delete optionalFailures[url];
    var box = document.getElementById('release-error');
    if (!failed && !Object.keys(optionalFailures).length && box) box.remove();
  };
  document.addEventListener('error', function (event) {
    var script = event.target;
    if (script && script.tagName === 'SCRIPT' && script.integrity) {
      var source = new URL(script.dataset.releaseUrl || script.src, document.baseURI);
      // These optional tables have their own inline retry with pinned integrity.
      if (script.dataset.optional === 'true' && source.origin === location.origin) {
        if (source.pathname === '/data/rankings-official.js' && document.getElementById('official-status')) return;
        if (source.pathname === '/data/ranking-records.js' && document.getElementById('ranking-records-data')) return;
        if (source.pathname === '/data/match-evidence.js' && document.getElementById('match-evidence-data')) return;
        if (source.pathname === '/data/legacy-match-links.js' && document.getElementById('legacy-match-data')) return;
        if (source.pathname === '/data/recorded-references.js' && document.getElementById('recorded-reference-data')) return;
      }
      if (source.origin === location.origin) failedResources[source.href] = true;
      window.RUGBY_RELEASE_ERROR(script.dataset.optional === 'true', script.dataset.releaseUrl || script.src);
    }
  }, true);
  document.addEventListener('DOMContentLoaded', function () { if (showDirectReport()) return; if (failed) { show(); block(); } });
})();
