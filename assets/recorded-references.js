(function () {
  'use strict';
  var pending, states = Object.create(null);
  var esc = window.RUGBY_SAFE.escape;
  function load() {
    if (window.RUGBY_RECORDED_REFERENCES) return Promise.resolve(window.RUGBY_RECORDED_REFERENCES);
    if (!pending) {
      pending = window.RUGBY_LOAD(document.getElementById('recorded-reference-data').dataset.src).then(function () {
        if (!window.RUGBY_RECORDED_REFERENCES) throw new Error('Reference data missing');
        return window.RUGBY_RECORDED_REFERENCES;
      }).catch(function (error) { pending = null; throw error; });
    }
    return pending;
  }
  function contents(mid) {
    var state = states[mid] || {}, message = '', list = '';
    if (state.loading) message = 'Loading recorded references…';
    else if (state.error) message = 'Recorded references could not load. Select the button again to retry.';
    else if (state.loaded) {
      var data = window.RUGBY_RECORDED_REFERENCES, keys = data.matches[mid] || [];
      message = keys.length ? 'Earlier research lists these books for this match. These attributions have not been rechecked for this release and do not verify every field. Some references concern a whole tour or group of matches. Only explicitly recorded page locators are included where available.' : 'No book reference is available in this summary for this match. This does not mean the match has no sources.';
      var pages = (data.pages || {})[mid] || {};
      var scopes = (data.scopes || {})[mid] || {};
      var scopeWords = {
        tour_aggregate: 'Earlier notes cite a tour aggregate. A tour total does not independently establish an individual fixture or its scoring breakdown. The source has not been rechecked for this release.',
        recorded_context: 'Earlier notes attribute material to this edition. Their scoring assumptions, date interpretation and other field claims have not been adjudicated here; the citation does not endorse those claims.',
        scoring: 'Earlier notes cite this edition for scoring breakdowns, not every match field.',
        scoring_no_dates: 'Earlier notes cite this edition for scoring breakdowns and explicitly exclude its dates. This is not a date citation.',
        tour_itinerary: 'Earlier notes cite a tour itinerary, not a match scoring ledger. Touring-side and venue decisions have not been rechecked here.',
        collection_scoring: 'Earlier notes cite scoring reports in this collection without identifying the individual edition. No edition or page is inferred.'
      };
      if (keys.length) {
        list = '<ul>' + keys.map(function (key) {
          var locators = pages[key] || [];
          return '<li><span>' + esc(data.books[key]) + '</span>' + (locators.length ? ' — recorded locator: ' + esc(locators.join('; ')) : '') + (scopeWords[scopes[key]] ? '<p>' + esc(scopeWords[scopes[key]]) + '</p>' : '') + '</li>';
        }).join('') + '</ul>';
        if (keys.some(function (key) { return (pages[key] || []).length; })) list += '<p>Page locators are copied as recorded. They may refer to a tour or group of matches and have not been checked against this particular match. Printed and PDF page numbers can differ.</p>';
      }
      var context = (data.contexts || {})[mid];
      if (context) list += '<h5>Recorded attribution limits</h5><p>' + esc(context) + '</p>';
      var descriptions = (data.descriptions || {})[mid] || [];
      if (descriptions.length) list += '<h5>Unresolved reference descriptions</h5><p>Earlier notes contain these descriptions. They are incomplete references, not resolved citations: the publisher, edition or exact page may be unknown, and some may be search hints. They have not been checked for this release and do not verify any match field.</p><ul>' + descriptions.map(function (description) { return '<li>' + esc(description) + '</li>'; }).join('') + '</ul>';

      var publishers = (data.publishers || {})[mid] || [];
      if (publishers.length) list += '<h5>Named sources in earlier notes</h5><p>Earlier notes name these publishers or services. No article link is supplied in this summary. These names have not been checked against the original reports for this release and do not establish which fields they support or whether they are independent sources.</p><ul>' + publishers.map(function (name) { return '<li>' + esc(name) + '</li>'; }).join('') + '</ul>';

      var links = ((data.links || {})[mid] || []).filter(function (url) {
        try { var u = new URL(url); return u.protocol === 'https:' && !u.username && !u.password; } catch (_) { return false; }
      });
      if (links.length) list += '<h5>Recorded web links</h5><p>Some links have not been reopened since the original research. Pages can move or change. Check the match notes for the evidence behind each result.</p><ul class="dnotes">' + links.map(function (url) {
        var notice = window.RUGBY_SAFE.sourceNotice(url);
        if (notice) return '<li>' + esc(url) + ' · ' + esc(notice) + '</li>';
        return '<li><a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(url) + '</a></li>';
      }).join('') + '</ul>';

    }
    return '<button type="button" class="linkbtn" aria-expanded="' + !!state.open + '" data-recorded-references="' + esc(mid) + '">' + (state.error ? 'Retry references' : state.open ? 'Hide recorded references' : 'Show recorded references') + '</button><div class="dnote" role="status"' + (state.open ? '' : ' hidden') + '>' + (message ? '<p>' + esc(message) + '</p>' : '') + list + '</div>';
  }
  window.RUGBY_REFERENCE_SECTION = function (mid) {
    return '<section class="dgroup wide"><h4>Earlier recorded references</h4><div data-reference-panel="' + esc(mid) + '">' + contents(mid) + '</div></section>';
  };
  function clipped(el) {
    var box = el.closest('.mobile-match-content, #tablewrap');
    var rect = el.getBoundingClientRect(), bounds = box && box.getBoundingClientRect();
    return rect.top < Math.max(0, bounds ? bounds.top : 0) ||
      rect.bottom > Math.min(innerHeight, bounds ? bounds.bottom : innerHeight);
  }
  function update(mid) {
    // Inserting references can push the next control off screen before
    // the table saves focus. Only follow an action the reader could see.
    var follow;

    document.querySelectorAll('[data-reference-panel]').forEach(function (panel) {
      if (panel.dataset.referencePanel !== mid) return;
      var active = document.activeElement;
      var focused = panel.contains(active);
      if (active && active.matches('.copylink, .report-link, .match-copy-url') &&
          panel.closest('.drawer') === active.closest('.drawer') && !clipped(active)) {
        follow = active.matches('.match-copy-url') ? '.match-copy-url' :
          active.matches('.copylink') ? '.copylink' : '.report-link';
      }
      panel.innerHTML = contents(mid);
      if (focused) panel.querySelector('button').focus({preventScroll:true});
    });
    document.dispatchEvent(new Event('rugby-reference-change'));
    var action = document.activeElement;
    if (follow && action && action.matches(follow) && clipped(action)) {
      action.scrollIntoView({block:'nearest', inline:'nearest'});
    }
  }
  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-recorded-references]');
    if (!button) return;
    var mid = button.dataset.recordedReferences, state = states[mid] || (states[mid] = {});
    if (state.loading || state.loaded) { state.open = !state.open; update(mid); return; }
    state.open = true; state.loading = true; state.error = false; update(mid);
    load().then(function () { state.loaded = true; }, function () { state.error = true; })
      .finally(function () { state.loading = false; update(mid); });
  });
})();
