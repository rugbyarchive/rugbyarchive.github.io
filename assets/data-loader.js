(function () {
  'use strict';
  var pending = Object.create(null), retries = Object.create(null);
  // Share in-flight requests, but let callers retry failures and reload shard globals.
  window.RUGBY_LOAD = function (url, onLateLoad) {
    var manifest = document.getElementById('release-integrity');
    var expected;
    try {
      var map = JSON.parse(manifest.textContent);
      var target = new URL(url, document.baseURI);
      var key = target.pathname.replace(/^\//, '');
      expected = Object.prototype.hasOwnProperty.call(map, key) ? map[key] : null;
      if (target.origin !== location.origin || typeof expected !== 'string' ||
          !/^sha256-[A-Za-z0-9+/]{43}=(?: sha256-[A-Za-z0-9+/]{43}=)*$/.test(expected)) {
        throw new Error('Unmatched data');
      }
    } catch (error) {
      if (window.RUGBY_RELEASE_ERROR) window.RUGBY_RELEASE_ERROR(true, String(url));
      return Promise.reject(new Error('Data version could not be checked'));
    }
    if (pending[url]) return pending[url];
    pending[url] = new Promise(function (resolve, reject) {
      var script = document.createElement('script'), done = false;
      var timer = setTimeout(function () {
        finish(false);
        // A late script can still execute after it is detached. Only a load
        // event from that integrity-checked script can signal a late success.
        if (typeof onLateLoad === 'function') {
          script.onload = function () {
            script.onload = null;
            if (window.RUGBY_RELEASE_RECOVERED) window.RUGBY_RELEASE_RECOVERED(target.href);
            onLateLoad();
          };
        }
      }, 15000);
      function finish(ok) {
        if (done) return;
        done = true; clearTimeout(timer); script.onload = script.onerror = null;
        delete pending[url]; script.remove();
        if (!ok) retries[url] = (retries[url] || 0) + 1;
        if (ok) {
          if (window.RUGBY_RELEASE_RECOVERED) window.RUGBY_RELEASE_RECOVERED(target.href);
          resolve();
        } else reject(new Error('Data could not load'));
      }
      script.onload = function () { finish(true); };
      script.onerror = function () { finish(false); };
      script.integrity = expected; script.crossOrigin = 'anonymous'; script.dataset.optional = 'true';
      script.dataset.releaseUrl = target.href;
      var request = new URL(target.href);
      // A rejected script can remain in the document's resource cache. A
      // fresh URL retries the same pinned bytes instead of replaying failure.
      if (retries[url]) request.searchParams.set('retry', Date.now() + '-' + retries[url]);
      script.src = request.href; document.head.appendChild(script);
    });
    return pending[url];
  };
})();
