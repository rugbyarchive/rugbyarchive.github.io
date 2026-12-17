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
  // Keep the original citation in both views when its destination has gone away.
  var linkNotices = {
    "https://nationschampionshiprugby.com/en/match-centre/france-vs-fiji/291597": "Original match page now redirects to the competition homepage.",
    "https://www.rugbypass.com/live/switzerland-vs-tunisia/": "Original match listing is no longer available.",
    "https://nationschampionshiprugby.com/en/news/explained-how-does-nations-championship-finals-weekend-work": "Original schedule now redirects to the competition homepage."
  };
  function sourceNotice(url) {
    return Object.prototype.hasOwnProperty.call(linkNotices, url) ? linkNotices[url] : '';
  }
  window.RUGBY_SAFE={sourceNotice:sourceNotice,escape:escape,sourceURL:sourceURL,dateMarker:dateMarker,sourceLabel:sourceLabel};
})();
