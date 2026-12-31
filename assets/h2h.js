/* Nuck's Rugby Archive — Head to Head.

   Two teams, every meeting, and who has been ahead across the whole rivalry.
   Also does score restatement: where the archive records a full try/kick
   breakdown, the match can be re-scored under any scoring system in the
   owner's own "Scoring Systems" sheet.

   The scoring values are NOT hard-coded here. They arrive in
   RUGBY_DATA.scoring.rows, read by the pipeline straight out of the workbook.  */

(function () {
"use strict";

var D = window.RUGBY_DATA;
if (!D || window.__dataFailed || !window.RUGBY_MATCH_REVIEWS ||
    !window.RUGBY_RECORD_ORDER || typeof window.RUGBY_RECORD_ORDER.prefer !== "function") {
  document.getElementById("loading").hidden = true;
  if (!document.getElementById("release-error")) document.getElementById("dataerror").hidden = false;
  return;
}

var F = {};
D.fields.forEach(function (n, i) { F[n] = i; });
var ROWS = D.rows, LK = D.lookups, TEAMS = LK.teams, N = ROWS.length;
var SC = D.scoring || null;
var BREAK = D.breakdowns || {};

/* TEAMS is the identity a match is RANKED under - one entry per lineage, so a
   search for Russia finds the Soviet Union's matches. ERA is the name the side
   actually went by on the day, which is what gets printed. */
var ERA = LK.team_era || null;
function homeName(r) {
  return ERA && r[F.home_as] != null ? ERA[r[F.home_as]] : TEAMS[r[F.home]];
}
function awayName(r) {
  return ERA && r[F.away_as] != null ? ERA[r[F.away_as]] : TEAMS[r[F.away]];
}


var MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep",
            "Oct", "Nov", "Dec"];
// Validated with the dataviz palette checker against a #ffffff surface:
// lightness band, chroma floor, CVD separation (ΔE 21.6 protan), normal-vision
// floor (ΔE 32.3) and 3:1 contrast all PASS. Do not eyeball replacements.
var C_A = "#2a78d6", C_B = "#e34948", C_ZERO = "#c2cad6";

var teamIdx = {};
TEAMS.forEach(function (t, i) { teamIdx[t] = i; });

/* A team index from a name that may be EITHER the ranked identity ("Russia")
   or a name that side used earlier ("Soviet Union"). Deep links from the
   Rankings Time Machine carry the ERA name, and a plain lookup returns
   undefined for those - which every caller here reads as "no filter", so the
   page showed the whole archive while its heading claimed one team. */
function teamIndexOf(name) {
  var i = teamIdx[name];
  if (i !== undefined) return i;
  if (!ERA) return -1;
  var e = ERA.indexOf(name);
  if (e < 0) return -1;
  for (var k = 0; k < ROWS.length; k++) {
    if (ROWS[k][F.home_as] === e) return ROWS[k][F.home];
    if (ROWS[k][F.away_as] === e) return ROWS[k][F.away];
  }
  return -1;
}


var S = { a: "", b: "", basis: "played", era: null, find: "", mode:"meetings", meetFrom:"", meetTo:"", aFrom:"", aTo:"", bFrom:"", bTo:"", sameDates:false, testsOnly:true };


var comparisonRows=[];
// The independent period belongs to one team in this history entry.
// Share links and CSV files only describe the currently visible periods.
var independentWindow = null;
function rememberSecondPeriod() {
  independentWindow = invalidEra('b') ? null :
    {a:S.a, b:S.b, side:'b', from:S.bFrom, to:S.bTo};
}
function toggleDates(join) {
  if (join) {
    rememberSecondPeriod();
    return;
  }
  if (independentWindow && independentWindow.a === S.a && independentWindow.b === S.b) {
    var side = independentWindow.side;
    S[side + 'From'] = independentWindow.from;
    S[side + 'To'] = independentWindow.to;
  }
  independentWindow = null;
}
function swapTeams() {
  ['','From','To'].forEach(function (key) {
    var value = S['a' + key];
    S['a' + key] = S['b' + key];
    S['b' + key] = value;
  });
  if (S.sameDates && independentWindow) {
    independentWindow.a = S.a;
    independentWindow.b = S.b;
    independentWindow.side = independentWindow.side === 'a' ? 'b' : 'a';
  }
  syncControls();
  refresh();
}
function initComparison(){
  var block=document.createElement('section');block.id='era-comparison-controls';block.hidden=true;
  block.innerHTML='<div class="segbtns" id="comparison-mode" role="group" aria-label="Comparison mode"><button type="button" data-mode="meetings">Their meetings</button><button type="button" data-mode="compare">Compare eras</button></div><div id="comparison-dates" hidden><span class="vh" id="era-status" role="status" aria-live="polite" aria-atomic="true"></span><div class="era-date-grid">'+['a','b'].map(function(side){return '<fieldset><legend id="era-'+side+'-name"></legend><label>From<input type="date" id="'+side+'From"></label><label>To<input type="date" id="'+side+'To"></label></fieldset>';}).join('')+'</div><div class="era-options"><label><input type="checkbox" id="sameDates"> Use the same dates</label><label><input type="checkbox" id="testsOnly" checked> Full internationals only</label><button type="button" class="ghostbtn" id="era-all-dates">All dates for each team</button></div></div>';
  document.querySelector('.pickbar').after(block);
  var prompt = document.createElement('p');
  prompt.id = 'meeting-team-note';
  prompt.className = 'rulenote';
  prompt.setAttribute('role', 'status');
  prompt.hidden = true;
  block.after(prompt);
  var range=document.createElement('div');range.id='meeting-dates';range.className='meeting-dates';range.innerHTML='<label>Meetings from<input type="date" id="meetFrom"></label><label>To<input type="date" id="meetTo"></label><button type="button" class="ghostbtn" id="meet-all-dates">All dates</button><span id="meeting-range-note"></span>';block.append(range);
  ['meetFrom','meetTo'].forEach(function(k){document.getElementById(k).addEventListener('change',function(){S[k]=this.value;refresh();writeHash();});});
  document.getElementById('meet-all-dates').addEventListener('click',function(){S.meetFrom=S.meetTo='';refresh();writeHash();});
  var content=document.createElement('section');content.id='era-comparison';content.hidden=true;block.after(content);
  block.addEventListener('click',function(e){var b=e.target.closest('[data-mode]');if(!b)return;S.mode=b.dataset.mode;refresh();writeHash();});
  document.getElementById('era-all-dates').addEventListener('click', function () {
    independentWindow = null;
    S.sameDates = false;
    S.aFrom = S.aTo = S.bFrom = S.bTo = '';
    refresh();
  });
  ['aFrom','aTo','bFrom','bTo','sameDates','testsOnly'].forEach(function (k) {
    document.getElementById(k).addEventListener('change', function () {
      if (k === 'sameDates') toggleDates(this.checked);
      // After a swap, an explicit edit replaces the new first team's period.
      // Preserve the second team's current dates for when the link is removed.
      if (S.sameDates && independentWindow && independentWindow.side === 'a' &&
          (k === 'aFrom' || k === 'aTo')) rememberSecondPeriod();
      // Empty string requests an initial boundary. Null means a cleared input.
      S[k] = this.type === 'checkbox' ? this.checked : (this.value || null);
      refresh();
    });
  });
}
function sameTeamMeeting() {
  return S.mode === 'meetings' && !!S.a && S.a === S.b;
}

function teamDates(team) {
  var ti = teamIndexOf(team);
  if (ti < 0) return [];
  return ROWS.filter(function (r) {
    return r[F.home] === ti || r[F.away] === ti;
  }).map(function (r) { return r[F.date]; }).sort();
}
function changeTeam(side, team) {
  if (S[side] === team) return;
  var dates = teamDates(S[side]);
  // A full record belongs to the team. Keep deliberately limited eras.
  if (!S.sameDates && dates.length &&
      S[side + 'From'] === dates[0] && S[side + 'To'] === dates[dates.length - 1]) {
    S[side + 'From'] = S[side + 'To'] = '';
  }
  if (side === 'a') {
    S.find = '';
    document.getElementById('opp-find').value = '';
    document.getElementById('oppwrap').scrollTop = 0;
  }
  S[side] = team;
  refresh();
}
function syncComparison(){
  var both=teamIndexOf(S.a)>=0&&teamIndexOf(S.b)>=0,active=both&&S.mode==='compare';
  document.getElementById('era-comparison-controls').hidden=!both;
  document.getElementById('era-comparison').hidden=!active;
  document.getElementById('comparison-dates').hidden=!active;
  document.getElementById('meeting-dates').hidden = active || sameTeamMeeting();
  var prompt = document.getElementById('meeting-team-note');
  prompt.hidden = !sameTeamMeeting();
  var text = prompt.hidden ? '' : 'You selected ' + S.a + ' twice. Choose a different opponent for their meetings or select Compare eras to compare two periods for ' + S.a + '.';
  if (prompt.textContent !== text) prompt.textContent = text;
  ['meetFrom','meetTo'].forEach(function(k){document.getElementById(k).value=S[k];});
  document.getElementById('meeting-range-note').textContent=S.meetFrom&&S.meetTo&&S.meetFrom>S.meetTo?'From must be on or before To.':(S.meetFrom||S.meetTo?'Inclusive dates · all rivalry figures use this period':'All recorded meetings');
  document.getElementById('chart-sub').textContent=S.meetFrom||S.meetTo?'Running difference in wins within the selected period; starts level.':'Running difference in wins across the whole rivalry.';
  document.querySelector('#meetempty p').textContent=S.meetFrom||S.meetTo?'No meetings recorded in this date range.':'No meetings recorded in the archive.';
  document.getElementById('f-basis').closest('.rule').hidden=active;
  document.getElementById('export').disabled=false;
  if(active){document.getElementById('basisnote').hidden=true;document.getElementById('era-wrap').hidden=true;}
  document.querySelectorAll('[data-mode]').forEach(function(b){var on=b.dataset.mode===S.mode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});
  ['a','b'].forEach(function(side){
    document.getElementById('era-'+side+'-name').textContent=S[side]||'Team';
    var dates = teamDates(S[side]);
    ['From','To'].forEach(function(end){var k=side+end;if(S[k]==='' || (!active && S[k]===null))S[k]=dates.length?dates[end==='From'?0:dates.length-1]:'';});
  });
  if (independentWindow && (!S.sameDates || independentWindow.a !== S.a || independentWindow.b !== S.b)) independentWindow = null;
  if(S.sameDates){S.bFrom=S.aFrom;S.bTo=S.aTo;}
  ['aFrom','aTo','bFrom','bTo'].forEach(function (k) {
    var el = document.getElementById(k);
    el.value = S[k] || '';
    el.disabled = S.sameDates && k[0] === 'b';
    var reversed = S[k[0]+'From'] && S[k[0]+'To'] && invalidEra(k[0]);
    if (active && !el.disabled && (!S[k] || reversed)) {
      el.setAttribute('aria-invalid', 'true');
      el.setAttribute('aria-describedby', 'era-status');
    } else {
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    }
  });
  ['sameDates','testsOnly'].forEach(function(k){document.getElementById(k).checked=S[k];});
}
var reviewRules = window.RUGBY_MATCH_REVIEWS.bind(D, F, homeName, awayName);
var exportReviews = [];
var exportGaps = [];

// Keep unrecorded fixtures separate from the review of existing results.
// Both profiles have their own date limits. All-opponents exports ignore
// the search field even when it hides the opposing team on screen.
function showCoverage(gaps, search) {
  exportGaps = Array.from(new Set(gaps));
  var visible = exportGaps.filter(function (gap) {
    return !search || gap.teams.some(function (team) {
      return team !== S.a && team.toLowerCase().includes(search.toLowerCase());
    });
  });
  var box = document.getElementById('comparison-coverage');
  var key = JSON.stringify(visible.map(function (gap) { return [gap.target, gap.text]; }));
  if (key === box.dataset.gaps) return;
  box.dataset.gaps = key;
  box.hidden = !visible.length;
  box.replaceChildren();
  visible.forEach(function (gap) {
    var item = document.createElement('div');
    var link = document.createElement('a');
    link.href = gap.href || 'about.html#' + gap.target;
    link.textContent = gap.label;
    item.append(document.createTextNode(gap.text + ' '), link);
    box.appendChild(item);
  });
}


// Use the rows already selected by each calculation. A match can occur in
// both overall profiles. Opponent search narrows the screen, but not the CSV.
function recordReviews(indices) {
  var found = new Map();
  indices.forEach(function (i) {
    var r = ROWS[i], issue = reviewRules.match(r);
    if (issue) found.set(r[F.match_id], {row: r, issue: issue});
  });
  return Array.from(found.values());
}

var exportAwards = [];
function awarded(r) {
  var t = r[F.match_type];
  return t != null && /\(Awarded\/(Forfeit|Walkover)\)$/i.test(LK.match_type[t] || "");
}
function awardRows(indices) {
  return Array.from(new Set(indices)).map(function(i) { return ROWS[i]; }).filter(awarded);
}
function showAwards(indices, allIndices) {
  var rows = awardRows(indices), box = document.getElementById('comparison-awards');
  exportAwards = allIndices ? awardRows(allIndices) : rows;
  box.hidden = !rows.length;
  box.textContent = rows.length ? 'Totals include ' + rows.length +
    (rows.length === 1 ? ' result' : ' results') + ' awarded without play. Dates and venues are fixture listings.' : '';
  document.querySelector('#f-basis [data-v="played"]').textContent = rows.length ? 'As recorded' : 'As played';
}
function awardExportNotes() {
  return exportAwards.map(function (r) {
    return ['Awarded without play', r[F.match_id] + ' · ' + homeName(r) + ' v ' + awayName(r) +
      ' · Dates and venues refer to fixture listings.'];
  });
}
function showReviews(indices, allIndices) {
  showAwards(indices, allIndices);
  var box = document.getElementById('comparison-reviews');
  var selected = recordReviews(indices);
  exportReviews = allIndices ? recordReviews(allIndices) : selected;
  var key = selected.map(function (x) { return x.row[F.match_id]; }).join(',');
  if (key === box.dataset.records) return;
  box.dataset.records = key;
  box.open = false;
  box.hidden = !selected.length;
  var list = box.querySelector('ul');
  list.replaceChildren();
  if (!selected.length) return;
  box.querySelector('summary').textContent = selected.length === 1
    ? 'These totals include 1 match under review'
    : 'These totals include ' + selected.length + ' matches under review';
  selected.forEach(function (x) {
    var r = x.row, li = document.createElement('li'), link = document.createElement('a');
    link.href = 'index.html#match=' + encodeURIComponent(r[F.match_id]);
    link.textContent = homeName(r) + ' v ' + awayName(r) + ', ' + fmtDate(r[F.date]);
    var detail = x.issue.exportNote || x.issue.title;
    if (selected.length === 1 && !x.issue.exportNote) detail += '. ' + x.issue.note;
    li.append(link, document.createTextNode(' · ' + detail));
    list.appendChild(li);
  });
}

function reviewExportNotes() {
  if (!exportReviews.length) return [];
  var notes = exportReviews.map(function (x) {
    return reviewRules.exportNote(x.row, x.issue);
  });
  return [['Records under review', notes.join('; ') + '. See match details for the sources.']];
}

function eraProfile(side){
  var ti = teamIndexOf(S[side]), list = [], omitted = 0;
  ROWS.forEach(function (r, i) {
    if (r[F.home] !== ti && r[F.away] !== ti) return;
    if (r[F.date] < S[side+'From'] || r[F.date] > S[side+'To']) return;
    if (S.testsOnly && !r[F.full_intl]) omitted++;
    else list.push(i);
  });
  list.sort(function(i,j){return ROWS[i][F.date].localeCompare(ROWS[j][F.date])||(ROWS[i][F.seq]||0)-(ROWS[j][F.seq]||0)||i-j;});
  var st=analyse(list,ti);st.ranks={};st.context={};st.wm=0;st.lm=0;
  st.seq.forEach(function(m){if(m.diff>0)st.wm+=m.diff;if(m.diff<0)st.lm-=m.diff;});
  function bucket(key,keep){var matches=st.seq.filter(function(m){return keep(ROWS[m.i],m);});st.context[key]={n:matches.length,w:matches.filter(function(m){return m.res==='W';}).length};}
  ['home', 'away', 'neutral'].forEach(function (side) {
    bucket(side, function (r) { return reviewRules.venueSide(r, ti) === side; });
  });
  bucket('close',function(r,m){return Math.abs(m.diff)<=7;});
  ['archive','world'].forEach(function(source){[5,10].forEach(function(limit){bucket(source+limit,function(r){if(source==='world'&&!r[F.wr_available])return false;var rank=r[F[(r[F.home]===ti?'away':'home')+(source==='world'?'_wr_rank':'_rank_before')]];return Number.isFinite(rank)&&rank>0&&rank<=limit;});});});
  ['archive','world'].forEach(function(source){var vals=list.map(function(i){var r=ROWS[i];if(source==='world'&&!r[F.wr_available])return null;return r[F[(r[F.home]===ti?'away':'home')+(source==='world'?'_wr_rank':'_rank_before')]];}).filter(function(v){return Number.isFinite(v)&&v>0;});
    if (!list.length) { st.ranks[source] = 'No matches to rank'; return; }
    var mean = vals.length
      ? (vals.reduce(function (a,b) { return a + b; }, 0) / vals.length).toFixed(1)
      : 'Unavailable';
    st.ranks[source] = mean + ' · ' + vals.length + '/' + list.length + ' ranked';
  });
  // Count each team's selected fixtures. A shared match can affect both
  // columns even though the source list shows that Match ID only once.
  st.reviewCount = recordReviews(list).length;
  st.omitted = omitted;
  st.list=list;return st;
}
function invalidMeetings() {
  return !!(S.meetFrom && S.meetTo && S.meetFrom > S.meetTo);
}
function invalidEra(side) {
  var from = S[side + 'From'], to = S[side + 'To'];
  return !from || !to || from > to;
}
function rangeWords(from, to) {
  if (from && from === to) return fmtDate(from);
  if (from && to) return fmtDate(from) + ' to ' + fmtDate(to);
  if (from) return 'from ' + fmtDate(from);
  return to ? 'through ' + fmtDate(to) : 'all dates';
}
function coverageWords() {
  return exportGaps.map(function (gap) { return ' ' + gap.text; }).join('');
}
function announceMeetings(n) {
  var box = document.getElementById('meetcount').parentElement;
  var start = 'Every meeting — ', count = num(n);
  var note = invalidMeetings() ? '. From must be on or before To.' :
    '. ' + S.a + ' v ' + S.b + ', ' + rangeWords(S.meetFrom, S.meetTo) + '.' + coverageWords();
  if (box.textContent === start + count + note) return;
  var number = document.createElement('b');
  number.id = 'meetcount';
  number.textContent = count;
  var detail = document.createElement('span');
  detail.className = 'vh';
  detail.textContent = note;
  box.replaceChildren(start, number, detail);
}
function announceEras(message) {
  var status = document.getElementById('era-status');
  if (status.textContent !== message) status.textContent = message;
}
function renderComparison(){
  document.getElementById('rivalry').hidden=true;document.getElementById('allopp').hidden=true;
  var target=document.getElementById('era-comparison');
  if (['a', 'b'].some(invalidEra)) {
    var problem = 'Choose a valid From and To date for each team. From must be on or before To.';
    if (!S.aFrom || !S.aTo || !S.bFrom || !S.bTo) {
      problem = 'Enter both dates for each team or choose “All dates for each team”.';
    }
    target.textContent = problem;
    comparisonRows = [];
    showCoverage([]);
    showReviews([]);
    document.getElementById('export').disabled = true;
    announceEras(problem);
    return;
  }
  function displayDates(value) {
    // A run can begin and end on one day. Keep both ISO endpoints in the export
    // and never collapse annotated dates with a review warning.
    return String(value)
      .replace(/(\b\d{4}-\d{2}-\d{2}) to \1$/, '$1')
      .replace(/\b\d{4}-\d{2}-\d{2}\b/g, fmtDate);
  }
  var windows = ['a', 'b'].map(function (side) {
    var teams = [S[side]], from = S[side + 'From'], to = S[side + 'To'];
    return reviewRules.coverage(teams, from, to).concat(reviewRules.dateContext(teams, from, to, function (i) {
      return !S.testsOnly || !!ROWS[i][F.full_intl];
    }));
  });
  var split = S.aFrom !== S.bFrom || S.aTo !== S.bTo;
  showCoverage(windows.flatMap(function (gaps, i) {
    var side = i ? 'b' : 'a';
    return gaps.map(function (gap) {
      if (!split || !gap.href || windows[1-i].some(function (other) { return other.target === gap.target; })) return gap;
      var label = S[side] + ' · ' + rangeWords(S[side + 'From'], S[side + 'To']);
      return Object.assign({}, gap, {text:label + ' — ' + gap.text});
    });
  }));
  var profiles=[eraProfile('a'),eraProfile('b')];
  var hasReviews = profiles.some(function (p) { return p.reviewCount > 0; });
  var hasAwards = profiles.some(function (p) { return p.awards; });
  var hasExclusions = profiles.some(function (p) { return p.omitted; });
  announceEras((S.testsOnly ? 'Full internationals only. ' : 'All fixtures. ') +
    ['a', 'b'].map(function (side, i) {
      var n = profiles[i].played;
      return S[side] + ', ' + rangeWords(S[side + 'From'], S[side + 'To']) +
        ', ' + num(n) + (hasAwards ? (n === 1 ? ' result.' : ' results.') : (n === 1 ? ' match.' : ' matches.')) +
        (profiles[i].awards ? ' ' + num(profiles[i].awards) + ' awarded without play.' : '') +
        (hasReviews ? ' ' + num(profiles[i].reviewCount) + ' under review.' : '') +
        (profiles[i].omitted ? ' ' + nonTests(profiles[i].omitted) + ' excluded.' : '');
    }).join(' ') + coverageWords());
  showReviews(profiles.flatMap(function (profile) { return profile.seq.map(function (m) { return m.i; }); }));
  function average(s,k){return s.played?(s[k]/s.played).toFixed(1):'—';}
  function match(record){if(!record)return '—';var r=ROWS[record.i];return annotatedDate(r)+(awarded(r)?' · Awarded':'')+' · '+homeName(r)+' '+r[F.home_score]+'–'+r[F.away_score]+' '+awayName(r);}
  function ratio(a,b){return b?a/b:null;}
  function rate(s,key){var c=s.context[key];return c.n?pct(c.w,c.n)+' · '+c.w+'/'+c.n+' won':'Unavailable · 0 matches';}
  var metrics=[
    [hasAwards ? 'Results recorded' : 'Matches played',function(s){return num(s.played);}],
    ['Wins',function(s){return num(s.won);},function(s){return s.played?s.won:null;},1],
    ['Draws',function(s){return num(s.drawn);}],
    ['Losses',function(s){return num(s.lost);},function(s){return s.played?s.lost:null;},-1],
    ['Win percentage',function(s){return pct(s.won,s.played);},function(s){return ratio(100*s.won,s.played);},1],
    ['Unbeaten percentage',function(s){return pct(s.won+s.drawn,s.played);},function(s){return ratio(100*(s.won+s.drawn),s.played);},1],
    ['Loss percentage',function(s){return pct(s.lost,s.played);},function(s){return ratio(100*s.lost,s.played);},-1],
    ['Average points scored',function(s){return average(s,'pf');},function(s){return ratio(s.pf,s.played);},1],
    ['Average points conceded',function(s){return average(s,'pa');},function(s){return ratio(s.pa,s.played);},-1],
    ['Average margin',function(s){return s.played?((s.pf-s.pa)/s.played).toFixed(1):'—';},function(s){return ratio(s.pf-s.pa,s.played);},1],
    ['Average winning margin',function(s){return s.won?(s.wm/s.won).toFixed(1)+' · '+s.won+(s.won===1?' win':' wins'):'—';},function(s){return ratio(s.wm,s.won);},1],
    ['Average losing margin',function(s){return s.lost?(s.lm/s.lost).toFixed(1)+' · '+s.lost+(s.lost===1?' loss':' losses'):'—';},function(s){return ratio(s.lm,s.lost);},-1],
    ['Total points scored',function(s){return num(s.pf);},function(s){return s.played?s.pf:null;},1],
    ['Total points conceded',function(s){return num(s.pa);},function(s){return s.played?s.pa:null;},-1],
    ['Longest winning run',function(s){return s.played?s.wStreak+(s.wStreak===1?' match':' matches')+(s.wSpan?' · '+s.wDates.join(' to '):''):'—';},function(s){return s.played?s.wStreak:null;},1],
    ['Longest unbeaten run',function(s){return s.played?s.uStreak+(s.uStreak===1?' match':' matches')+(s.uSpan?' · '+s.uDates.join(' to '):''):'—';},function(s){return s.played?s.uStreak:null;},1],
    ['Longest losing run',function(s){return s.played?s.lStreak+(s.lStreak===1?' match':' matches')+(s.lSpan?' · '+s.lDates.join(' to '):''):'—';},function(s){return s.played?s.lStreak:null;},-1],
    ['Biggest win',function(s){return match(s.big);},function(s){return s.big?s.big.d:null;},1],
    ['Biggest defeat',function(s){return match(s.bigAgainst);},function(s){return s.bigAgainst?s.bigAgainst.d:null;},-1],
    ['Average opponent rank · archive',function(s){return s.ranks.archive;}],
    ['Average opponent rank · published',function(s){return s.ranks.world;}]
  ];
  [['home','Home win percentage'],['away','Away win percentage'],['neutral','Neutral-ground win percentage'],['close','Close-match win percentage (≤7 points)'],['archive5','Win percentage vs top 5 · archive'],['archive10','Win percentage vs top 10 · archive'],['world5','Win percentage vs top 5 · published'],['world10','Win percentage vs top 10 · published']].forEach(function(pair){metrics.push([pair[1],function(s){return rate(s,pair[0]);},function(s){var c=s.context[pair[0]];return ratio(100*c.w,c.n);},1]);});
  comparisonRows=[['Measure',S.a+' · '+S.aFrom+' to '+S.aTo,S.b+' · '+S.bFrom+' to '+S.bTo]];
  // Preserve a genuine zero, while distinguishing a filter from a gap in the record.
  if (hasExclusions) metrics.splice(1, 0, ['Non-Tests excluded', function (p) { return num(p.omitted); }]);
  if (hasReviews) metrics.splice(1, 0, ['Matches under review', function (p) { return num(p.reviewCount); }]);
  // Keep the CSV range machine-readable. Read a one-day column heading just once.
  var headings = ['Measure', S.a + ' · ' + rangeWords(S.aFrom, S.aTo), S.b + ' · ' + rangeWords(S.bFrom, S.bTo)];
  // An award counts in the official result, but it is not a match played.
  // Keep that split visible in the comparison table and its CSV.
  if (hasAwards) metrics.splice(1, 0,
    ['Matches played', function (p) { return num(p.played - p.awards); }],
    ['Awards included', function (p) { return num(p.awards); }]);
  var body=metrics.map(function(m){var values=profiles.map(m[1]),numbers=m[2]?profiles.map(function(p){var v=m[2](p);return v===null?null:+v.toFixed(1);}):[null,null];comparisonRows.push([m[0]].concat(values));return '<tr><th scope="row">'+esc(m[0])+'</th>'+values.map(function(v,i){var rec=m[0]==='Biggest win'?profiles[i].big:m[0]==='Biggest defeat'?profiles[i].bigAgainst:null;var cls='',label='';if(numbers.every(function(n){return n!==null;})&&numbers[0]!==numbers[1]){var better=(numbers[i]-numbers[1-i])*m[3]>0;cls=better?'era-better':'era-worse';label=better?'Better figure':'Weaker figure';}return '<td class="'+cls+'"'+(label?' aria-label="'+label+': '+esc(displayDates(v))+'"':'')+'>'+(rec?'<a href="index.html#match='+encodeURIComponent(ROWS[rec.i][F.match_id])+'">'+esc(displayDates(v))+'</a>':esc(displayDates(v)))+(label?'<span class="era-comparison-label" aria-hidden="true">'+label+'</span>':'')+'</td>';}).join('')+'</tr>';}).join('');
  function nonTests(n) { return num(n) + (n === 1 ? ' non-Test' : ' non-Tests'); }
  var links = ['a', 'b'].map(function (side, i) {
    var p = profiles[i];
    if (!p.played && !p.omitted) return '<td>No matches recorded</td>';
    var from = S[side+'From'], to = S[side+'To'];
    var params = new URLSearchParams({team:S[side], dateFrom:from, dateTo:to,
      full:!p.played ? '0' : S.testsOnly ? '1' : 'any'});
    var label = p.played ? 'View these matches (' + num(p.played) + ')' : 'View ' + nonTests(p.omitted);
    var context = S[side] + ', ' + rangeWords(from, to) + (p.played ? '' : ', excluded from this comparison');
    return '<td><a class="ghostbtn" href="index.html#' + esc(params.toString().replace(/\+/g, '%20')) + '">' +
      esc(label) + '<span class="vh">, ' + esc(context) + '</span></a></td>';
  }).join('');
  target.innerHTML='<h2>Overall records against all opponents</h2><p class="note">'+(S.testsOnly?'Full internationals only':'All recorded fixtures')+' · '+(hasAwards?'scores as recorded':'scores as played')+' · inclusive dates. Home and away percentages follow the host, who can be listed second. '+(hasAwards?'Wins, points, streaks and percentages include awards at the recorded score. Home and away follow the fixture listing. ':'')+'Win percentage includes draws in the denominator. <span class="era-better">Better figure</span> and <span class="era-worse">weaker figure</span> labels compare the two selected periods. Ties, unavailable figures, match counts, draws and opponent-strength context stay neutral. Totals also reflect how many matches were played.</p><div class="era-table-wrap"><table class="era-table"><thead><tr>'+headings.map(function(v){return '<th scope="col">'+esc(v)+'</th>';}).join('')+'</tr></thead><tbody>'+body+'<tr><th scope="row">Explore</th>'+links+'</tr></tbody></table></div><p class="note">Runs follow the selected fixture scope in date order; excluding non-Tests may join wins separated by those fixtures. A period with no matches has no rate or average. Rankings average known opponent positions per match: lower is stronger, unknown ranks are excluded. Archive ranks are reconstructed before each match and include idle sides; published match-date tables are available from October 2003 and may precede kickoff. Different opponents, schedules and historical scoring rules affect comparisons; these figures do not predict who would win.</p>';
}

// ------------------------------------------------------------------ helpers
function esc(s) { return window.RUGBY_SAFE.escape(s); }
function fmtDate(s) {
  return +s.slice(8, 10) + " " + MON3[+s.slice(5, 7) - 1] + " " + s.slice(0, 4);
}
var numberFormatter = new Intl.NumberFormat("en-GB");
function num(n) { return numberFormatter.format(n); }
function pct(a, b) { return b ? (100 * a / b).toFixed(1) + "%" : "–"; }
function yearOf(r) { return +r[F.date].slice(0, 4); }

/* The scoring values in force in a given year, from the owner's table. */
function valuesFor(year) {
  var rows = SC.rows, v = rows[0].slice(1);
  for (var i = 0; i < rows.length; i++) if (year >= rows[i][0]) v = rows[i].slice(1);
  return v;
}
/* How many numbers describe ONE side's scoring. Read from the data, never
   assumed - the goal-from-a-mark column was added later, and a hard-coded 5
   here would have silently sliced the away side's figures into the home
   side's. */
var HALF = SC && SC.breakdown_order ? SC.breakdown_order.length / 2 : 5;

function pointsFrom(counts, v) {
  var total = 0, n = Math.min(counts.length, v.length);
  for (var i = 0; i < n; i++) total += counts[i] * v[i];
  return total;
}

/* "try 4, conversion +2, penalty 3, drop goal 3, goal from a mark 3".
   Built from the column names in the data, so a new scoring method appears
   here on its own. A method worth nothing in this era is left out. */
var VALUE_WORDS = {
  "try": "try", "conversion_bonus": "conversion +", "penalty_goal": "penalty",
  "drop_goal": "drop goal", "goal_from_mark": "goal from a mark",
  "penalty_try": "penalty try"
};
function valueWords(v) {
  var cols = (SC && SC.columns ? SC.columns : []).slice(1), out = [];
  for (var i = 0; i < v.length; i++) {
    if (!v[i]) continue;
    var w = VALUE_WORDS[cols[i]] || cols[i] || "";
    out.push(w.slice(-1) === "+" ? w + v[i] : w + " " + v[i]);
  }
  return out.join(", ");
}

/* Scores for a match, honouring the current basis.
   Returns [home, away, restated?] — restated is false when the match has no
   recorded breakdown, in which case the as-played score is used unchanged and
   the caller must say so. */
function scores(i) {
  var r = ROWS[i];
  if ((S.mode === "compare" && S.a && S.b) || S.basis === "played" || !SC) return [r[F.home_score], r[F.away_score], false];
  var b = BREAK[i];
  if (!b || r[F.date] < (SC.comparison_from || '1891-01-01')) return [r[F.home_score], r[F.away_score], false];
  var v = valuesFor(S.era);
  return [pointsFrom(b.slice(0, HALF), v), pointsFrom(b.slice(HALF), v), true];
}

function meetings(ai, bi) {
  var out = [];
  for (var i = 0; i < N; i++) {
    var r = ROWS[i], h = r[F.home], a = r[F.away];
    if (((h === ai && a === bi) || (h === bi && a === ai)) && (!S.meetFrom||r[F.date]>=S.meetFrom) && (!S.meetTo||r[F.date]<=S.meetTo)) out.push(i);
  }
  out.sort(function (x, y) { return ROWS[x][F.date] < ROWS[y][F.date] ? -1 : 1; });
  return out;
}

/* Every stat we show, all from one perspective: team `ai`. */
function annotatedDate(r) {
  return r[F.date] + (reviewRules.uncertainDate(r) ? ' (date uncertain)' : '');
}
function analyse(list, ai) {
  var st = { played: list.length, awards: 0, won: 0, drawn: 0, lost: 0, pf: 0, pa: 0,
             restated: 0, big: null, bigAgainst: null, highest: null,
             wStreak: 0, wSpan: null, lStreak: 0, lSpan: null,
             uStreak: 0, uSpan: null, gap: null, seq: [] };
  var w = 0, l = 0, u = 0, wS = null, lS = null, uS = null, prev = null;
  for (var k = 0; k < list.length; k++) {
    var i = list[k], r = ROWS[i], sc = scores(i);
    if (awarded(r)) st.awards++;
    if (sc[2]) st.restated++;
    var mine = r[F.home] === ai ? sc[0] : sc[1];
    var theirs = r[F.home] === ai ? sc[1] : sc[0];
    st.pf += mine; st.pa += theirs;
    var d = mine - theirs;
    var res = d > 0 ? "W" : (d < 0 ? "L" : "D");
    st.seq.push({ i: i, res: res, diff: d, date: r[F.date],
                  mine: mine, theirs: theirs, restated: sc[2] });
    if (d > 0) { st.won++; if (RUGBY_RECORD_ORDER.prefer(d, r, st.big && st.big.d, st.big && ROWS[st.big.i], F)) st.big = { d: d, i: i }; }
    else if (d < 0) {
      st.lost++;
      if (RUGBY_RECORD_ORDER.prefer(-d, r, st.bigAgainst && st.bigAgainst.d, st.bigAgainst && ROWS[st.bigAgainst.i], F)) st.bigAgainst = { d: -d, i: i };
    } else st.drawn++;
    var tot = sc[0] + sc[1];
    if (RUGBY_RECORD_ORDER.prefer(tot, r, st.highest && st.highest.d, st.highest && ROWS[st.highest.i], F)) st.highest = { d: tot, i: i };

    w = res === "W" ? w + 1 : 0; if (res === "W" && w === 1) wS = r[F.date];
    l = res === "L" ? l + 1 : 0; if (res === "L" && l === 1) lS = r[F.date];
    u = res !== "L" ? u + 1 : 0; if (res !== "L" && u === 1) uS = r[F.date];
    if (w > st.wStreak) { st.wStreak = w; st.wSpan = [wS, r[F.date]]; st.wDates = [annotatedDate(ROWS[list[k - w + 1]]), annotatedDate(r)]; }
    if (l > st.lStreak) { st.lStreak = l; st.lSpan = [lS, r[F.date]]; st.lDates = [annotatedDate(ROWS[list[k - l + 1]]), annotatedDate(r)]; }
    if (u > st.uStreak) { st.uStreak = u; st.uSpan = [uS, r[F.date]]; st.uDates = [annotatedDate(ROWS[list[k - u + 1]]), annotatedDate(r)]; }

    if (prev) {
      var days = (Date.parse(r[F.date]) - Date.parse(prev)) / 86400000;
      if (!st.gap || days > st.gap.days) {
        st.gap = { days: days, from: prev, to: r[F.date] };
      }
    }
    prev = r[F.date];
  }
  return st;
}

// -------------------------------------------------------------- the chart
/* Diverging area on a zero baseline: above = team A ahead on wins, below =
   team B ahead. Diverging is the right form because the reader's job is
   polarity — which side of the line are we on — not magnitude comparison.  */
function drawChart(st, aName, bName) {
  var svg = document.getElementById("chart");
  var box = document.getElementById("chartbox");
  var oldInspector = document.getElementById('mobile-chart-inspector');
  var selectedMatch = oldInspector && oldInspector.dataset.match;
  if (oldInspector) oldInspector.remove();
  svg.onclick = null;
  document.getElementById('tip').hidden = true;
  var W = Math.max(320, box.clientWidth), H = 210;
  var padL = 34, padR = 118, padT = 14, padB = 24;
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  svg.setAttribute("width", W);
  svg.setAttribute("height", H);

  if (st.seq.length < 1) { svg.innerHTML = ""; return; }

  var pts = [], run = 0;
  for (var k = 0; k < st.seq.length; k++) {
    var s = st.seq[k];
    run += s.res === "W" ? 1 : (s.res === "L" ? -1 : 0);
    pts.push({ t: Date.parse(s.date), v: run, s: s });
  }
  var t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  if (t1 === t0) { t1 = t0 + 86400000; }
  var maxAbs = Math.max(1, Math.max.apply(null, pts.map(function (p) {
    return Math.abs(p.v);
  })));
  // Label the entire plotted range, including leads between round ticks.
  var stepV = maxAbs > 24 ? 10 : (maxAbs > 10 ? 5 : (maxAbs > 4 ? 2 : 1));
  maxAbs = Math.ceil(maxAbs / stepV) * stepV;
  var x = function (t) { return padL + (W - padL - padR) * (t - t0) / (t1 - t0); };
  var y = function (v) {
    return padT + (H - padT - padB) * (1 - (v + maxAbs) / (2 * maxAbs));
  };
  var y0 = y(0);

  // step path: the lead only changes when a match is played
  var d = "M" + x(pts[0].t) + " " + y0;
  pts.forEach(function (p) { d += " L" + x(p.t) + " " + y0; });
  d = "M" + x(t0) + " " + y0;
  var prevX = x(t0), prevY = y0;
  pts.forEach(function (p) {
    d += " L" + x(p.t) + " " + prevY + " L" + x(p.t) + " " + y(p.v);
    prevX = x(p.t); prevY = y(p.v);
  });
  d += " L" + x(t1) + " " + prevY;

  var above = d + " L" + x(t1) + " " + y0 + " L" + x(t0) + " " + y0 + " Z";

  // aim for 5-7 year labels, snapped to a round interval
  var ticks = [];
  var span = (t1 - t0) / 31557600000;
  var NICE = [1, 2, 5, 10, 20, 25, 50, 100];
  var stepY = NICE[NICE.length - 1];
  for (var ni = 0; ni < NICE.length; ni++) {
    if (span / NICE[ni] <= 6) { stepY = NICE[ni]; break; }
  }
  var startY = Math.ceil(new Date(t0).getUTCFullYear() / stepY) * stepY;
  for (var yy = startY; ; yy += stepY) {
    var tt = Date.UTC(yy, 0, 1);
    if (tt > t1) break;
    if (tt < t0) continue;
    ticks.push([x(tt), yy]);
  }

  var gridY = [];
  for (var v = -Math.floor(maxAbs / stepV) * stepV; v <= maxAbs; v += stepV) {
    gridY.push(v);
  }

  var html = "";
  html += '<defs>' +
    '<clipPath id="clipAbove"><rect x="0" y="0" width="' + W + '" height="' +
      y0 + '"/></clipPath>' +
    '<clipPath id="clipBelow"><rect x="0" y="' + y0 + '" width="' + W +
      '" height="' + (H - y0) + '"/></clipPath></defs>';

  gridY.forEach(function (g) {
    html += '<line class="grid" x1="' + padL + '" x2="' + (W - padR) +
            '" y1="' + y(g) + '" y2="' + y(g) + '"/>' +
            '<text class="axis" x="' + (padL - 6) + '" y="' + (y(g) + 3.5) +
            '" text-anchor="end">' + (g > 0 ? "+" + g : g) + "</text>";
  });
  ticks.forEach(function (t) {
    html += '<text class="axis" x="' + t[0] + '" y="' + (H - 7) +
            '" text-anchor="middle">' + t[1] + "</text>";
  });

  html += '<path d="' + above + '" fill="' + C_A + '" fill-opacity="0.20" ' +
          'clip-path="url(#clipAbove)"/>';
  html += '<path d="' + above + '" fill="' + C_B + '" fill-opacity="0.20" ' +
          'clip-path="url(#clipBelow)"/>';
  html += '<line class="zero" x1="' + padL + '" x2="' + (W - padR) +
          '" y1="' + y0 + '" y2="' + y0 + '" stroke="' + C_ZERO + '"/>';
  html += '<path d="' + d + '" class="lead lead-a" style="stroke:' + C_A + '" clip-path="url(#clipAbove)"/>';
  html += '<path d="' + d + '" class="lead lead-b" style="stroke:' + C_B + '" clip-path="url(#clipBelow)"/>';

  var lastV = pts[pts.length - 1].v;
  var lead = lastV > 0 ? aName : (lastV < 0 ? bName : "level");
  var endText = lead + (lastV === 0 ? "" : " +" + Math.abs(lastV));
  if (endText.length > 18) endText = endText.slice(0, 17) + "…";
  html += '<text class="endlabel" x="' + (W - padR + 8) + '" y="' +
          (y(lastV) + 4) + '">' + esc(endText) + "</text>";

  // hover targets, one per meeting, bigger than the mark
  pts.forEach(function (p, i) {
    html += '<rect class="hit" data-i="' + i + '" x="' + (x(p.t) - 6) +
            '" y="' + padT + '" width="12" height="' + (H - padT - padB) +
            '" fill="transparent"/>';
  });
  html += '<circle id="cursor" r="4.5" class="cursor" hidden/>';

  var desc = "Running difference in wins between " + aName + " and " + bName +
    " over " + st.played + (st.played === 1 ? " meeting. " : " meetings. ") +
    (lastV === 0 ? "The rivalry is level."
                 : lead + " leads by " + Math.abs(lastV) + ".") +
    " The full table of meetings is below.";
  svg.innerHTML = "<desc>" + esc(desc) + "</desc>" + html;
  svg.setAttribute("aria-label", desc);

  document.getElementById("chart-legend").innerHTML =
    '<span class="lg"><i style="background:' + C_A + '"></i>' + esc(aName) +
    " ahead</span>" +
    '<span class="lg"><i style="background:' + C_B + '"></i>' + esc(bName) +
    " ahead</span>";

  var tip = document.getElementById("tip");
  var cursor = document.getElementById("cursor");
  svg.onmousemove = function (e) {
    var t = e.target.closest ? e.target.closest(".hit") : null;
    if (!t) return;
    var p = pts[+t.dataset.i], r = ROWS[p.s.i];
    cursor.setAttribute("cx", x(p.t));
    cursor.setAttribute("cy", y(p.v));
    cursor.style.stroke = p.v > 0 ? C_A : p.v < 0 ? C_B : C_ZERO;
    cursor.removeAttribute("hidden");
    tip.hidden = false;
    // p.s.mine / p.s.theirs are from team A's point of view, so when A was
    // AWAY they must be swapped back before being printed home-first - the
    // tooltip used to contradict the meetings table below it.
    var aAtHome = r[F.home] === teamIndexOf(aName);
    var hSc = aAtHome ? p.s.mine : p.s.theirs;
    var aSc = aAtHome ? p.s.theirs : p.s.mine;
    tip.innerHTML = "<b>" + fmtDate(r[F.date]) + "</b><br>" +
      esc(homeName(r)) + " " + hSc + "–" + aSc + " " +
      esc(awayName(r)) +
      (aAtHome ? "" : " (" + esc(aName) + " away)") +
      "<br><span class='muted'>" +
      (p.v === 0 ? "level" : (p.v > 0 ? esc(aName) : esc(bName)) + " +" +
       Math.abs(p.v)) + (awarded(r) ? " after this award" : " after this match") + "</span>" +
      (awarded(r) && !window.matchMedia("(max-width: 700px)").matches ? "<br>Awarded without play" : "");
    var bx = box.getBoundingClientRect();
    var left = Math.min(Math.max(x(p.t) - 90, 4), bx.width - 190);
    tip.style.left = left + "px";
    tip.style.top = Math.max(4, y(p.v) - 62) + "px";
  };
  svg.onmouseleave = function () {
    if (matchMedia('(max-width:700px)').matches) return;
    tip.hidden = true; cursor.setAttribute("hidden", "");
  };
  if (matchMedia('(max-width:700px)').matches) {
    var inspector = document.createElement('section');
    inspector.id = 'mobile-chart-inspector';
    inspector.setAttribute('aria-label','Inspect chart matches');
    inspector.innerHTML = '<label>Inspect a match<select id="mobile-chart-match"></select></label><div class="mobile-chart-buttons"><button type="button" class="ghostbtn">Previous match</button><button type="button" class="ghostbtn">Next match</button></div><div class="mobile-chart-readout" aria-live="polite"></div>';
    box.after(inspector);
    var picker = inspector.querySelector('select'), buttons = inspector.querySelectorAll('button'), readout = inspector.querySelector('.mobile-chart-readout');
    pts.forEach(function(p,i){var r=ROWS[p.s.i],option=document.createElement('option');option.value=i;option.textContent=fmtDate(r[F.date])+' · '+homeName(r)+' v '+awayName(r);picker.appendChild(option);});
    function inspect(i) {
      var p=pts[i],r=ROWS[p.s.i];picker.value=String(i);
      inspector.dataset.match=r[F.match_id];
      svg.onmousemove({target:svg.querySelector('[data-i="'+i+'"]')});
      var basis=awarded(r)?'Awarded without play':p.s.restated?'Restated under '+S.era+' scoring':(S.basis==='restated'?'Original score · not eligible for points restatement':'Score as played');
      readout.innerHTML=tip.innerHTML+'<p>'+esc(basis)+'</p><a class="ghostbtn" href="index.html#match='+encodeURIComponent(r[F.match_id])+'">Full match details</a>';
      tip.hidden=true;buttons[0].disabled=i===0;buttons[1].disabled=i===pts.length-1;
    }
    picker.onchange=function(){inspect(+picker.value);};
    buttons[0].onclick=function(){inspect(+picker.value-1);};
    buttons[1].onclick=function(){inspect(+picker.value+1);};
    svg.onclick=function(e){var rect=svg.getBoundingClientRect(),px=(e.clientX-rect.left)*W/rect.width,best=0;pts.forEach(function(p,i){if(Math.abs(x(p.t)-px)<Math.abs(x(pts[best].t)-px))best=i;});inspect(best);};
    var initial=pts.findIndex(function(p){return ROWS[p.s.i][F.match_id]===selectedMatch;});
    inspect(initial<0?pts.length-1:initial);
  }
}

// ------------------------------------------------------------------ render
function card(label, big, sub) {
  return '<div class="card"><div class="card-label">' + label +
    '</div><div class="big small">' + big + '</div><div class="sub">' +
    (sub || "") + "</div></div>";
}
function scoreline(i, st) {
  var r = ROWS[i], s = null;
  for (var k = 0; k < st.seq.length; k++) if (st.seq[k].i === i) s = st.seq[k];
  var sc = scores(i);
  return homeName(r) + " " + sc[0] + "–" + sc[1] + " " + awayName(r);
}

function renderRivalry() {
  var t0 = performance.now();
  var ai = teamIndexOf(S.a), bi = teamIndexOf(S.b);
  var list = meetings(ai, bi);
  document.getElementById('export').disabled = invalidMeetings();
  showCoverage(invalidMeetings() ? [] : reviewRules.coverage([S.a, S.b], S.meetFrom, S.meetTo)
    .concat(reviewRules.dateContext([S.a, S.b], S.meetFrom, S.meetTo)));
  showReviews(list);
  var st = analyse(list, ai);

  document.getElementById("a-name").textContent = S.a;
  document.getElementById("b-name").textContent = S.b;
  document.getElementById("a-wins").textContent = st.won;
  document.getElementById("b-wins").textContent = st.lost;
  document.getElementById("m-total").textContent = num(st.played);
  document.getElementById("m-unit").textContent = st.awards
    ? (st.played === 1 ? "result" : "results") : (st.played === 1 ? "meeting" : "meetings");
  document.getElementById("m-draws").textContent =
    st.drawn ? st.drawn + (st.drawn === 1 ? " draw" : " draws") : "no draws";
  document.getElementById("m-span").textContent = st.played
    ? fmtDate(ROWS[list[0]][F.date]) + (ROWS[list[0]][F.date] === ROWS[list[list.length - 1]][F.date] ? "" : " – " + fmtDate(ROWS[list[list.length - 1]][F.date]))
    : "";
  var bar = document.getElementById("leadbar"), tot = st.played || 1;
  bar.children[0].style.width = (100 * st.won / tot) + "%";
  bar.children[1].style.width = (100 * st.drawn / tot) + "%";
  bar.children[2].style.width = (100 * st.lost / tot) + "%";
  document.getElementById("m-verdict").textContent = !st.played ? ""
    : (st.won > st.lost ? S.a + " lead " + st.won + "–" + st.lost
       : (st.lost > st.won ? S.b + " lead " + st.lost + "–" + st.won
          : "All square at " + st.won + "–" + st.lost));

  document.getElementById("meetempty").hidden = st.played > 0;
  document.getElementById("rivalry").hidden = false;
  document.getElementById("allopp").hidden = true;

  drawChart(st, S.a, S.b);
  document.getElementById("chart-note").textContent = st.played
    ? (st.played === 1 ? "The table below lists this result." : "Draws hold the line flat. The chart uses the " + st.played + " results listed below.")
    : "";

  var cards = [];
  cards.push(card("Win rate — " + esc(S.a), pct(st.won, st.played),
    st.played ? st.won + " of " + st.played + " · draws as half: " +
      pct(st.won + st.drawn / 2, st.played) : ""));
  cards.push(card("Points for / against",
    st.played ? num(st.pf) + " – " + num(st.pa) : "–",
    st.played ? (st.pf - st.pa >= 0 ? "+" : "") + num(st.pf - st.pa) +
      " · " + (st.pf / st.played).toFixed(1) + "–" +
      (st.pa / st.played).toFixed(1) + " a match" : ""));
  cards.push(card("Biggest win — " + esc(S.a),
    st.big ? scoreline(st.big.i, st) : "–",
    st.big ? st.big.d + " points · " + fmtDate(ROWS[st.big.i][F.date]) : ""));
  cards.push(card("Biggest win — " + esc(S.b),
    st.bigAgainst ? scoreline(st.bigAgainst.i, st) : "–",
    st.bigAgainst ? st.bigAgainst.d + " points · " +
      fmtDate(ROWS[st.bigAgainst.i][F.date]) : ""));
  cards.push(card("Highest scoring",
    st.highest ? scoreline(st.highest.i, st) : "–",
    st.highest ? st.highest.d + " points in total · " +
      fmtDate(ROWS[st.highest.i][F.date]) : ""));
  cards.push(card("Longest run — " + esc(S.a),
    st.wStreak ? st.wStreak + " wins" : "–",
    st.wSpan ? fmtDate(st.wSpan[0]) + " → " + fmtDate(st.wSpan[1]) : ""));
  cards.push(card("Longest run — " + esc(S.b),
    st.lStreak ? st.lStreak + " wins" : "–",
    st.lSpan ? fmtDate(st.lSpan[0]) + " → " + fmtDate(st.lSpan[1]) : ""));
  cards.push(card("Longest gap between meetings",
    st.gap ? (st.gap.days / 365.25).toFixed(1) + " years" : "–",
    st.gap ? fmtDate(st.gap.from) + " → " + fmtDate(st.gap.to) : ""));
  document.getElementById("h2h-cards").innerHTML = cards.join("");

  renderSplits(list, ai, st);
  renderMeetings(list, ai, st);
  document.getElementById("perf").textContent =
    (performance.now() - t0).toFixed(1) + " ms";
  writeHash();
}

function splitTable(groups, ai, chronological) {
  var keys = Object.keys(groups);
  if (!keys.length) return '<p class="nodata">nothing recorded</p>';
  var rows = keys.map(function (k) {
    var st = analyse(groups[k], ai);
    return { k: k, st: st, first: Math.min.apply(null, groups[k].map(function(i){return yearOf(ROWS[i]);})) };
  }).sort(function (a, b) { return chronological ? a.first - b.first : b.st.played - a.st.played; });
  return '<table class="mini"><thead><tr><th scope="col">' + (chronological ? 'Era' : 'Venue') + '</th><th>P</th><th>W</th>' +
    "<th>D</th><th>L</th><th>Win%</th></tr></thead><tbody>" +
    rows.map(function (r) {
      return "<tr><td>" + esc(r.k) + "</td><td>" + r.st.played + "</td><td>" +
        r.st.won + "</td><td>" + r.st.drawn + "</td><td>" + r.st.lost +
        "</td><td>" + pct(r.st.won, r.st.played) + "</td></tr>";
    }).join("") + "</tbody></table>";
}

// Strip edition years only: divisions, qualification stages and tour routes stay distinct.
function competitionFamily(label) {
  return label.replace(/^\d{4}(?:\s*[-–/]\s*\d{2,4})?\s+/, '').replace(/\s+\d{4}(?:\s*[-–/]\s*\d{2,4})?$/, '').trim();
}
function competitionTable(groups, ai) {
  var families={};
  Object.keys(groups).forEach(function(label){
    var name=competitionFamily(label),key=name.toLowerCase();
    if(!families[key])families[key]={name:name,all:[],editions:{}};
    var family=families[key];
    groups[label].forEach(function(i){
      family.all.push(i);
      var edition=label===name?String(yearOf(ROWS[i])):label;
      (family.editions[edition]=family.editions[edition]||[]).push(i);
    });
  });
  var entries=Object.keys(families).map(function(k){return families[k];}).sort(function(a,b){return b.all.length-a.all.length||a.name.localeCompare(b.name);});
  if(!entries.length)return '<p class="nodata">nothing recorded</p>';
  return '<table class="mini competition-groups"><thead><tr><th>Competition</th><th>P</th><th>W</th><th>D</th><th>L</th><th>Win%</th></tr></thead><tbody>'+entries.map(function(g,n){
    var st=analyse(g.all,ai),expand=g.name!=='Not recorded'&&Object.keys(g.editions).length>1,id='competition-editions-'+n;
    var label=expand?'<button type="button" class="competition-toggle" aria-expanded="false" aria-controls="'+id+'"><span aria-hidden="true">▸</span> '+esc(g.name)+'</button>':esc(g.name);
    var row='<tr class="competition-total"><td>'+label+'</td><td>'+st.played+'</td><td>'+st.won+'</td><td>'+st.drawn+'</td><td>'+st.lost+'</td><td>'+pct(st.won,st.played)+'</td></tr>';
    if(expand)row+='<tr id="'+id+'" class="competition-editions" hidden><td colspan="6"><div class="competition-years" tabindex="0" aria-label="'+esc(g.name)+' editions, scroll for more">'+splitTable(g.editions,ai,true)+'</div></td></tr>';
    return row;
  }).join('')+'</tbody></table>';
}

var periodGroup = 'decade';
function renderSplits(list, ai, st) {
  var venue = {}, era = {}, comp = {};
  list.forEach(function (i) {
    var r = ROWS[i];
    var vk = awarded(r) ? "Awarded without play" : r[F.neutral] ? "Neutral venue"
           : (reviewRules.venueSide(r, ai) === "home" ? "Home" : "Away");
    (venue[vk] = venue[vk] || []).push(i);
    var y = yearOf(r);
    var ek = periodGroup === 'decade' ? String(Math.floor(y / 10) * 10) + 's' : eraLabel(y);
    (era[ek] = era[ek] || []).push(i);
    var ck = r[F.competition] === null ? "Not recorded"
           : LK.competition[r[F.competition]];
    (comp[ck] = comp[ck] || []).push(i);
  });
  var hostNotes = list.filter(function (i) { return reviewRules.hostNote(ROWS[i]); });
  document.getElementById("split-venue").innerHTML = splitTable(venue, ai) +
    (hostNotes.length ? '<p class="note">Home and Away refer to ' + esc(TEAMS[ai]) +
      '. The host is listed second in ' + hostNotes.length +
      (hostNotes.length === 1 ? ' match.' : ' matches.') + '</p>' : '');
  document.getElementById("split-era").innerHTML = splitTable(era, ai, true);
  document.getElementById('period-title').textContent = periodGroup === 'decade' ? 'By decade' : 'By scoring era';
  document.getElementById('period-note').hidden = periodGroup !== 'scoring';
  document.querySelectorAll('[data-period]').forEach(function(button){button.setAttribute('aria-pressed', String(button.dataset.period === periodGroup));});
  document.getElementById("split-comp").innerHTML = competitionTable(comp, ai);
}

function eraLabel(y) {
  if (!SC) return String(Math.floor(y / 10) * 10) + "s";
  var rows = SC.rows;
  if (y <= SC.goals_era_ends) return "Goals era (to " + SC.goals_era_ends + ")";
  for (var i = rows.length - 1; i >= 0; i--) {
    if (y >= rows[i][0]) {
      var to = i + 1 < rows.length ? rows[i + 1][0] - 1 : null;
      return rows[i][0] + (to === rows[i][0] ? "" : (to ? "–" + to : " onwards"));
    }
  }
  return "before " + rows[0][0];
}

// --------------------------------------------------------- meetings table
var MCOLS = [
  { l: "Date", c: "date" }, { l: "Home", c: "" }, { l: "Score", c: "score" },
  { l: "Away", c: "" }, { l: "Res", c: "" }, { l: "Marg", c: "num" },
  { l: "Competition", c: "" }, { l: "Venue", c: "" }, { l: "Rank H/A", c: "rk" }
];
var MGRID = "140px minmax(100px,1fr) 92px minmax(100px,1fr) 46px 56px " +
            "minmax(120px,1.4fr) minmax(110px,1.2fr) 82px";
var meetList = [], meetSt = null, meetAi = -1;
var meetRowHeight = matchMedia('(max-width:700px)').matches ? 208 : 30;

function renderMeetings(list, ai, st) {
  meetingRevision++;
  meetList = list; meetSt = st; meetAi = ai;
  announceMeetings(list.length);
  var head = document.getElementById("meethead");
  head.style.gridTemplateColumns = MGRID;
  head.innerHTML = MCOLS.map(function (c) {
    return '<div class="' + c.c + '">' + c.l + "</div>";
  }).join("");
  document.getElementById("meetspacer").style.height =
    (list.length * meetRowHeight) + "px";
  paintMeetings();
}

function meetingRowHTML(k, phone) {
    var i = meetList[k], r = ROWS[i], s = meetSt.seq[k];
    var sc = scores(i);
    if (phone) {
      var detailLabel = 'Full match details: ' + homeName(r) + ' v ' + awayName(r) + ', ' + fmtDate(r[F.date]);
      var basis = awarded(r) ? 'Awarded without play' : sc[2] ? 'Restated score · details show the original record' :
        (S.basis === 'restated' ? 'Original score · not eligible for points restatement' : 'Score as played');
      if (reviewRules.hostNote(r)) basis += " · " + esc(awayName(r)) + " hosted";
      return '<article class="mobile-meeting" data-match-id="'+esc(r[F.match_id])+'">' +
        '<div class="date">'+fmtDate(r[F.date])+window.RUGBY_SAFE.dateMarker(reviewRules.uncertainDate(r))+'</div>' +
        '<div class="mobile-meeting-side"><span><small>Home</small>'+esc(homeName(r))+'</span><b>'+sc[0]+'</b></div>' +
        '<div class="mobile-meeting-side"><span><small>Away</small>'+esc(awayName(r))+'</span><b>'+sc[1]+'</b></div>' +
        '<p class="mobile-meeting-basis">'+basis+'</p>' +
        '<a class="ghostbtn" href="index.html#match='+encodeURIComponent(r[F.match_id])+'" aria-label="'+esc(detailLabel)+'">Full match details →</a></article>';
    }
    var venue = r[F.stadium] !== null ? LK.stadium[r[F.stadium]]
              : (r[F.city] !== null ? LK.city[r[F.city]]
              : (r[F.country] !== null ? LK.country[r[F.country]] : "—"));
    if (awarded(r)) venue = "Awarded";
    else if (reviewRules.hostNote(r)) venue = awayName(r) + " hosted · " + venue;
    var comp = r[F.competition] === null ? "—" : LK.competition[r[F.competition]];
    return '<div class="trow" style="grid-template-columns:' + meetingGrid + '">' +
      '<div class="date">' + fmtDate(r[F.date]) + window.RUGBY_SAFE.dateMarker(reviewRules.uncertainDate(r)) + "</div>" +
      "<div>" + esc(homeName(r)) + "</div>" +
      '<div class="score' + (s.restated ? " restated" : "") + '">' +
        sc[0] + "–" + sc[1] + "</div>" +
      "<div>" + esc(awayName(r)) + "</div>" +
      '<div><span class="res ' + s.res + '">' + s.res + "</span></div>" +
      '<div class="num">' + Math.abs(s.diff) + "</div>" +
      '<div title="' + esc(comp) + '">' + esc(comp) +
        (r[F.world_cup] ? '<span class="tag rwc">RWC</span>' : "") +
        (r[F.neutral] ? '<span class="tag">N</span>' : "") + "</div>" +
      '<div title="' + (awarded(r) ? 'Awarded without play' : esc(venue)) + '">' + esc(venue) + "</div>" +
      '<div class="rk">' + (r[F.home_rank_before] === null ? "–" : r[F.home_rank_before]) +
        " / " + (r[F.away_rank_before] === null ? "–" : r[F.away_rank_before]) +
      "</div></div>";
}
var meetingOffsets=null, meetingGrid=MGRID, meetingGeometryKey='', meetingRevision=0;
function meetingIndex(top, offsets){
  var lo=0,hi=offsets.length-1;
  while(lo<hi){var mid=Math.floor((lo+hi+1)/2);if(offsets[mid]<=top)lo=mid;else hi=mid-1;}
  return Math.min(lo,Math.max(0,offsets.length-2));
}
// On tablets the fixed minimum column widths can exceed the available space.
// Keep the headings and rows together in a single keyboard-scrollable table.
function setTableFocus(head) {
  var table = head.closest('[data-rugby-table]');
  if (!table) return;
  if (table.scrollWidth > table.clientWidth + 1) table.setAttribute('tabindex', '0');
  else table.removeAttribute('tabindex');
}

function measureMeetings(phone,body,wrap){
  var app=document.getElementById('app'),head=document.getElementById('meethead');
  var sample=body.firstElementChild;
  var cells=sample?Array.prototype.slice.call(sample.querySelectorAll(phone?'.date,.mobile-meeting-side>span,.mobile-meeting-side>b,.mobile-meeting-basis,a':':scope > div')):[];
  var enlarged=cells.some(function(c){var cs=getComputedStyle(c),base=phone?(c.matches('b')?20:c.matches('a')?16:c.matches('.date,.mobile-meeting-basis')?12:13):12.5;return parseFloat(cs.fontSize)>base||parseFloat(cs.letterSpacing)>.5||parseFloat(cs.wordSpacing)>.5;});
  app.classList.toggle('meetings-enlarged',enlarged);
  var table=head.closest('[data-rugby-table]');
  if(!enlarged){meetingOffsets=null;meetingGrid=MGRID;meetingGeometryKey='';head.style.gridTemplateColumns=MGRID;head.style.removeProperty('min-width');wrap.style.removeProperty('min-width');if(table){table.style.removeProperty('overflow-x');table.removeAttribute('tabindex');}return;}
  var key=[meetingRevision,phone,wrap.clientWidth,cells.map(function(c){var cs=getComputedStyle(c);return [cs.fontFamily,cs.fontSize,cs.lineHeight,cs.letterSpacing,cs.wordSpacing].join('|');}).join(';')].join('|');
  if(key===meetingGeometryKey)return;
  var probe=document.createElement('div');probe.setAttribute('aria-hidden','true');
  Object.assign(probe.style,{position:'absolute',visibility:'hidden',pointerEvents:'none',top:'0',left:'0',width:phone?wrap.clientWidth+'px':'max-content'});
  probe.innerHTML=meetList.map(function(_,k){return meetingRowHTML(k,phone);}).join('');
  body.appendChild(probe);
  if(!phone){
    var widths=MCOLS.map(function(){return 0;}),template='repeat(9,max-content)';
    Array.prototype.forEach.call(probe.children,function(r){r.style.gridTemplateColumns=template;});
    head.style.gridTemplateColumns=template;
    function measure(r){Array.prototype.forEach.call(r.children,function(c,i){widths[i]=Math.max(widths[i],Math.ceil(c.getBoundingClientRect().width));});}
    Array.prototype.forEach.call(probe.children,measure);measure(head);
    meetingGrid=widths.map(function(w){return (w+2)+'px';}).join(' ');
    head.style.gridTemplateColumns=meetingGrid;
    head.style.minWidth=wrap.style.minWidth=widths.reduce(function(n,w){return n+w+2;},0)+'px';
    Array.prototype.forEach.call(probe.children,function(r){r.style.gridTemplateColumns=meetingGrid;});
    if(table){table.style.overflowX='auto';table.setAttribute('tabindex','0');}
  } else {head.style.removeProperty('min-width');wrap.style.removeProperty('min-width');if(table){table.style.removeProperty('overflow-x');table.removeAttribute('tabindex');}}
  var offsets=[0];Array.prototype.forEach.call(probe.children,function(r){offsets.push(offsets[offsets.length-1]+r.getBoundingClientRect().height);});probe.remove();
  meetingOffsets=offsets;meetingGeometryKey=key;
}
function paintMeetings() {
  if(document.getElementById('rivalry').hidden)return;
  var wrap=document.getElementById('meetwrap'),body=document.getElementById('meetbody');
  var phone=matchMedia('(max-width:700px)').matches,previous=meetingOffsets;
  var anchor=previous?meetingIndex(wrap.scrollTop,previous):Math.floor(wrap.scrollTop/meetRowHeight);
  measureMeetings(phone,body,wrap);
  var nextHeight=phone?208:30,changed=previous!==meetingOffsets||nextHeight!==meetRowHeight;
  meetRowHeight=nextHeight;
  document.getElementById('meetspacer').style.height=(meetingOffsets?meetingOffsets[meetList.length]:meetList.length*meetRowHeight)+'px';
  if(changed){anchor=Math.min(anchor,Math.max(0,meetList.length-1));wrap.scrollTop=meetingOffsets?meetingOffsets[anchor]:anchor*meetRowHeight;}
  var first=meetingOffsets?meetingIndex(Math.max(0,wrap.scrollTop-400),meetingOffsets):Math.max(0,Math.floor(wrap.scrollTop/meetRowHeight)-6);
  var last=meetingOffsets?Math.min(meetList.length,meetingIndex(wrap.scrollTop+wrap.clientHeight+600,meetingOffsets)+1):Math.min(meetList.length,first+Math.ceil(wrap.clientHeight/meetRowHeight)+12);
  var out='';for(var k=first;k<last;k++)out+=meetingRowHTML(k,phone);
  body.style.transform='translateY('+(meetingOffsets?meetingOffsets[first]:first*meetRowHeight)+'px)';
  // Keep the focused match link connected across virtual list redraws.
  var card=body.contains(document.activeElement) && document.activeElement.closest('.mobile-meeting');
  if (card) {
    var template=document.createElement('template');
    template.innerHTML=out;
    var fragment=template.content;
    var replacement=phone && Array.from(fragment.children).find(function(row){
      return row.dataset.matchId===card.dataset.matchId && row.isEqualNode(card);
    });
    if (replacement) {
      while(card.previousSibling)card.previousSibling.remove();
      while(card.nextSibling)card.nextSibling.remove();
      while(replacement.previousSibling)body.insertBefore(fragment.firstChild,card);
      replacement.remove();
      body.appendChild(fragment);
    } else {
      wrap.focus({preventScroll:true});
      body.replaceChildren(fragment);
    }
  } else {
    body.innerHTML=out;
  }
  window.RUGBY_TABLE(document.getElementById('meethead'),body,meetList.length,first,'Head-to-head meetings',phone);
  setTableFocus(document.getElementById('meethead'));
}

// ------------------------------------------------------- all-opponents view
var oppRows = [], oppSort=1, oppDirection=-1;
var OPPGRID = "minmax(140px,1.6fr) 58px 52px 52px 52px 66px 74px 74px 106px 106px";
var opponentRevision=0, opponentGeometryKey='';
function fitOpponentColumns(){
  var section=document.getElementById('allopp');
  if(section.hidden)return;
  var body=document.getElementById('oppbody'),head=document.getElementById('opphead'),wrap=document.getElementById('oppwrap');
  var table=head.closest('[data-rugby-table]');if(!table)return;
  var rows=Array.prototype.slice.call(body.querySelectorAll('.trow'));
  var cells=rows.length?Array.prototype.slice.call(rows[0].children):[];
  var phone=matchMedia('(max-width:700px)').matches;
  var enlarged=!phone&&cells.some(function(c){var s=getComputedStyle(c);return parseFloat(s.fontSize)>12.5||parseFloat(s.letterSpacing)>.5||parseFloat(s.wordSpacing)>.5;});
  section.classList.toggle('opponents-enlarged-table',enlarged);
  if(!enlarged){
    opponentGeometryKey='';table.style.removeProperty('overflow-x');table.removeAttribute('tabindex');
    head.style.removeProperty('min-width');wrap.style.removeProperty('min-width');
    if(!phone){head.style.gridTemplateColumns=OPPGRID;rows.forEach(function(r){r.style.gridTemplateColumns=OPPGRID;});}
    setTableFocus(head);
    return;
  }
  function signature(c){c=c.querySelector('button')||c;var s=getComputedStyle(c);return [s.fontFamily,s.fontSize,s.lineHeight,s.letterSpacing,s.wordSpacing].join('|');}
  var key=[opponentRevision,cells.map(signature).join(';'),Array.prototype.map.call(head.children,signature).join(';')].join('|');
  if(key===opponentGeometryKey)return;
  var template='repeat(10,max-content)',widths=Array(10).fill(0);
  head.style.gridTemplateColumns=template;rows.forEach(function(r){r.style.gridTemplateColumns=template;});
  function measure(r){Array.prototype.forEach.call(r.children,function(c,i){c=c.querySelector('button')||c;widths[i]=Math.max(widths[i],Math.ceil(c.getBoundingClientRect().width));});}
  rows.forEach(measure);measure(head);
  var grid=widths.map(function(w){return (w+2)+'px';}).join(' ');
  head.style.gridTemplateColumns=grid;rows.forEach(function(r){r.style.gridTemplateColumns=grid;});
  head.style.minWidth=wrap.style.minWidth=widths.reduce(function(n,w){return n+w+2;},0)+'px';
  table.style.overflowX='auto';table.setAttribute('tabindex','0');
  opponentGeometryKey=key;
}
var opponentPhone = matchMedia('(max-width:700px)').matches;
function opponentSortValue(x,column){
  return [x.opp,x.st.played,x.st.won,x.st.drawn,x.st.lost,x.st.played?x.st.won/x.st.played:0,x.st.pf,x.st.pa,x.first,x.last][column];
}
// The card and table layouts have different controls. Keep the same rivalry
// or the selected sort when the old control is replaced at the breakpoint.
function resizeOpponentList() {
  var active = document.activeElement || document.body;
  var link = active.closest('#oppbody a[href]');
  var href = link && link.getAttribute('href');
  var sort = active.matches('#mobile-opp-sort, #mobile-opp-order, #opphead [data-opp-sort]');
  renderAllOpponents();
  var target;
  if (href) {
    target = Array.from(document.querySelectorAll('#oppbody a[href]')).find(function (a) {
      return a.getAttribute('href') === href;
    });
  } else if (sort) {
    target = document.querySelector(opponentPhone ? '#mobile-opp-sort' : '#opphead button.sorted');
  }
  if (target) target.focus();
}

// A quick resize can end in the original layout but leave its control clipped.
// Wait for the new row and column sizes, and respect focus moving elsewhere.
function revealOpponentControl() {
  var target = document.activeElement;
  if (!target || !target.matches('#opp-find, #oppbody a[href], #opphead button, #opphead select')) return;
  requestAnimationFrame(function () {
    if (document.activeElement !== target) return;
    target.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'instant'});
  });
}
function renderAllOpponents() {
  opponentRevision++;
  var t0 = performance.now();
  var ai = teamIndexOf(S.a);
  var by = {};
  for (var i = 0; i < N; i++) {
    var r = ROWS[i], h = r[F.home], a = r[F.away];
    if (h !== ai && a !== ai) continue;
    var opp = h === ai ? a : h;
    (by[opp] = by[opp] || []).push(i);
  }
  oppRows = Object.keys(by).map(function (o) {
    var st = analyse(by[o], ai);
    return { opp: TEAMS[o], st: st, reviewCount: recordReviews(by[o]).length,
             firstUncertain: !!reviewRules.uncertainDate(ROWS[by[o][0]]),
             lastUncertain: !!reviewRules.uncertainDate(ROWS[by[o][by[o].length - 1]]),
             first: ROWS[by[o][0]][F.date], last: ROWS[by[o][by[o].length - 1]][F.date] };
  }).sort(function (x, y) {
    var a=opponentSortValue(x,oppSort),b=opponentSortValue(y,oppSort);
    var diff=typeof a==='string'?a.localeCompare(b):a-b;
    return diff*oppDirection||x.opp.localeCompare(y.opp);
  });

  document.getElementById("rivalry").hidden = true;
  document.getElementById("allopp").hidden = false;
  document.getElementById("opp-title").textContent = S.a;
  var resume = S.mode === 'compare';
  document.getElementById("opp-sub").textContent =
    "Record against every opponent across all dates. " +
    (resume ? "Choose an opponent to return to Compare eras with your selected dates."
            : "Choose an opponent to see their meetings or filter by date.") +
    (oppRows.some(function (x) { return x.firstUncertain || x.lastUncertain; })
      ? " A question mark means the meeting date is uncertain." : "");

  var view = oppRows;
  if (S.find) {
    var q = S.find.toLowerCase();
    view = view.filter(function (x) {
      return x.opp.toLowerCase().indexOf(q) !== -1;
    });
  }
  function matchIndices(groups) {
    return groups.flatMap(function (item) { return item.st.seq.map(function (m) { return m.i; }); });
  }
  showCoverage(reviewRules.coverage([S.a]), S.find);
  showReviews(matchIndices(view), S.find ? matchIndices(oppRows) : null);
  document.getElementById("oppcount").textContent = num(view.length);
  var countUnit = document.getElementById("oppcount-unit");
  if (countUnit) countUnit.textContent = view.length === 1 ? "opponent" : "opponents";
  document.getElementById("export").textContent = S.find ? "Download all opponents as CSV" : "Download as CSV";
  // Search narrows the displayed list. The CSV still contains every opponent.
  var includesAwards = view.some(function (x) { return x.st.awards; });
  var firstDate = includesAwards ? 'First date' : 'First met';
  var lastDate = includesAwards ? 'Last date' : 'Last met';
  var grid = OPPGRID;
  var head = document.getElementById("opphead");
  opponentPhone = matchMedia('(max-width:700px)').matches;
  head.style.gridTemplateColumns = grid;
  if (includesAwards && !opponentPhone) {
    document.getElementById('comparison-awards').textContent += ' A star marks each total that includes an award.';
  }
  head.innerHTML = ["Opponent", includesAwards ? "Total" : "P", "W", "D", "L", "Win%", "For", "Against",
                    firstDate, lastDate]
    .map(function (l, i) {
      var active = i === oppSort, dir = oppDirection === 1 ? 'ascending' : 'descending';
      var label = ['Opponent',includesAwards ? 'Total results' : 'Played','Won','Drawn','Lost','Win percentage','Points for','Points against',firstDate,lastDate][i];
      return '<button type="button" data-opp-sort="'+i+'" class="'+(i>0&&i<8?'num':'')+(active?' sorted':'')+'"'+
        (active ? ' data-direction="'+dir+'"' : '')+' title="Sort by '+label+'">'+l+
        (active ? '<span aria-hidden="true">'+(oppDirection===1?' ▲':' ▼')+'</span>' : '')+'</button>';
    }).join("");
  if (opponentPhone) {
    head.innerHTML = '<label>Sort opponents<select id="mobile-opp-sort">'+
      ['Name',includesAwards ? 'Total results' : 'Matches played','Wins','Draws','Losses','Win percentage','Points for','Points against',includesAwards ? firstDate : 'First meeting',includesAwards ? lastDate : 'Latest meeting'].map(function(label,i){return '<option value="'+i+'"'+(i===oppSort?' selected':'')+'>'+label+'</option>';}).join('')+
      '</select></label><label>Order<select id="mobile-opp-order"><option value="-1"'+(oppDirection===-1?' selected':'')+'>Descending</option><option value="1"'+(oppDirection===1?' selected':'')+'>Ascending</option></select></label>';
  }
  var settings = dateSettings();
  function opponentLink(opponent) {
    var hash = '#a=' + encodeURIComponent(S.a) + '&b=' + encodeURIComponent(opponent);
    if (settings.length) hash += '&' + settings.join('&');
    if (S.basis === 'restated') hash += '&era=' + encodeURIComponent(S.era);
    return esc(hash);
  }
  var out = view.map(function (x) {
    var awardText = x.st.awards ? num(x.st.played - x.st.awards) + ' played, ' + num(x.st.awards) + ' awarded without play' : '';
    if (opponentPhone) {
      return '<article class="mobile-opponent" data-opponent="'+esc(x.opp)+'"><h3>'+esc(x.opp)+'</h3>'+
        '<dl>'+[[x.st.awards ? 'Results' : 'Played',num(x.st.played)],['Wins',num(x.st.won)],['Draws',num(x.st.drawn)],['Losses',num(x.st.lost)],['Win rate',pct(x.st.won,x.st.played)],['Points for',num(x.st.pf)],['Points against',num(x.st.pa)]].map(function(v){return '<div><dt>'+v[0]+'</dt><dd>'+v[1]+'</dd></div>';}).join('')+'</dl>'+
        (awardText ? '<p>'+awardText+'</p>' : '')+
        '<p>'+(awardText ? 'First date: ' : 'First meeting: ')+fmtDate(x.first) + window.RUGBY_SAFE.dateMarker(x.firstUncertain)+'<br>'+(awardText ? 'Last date: ' : 'Latest meeting: ')+fmtDate(x.last) + window.RUGBY_SAFE.dateMarker(x.lastUncertain)+'</p>'+
        '<a class="ghostbtn" href="'+opponentLink(x.opp)+'" aria-label="'+(resume ? 'Compare eras for ' : 'View rivalry for ')+esc(S.a)+' versus '+esc(x.opp)+'">'+(resume ? 'Compare eras' : 'View rivalry')+' →</a></article>';
    }
    return '<div class="trow" style="grid-template-columns:' + grid + '">' +
      '<div class="teamcell"><a href="' + opponentLink(x.opp) + '">' + esc(x.opp) + "</a></div>" +
      '<div class="num">' + x.st.played + (awardText ?
        '<span aria-hidden="true" title="'+awardText+'">*</span><span class="vh">, '+awardText+'</span>' : '') + "</div>" +
      '<div class="num up">' + x.st.won + "</div>" +
      '<div class="num">' + x.st.drawn + "</div>" +
      '<div class="num down">' + x.st.lost + "</div>" +
      '<div class="num">' + pct(x.st.won, x.st.played) + "</div>" +
      '<div class="num">' + num(x.st.pf) + "</div>" +
      '<div class="num">' + num(x.st.pa) + "</div>" +
      '<div class="date">' + fmtDate(x.first) + window.RUGBY_SAFE.dateMarker(x.firstUncertain) + "</div>" +
      '<div class="date">' + fmtDate(x.last) + window.RUGBY_SAFE.dateMarker(x.lastUncertain) + "</div></div>";
  }).join("");
  document.getElementById("oppspacer").style.height = "0px";
  document.getElementById("oppbody").style.transform = "none";
  document.getElementById("oppbody").innerHTML = out;
  window.RUGBY_TABLE(head, document.getElementById('oppbody'), view.length, 0, 'Records against each opponent', opponentPhone);
  fitOpponentColumns();
  if (opponentPhone && !view.length) document.getElementById('oppbody').innerHTML = '<p class="mobile-opponent-empty" role="status">No opponents match your search. Try another name or clear the search.</p>';
  writeHash();
}

