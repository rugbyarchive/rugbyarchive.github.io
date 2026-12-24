(async function () {
  "use strict";
  var form = document.getElementById('report-form'), loading = document.getElementById('report-loading');
  var status = document.getElementById('report-status'), send = document.getElementById('report-send');
  // Keep the interactive form in its own browsing context. This is not an HTTP framing policy.
  if (window.self !== window.top) {
    form.remove();
    loading.textContent = 'Open this page directly to send feedback to the archive.';
    var direct = document.createElement('a');
    direct.id = 'report-open-direct'; direct.href = location.href;
    direct.target = '_blank'; direct.rel = 'noopener noreferrer';
    direct.className = 'ghostbtn'; direct.textContent = 'Open feedback form in a new tab';
    loading.appendChild(document.createElement('br')); loading.appendChild(direct);
    return;
  }

  var params=new URLSearchParams(location.search), general=params.get('general')==='1' && !params.has('match');
  var data=window.RUGBY_PAGE_META, id=params.get('match');
  function recover(message){
    loading.textContent=message;var back=document.createElement('a');back.href='index.html';back.className='ghostbtn';back.textContent='Find a match in the archive';loading.appendChild(document.createElement('br'));loading.appendChild(back);
  }
  var load = window.RUGBY_LOAD;
  function bucket(key){var h=0;for(var i=0;i<key.length;i++)h=(Math.imul(h,31)+key.charCodeAt(i))>>>0;return h%64;}
  async function find(key){window.RUGBY_REPORT_ROWS=null;await load(data.report_shards[bucket(key)]);return window.RUGBY_REPORT_ROWS && Object.prototype.hasOwnProperty.call(window.RUGBY_REPORT_ROWS,key)?window.RUGBY_REPORT_ROWS[key]:null;}
  if(!id && !general){recover('Open a match in the archive and choose “Report an error” to identify the fixture.');return;}
  if(!data && !general){recover('The match details could not load. Please refresh or find the match again.');return;}
  var row;
  if (!general) {
  try{
    row=await find(id);
    if(!row){
      await load(data.legacy_url);
      var alias=(window.RUGBY_MATCH_ID_ALIASES||{})[id]||(window.RUGBY_LEGACY_MATCH_IDS||{})[id];
      if(typeof alias==='string'){id=alias;row=await find(id);}
    }
  }catch(error){recover('The match details could not load. Please refresh or find the match again.');return;}
  var leicester = id === 'ENGA-PRT-2024-02-25-001';
  if (!row && (leicester || id === 'BRA-CHL-2020-10-25-001')) {
    recover(leicester ? 'England A v Portugal A on 25 February 2024 is excluded because neither side was a senior national team. '
      : 'Chile XV v Brazil XV on 25 October 2020 is excluded because both teams were representative sides. ');
    var reason = document.createElement('a');
    reason.href = leicester ? 'about.html#leicester-2024' : 'about.html#montevideo-2020';
    reason.textContent = 'Read the correction';
    loading.appendChild(document.createElement('br'));
    loading.appendChild(reason);
    return;
  }
  if(!row){recover('This match could not be identified in the current archive. Please find it again.');return;}
  }
  var fixture=general ? 'General site feedback' : row[0]+' — '+row[1]+' '+row[2]+'–'+row[3]+' '+row[4];
  var matchUrl = new URL(general ? 'about.html#feedback' : 'index.html', location.href);
  if (!general) matchUrl.hash = 'match=' + encodeURIComponent(id);
  if (general) {
    id=''; send.textContent='Send feedback';
    document.getElementById('report-heading').textContent='Send general feedback';
    document.getElementById('report-intro').textContent='Share an idea, ask a question, or tell us about a problem with the site. No match selection is needed.';
    document.getElementById('report-match').hidden=true;
    document.querySelector('label[for=report-category]').textContent='What is your feedback about?';
    document.getElementById('report-category').innerHTML='<option value="">Choose a category</option><option>Using the site</option><option>Feature suggestion</option><option>Data or sources</option><option>Reuse question</option><option>Privacy or deletion request</option><option>Other</option>';
    document.querySelector('label[for=report-message]').textContent='Your message (required)';
    document.getElementById('report-message').placeholder='Tell us what you would like us to know.';
  }
  document.getElementById('report-fixture').value = fixture;
  document.getElementById('report-id').value = id;
  document.getElementById('report-url').value = matchUrl.href;
  // Only the return link includes the archive filters. The report field
  // and submitted match URL always identify the single canonical fixture.
  const back = document.getElementById('report-back');
  back.href = matchUrl.href;
  if (!general) {
    const nav = window.navigation;
    function reportSource() {
      try {
        const here = nav?.currentEntry;
        if (!here) return;
        const previous = nav.entries()[here.index - 1];
        if (!previous) return;
        const from = new URL(previous.url);
        if (from.origin !== location.origin ||
            (from.pathname !== matchUrl.pathname && from.pathname !== new URL('.', location.href).pathname)) return;
        const exact = previous.getState()?.archiveReport === location.href;
        // Editing a filter replaces the entry's state, but the entry key
        // stays the same. Remember only that key on this report visit.
        const visit = here.getState()?.reportVisit;
        if (exact && nav.updateCurrentEntry && (visit?.key !== previous.key || visit.url !== location.href)) {
          nav.updateCurrentEntry({state:{...here.getState(),reportVisit:{key:previous.key,url:location.href}}});
        } else if (!exact && (visit?.key !== previous.key || visit.url !== location.href)) return;
        return {exact, from};
      } catch { /* Standalone visits keep the direct match link. */ }
    }
    function setReturnLink() {
      const previous = reportSource();
      const filters = previous ? previous.from.hash.slice(1) :
        new URLSearchParams(location.hash.slice(1)).get('results');
      const destination = new URL(matchUrl);
      if (filters) {
        const params = new URLSearchParams(filters);
        params.delete('match');
        params.append('match', id);
        destination.hash = params.toString().replace(/\+/g, '%20');
      }
      back.href = destination.href;
    }
    setReturnLink();
    window.addEventListener('pageshow', event => { if (event.persisted) setReturnLink(); });
    back.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
          event.shiftKey || event.altKey || !reportSource()?.exact) return;
      event.preventDefault();
      history.back();
    });
  }
  document.getElementById('report-build').value = data && data.meta ? data.meta.built : '';
  loading.hidden = true; form.hidden = false;
  var endpoint = window.RUGBY_REPORT_ENDPOINT || '';
  var ready = /^https:\/\/formspree\.io\/f\/[a-zA-Z0-9]+$/.test(endpoint);
  send.disabled = !ready;
  if (!ready) status.textContent = 'Reports are not accepting submissions yet. Please check back soon.';
  var busy = false;
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!ready || busy || !form.reportValidity()) return;
    if (!document.getElementById('report-message').value.trim()) { status.textContent = general ? 'Please enter your message.' : 'Please describe the correction.'; return; }
    busy = true; send.disabled = true; status.textContent = 'Sending your report…';
    var controller = new AbortController(), timeout = setTimeout(function () { controller.abort(); }, 20000);
    try {
      var payload = new FormData(form);
      payload.set('fixture', fixture); payload.set('match_id', id); payload.set('match_url', matchUrl.href);
      var response = await fetch(endpoint, {method:'POST', body:payload, headers:{Accept:'application/json'}, signal:controller.signal});
      if (!response.ok) throw new Error('Rejected');
      status.textContent = general ? 'Thank you. Your feedback has been submitted for review.' : 'Thank you. Your report has been submitted for review. The match record has not been changed.';
      send.textContent = general ? 'Feedback submitted' : 'Report submitted';
    } catch (error) {
      status.textContent = error.name === 'AbortError' ? 'We could not confirm delivery. Your text is still here; please wait before trying again to avoid a duplicate report.' : 'The report could not be sent. Your text is still here. Please try again later.';
      send.disabled = false; busy = false;
    } finally { clearTimeout(timeout); }
  });
})();
