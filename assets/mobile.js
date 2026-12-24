/* Phone-only navigation. Existing controls/data remain authoritative; every
   moved node returns to its original place when the desktop breakpoint wins. */
(function () {
  'use strict';
  var mq = matchMedia('(max-width:700px)'), undo = [], stop;
  var $ = function (s) { return document.querySelector(s); };
  // CSS may hide a focused navigation link before the media-change event fires.
  var lastFocused = document.activeElement;
  document.addEventListener('focusin',function(e){lastFocused=e.target;});
  // The two layouts render separate copies of the match. Transfer a control
  // by its role or exact destination, never by its position in the source list.
  function focusMatchAction(previous, root) {
    if (!previous || !root) return;
    var target = window.__ARCHIVE.correspondingAction(root, previous);
    if (target) {
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'center',inline:'nearest'});
    }
  }
  function mount(focused) {
    stop = new AbortController();
    function on(el, event, fn) { el.addEventListener(event, fn, {signal:stop.signal}); }
    function make(tag, cls, text) { var el=document.createElement(tag);el.className=cls||'';if(text)el.textContent=text;return el; }
    function add(parent, el) { parent.appendChild(el);undo.push(function(){el.remove();});return el; }
    function move(el, parent) { var mark=document.createComment('desktop position');el.before(mark);parent.appendChild(el);undo.push(function(){mark.replaceWith(el);}); }
    function button(text, fn) { var el=make('button','ghostbtn',text);el.type='button';on(el,'click',fn);return el; }
    function jump(el) { el.scrollIntoView({block:'start'}); }
    function group(parent, nodes, title) {
      var details=add(parent,make('details','mobile-group'));add(details,make('summary','',title));nodes.forEach(function(n){move(n,details);});return details;
    }
    var filters=$('#filters'), toggle=$('#filtertoggle');
    // A failed archive load leaves the recovery screen active.
    if(filters&&toggle&&window.__ARCHIVE){
      var dialog=add(document.body,make('dialog','mobile-filters'));
      dialog.setAttribute('aria-label','Filter matches');move(filters,dialog);
      var head=filters.querySelector('.filters-head'), body=add(filters,make('div','mobile-filter-fields'));
      // Use the existing link, with its focus and hash handling, even when Stats is closed.
      var matchesLink = $('[data-jump-results]');
      move(matchesLink, $('.filterbar'));
      function goToMatches() { matchesLink.click(); }
      on(document, 'click', function (e) {
        if (e.target.closest('[data-jump-results]') && document.activeElement === $('#tablewrap')) {
          jump($('#tablewrap'));
        }
      });
      move($('.filter-group-actions'),body);
      add(body,make('p','mobile-filter-note','Results update as you choose. Close keeps your selections.'));
      Array.from(filters.querySelectorAll(':scope > .fgroup')).forEach(function(n){move(n,body);});
      var footer=add(filters,make('div','mobile-filter-footer'));
      // A modal makes the rest of the page inert. Keep one live count in
      // the active context, then put it back on close or desktop resize.
      var liveCount = $('#livecount'), countHome = document.createComment('match count');
      function placeCountInDialog() {
        if (!liveCount || dialog.contains(liveCount)) return;
        liveCount.before(countHome);
        footer.appendChild(liveCount);
      }
      function closed(){
        if (countHome.parentNode) countHome.replaceWith(liveCount);
        document.body.classList.remove('filters-open','mobile-modal-open');toggle.setAttribute('aria-expanded','false');toggle.textContent='Filters';toggle.focus({preventScroll:true});}
      function close(results) {
        dialog.close();
        closed();
        if (!results) return;
        // A nonempty list or chart can also omit a known fixture. Keep
        // its explanation visible before moving into the filtered results.
        var note = $('#selection-coverage:not([hidden])');
        if (note) {
          var source = note.querySelector('a');
          source.focus({preventScroll:true});
          jump(note);
          if (source.getBoundingClientRect().bottom > window.innerHeight) {
            source.scrollIntoView({block:'center'});
          }
        } else if ($('#include-other-status') && $('#include-other-status').getClientRects().length) {
          var reveal = $('#include-other-status');
          reveal.focus({preventScroll:true});
          reveal.scrollIntoView({block:'center'});
        } else if ($('#tablewrap').getClientRects().length && $('#tablebody .trow')) {
          goToMatches();
        } else {
          var controls = $('#match-controls');
          controls.focus({preventScroll:true});
          jump(controls);
        }
      }
      var closeButton=add(head,button('Close',function(){close(false);}));
      closeButton.setAttribute('aria-label','Close filters and keep selections');
      var view=add(footer,button('View results',function(){close(true);}));view.classList.add('mobile-primary');
      function count() {
        var n = $('#rowcount')?.textContent || 'matching';
        view.textContent = 'View ' + n + (n === '1' ? ' match' : ' matches');
      }
      var ob=new MutationObserver(count);ob.observe($('#rowcount'),{childList:true,subtree:true,characterData:true});undo.push(function(){ob.disconnect();});count();
      toggle.addEventListener('click',function(e){e.stopImmediatePropagation();document.body.classList.add('filters-open','mobile-modal-open');toggle.setAttribute('aria-expanded','true');placeCountInDialog();dialog.showModal();closeButton.focus();},{capture:true,signal:stop.signal});
      on(dialog,'cancel',function(e){e.preventDefault();close(false);});
      undo.push(function(){if(dialog.open){dialog.close();closed();}});
      var cards=$('.analysis .cards');if(cards){var extras=Array.from(cards.children).slice(4);if(extras.length)group(cards,extras,'Records, streaks and rankings');}
      var analysis=$('#analysis');if(analysis)add(analysis,button('Back to matches',function(){if(document.body.classList.contains('stats-open'))$('#statstoggle').click();jump($('.results > .tablebar'));}));
      // Collapsing the keyboard hint on blur can move Export between
      // pointer down and release when the page is scrolled to the bottom.
      // Keep it in flow once a keyboard user has seen it in this phone view.
      var help=$('#match-keyboard-help'), resultsTable=$('#tablewrap');
      if(help && resultsTable){
        function keepKeyboardHelp(){
          if(resultsTable.matches(':focus-visible') || resultsTable.querySelector(':focus-visible')){
            help.classList.add('keyboard-help-seen');
          }
        }
        on(resultsTable,'focusin',keepKeyboardHelp);
        on(resultsTable,'keydown',keepKeyboardHelp);
        keepKeyboardHelp();
        undo.push(function(){help.classList.remove('keyboard-help-seen');});
      }
      var actions=$('.results > .tablebar .tablebar-right');
      if(actions)group(actions,[$('#expandall'),$('#export'),actions.querySelector('.export-help')].filter(Boolean),'More actions');
      /* Render the same sourced details independently of the virtual list.
         Opening a phone panel never inserts/measures a drawer in that list. */
      var panel=add(document.body,make('dialog','mobile-match'));
      panel.setAttribute('aria-labelledby','mobile-match-title');
      var panelHead=add(panel,make('header','mobile-match-head'));
      var panelTitle=add(panelHead,make('h2'));panelTitle.id='mobile-match-title';
      var panelDate=add(panelHead,make('p','mobile-match-date'));
      var content=add(panel,make('div','mobile-match-content'));content.tabIndex=0;content.setAttribute('aria-label','Match details and sources');
      var activeRow=null, position=null;
      function closeMatch(clearLink){
        if(!panel.open)return;
        panel.close();document.body.classList.remove('mobile-modal-open');
        if(clearLink&&activeRow!==null)window.__ARCHIVE.dismissMatchLink(activeRow);
        if(position){
          var table=$('#tablewrap');
          table.scrollTop=position.table;
          window.scrollTo(position.x,position.y);
          // Resolve an explicit return in the current list. Layout handoffs
          // and history navigation manage their own focus destinations.
          var trigger=clearLink && window.__ARCHIVE.matchTrigger
            ? window.__ARCHIVE.matchTrigger(activeRow)
            : $('#tablebody [data-exp="'+activeRow+'"]');
          if(trigger){
            trigger.focus({preventScroll:true});
            // A shared link may open before the results have entered the viewport.
            // Keep the reader's original position whenever the row is already visible.
            var row=trigger.getBoundingClientRect(), box=table.getBoundingClientRect();
            if(row.top<Math.max(0,box.top)||row.bottom>Math.min(innerHeight,box.bottom)){
              trigger.scrollIntoView({block:'center',inline:'nearest'});
            }
          }
        }
        content.replaceChildren();activeRow=null;position=null;
      }
      var back=add(panelHead,button('Back to matches',function(){closeMatch(true);}));
      on(panel,'cancel',function(e){e.preventDefault();closeMatch(true);});
      on(content,'click',function(e){var cp=e.target.closest('.copylink');if(cp)window.__ARCHIVE.copyMatchLink(cp);});
      window.__MOBILE_MATCH_OPEN=function(i){
        var detail=window.__ARCHIVE.matchDetail(i);if(!detail)return;
        if(!panel.open)position={table:$('#tablewrap').scrollTop,x:scrollX,y:scrollY};
        back.textContent=history.state?.statsVisit===detail.id?'Back to stats':
          history.state?.chartVisit===detail.id?'Back to charts':'Back to matches';
        activeRow=i;panelTitle.textContent=detail.title;panelDate.textContent=detail.date;
        content.innerHTML=detail.html;content.querySelector('.drawer').removeAttribute('id');content.scrollTop=0;
        document.body.classList.add('mobile-modal-open');if(!panel.open)panel.showModal();back.focus({preventScroll:true});
      };
      on(document,'rugby-evidence-change',function(){
        if(!panel.open||activeRow===null)return;
        var scroll=content.scrollTop,focused=document.activeElement;
        var controls=Array.from(content.querySelectorAll('button,a,.match-copy-url'));
        var retry=focused && focused.hasAttribute('data-evidence-retry');
        var pending=focused && focused.matches('.match-evidence h4');
        var restore=controls.includes(focused) || pending;
        var bounds=restore && focused.getBoundingClientRect(), viewport=content.getBoundingClientRect();
        var visible=restore && bounds.bottom>viewport.top && bounds.top<viewport.bottom;
        var detail=window.__ARCHIVE.matchDetail(activeRow);
        content.innerHTML=detail.html;content.querySelector('.drawer').removeAttribute('id');
        content.scrollTop=scroll;
        if (restore) {
          var target;
          if (retry || pending) {
            target=content.querySelector('[data-evidence-retry]') || content.querySelector('.match-evidence h4');
            if (target && target.tagName==='H4') target.tabIndex=-1;
          } else {
            target=window.__ARCHIVE.correspondingAction(content,focused);
          }
          (target || content).focus({preventScroll:true});
          if (visible && target) target.scrollIntoView({block:'nearest',inline:'nearest'});
        }
      });
      function closeForChart(){
        if(window.FilterCharts?.chartState().mode==='charts')closeMatch(false);
      }
      // Forward to the same filtered URL has no hashchange. Clear only
      // the comparison dialog that Back restored for the previous entry.
      var comparisonURL;
      on(window,'popstate',function(event){
        var review=event.state?.reviewReturn;
        if(review?.insight && review.url===location.href)closeMatch(false);
        var saved=event.state?.archiveReturn;
        var comparing=saved?.kind==='comparison' && saved.url===location.href;
        if(!comparing && comparisonURL===location.href && window.__ARCHIVE.linkedRow()<0)closeMatch(false);
        else closeForChart();
        comparisonURL=comparing?location.href:null;
      });
      on(window,'hashchange',function(){
        if(window.__ARCHIVE.linkedRow()<0)closeMatch(false);
        else closeForChart();
      });
      undo.push(function(){
        if(panel.open && !mq.matches) wideMatch=activeRow;
        closeMatch(false);delete window.__MOBILE_MATCH_OPEN;
      });
      var linkedRow=window.__ARCHIVE.linkedRow();
      var active=window.__ARCHIVE.focusedOpenMatch(focused);
      // Readers can open another result after following a link. Their focused
      // result takes priority without replacing the original share URL.
      var selected=active>=0 ? active : linkedRow;
      if(selected>=0){
        window.__ARCHIVE.collapseRow(selected);
        window.__MOBILE_MATCH_OPEN(selected);
        if(active===selected)focusMatchAction(focused,content);
      }
    }

    var rivalry=$('#rivalry');
    if(rivalry){
      var links=add(rivalry,make('div','mobile-jumps'));rivalry.prepend(links);
      var meetings=$('#meetwrap');var go=add(links,button('View meetings',function(){
        meetings.focus({preventScroll:true});
        jump(meetings);
      }));
      go.setAttribute('aria-controls','meetwrap');
      function meetingCount(){var n=$('#meetcount').textContent;go.textContent='View '+n+(n==='1'?' meeting':' meetings');}
      // Date changes replace the count itself. Observe its stable heading.
      var mo=new MutationObserver(meetingCount);
      mo.observe($('#meetcount').parentElement,{childList:true,subtree:true,characterData:true});
      undo.push(function(){mo.disconnect();});
      meetingCount();
      var back=add(rivalry,button('Back to comparison',function(){
        $('#f-a').focus({preventScroll:true});
        jump($('.h2h .pickbar'));
      }));
      back.setAttribute('aria-controls','f-a');
      $('#meethead').before(back);
      var hint=add(rivalry,make('p','mobile-table-hint','Open a match for venue, statistics and sources. Home and away follow the listed fixture.'));$('#meethead').before(hint);
    }
    var context = $('#tmcontext'), rules = $('#rulenote');
    if (context && rules) {
      var summaryLabel = context.querySelector('summary');
      var oldLabel = summaryLabel.textContent;
      summaryLabel.textContent = 'Ranking notes, matches and stats';
      undo.push(function () { summaryLabel.textContent = oldLabel; });
      move(rules, context);
      summaryLabel.after(rules);
      // Surface exceptional dates even when explanatory notes are folded.
      var warning = add(context.parentNode, make('p', 'rulenote'));
      warning.setAttribute('role', 'status');
      context.before(warning);
      function showWarning() {
        var message = rules.textContent.match(/(?:Wartime interruption|Warning):.*/);
        warning.textContent = message ? message[0] : '';
        warning.hidden = !message || context.open;
      }
      var watch = new MutationObserver(showWarning);
      watch.observe(rules, {childList:true, characterData:true, subtree:true});
      on(context, 'toggle', showWarning);
      undo.push(function () { watch.disconnect(); });
      showWarning();
    }
    var search=$('.tmoptions #f-find');
    if (search) {
      var line = add($('#app'), make('div', 'mobile-rank-tools'));
      $('.tmoptions').before(line);
      var row = add(line, make('label', 'mobile-team-search'));
      add(row, make('span', '', 'Find a team'));
      move(search, row);
      var goRanks = add(line, button('View rankings', function () {
        var table = $('#tablewrap');
        table.focus({preventScroll:true});
        jump(table);
      }));
      goRanks.setAttribute('aria-controls','tablewrap');
      var optionsTitle = $('.tmoptions > summary'), oldTitle = optionsTitle.textContent;
      optionsTitle.textContent = 'Ranking options and export';
      undo.push(function () { optionsTitle.textContent = oldTitle; });
    }
    var sc=$('main.sc');
    if(sc){
      var intro=$('.sc .intro');if(intro){var copy=Array.from(intro.children);add(intro,make('p','','Compare recorded scores under another era’s points system. Complete scoring breakdowns only.'));group(intro,copy,'How this works and limitations');}
      var summary=$('#sccards');if(summary){var d=group(sc,[summary],'Summary of score changes');$('.scbody').before(d);}
      var ref=$('.eraref');if(ref)group($('.scbody'),[ref],'Scoring systems and data coverage');
      var st=$('.sctable');if(st){var full=add(st,button('Show full scoring table',function(){var open=sc.classList.toggle('mobile-full-table');full.textContent=open?'Show compact score comparison':'Show full scoring table';full.setAttribute('aria-expanded',String(open));window.dispatchEvent(new Event('resize'));}));full.setAttribute('aria-expanded','false');st.prepend(full);undo.push(function(){sc.classList.remove('mobile-full-table');});}
    }
  }
  // The same controls move between a dialog, a collapsed panel and a sidebar.
  // Retain a visible field, or hand focus to the new way to open the filters.
  function restoreFilterFocus(previous) {
    var toggle = $('#filtertoggle');
    if (!toggle) return;
    if (previous.isConnected && previous.getClientRects().length) {
      previous.focus();
    } else if (toggle.getClientRects().length) {
      toggle.focus();
    } else {
      $('#filters .filter-group > summary').focus();
    }
  }
  function currentFocus() {
    var active = document.activeElement;
    return active === document.body && lastFocused && lastFocused.isConnected ? lastFocused : active;
  }
  var wideMatch = null;
  function update(){
    var focused = currentFocus();
    var wasFilter = focused && focused.closest('#filters, #filtertoggle, .mobile-filters');
    var wasOpen = document.body.classList.contains('filters-open');
    // Remember the actual control before moving it into or out of More actions.
    var actionBar = focused && focused.closest('.results > .tablebar .tablebar-right');
    var action = actionBar && focused.matches('#expandall, #export, .export-help');
    var wasSummary = actionBar && focused.matches('.mobile-group > summary');
    var rankSearch = document.activeElement.matches('.tmoptions #f-find, .mobile-rank-tools #f-find');
    var comparisonTarget = document.activeElement.matches('#rivalry button[aria-controls="meetwrap"], #rivalry button[aria-controls="f-a"]')
      ? document.activeElement.getAttribute("aria-controls") : null;
    var rankJump = document.activeElement.matches('.mobile-rank-tools button[aria-controls="tablewrap"]');
    var wasNav=focused&&focused.closest('.mainnav,.static-menu');
    var href=wasNav&&focused.getAttribute('href');
    if(stop){stop.abort();while(undo.length)undo.pop()();stop=null;}
    if(mq.matches) {
      // Tablet filters are inline. Their open state cannot open a modal dialog.
      if (wasOpen && $('#filtertoggle')) {
        document.body.classList.remove('filters-open');
        $('#filtertoggle').setAttribute('aria-expanded', 'false');
        $('#filtertoggle').textContent = 'Filters';
      }
      mount(document.activeElement);
    }
    // Restore only the match that was actually open before the layout changed.
    if(wideMatch !== null){
      var row = wideMatch;
      wideMatch = null;
      window.__ARCHIVE.restoreWideMatch(row);
      focusMatchAction(focused,document.getElementById('det-'+row));
      return;
    }
    if(wasFilter){
      restoreFilterFocus(focused);
    }else if(action && focused.isConnected){
      var group = focused.closest('details.mobile-group');
      if(group)group.open=true;
      focused.focus();
    }else if(wasSummary && !mq.matches){
      $('#expandall').focus();
    }else if(rankSearch && focused.isConnected){
      var options = focused.closest('details.tmoptions');
      if (options) options.open = true;
      focused.focus();
    }else if(comparisonTarget && !mq.matches){
      document.getElementById(comparisonTarget).focus();
    }else if(rankJump && !mq.matches){
      $('#tablewrap').focus();
    }else if(wasNav){
      var nav=$(mq.matches?'.mobile-nav':'.mainnav');
      var target=nav&&Array.from(nav.querySelectorAll('a')).find(function(a){return a.getAttribute('href')===href;});
      if(mq.matches){var menu=$('.static-menu');if(target)menu.open=true;else target=menu.querySelector('summary');}
      else if(!target&&nav)target=nav.querySelector('[aria-current="page"],a');
      if(target)target.focus({preventScroll:true});
    }
    // Zoom or rotation can leave the focused meetings region off screen
    // after the chart and controls reflow. Respect a subsequent focus change.
    var result = document.activeElement;
    // A closed result should stay closed when switching layouts. Keep its
    // focused trigger reachable after the surrounding controls reflow.
    if (result && result.matches('#meetwrap, .h2h #f-a, .h2h #f-b, #tablebody [data-exp][aria-expanded="false"]')) {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          if (document.activeElement !== result || !result.getClientRects().length) return;
          var rect = result.getBoundingClientRect();
          if (result.matches('[data-exp]')) {
            if (rect.top < 0 || rect.bottom > innerHeight) result.scrollIntoView({block:'center',inline:'nearest'});
          } else if (rect.top >= innerHeight || rect.bottom <= 0) result.scrollIntoView({block:'nearest'});
        });
      });
    }
  }
  mq.addEventListener('change',update);update();
  // A tablet can switch to the sidebar without crossing the phone breakpoint.
  matchMedia('(min-width:861px)').addEventListener('change', function () {
    var focused = currentFocus();
    if (!mq.matches && focused && focused.closest('#filters, #filtertoggle') && !focused.getClientRects().length) {
      restoreFilterFocus(focused);
    }
  });
})();