// ------------------------------------------------------------------- basis
function applyBasisNote() {
  var note = document.getElementById("basisnote");
  document.getElementById("era-wrap").hidden = S.basis !== "restated";
  if (S.basis !== "restated" || !SC) { note.hidden = true; return; }
  var v = valuesFor(S.era);
  note.hidden = false;
  if (S.a && S.b && S.a !== S.b) {
    var selected = meetings(teamIndexOf(S.a), teamIndexOf(S.b));
    var restatable = selected.filter(function (i) { return BREAK[i] && ROWS[i][F.date] >= (SC.comparison_from || '1891-01-01'); }).length;
    note.innerHTML = 'Scores use the <b>' + S.era + '</b> scoring system (' + valueWords(v) + '). <b>' +
      num(restatable) + ' of ' + num(selected.length) + (selected.length === 1 ? ' meeting' : ' meetings') + ' in this view</b> can be restated from recorded scoring breakdowns. ' +
      'The remaining ' + num(selected.length - restatable) + ' retain their original scores. Records before 1891 are excluded from restatement pending historical review. Totals therefore mix restated and original scores when coverage is incomplete.';
    return;
  }
  var eligible = Object.keys(BREAK).filter(function (i) { return ROWS[i][F.date] >= (SC.comparison_from || '1891-01-01'); }).length;
  note.innerHTML = "Scores are restated under the <b>" + S.era +
    "</b> scoring system (" + valueWords(v) + "). Across the archive, <b>" +
    num(eligible) + "</b> matches have a scoring breakdown eligible for points restatement. " +
    "Records before 1891 and matches without a complete breakdown retain their original scores. Early scoring conventions remain under review. " +
    "Compare restated figures only within the eligible subset.";
}

