(function () {
  'use strict';
  function escape(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function sourceURL(value) {
    try { var url=new URL(value); return url.protocol==='https:' ? url.href : ''; }
    catch (_) { return ''; }
  }
  function dateMarker(uncertain) {
    return uncertain ? '<span class="date-uncertain" role="img" aria-label="Date uncertain" title="Date uncertain; see the match record notes">?</span>' : '';
  }
  function sourceLabel(source) {
    var host;
    try { host = new URL(source.url).hostname.replace(/^www\./, ''); }
    catch (_) { return source.label || 'Source'; }
    return source.label ? source.label + ' — ' + host : host;
  }
  window.RUGBY_SAFE={escape:escape,sourceURL:sourceURL,dateMarker:dateMarker,sourceLabel:sourceLabel};
})();
