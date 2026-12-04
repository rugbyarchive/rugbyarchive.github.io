(function () {
  'use strict';
  var pending = Object.create(null);
  // Share in-flight requests, but let callers retry failures and reload shard globals.
  window.RUGBY_LOAD = function (url) {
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
      var timer = setTimeout(function () { finish(false); }, 15000);
      function finish(ok) {
        if (done) return;
        done = true; clearTimeout(timer); script.onload = script.onerror = null;
        delete pending[url]; script.remove();
        if (ok) {
          if (window.RUGBY_RELEASE_RECOVERED) window.RUGBY_RELEASE_RECOVERED(script.src);
          resolve();
        } else reject(new Error('Data could not load'));
      }
      script.onload = function () { finish(true); };
      script.onerror = function () { finish(false); };
      script.integrity = expected; script.crossOrigin = 'anonymous'; script.dataset.optional = 'true';
      script.src = url; document.head.appendChild(script);
    });
    return pending[url];
  };
})();