// -------------------------------------------------------------------- wire
function teamOptions(placeholder) {
  var counts = {};
  for (var i = 0; i < N; i++) {
    counts[ROWS[i][F.home]] = (counts[ROWS[i][F.home]] || 0) + 1;
    counts[ROWS[i][F.away]] = (counts[ROWS[i][F.away]] || 0) + 1;
  }
  var top = TEAMS.slice().sort(function (a, b) {
    return (counts[teamIdx[b]] || 0) - (counts[teamIdx[a]] || 0);
  }).slice(0, 12);
  var h = '<option value="">' + placeholder + "</option>" +
          '<optgroup label="Most played">';
  top.forEach(function (t) {
    h += '<option value="' + esc(t) + '">' + esc(t) + "</option>";
  });
  h += '</optgroup><optgroup label="All teams, A–Z">';
  TEAMS.slice().sort().forEach(function (t) {
    h += '<option value="' + esc(t) + '">' + esc(t) + "</option>";
  });
  return h + "</optgroup>";
}

function refresh() {
  // Every opponent covers all dates. Only a deliberate Compare eras
  // selection keeps separate windows for the next comparison.
  if (!S.a || !S.b) {
    S.meetFrom = S.meetTo = '';
    if (!S.a || S.mode !== 'compare' || invalidEra('a') || invalidEra('b')) {
      S.mode = 'meetings';
      S.aFrom = S.aTo = S.bFrom = S.bTo = '';
      S.sameDates = false;
      S.testsOnly = true;
    }
  }
  window.RUGBY_RELATED_TEAMS.render([S.a, S.b], TEAMS);
  document.getElementById("h2h-start").hidden=!!S.a;
  document.getElementById("export").textContent = "Download as CSV";
  applyBasisNote();
  syncComparison();
  if (S.mode === "compare" && S.a && S.b) { renderComparison(); writeHash(); return; }
  if (sameTeamMeeting()) {
    // Do not export a previous rivalry while showing the same side twice.
    meetList = [];
    showCoverage([]);
    showReviews([]);
    ['rivalry', 'allopp', 'basisnote'].forEach(function (id) {
      document.getElementById(id).hidden = true;
    });
    document.getElementById('export').disabled = true;
    writeHash();
    return;
  }
  if (S.a && S.b) renderRivalry();
  else if (S.a) renderAllOpponents();
  else {
    showCoverage([]);
    showReviews([]);
    document.getElementById("rivalry").hidden = true;
    document.getElementById("allopp").hidden = true;
    document.getElementById("export").disabled = true;
    meetList = [];
    oppRows = [];
    document.getElementById("opp-title").textContent = "Pick a team";
    document.getElementById("opp-sub").textContent =
      "Choose a team above to see its record against every opponent, then a " +
      "second team for the full rivalry.";
    document.getElementById("oppbody").innerHTML = "";
    document.getElementById("oppcount").textContent = "0";
    var unit = document.getElementById("oppcount-unit");
    if (unit) unit.textContent = "opponents";
    document.getElementById("opphead").innerHTML = "";
    clearShareFeedback();
    writeHash();
  }
}

// The opponent list is a shareable view. Keep its settings out of two-team links.
function opponentQuery(value) {
  if (value.length <= 120 && !/[\u0000-\u001f\u007f-\u009f\ud800-\udfff]/u.test(value)) return value.trim();
}
// A previous copy or clipboard fallback belongs to the previous search.
function clearShareFeedback() {
  window.dispatchEvent(new Event('rugby:view-changed'));
}
function dateSettings() {
  var p = [];
  if(S.mode==="compare")p.push("mode=compare");
  if (S.a && (S.b || S.mode === 'compare')) ['meet', 'a', 'b'].forEach(function (prefix) {
    if (prefix === 'meet' ? invalidMeetings() : invalidEra(prefix)) return;
    ['From', 'To'].forEach(function (suffix) {
      var key = prefix + suffix;
      if (S[key]) p.push(key + '=' + encodeURIComponent(S[key]));
    });
  });
  if(S.sameDates)p.push("sameDates=1");
  if(!S.testsOnly)p.push("testsOnly=0");
  return p;
}

function writeHash() {
  // Keep the last usable link while editing the active date range.
  var invalid = sameTeamMeeting() || !!(S.a && S.b && (S.mode === 'compare' ? ['a','b'].some(invalidEra) : invalidMeetings()));
  var copy = document.getElementById('copy-view-link');
  if (copy) copy.disabled = !S.a || invalid;
  if (invalid) {
    clearShareFeedback();
    return;
  }
  var p = S.a ? dateSettings() : [];
  if (S.a) p.push("a=" + encodeURIComponent(S.a));
  if (S.b) p.push("b=" + encodeURIComponent(S.b));
  if (S.a && !S.b) {
    if (S.find) p.push("find=" + encodeURIComponent(S.find));
    if (oppSort !== 1) p.push("oppSort=" + oppSort);
    if (oppDirection !== -1) p.push("oppOrder=asc");
  }
  if (S.basis === "restated") p.push("era=" + S.era);
  var h = p.length ? "#" + p.join("&") : "";
  // Swapping two eras of the same team can leave the URL unchanged.
  var saved = history.state && history.state.eraWindow;
  var pending = S.sameDates ? independentWindow : null;
  var periodChanged = pending && (!saved || saved.side !== pending.side ||
    saved.from !== pending.from || saved.to !== pending.to);
  if (location.hash !== h || (!h && location.href.endsWith("#")) || periodChanged) {
    clearShareFeedback();
    history.replaceState(pending ? {eraWindow:pending} : null, "", location.pathname + location.search + h);
  }
}

function readHash() {
  var L=window.RUGBY_LINK,schema={a:L.team(D),b:L.team(D),mode:L.choice(['meetings','compare']),sameDates:L.choice(['0','1']),testsOnly:L.choice(['0','1']),era:function(v){return SC.rows.some(function(r){return String(r[0])===v;})?+v:undefined;}};
  ['meetFrom','meetTo','aFrom','aTo','bFrom','bTo'].forEach(function(k){schema[k]=L.date;});
  schema.find = opponentQuery;
  schema.oppSort = L.choice(['0','1','2','3','4','5','6','7','8','9']);
  schema.oppOrder = L.choice(['asc','desc']);
  var patch=L.parse(location.hash,schema,[['meetFrom','meetTo'],['aFrom','aTo'],['bFrom','bTo']]);
  if(patch===null)return false;
  // A shared period may be specified on either side. Don't quietly
  // discard a conflicting date or manufacture a reversed interval.
  if (patch.sameDates === '1') {
    var from = patch.aFrom || patch.bFrom;
    var to = patch.aTo || patch.bTo;
    if ((patch.aFrom && patch.bFrom && patch.aFrom !== patch.bFrom) ||
        (patch.aTo && patch.bTo && patch.aTo !== patch.bTo) ||
        (from && to && from > to)) {
      L.notice('This link asks for the same dates but gives conflicting periods. Check the dates and try again. Your view is unchanged.');
      return false;
    }
    if (from) patch.aFrom = patch.bFrom = from;
    if (to) patch.aTo = patch.bTo = to;
  }
  // An omitted boundary normally defaults to the team's first or last
  // match. Check that default before replacing the visitor's comparison.
  // Explicit, ordered ranges with no matches are still valid.
  var sides = patch.sameDates === '1' ? ['a'] : ['a', 'b'];
  for (var side of sides) {
    var start = patch[side + 'From'], end = patch[side + 'To'];
    if (!patch[side] || !!start === !!end) continue;
    var played = teamDates(patch[side]);
    if (!played.length) continue;
    if ((start && start > played[played.length - 1]) || (end && end < played[0])) {
      L.notice('This link gives only one date for ' + patch[side] +
        '. The missing date would put the end before the start. Supply both dates. Your view is unchanged.');
      return false;
    }
  }
  if ((!patch.a || patch.b) && ('find' in patch || 'oppSort' in patch || 'oppOrder' in patch)) {
    L.notice('An opponent search or sort needs one team. This link was not applied.');
    return false;
  }
  oppSort = patch.oppSort === undefined ? 1 : Number(patch.oppSort);
  oppDirection = patch.oppOrder === 'asc' ? 1 : -1;
  delete patch.oppSort;
  delete patch.oppOrder;
  Object.assign(S,{a:'',b:'',find:'',basis:'played',mode:'meetings',sameDates:false,testsOnly:true,meetFrom:'',meetTo:'',aFrom:'',aTo:'',bFrom:'',bTo:''},patch);
  S.sameDates=patch.sameDates==='1';S.testsOnly=patch.testsOnly!=='0';if(patch.era!==undefined)S.basis='restated';
  var saved = history.state && history.state.eraWindow;
  independentWindow = S.sameDates && saved && saved.a === S.a && saved.b === S.b &&
    typeof saved.from === 'string' && typeof saved.to === 'string' &&
    L.date(saved.from) && L.date(saved.to) && saved.from <= saved.to ?
    {a:S.a, b:S.b, side:saved.side === 'a' ? 'a' : 'b', from:saved.from, to:saved.to} : null;
  return true;
}

function syncControls() {
  document.getElementById("opp-find").value = S.find;
  document.getElementById("f-a").value = S.a;
  document.getElementById("f-b").value = S.b;
  document.getElementById("f-era").value = S.era;
  [].forEach.call(document.getElementById("f-basis").children, function (c) {
    c.classList.toggle("on", c.dataset.v === S.basis);
  });
}

var MONTHS_L = ["January", "February", "March", "April", "May", "June",
                "July", "August", "September", "October", "November",
                "December"];

/* "2026-08-11" -> "11 August 2026", built from the string. new Date("...")
   parses an ISO date as UTC midnight and prints the day before for anyone
   west of Greenwich. */
function longDate(iso) {
  var p = String(iso).split("-");
  if (p.length !== 3) return String(iso);
  return String(+p[2]) + " " + MONTHS_L[+p[1] - 1] + " " + p[0];
}

function init() {
  initComparison();
  document.getElementById("buildinfo").innerHTML =
    num(D.meta.matches) + " recorded matches · " + num(D.meta.teams) +
    " teams &amp; touring sides<br>complete to " +
    longDate(D.meta.last_match);

  document.getElementById("f-a").innerHTML = teamOptions("Pick a team");
  document.getElementById("f-b").innerHTML = teamOptions("Every opponent");
  RUGBY_TEAM_SEARCH(document.getElementById("f-a")); RUGBY_TEAM_SEARCH(document.getElementById("f-b"));


  if (SC) {
    S.era = SC.rows[SC.rows.length - 1][0];
    document.getElementById("f-era").innerHTML = SC.rows.slice().reverse()
      .map(function (r) {
        return '<option value="' + r[0] + '">' + eraLabel(r[0]) +
          " (try " + r[1] + ")</option>";
      }).join("");
  }

  document.getElementById("f-a").addEventListener("change", function () {
    changeTeam('a', this.value);
  });
  document.getElementById("f-b").addEventListener("change", function () {
    changeTeam('b', this.value);
  });
  document.getElementById("swap").addEventListener("click", swapTeams);
  document.getElementById("f-basis").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    S.basis = b.dataset.v; syncControls(); refresh();
  });
  document.getElementById("f-era").addEventListener("change", function () {
    S.era = +this.value; refresh();
  });
  var coverage = document.getElementById('comparison-coverage');
  coverage.addEventListener('click', function (event) {
    var link = event.target.closest('a');
    if (!link || event.defaultPrevented || event.button || event.ctrlKey ||
        event.metaKey || event.shiftKey || event.altKey || link.target) return;
    var back = { url: location.href, href: link.href };
    history.replaceState(Object.assign({}, history.state, { coverageReturn: back }), '');
  });
  var finder = document.getElementById("opp-find");
  finder.maxLength = 120;
  // History traversal can restore form values after the initial render.
  window.addEventListener("pageshow", function (event) {
    var back = history.state && history.state.coverageReturn;
    if (back) {
      var rest = Object.assign({}, history.state);
      delete rest.coverageReturn;
      history.replaceState(rest, '');
      var nav = performance.getEntriesByType('navigation')[0];
      if (event.persisted || (nav && nav.type === 'back_forward')) {
        requestAnimationFrame(function () {
          if (location.href !== back.url || coverage.hidden) return;
          var link = Array.from(coverage.querySelectorAll('a')).find(function (a) { return a.href === back.href; });
          if (link && link.getClientRects().length && (document.activeElement === document.body || document.activeElement === link)) {
            link.focus({preventScroll:true});
            link.scrollIntoView({block:'nearest'});
          }
        });
      }
    }
    requestAnimationFrame(function () {
      if (finder.value.trim() !== S.find) finder.value = S.find;
    });
  });
  finder.addEventListener("input", function () {
    var query = opponentQuery(this.value);
    if (query === undefined) {
      this.value = S.find;
      return;
    }
    S.find = query;
    document.getElementById('oppwrap').scrollTop = 0;
    renderAllOpponents();
  });
  document.getElementById("export").addEventListener("click", exportCSV);
  if(window.ResizeObserver)new ResizeObserver(paintMeetings).observe(document.getElementById('meetbody'));
  if(window.MutationObserver)new MutationObserver(paintMeetings).observe(document.head,{childList:true,subtree:true,characterData:true});
  if(window.ResizeObserver)new ResizeObserver(fitOpponentColumns).observe(document.getElementById('oppbody'));
  if(window.MutationObserver)new MutationObserver(fitOpponentColumns).observe(document.head,{childList:true,subtree:true,characterData:true});
  document.getElementById("meetwrap").addEventListener("scroll", paintMeetings,
                                                       { passive: true });
  window.addEventListener("resize", function () {
    paintMeetings();
    fitOpponentColumns();
    if (S.a && !S.b) {
      if (opponentPhone !== matchMedia('(max-width:700px)').matches) resizeOpponentList();
      revealOpponentControl();
    }
    if (!document.getElementById("rivalry").hidden && S.a && S.b) {
      drawChart(analyse(meetings(teamIndexOf(S.a), teamIndexOf(S.b)), teamIndexOf(S.a)),
                S.a, S.b);
    }
  });
  // A new comparison replaces the link that opened it. Remember the link
  // on its own history entry, including the list's search and sort order.
  var openingOpponent = null;
  document.getElementById('oppbody').addEventListener('click', function (e) {
    var link = e.target.closest('a[href^="#"]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey ||
        e.shiftKey || e.altKey || link.target || link.hasAttribute('download')) return;
    openingOpponent = link.hash;
    history.replaceState(Object.assign({}, history.state, {
      opponentReturn: {view: location.hash, href: link.getAttribute('href')}
    }), '');
  });
  // A rejected fragment is replaced with the last usable URL. Back can
  // therefore change the history entry without changing the fragment.
  window.addEventListener("popstate", function () {
    window.RUGBY_LINK.notice('');
  });
  window.addEventListener("hashchange", function () {
    var entry = history.state || {};
    var opening = openingOpponent === location.hash || entry.opponentOpened === location.hash;
    var back = entry.opponentReturn;
    openingOpponent = null;
    var valid = readHash();
    syncControls();
    refresh();
    if (!valid) return;
    var target;
    if (opening && S.a && S.b) {
      // refresh() may have normalised the fragment. Save its final form for Forward.
      history.replaceState(Object.assign({}, history.state, {opponentOpened: location.hash}), '');
      target = document.querySelector('#comparison-mode button[aria-pressed="true"]');
    } else if (back && back.view === location.hash && S.a && !S.b) {
      target = Array.from(document.querySelectorAll('#oppbody a[href]')).find(function (link) {
        return link.getAttribute('href') === back.href;
      });
    }
    if (target && target.getClientRects().length) {
      target.focus({preventScroll:true});
      requestAnimationFrame(function () {
        if (target === document.activeElement) {
          target.scrollIntoView({block:'center', inline:'nearest', behavior:'instant'});
        }
      });
    }
  });

  document.getElementById('opphead').addEventListener('click',function(e){
    var button=e.target.closest('[data-opp-sort]');if(!button)return;
    var column=+button.dataset.oppSort;
    oppDirection=column===oppSort?-oppDirection:(column===0||column>=8?1:-1);oppSort=column;
    renderAllOpponents();document.getElementById('oppwrap').scrollTop=0;
    document.querySelector('[data-opp-sort="'+column+'"]').focus();
  });
  document.getElementById('opphead').addEventListener('change',function(e){
    var id=e.target.id;
    if(id==='mobile-opp-sort') {oppSort=+e.target.value;oppDirection=oppSort===0||oppSort>=8?1:-1;}
    else if(id==='mobile-opp-order')oppDirection=+e.target.value;
    else return;
    renderAllOpponents();document.getElementById('oppwrap').scrollTop=0;
    document.getElementById(id).focus({preventScroll:true});
  });
  document.getElementById('split-comp').addEventListener('click',function(e){
    var button=e.target.closest('.competition-toggle');if(!button)return;
    var open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));
    button.querySelector('span').textContent=open?'▾':'▸';document.getElementById(button.getAttribute('aria-controls')).hidden=!open;
  });
  document.getElementById('period-group').addEventListener('click',function(e){
    var button=e.target.closest('[data-period]');if(!button)return;
    periodGroup=button.dataset.period;refresh();
  });
  readHash();
  syncControls();
  refresh();
  document.getElementById("loading").hidden = true;
  document.getElementById("app").hidden = false;
  if (S.a && S.b) refresh();
}

function exportCSV() {
  if (!S.a || sameTeamMeeting()) return;
  var q = window.RUGBY_CSV.quote;
  var out = [], hostNotes = [];
  if(S.mode==="compare"&&S.a&&S.b){
    hostNotes.push(["Venue", "Home and away percentages use the host regardless of fixture order. Neutral games count separately."]);
    out.push(["Overall records against all opponents",S.testsOnly?"Full internationals":"All recorded fixtures",(exportAwards.length ? "Scores as recorded" : "Scores as played")].map(q).join(","));
    comparisonRows.forEach(function(r){out.push(r.map(q).join(","));});
  } else if (S.a && S.b) {
    out.push(["Rivalry", S.a + " v " + S.b].map(q).join(","));
    out.push(["Scores", S.basis === "restated"
      ? "restated under the " + S.era + " system" : (exportAwards.length ? "as recorded" : "as played")].map(q).join(","));
    out.push("");
    out.push(["Date", "Home", "Home Score", "Away Score", "Away",
              "Result (" + S.a + ")", "Margin", "Restated?", "Competition",
              "Stadium", "Neutral", "World Cup", "Home rank before",
              "Away rank before", "Record review", "Date uncertain", "Match ID"].map(q).join(","));
    meetList.forEach(function (i, k) {
      var r = ROWS[i], s = meetSt.seq[k], sc = scores(i);
      var issue = reviewRules.match(r);
      if (reviewRules.hostNote(r)) hostNotes.push(["Venue", r[F.date] + " · " + awayName(r) +
        " hosted despite being listed second. https://rugbyarchive.github.io/index.html#match=" + r[F.match_id]]);
      out.push([r[F.date], homeName(r), sc[0], sc[1], awayName(r),
        s.res, Math.abs(s.diff), s.restated ? "yes" : "no",
        r[F.competition] === null ? "" : LK.competition[r[F.competition]],
        r[F.stadium] === null ? "" : LK.stadium[r[F.stadium]],
        r[F.neutral] ? "TRUE" : "FALSE", r[F.world_cup] ? "TRUE" : "FALSE",
        r[F.home_rank_before] === null ? "" : r[F.home_rank_before],
        r[F.away_rank_before] === null ? "" : r[F.away_rank_before],
        issue ? issue.title : "", reviewRules.uncertainDate(r) ? "TRUE" : "FALSE", r[F.match_id]].map(q).join(","));
    });
  } else {
    out.push(["Team", S.a].map(q).join(","));
    out.push("");
    var includesAwards = exportAwards.length > 0;
    out.push(["Opponent", includesAwards ? "Results recorded" : "Played", "Won", "Drawn", "Lost", "Win %",
              "Points for", "Points against", includesAwards ? "First date" : "First met",
              includesAwards ? "Last date" : "Last met", "Records under review", "First date uncertain", "Last date uncertain"].map(q).join(","));
    oppRows.forEach(function (x) {
      out.push([x.opp, x.st.played, x.st.won, x.st.drawn, x.st.lost,
        pct(x.st.won, x.st.played), x.st.pf, x.st.pa, x.first,
        x.last, x.reviewCount, x.firstUncertain ? "TRUE" : "FALSE", x.lastUncertain ? "TRUE" : "FALSE"].map(q).join(","));
    });
  }
  window.RUGBY_CSV.download(out, "head-to-head" + (S.a ? "-" + S.a : "") +
               (S.b ? "-v-" + S.b : "") + ".csv", [
    ['Tool', 'Head to Head'],
    ['Mode', S.mode === 'compare' && S.b ? 'Compare overall records' : S.b ? 'Meetings' : 'All opponents'],
    ['Meeting dates', !S.b ? 'All recorded dates' : S.mode === 'compare' ? 'See each team’s dates in the Measure row' : (S.meetFrom || 'First recorded') + ' to ' + (S.meetTo || 'Latest recorded')],
    ['Opponent search', S.b ? 'Not applicable' : 'Export includes all opponents, regardless of the on-screen search']
  ].concat(window.RUGBY_RELATED_TEAMS.exportNotes([S.a, S.b], TEAMS), exportGaps.map(reviewRules.coverageNote), reviewExportNotes(), awardExportNotes(), hostNotes));
}

window.__H2H = {
  set: function (patch) {
    Object.keys(patch).forEach(function (k) { S[k] = patch[k]; });
    syncControls(); refresh();
    return S.a && S.b ? meetList.length : oppRows.length;
  },
  stats: function () {
    if (!(S.a && S.b)) return null;
    var ai = teamIndexOf(S.a);
    var st = analyse(meetings(ai, teamIndexOf(S.b)), ai);
    return { played: st.played, won: st.won, drawn: st.drawn, lost: st.lost,
             pf: st.pf, pa: st.pa, restated: st.restated,
             big: st.big ? st.big.d : null,
             bigAgainst: st.bigAgainst ? st.bigAgainst.d : null,
             highest: st.highest ? st.highest.d : null,
             wStreak: st.wStreak, lStreak: st.lStreak, uStreak: st.uStreak,
             lead: st.won - st.lost };
  },
  opponents: function () {
    return oppRows.map(function (x) {
      return [x.opp, x.st.played, x.st.won, x.st.drawn, x.st.lost, x.st.pf,
              x.st.pa];
    });
  }
};

// The deferred share script installs Copy after this tool has rendered.
// Synchronise its initial state even when no selection event has fired.
document.addEventListener('DOMContentLoaded', function () {
  var copy = document.getElementById('copy-view-link');
  if (copy) copy.disabled = document.getElementById('export').disabled;
}, { once: true });

init();

})();
