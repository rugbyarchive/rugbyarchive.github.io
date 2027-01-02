/* Nuck's Rugby Archive — Rankings Time Machine.

   The world table as at any date since 27 March 1871, under either ranking model.

   IMPORTANT: no ranking rule exists in this file. The pipeline ran
   engine\rugby_ranking_engine.py twice and recorded, for each rule set,
   every team's rating after every match it counted. All this page does is
   replay that recording up to the chosen date and sort the result. If the
   rules ever change, they change in the engine and this page follows.        */

(function () {
"use strict";

var D = window.RUGBY_RANKINGS;
if (!D || window.__dataFailed) {
  document.getElementById("loading").hidden = true;
  if (!document.getElementById("release-error")) document.getElementById("dataerror").hidden = false;
  return;
}

var TEAMS = D.teams;
var numberFormatter = new Intl.NumberFormat("en-GB");

/* Teams that rank in THIS archive but not with World Rugby. The owner's
   rankings deliberately include every side that fields a national team, so a
   reader has to be able to see which positions are his and which are
   orthodox. Badged in the table, and nowhere else - the Super Filter stays
   clean, which is what he asked for. */
var OWN = {};
(D.own_inclusion || []).forEach(function (i) { OWN[i] = 1; });
var uncertainDates = new Set(D.uncertain_dates || []);
var M = D.matches;                 // [dayNumber, home, away, hs, as]
var SETS = D.sets;
// The two windows reuse the original match arrays, including in the published-table view.
var awardedResults = new Set((D.awarded_results || []).map(function (i) { return M[i]; }));
// The latest matchday can precede the selected day. Look up the exact
// replay match, independently of the active team search and table filter.
var recentReviews = new Map();
var ratedResults = new Set(SETS.official_no_lions.rows.map(function (i) { return M[i]; }));
function recentResult(m) {
  var review = recentReviews.get(m);
  var note = review ? '<a class="recent-review" href="' + esc(review.href) +
    '" aria-label="' + esc(review.title + ' · ' + review.fixture) + '">' +
    esc(review.title) + '</a>' : '';
  return '<li><span>' + shortDate(m[0]) +
    (hasUncertainDate(m) ? ' · Date uncertain' : '') + '</span> ' + esc(nameAt(m[1], m[0])) +
    ' <b>' + m[3] + '–' + m[4] + '</b> ' + esc(nameAt(m[2], m[0])) +
    (awardedResults.has(m) ? ' · Awarded without play' : '') +
    (S.source === 'world' && !ratedResults.has(m) ? ' · Outside archive ratings' : '') +
    note + '</li>';
}
var ORDER = D.order;

/* Era-correct names. TEAMS holds one entry per lineage - the identity the
   rating belongs to - so the Soviet Union and Russia are one row whose rating
   runs straight through. D.lineages says which name that row was using on a
   given day, so the table reads "Soviet Union" with the slider in 1980 and
   "Russia" with it in 2010. Names only: no rating moves.
   Sorting and tie-breaks deliberately keep using TEAMS, so dragging the slider
   never reshuffles two equally-rated sides. */
var LINEAGE = {};
(D.lineages || []).forEach(function (l) { LINEAGE[l.team] = l.names; });
function nameAt(t, day) {
  var w = LINEAGE[t];
  if (!w) return TEAMS[t];
  for (var i = 0; i < w.length; i++) {
    if ((w[i][0] === null || day >= w[i][0]) &&
        (w[i][1] === null || day <= w[i][1])) return w[i][2];
  }
  return TEAMS[t];
}
var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
              "August", "September", "October", "November", "December"];
var MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep",
            "Oct", "Nov", "Dec"];

// ------------------------------------------------------------------- dates
var EPOCH = new Date(D.epoch + "T00:00:00Z").getTime();
var DAY = 86400000;
function dayToDate(n) { return new Date(EPOCH + n * DAY); }
function dayToISO(n) { return dayToDate(n).toISOString().slice(0, 10); }
function isoToDay(s) {
  return Math.round((new Date(s + "T00:00:00Z").getTime() - EPOCH) / DAY);
}
function pretty(n) {
  var d = dayToDate(n);
  return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " +
         d.getUTCFullYear();
}
function shortDate(n) {
  var d = dayToDate(n);
  return d.getUTCDate() + " " + MON3[d.getUTCMonth()] + " " + d.getUTCFullYear();
}

var DAY_FIRST = isoToDay(D.first_match);
var DAY_LAST = isoToDay(D.last_match);

// ------------------------------------------------------------------- state
/* lions defaults to "0" - EXCLUDED - because that is what World Rugby
   actually does. Their published ratings do not move across Lions Tests.
   Composite fixtures never change either side’s rating. */
var S = { source: "archive", unit: "day", cursor: null, mode: "official", lions: "0", compare: "", find: "", dormant: "hide",
          day: DAY_LAST, sort: "rank", dir: 1 };
var DORMANT_DAYS = 365 * 4;   // no match in four years

function setKey(mode, lions) {
  return "official_no_lions";
}

/* Walk one rule set's recording up to and including `day`.
   Returns ratings, each team’s latest counted result, and totals
   including any results awarded without play. */
function tableAt(key, day, limit) {
  var set = SETS[key], rows = set.rows, r = set.r;
  var rating = {}, last = {}, lastUncertain = {}, played = {}, counted = 0;
  var awards = {}, lastAward = {}, totalAwards = 0;
  for (var k = 0; k < rows.length; k++) {
    var m = M[rows[k]];
    if (m[0] > day || (limit !== undefined && k > limit)) break;
    var h = m[1], a = m[2];
    rating[h] = r[2 * k];
    rating[a] = r[2 * k + 1];
    last[h] = last[a] = m[0];
    lastUncertain[h] = lastUncertain[a] = uncertainDates.has(rows[k]);
    played[h] = (played[h] || 0) + 1;
    played[a] = (played[a] || 0) + 1;
    lastAward[h] = lastAward[a] = awardedResults.has(m);
    if (lastAward[h]) {
      awards[h] = (awards[h] || 0) + 1;
      awards[a] = (awards[a] || 0) + 1;
      totalAwards++;
    }
    counted++;
  }
  var order = Object.keys(rating).map(Number);
  order.sort(function (x, y) {
    return rating[y] - rating[x] || (TEAMS[x] < TEAMS[y] ? -1 : 1);
  });
  var pos = {};
  for (var i = 0; i < order.length; i++) pos[order[i]] = i + 1;
  return { rating: rating, pos: pos, order: order, last: last, lastUncertain: lastUncertain,
           played: played, counted: counted, cursor: k,
           awards: awards, lastAward: lastAward, totalAwards: totalAwards };
}

function recentMatches(key, day, n) {
  var rows = SETS[key].rows, out = [];
  for (var k = rows.length - 1; k >= 0 && out.length < n; k--) {
    var m = M[rows[k]];
    if (m[0] > day) continue;
    out.push(m);
  }
  return out;
}

// --------------------------------------------------------------- rendering
var COLS = [
  { key: "rank",   label: "#",            cls: "num" },
  { key: "rankImpact", label: "Δ rank", cls: "num" },
  { key: "team",   label: "Team",         cls: "" },
  { key: "rating", label: "Rating",       cls: "num" },
  { key: "impact", label: "Matchday Δ pts", cls: "num" },
  { key: "move",   label: "12m rank",     cls: "num" },
  { key: "chg",    label: "12m pts",      cls: "num" },
  { key: "played", label: "Results",       cls: "num" },
  { key: "last",   label: "Last result",  cls: "" }
];
var CMP_COLS = [
  { key: "cpos",  label: "Other rank", cls: "num" },
  { key: "cdiff", label: "Diff",        cls: "num" }
];

var ROW_H = 30;
var measuredGrid = null, measuredWidth = 0, measuredRows = null, measuredKey = "";
var wrap = document.getElementById("tablewrap");
var spacer = document.getElementById("tablespacer");
var bodyEl = document.getElementById("tablebody");
var headEl = document.getElementById("tablehead");
var emptyEl = document.getElementById("empty");
var rows = [];          // the current, sorted, filtered view

function cols() {
  var base = S.source === "world" ? COLS.filter(function(c){return c.key !== 'played' && c.key !== 'last';}).map(function(c){return c.key === 'impact' ? {key:c.key,label:'Update Δ pts',cls:'num'} : c;}) : COLS;
  return S.compare && S.source !== 'world' ? base.concat(CMP_COLS) : base;
}

function drawHead() {
  var focusedKey = headEl.contains(document.activeElement) ? document.activeElement.getAttribute("data-key") : null;
  var c = cols();
  var width = c.reduce(function(n,x){return n+(x.key==='team'?150:x.key==='last'||x.key==='impact'?112:76);},0);
  headEl.style.minWidth = wrap.style.minWidth = width+'px';
  headEl.style.gridTemplateColumns = gridCols();
  headEl.innerHTML = c.map(function (x) {
    var on = S.sort === x.key;
    var label = x.key === 'rank' ? 'Rank' : x.label;
    return '<button type="button" title="Sort by ' + label + '" data-key="' + x.key + '"' +
      (x.key === 'rank' ? ' aria-label="Rank"' : '') +
      (on ? ' data-direction="' + (S.dir > 0 ? 'ascending' : 'descending') + '"' : '') +
      ' class="' + x.cls +
      (on ? " sorted" : "") + '">' + x.label +
      (on ? ' <span class="arrow" aria-hidden="true">' + (S.dir > 0 ? "▲" : "▼") + "</span>" : "") +
      "</button>";
  }).join("");
  if (focusedKey) {
    var replacement = headEl.querySelector('[data-key="' + focusedKey + '"]');
    if (replacement) replacement.focus({preventScroll:true});
  }
}

function gridCols() {
  if (measuredGrid) return measuredGrid;
  return cols().map(function(c){return c.key === 'team' ? 'minmax(150px,1fr)' : c.key === 'last' ? '112px' : c.key === 'impact' ? '112px' : '76px';}).join(' ');
}

function esc(s) { return window.RUGBY_SAFE.escape(s); }

function movement(v) {
  if (v === null) return '<span class="mv new">new</span>';
  if (v === 0) return '<span class="mv same">–</span>';
  if (v > 0) return '<span class="mv up">▲' + v + "</span>";
  return '<span class="mv down">▼' + (-v) + "</span>";
}

function rowHTML(x) {
  var link = "index.html#team=" + encodeURIComponent(x.name);
  var h = '<div class="trow" style="grid-template-columns:' + gridCols() + '">' +
    '<div class="num pos">' + x.rank + "</div>" +
    '<div class="num">' + movement(x.rankImpact) + '</div>' +
    '<div class="teamcell"><a href="' + link + '" title="See every ' +
      esc(x.name) + " match in the Super Filter\">" + esc(x.name) + "</a>" +
      (S.source !== 'world' && OWN[x.id] ? '<span class="ownflag" title="Ranked here but not a World '
        + 'Rugby member union - this position exists in this archive only">'
        + "\u2022</span>" : "") + "</div>" +
    '<div class="num rating">' + x.rating.toFixed(2) + "</div>" +
    '<div class="num ' + (x.impact > 0 ? 'up' : x.impact < 0 ? 'down' : '') + '">' +
      (x.impact === null ? 'new' : (x.impact > 0 ? '+' : '') + x.impact.toFixed(2)) + '</div>' +
    '<div class="num">' + movement(x.move) + "</div>" +
    '<div class="num ' + (x.chg > 0 ? "up" : (x.chg < 0 ? "down" : "")) + '">' +
      (x.chg === null ? "–" : (x.chg > 0 ? "+" : "") + x.chg.toFixed(2)) +
      "</div>";
  if (S.source !== 'world') h += '<div class="num">' + x.played + "</div>" +
    '<div class="lastp' + (x.dormant ? " dormant" : "") + '">' +
      shortDate(x.last) + window.RUGBY_SAFE.dateMarker(x.lastUncertain) + (x.dormant ? ' <span class="tag">idle</span>' : "") +
      "</div>";
  if (S.compare && S.source !== 'world') {
    h += '<div class="num">' + (x.cpos === null ? "–" : x.cpos) + "</div>" +
         '<div class="num ' + (x.cdiff > 0 ? "up" : (x.cdiff < 0 ? "down" : "")) +
         '">' + (x.cdiff === null ? "–"
                 : (x.cdiff === 0 ? "–" : (x.cdiff > 0 ? "+" : "") + x.cdiff)) +
         "</div>";
  }
  return h + "</div>";
}

function measureRankingColumns() {
  var app=document.getElementById('app'), row=bodyEl.querySelector('.trow');
  var cells=row?Array.prototype.slice.call(row.children):[];
  function signature(c){c=c.querySelector('button')||c;var s=getComputedStyle(c);return [s.fontFamily,s.fontSize,s.lineHeight,s.letterSpacing,s.wordSpacing].join('|');}
  var enlarged=row&&(parseFloat(getComputedStyle(row).fontSize)>12.5||cells.some(function(c){var s=getComputedStyle(c);return parseFloat(s.fontSize)>12.5||parseFloat(s.letterSpacing)>.5||parseFloat(s.wordSpacing)>.5;}));
  app.classList.toggle('ranking-enlarged-table',!!enlarged);
  var region=document.querySelector('.tmtable');
  if(enlarged){region.setAttribute('tabindex','0');region.setAttribute('role','region');region.setAttribute('aria-label','Ranking table: scroll horizontally for more columns');}
  else {region.removeAttribute('tabindex');region.removeAttribute('role');region.removeAttribute('aria-label');}
  if(!enlarged){
    measuredGrid=null;measuredRows=null;measuredKey='';
    measuredWidth=cols().reduce(function(n,c){return n+(c.key==='team'?150:c.key==='last'||c.key==='impact'?112:76);},0);
  } else {
    var key=[cells.map(signature).join(';'),headEl.textContent,Array.prototype.map.call(headEl.children,signature).join(';')].join('|');
    if(rows!==measuredRows||key!==measuredKey){
      var probe=document.createElement('div');probe.setAttribute('aria-hidden','true');
      Object.assign(probe.style,{position:'absolute',visibility:'hidden',pointerEvents:'none',width:'max-content',top:'0',left:'0'});
      probe.innerHTML=rows.map(rowHTML).join('');
      var template='repeat('+cols().length+',max-content)';
      Array.prototype.forEach.call(probe.children,function(r){r.style.gridTemplateColumns=template;});
      bodyEl.appendChild(probe);
      var widths=cols().map(function(){return 0;});
      function measure(r){Array.prototype.forEach.call(r.children,function(c,i){c=c.querySelector('button')||c;widths[i]=Math.max(widths[i],Math.ceil(c.getBoundingClientRect().width));});}
      Array.prototype.forEach.call(probe.children,measure);probe.remove();
      var copy=headEl.cloneNode(true);copy.removeAttribute('id');copy.setAttribute('aria-hidden','true');
      Object.assign(copy.style,{position:'absolute',visibility:'hidden',width:'max-content',gridTemplateColumns:template});
      headEl.parentNode.appendChild(copy);measure(copy);copy.remove();
      measuredGrid=widths.map(function(w){return (w+2)+'px';}).join(' ');
      measuredWidth=widths.reduce(function(n,w){return n+w+2;},0);
      measuredRows=rows;measuredKey=key;
    }
  }
  headEl.style.minWidth=wrap.style.minWidth=measuredWidth+'px';
  headEl.style.gridTemplateColumns=gridCols();
}

function paint() {
  measureRankingColumns();
  // CSS grows rows with text size. Use the rendered height for virtual offsets
  // as well, preserving the visible ranking position when text size changes.
  var sample = bodyEl.querySelector('.trow');
  var height = sample ? sample.getBoundingClientRect().height : ROW_H;
  if (height > 0 && height !== ROW_H) {
    var position = wrap.scrollTop / ROW_H;
    ROW_H = height;
    spacer.style.height = (rows.length * ROW_H) + 'px';
    wrap.scrollTop = position * ROW_H;
  }
  var top = wrap.scrollTop;
  var first = Math.max(0, Math.floor(top / ROW_H) - 6);
  var count = Math.ceil(wrap.clientHeight / ROW_H) + 12;
  var last = Math.min(rows.length, first + count);
  var html = "";
  for (var k = first; k < last; k++) html += rowHTML(rows[k]);
  bodyEl.style.transform = "translateY(" + (first * ROW_H) + "px)";
  // Repainting virtual rows can detach the focused link even on a small scroll.
  var active = document.activeElement;
  var team = bodyEl.contains(active) && active.getAttribute('href');
  bodyEl.innerHTML = html;
  window.RUGBY_TABLE(headEl, bodyEl, rows.length, first, 'Rankings on the selected date');
  if (team && document.activeElement === document.body) {
    var link = Array.from(bodyEl.querySelectorAll('.teamcell a')).find(function (a) {
      return a.getAttribute('href') === team;
    });
    var row = link && link.getBoundingClientRect(), area = wrap.getBoundingClientRect();
    // Preserve the reader's scroll when the old team has left the visible rows.
    var inView = row && row.bottom > area.top && row.top < area.bottom;
    (inView ? link : wrap).focus({preventScroll:true});
  }
}

function setText(id, v) { var el = document.getElementById(id), text = String(v); if (el.textContent !== text) el.textContent = text; }

// ------------------------------------------------------------------ update
var lastNow = null;
var CHANGES = {};
function lastImpact(key,limit){
  if(!CHANGES[key]){
    var set=SETS[key],rating={},changed=[];
    set.rows.forEach(function(index,k){var m=M[index],h=m[1],a=m[2],hr=set.r[2*k],ar=set.r[2*k+1];
      if(rating[h]===undefined||rating[a]===undefined||Math.abs(rating[h]-hr)>1e-9||Math.abs(rating[a]-ar)>1e-9)changed.push(k);
      rating[h]=hr;rating[a]=ar;
    });CHANGES[key]=changed;
  }
  var found=-1;for(var i=0;i<CHANGES[key].length&&CHANGES[key][i]<=limit;i++)found=CHANGES[key][i];return found;
}

function activeTable(table, day) {
  if (S.dormant !== 'hide') return table;
  var out=Object.assign({},table),pos={};
  out.order=table.order.filter(function(t){return day-table.last[t]<=DORMANT_DAYS;});
  out.order.forEach(function(t,i){pos[t]=i+1;});out.pos=pos;return out;
}
// The replay cursor is one past the last counted match. The latest points
// change may be earlier, so it cannot tell us which reviews to include.
var reviewBox = document.getElementById("ranking-reviews");
var reviewEntries = Array.from(reviewBox.querySelectorAll("li[data-step]"));
// Steps refer to the ranked subset. Convert each step to its archive index
// only after the builder has checked its date, sides, scores and eligibility.
reviewEntries.forEach(function (entry) {
  var index = SETS.official_no_lions.rows[Number(entry.dataset.step)];
  if (entry.hasAttribute("data-date-review")) uncertainDates.add(index);
  var link = entry.querySelector('a[href^="index.html#match="]');
  if (link && M[index]) {
    var title = entry.textContent.slice(link.textContent.length).replace(/^\s*·\s*/, '').trim();
    recentReviews.set(M[index], {
      href: link.getAttribute('href'), fixture: link.textContent,
      title: title || 'Match under review'
    });
  }
});
// Both recent match lists reference the original replay rows.
var uncertainResults = new Set();
uncertainDates.forEach(function (index) { uncertainResults.add(M[index]); });
function hasUncertainDate(m) { return uncertainResults.has(m); }
var selectedReviews = [];
var missingBox = document.getElementById("ranking-omissions");
var missingEntries = Array.from(missingBox.querySelectorAll("li[data-day]")).map(function (el) {
  return {el:el, day:Number(el.dataset.day), teams:el.dataset.sides.split(",").map(Number)};
});
var selectedGaps = [];
function showRankingGaps(teamIds) {
  selectedGaps = missingEntries.filter(function (entry) {
    var show = S.source === "archive" && S.day >= entry.day && rows.length > 0 &&
      (!teamIds || entry.teams.some(function (id) { return teamIds.has(id); }));
    if (entry.el.hidden === show) entry.el.hidden = !show;
    return show;
  });
  if (!selectedGaps.length) missingBox.open = false;
  missingBox.hidden = !selectedGaps.length;
}
// Short explanations for the archive's second-listed hosts. Bind by match,
// never by a stored row or a replay position that a new match could shift.
var hostContexts = [
  ["TPE-THA-2011-05-07-001", "Chinese Taipei", "Thailand", "2011-05-09"],
  ["BRA-CAN-2018-02-17-001", "Brazil", "Canada", "2018-02-19"],
  ["IRN-LBN-2018-04-27-001", "Iran", "Lebanon", "2018-04-30"],
  ["LBN-QAT-2019-04-05-001", "Lebanon", "Qatar", "2019-04-08"],
  ["BFA-ZWE-2021-07-18-001", "Burkina Faso", "Zimbabwe", "2021-07-19"],
  ["ROU-ESP-2023-03-19-001", "Romania", "Spain", "2023-03-20"],
  ["ZWE-UGA-2024-07-20-001", "Zimbabwe", "Uganda", "2024-07-22"],
  ["SAM-JPN-2024-09-15-001", "Samoa", "Japan", "2024-09-23"],
  ["FJI-JPN-2024-09-21-001", "Fiji", "Japan", "2024-09-23"],
  ["VEN-COL-2024-09-29-001", "Venezuela", "Colombia", "2024-09-30"],
  ["KEN-UGA-2025-07-08-001", "Kenya", "Uganda", "2025-07-21"],
  ["MAR-UGA-2025-07-13-001", "Morocco", "Uganda", "2025-07-21"],
  ["CIV-UGA-2025-07-19-001", "Ivory Coast", "Uganda", "2025-07-21"],
  ["SAM-USA-2025-09-14-001", "Samoa", "USA", "2025-09-15"],
  ["ROU-ESP-2026-03-15-001", "Romania", "Spain", "2026-03-16"]
].map(function (entry) {
  var id = entry[0], day = isoToDay(id.slice(-14, -4));
  var home = TEAMS.indexOf(entry[1]), away = TEAMS.indexOf(entry[2]);
  var steps = [];
  SETS.official_no_lions.rows.forEach(function (row, index) {
    var fixture = M[row];
    if (fixture[0] === day && fixture[1] === home && fixture[2] === away) steps.push(index);
  });
  if (steps.length !== 1) return null;
  return {
    step: steps[0], until: isoToDay(entry[3]), home: home, away: away,
    host: entry[2], url: 'index.html#match=' + id,
    label: entry[1] + ' v ' + entry[2] + ', ' + pretty(day)
  };
}).filter(Boolean);
var selectedHosts = [];

function showHostContext(cursor, teamIds) {
  selectedHosts = hostContexts.filter(function (entry) {
    return S.source === 'archive' && rows.length > 0 && entry.step < cursor &&
      S.day <= entry.until && (!teamIds || teamIds.has(entry.home) || teamIds.has(entry.away));
  });
  if (!selectedHosts.length) return;
  var note = document.getElementById('rulenote');
  var link = document.createElement('a');
  link.href = 'about.html#host-allowance';
  link.textContent = 'Why ' + selectedHosts[0].host + ' receives home advantage when listed second';
  note.appendChild(document.createTextNode(' '));
  note.appendChild(link);
  selectedHosts.forEach(function (entry) {
    var match = document.createElement('a');
    match.href = entry.url;
    match.textContent = entry.label;
    note.appendChild(document.createTextNode(' · '));
    note.appendChild(match);
  });
}

function showRankingReviews(cursor) {
  var teamIds = S.find ? new Set(rows.map(function (row) { return row.id; })) : null;
  showRankingGaps(teamIds);
  showHostContext(cursor, teamIds);
  var included = SETS[setKey(S.mode, S.lions)].rows;
  selectedReviews = reviewEntries.filter(function (entry) {
    var step = Number(entry.dataset.step), match = M[included[step]];
    var show = step < cursor && rows.length > 0 &&
      (!teamIds || teamIds.has(match[1]) || teamIds.has(match[2]));
    if (entry.hidden === show) entry.hidden = !show;
    return show;
  });
  var count = selectedReviews.length;
  if (!count) reviewBox.open = false;
  reviewBox.hidden = !count;
  if (!count) return;
  var summary = reviewBox.querySelector("summary");
  var label = count + (count === 1 ? " match" : " matches") + " under review";
  if (summary.textContent !== label) summary.textContent = label;
  var note = document.getElementById("ranking-review-note");
  var text = (teamIds ? "These matches involve teams in your search. " : "") +
    "The replay includes these matches up to this step. A match can count even when ratings stay the same.";
  if (note.textContent !== text) note.textContent = text;
}

// Show cross-links for an exact name even if the side was inactive on this date.
// Official snapshots have their own membership and carry no archive caveat.
function relatedRankingTeams() {
  if (S.source !== 'archive' || !S.find) return [];
  var query = S.find.trim().toLowerCase();
  var matches = TEAMS.filter(function (name) {
    return name.toLowerCase().includes(query);
  });
  // Prefer an exact name. Never pick a team for an ambiguous abbreviation.
  if (query.length >= 3 && matches.length === 1) return matches;
  return matches.filter(function (name) { return name.toLowerCase() === query; });
}

var dateNoticePending = false;
function clearDateNotice() {
  dateNoticePending = false;
  var sourceNotice = document.getElementById('source-notice');
  if (sourceNotice.hasAttribute('data-date-shift')) {
    sourceNotice.removeAttribute('data-date-shift');
    sourceNotice.textContent = '';
    sourceNotice.className = 'vh';
  }
  var notice = document.getElementById("ranking-date-notice");
  if (notice && !notice.hidden) {
    notice.hidden = true;
    notice.textContent = "";
    document.getElementById("datebox").removeAttribute("aria-describedby");
  }
}

function refresh() {
  clearDateNotice();
  // History navigation can replace a focused note, even on a paused replay.
  // Keep the same link if it still applies. Otherwise read from the new note.
  var active = document.activeElement;
  var recent = document.getElementById('k-recent');
  var inRecent = recent.contains(active);
  var note = inRecent ? recent : document.getElementById('rulenote');
  var href = note.contains(active) && active.getAttribute('href');
  renderRankings();
  if (!href || document.activeElement !== document.body) return;
  var link = Array.from(note.querySelectorAll('a')).find(function (a) {
    return a.getAttribute('href') === href;
  });
  if (link) return link.focus();
  var fallback = inRecent ? document.getElementById('recent-label') : note;
  fallback.tabIndex = -1;
  fallback.focus();
}

function renderRankings() {
  writeRankingLink();
  window.RUGBY_RELATED_TEAMS.render(relatedRankingTeams(), TEAMS, true);
  if (S.source === 'world') { showRankingReviews(0); refreshOfficial(); return; }
  var t0 = performance.now();
  var key = setKey(S.mode, S.lions);
  var now = tableAt(key, S.day, S.cursor === null ? undefined : S.cursor);
  var lastIndex = lastImpact(key,now.cursor-1), dayStart = lastIndex;
  while (dayStart > 0 && M[SETS[key].rows[dayStart-1]][0] === M[SETS[key].rows[lastIndex]][0]) dayStart--;
  var beforeDay = tableAt(key, S.day, dayStart-1);
  var yearAgo = activeTable(tableAt(key, S.day - 365), S.day - 365);
  // Preserve the order at this exact date and match step, before hiding idle sides.
  var allOnDate = now.order;
  now = activeTable(now, S.day);
  beforeDay = activeTable(beforeDay, dayStart >= 0 && SETS[key].rows[dayStart] !== undefined ? M[SETS[key].rows[dayStart]][0]-1 : S.day);
  var cmp = S.compare ? tableAt(S.compare, S.day) : null;
  lastNow = now;

  rows = now.order.map(function (t) {
    var wasPos = yearAgo.pos[t], wasRating = yearAgo.rating[t];
    return {
      id: t, name: nameAt(t, S.day), rank: now.pos[t], rating: now.rating[t],
      move: wasPos === undefined ? null : wasPos - now.pos[t],
      chg: wasRating === undefined ? null : now.rating[t] - wasRating,
      impact: beforeDay.rating[t] === undefined ? null : now.rating[t] - beforeDay.rating[t],
      rankImpact: beforeDay.pos[t] === undefined ? null : beforeDay.pos[t] - now.pos[t],
      played: now.played[t] || 0, last: now.last[t], lastUncertain: now.lastUncertain[t],
      awards: now.awards[t] || 0, lastAward: now.lastAward[t],
      dormant: (S.day - now.last[t]) > DORMANT_DAYS,
      cpos: cmp ? (cmp.pos[t] === undefined ? null : cmp.pos[t]) : null,
      cdiff: cmp ? (cmp.pos[t] === undefined ? null : now.pos[t] - cmp.pos[t])
                 : null
    };
  });

  if (S.dormant === "hide") {
    rows = rows.filter(function (x) { return !x.dormant; });
  }
  if (S.find) {
    var q = S.find.toLowerCase();
    rows = rows.filter(function (x) {
      return x.name.toLowerCase().indexOf(q) !== -1;
    });
  }
  sortRows();

  // ---- headline cards
  var calendarYear = dayToDate(S.day).getUTCFullYear();
  var wartime = (calendarYear >= 1914 && calendarYear <= 1920) ||
    (calendarYear >= 1939 && calendarYear <= 1946);
  var top1 = now.order.length ? rows0(now, now.order[0]) : null;
  if (top1) {
    setText("k-no1", nameAt(top1.team, S.day));
    setText("k-no1-sub", top1.rating.toFixed(2) + " points" + (S.cursor !== null ? ' · after the selected step' :
      (top1.since !== null
        ? " · top of the table since " + shortDate(top1.since) + " (" +
          Math.round(top1.days / 365.25 * 10) / 10 + " years)"
        : " · highest-rated side still active on this date; another team is "
          + "rated higher but has no counted result in four years")));
  } else {
    setText("k-no1", "—");
    setText("k-no1-sub", now.counted > 0
      ? "All teams idle for over four years"
      : "No matches played yet");
  }
  if (S.dormant === 'hide' && top1) {
    setText('k-no1-sub', top1.rating.toFixed(2) + ' points · highest-rated active side' +
      (wartime ? ' · wartime inactivity affects this ranking' : ''));
  }
  setText("k-teams", numberFormatter.format(now.order.length));
  setText("k-teams-sub", S.dormant === "hide" ? "active within four years; positions renumbered" : "all reconstructed ranking entries");
  setText("k-matches", numberFormatter.format(now.counted));
  setText("k-matches-sub", now.totalAwards ? "since 1871 · " + now.totalAwards + " awarded without play" : "counted under these rules since 1871");

  var climbs = rows.filter(function (x) { return x.move !== null; });
  var up = climbs.slice().sort(function (a, b) { return b.move - a.move; })[0];
  var dn = climbs.slice().sort(function (a, b) { return a.move - b.move; })[0];
  setText("k-climb", up && up.move > 0 ? up.name : "—");
  setText("k-climb-sub", up && up.move > 0
    ? "up " + up.move + " places in 12 months (now " + up.rank + ")" : "");
  setText("k-fall", dn && dn.move < 0 ? dn.name : "—");
  setText("k-fall-sub", dn && dn.move < 0
    ? "down " + (-dn.move) + " places in 12 months (now " + dn.rank + ")" : "");

  var rec = lastIndex >= 0 ? SETS[key].rows.slice(dayStart,lastIndex+1).map(function(i){return M[i];}) : [];
  var label = 'Latest matchday to change ratings';
  if (rec.length) label += ' · ' + shortDate(rec[0][0]);
  if (rec.some(hasUncertainDate)) {
    label += rec.every(hasUncertainDate) ? ' · Date uncertain' : ' · Some dates uncertain';
  }
  setText('recent-label', label);
  document.getElementById("k-recent").innerHTML = rec.length
    ? rec.map(recentResult).join('')
    : "<li><span>none yet</span></li>";

  showRankCount();
  setText("asat-date", pretty(S.day));
  [].forEach.call(document.getElementById("f-dormant").children, function (c) {
    c.classList.toggle("on", c.dataset.v === S.dormant);
  });
  document.getElementById("datebox").value = dayToISO(S.day);
  document.getElementById("slider").value = S.day;
  document.getElementById("slider").setAttribute("aria-valuetext",pretty(S.day));

  var set = SETS[key];
  document.getElementById("rulenote").textContent =
    'Archive reconstruction using World Rugby points-exchange rules' +
    '. '+(S.dormant==='hide'?'Idle sides hidden after four years (archive policy, not a specified World Rugby cutoff). Active positions are renumbered. ':'')+'Matchday Δ is the cumulative change on the latest matchday to affect ratings, up to this step. Matches follow archive order; kickoff order may be unknown.';
  var note = document.getElementById('rulenote');
  if (now.totalAwards) note.textContent += ' Results and Last result include awards without play. The CSV identifies them for each team.';
  note.textContent += ' Match-detail ranks always include idle sides and precede each match in archive order; this table shows the selected date or step.';
  if (wartime) {
    note.textContent += ' Wartime interruption: the four-year inactivity filter can remove highly rated sides, produce unusual leaders or leave no active teams. A displayed leader is not a claim of wartime sporting supremacy. Choose Show all to inspect retained ratings.';
  }
  showRankingReviews(now.cursor);
  syncTimeline(now.cursor-1);

  drawHead();
  spacer.style.height = (rows.length * ROW_H) + "px";
  var idleMatch = rows.length === 0 && S.dormant === 'hide' && S.find &&
    allOnDate.some(function (id) {
      return nameAt(id, S.day).toLowerCase().includes(S.find.toLowerCase());
    });
  updateEmptyState(now.order.length > 0, now.counted > 0, idleMatch);
  paint();
  setText("perf", (performance.now() - t0).toFixed(1) + " ms");
}

/* Who has been No.1, and since when.

   Computed ONCE per rule set and cached: a list of [dayNumber, teamId] at
   every change of leader. Recomputing this on every slider move would mean
   re-sorting 295 teams 9,864 times, which is exactly the sort of thing that
   makes a slider feel sticky. */
var LEADERS = {};

function leaderTimeline(key) {
  if (LEADERS[key]) return LEADERS[key];
  var set = SETS[key], rws = set.rows, r = set.r;
  var rating = {}, out = [], best = -1, bestV = -1e9;

  function better(t, v) {                 // same tie-break as the table sort
    if (v > bestV) return true;
    if (v < bestV) return false;
    return TEAMS[t] < TEAMS[best];
  }
  function rescan() {
    best = -1; bestV = -1e9;
    for (var t in rating) {
      var tv = rating[t];
      if (tv > bestV || (tv === bestV && TEAMS[t] < TEAMS[best])) {
        bestV = tv; best = +t;
      }
    }
  }

  for (var k = 0; k < rws.length; k++) {
    var m = M[rws[k]], h = m[1], a = m[2];
    var leaderPlayed = (h === best || a === best);
    var leaderWas = bestV;
    rating[h] = r[2 * k];
    rating[a] = r[2 * k + 1];
    if (leaderPlayed && rating[best] < leaderWas) {
      rescan();                            // the leader lost points: re-check all
    } else {
      if (better(h, rating[h])) { best = h; bestV = rating[h]; }
      if (better(a, rating[a])) { best = a; bestV = rating[a]; }
      if (h === best) bestV = rating[h];
      if (a === best) bestV = rating[a];
    }
    if (!out.length || out[out.length - 1][1] !== best) out.push([m[0], best]);
  }
  LEADERS[key] = out;
  return out;
}

function leaderAt(key, day) {
  var tl = leaderTimeline(key), lo = 0, hi = tl.length - 1, found = null;
  while (lo <= hi) {
    var mid = (lo + hi) >> 1;
    if (tl[mid][0] <= day) { found = tl[mid]; lo = mid + 1; } else hi = mid - 1;
  }
  return found;
}

function rows0(now, team) {
  var key = setKey(S.mode, S.lions);
  var l = leaderAt(key, S.day);
  var since = l ? l[0] : null;
  var agrees = l ? l[1] === team : true;
  return { team: team, rating: now.rating[team],
           since: agrees ? since : null,
           days: (agrees && since !== null) ? S.day - since : 0 };
}

function sortRows() {
  var k = S.sort, d = S.dir;
  var get = {
    rank: function (x) { return x.rank; },
    move: function (x) { return x.move === null ? -999 : x.move; },
    rating: function (x) { return x.rating; },
    chg: function (x) { return x.chg === null ? -1e9 : x.chg; },
    impact: function (x) { return x.impact === null ? -1e9 : x.impact; },
    rankImpact: function (x) { return x.rankImpact === null ? -1e9 : x.rankImpact; },
    played: function (x) { return x.played; },
    last: function (x) { return x.last; },
    cpos: function (x) { return x.cpos === null ? 1e9 : x.cpos; },
    cdiff: function (x) { return x.cdiff === null ? -1e9 : x.cdiff; }
  }[k];
  if (k === "team") {
    rows.sort(function (a, b) {
      return (a.name < b.name ? -1 : (a.name > b.name ? 1 : 0)) * d;
    });
  } else {
    rows.sort(function (a, b) { return (get(a) - get(b)) * d || a.rank - b.rank; });
  }
}

// Official snapshots retain their published positions, including tie ordering.
var WR = [], WR_EVENTS = [], sourceRequest = 0;
function officialAt(day) { return window.RUGBY_SNAPSHOTS.at(WR, day); }
function validRankingDate(input) {
  return input.validity.valid && /^\d{4}-\d{2}-\d{2}$/.test(input.value);
}
var rankingDateRevision = 0;
function chooseSource(source, link) {
  var dateAtRequest = rankingDateRevision;
  var notice = document.getElementById('source-notice');
  if (!notice.classList.contains('vh')) {
    notice.removeAttribute('data-date-shift');
    notice.textContent = '';
    notice.className = 'vh';
  }
  var request = ++sourceRequest, status = document.getElementById('official-status');
  if (status.contains(document.activeElement)) {
    document.querySelector('#f-source [data-v="' + source + '"]').focus();
  }
  // The active button can cancel a pending switch. Keep the exact match,
  // sort and date. Same-source links still need to restore their own view.
  if (!link && source === S.source) {
    var cancelling = !status.hidden;
    status.hidden = true;
    pendingArchiveHash = null;
    rankingLinkNotice('');
    writeRankingLink();
    if (cancelling) setText('source-notice', 'Archive rankings remain selected. Your place is unchanged.');
    return;
  }
  stop(); status.hidden = true;
  // An incoming deep link needs validation before we replace its address.
  // A source button leaves the archive usable while the download runs.
  // Keep its URL current so Copy link and Back follow any interim edits.
  pendingArchiveHash = link && source === 'world' && !WR.length ? rankingViewHash() : null;
  function apply() {
    if (request !== sourceRequest) return;
    status.hidden = true; pendingArchiveHash=null;
    // A slow first download can finish between two digits of a year.
    // Leave an unfinished edit in the native field. A fresh source choice
    // can use the downloaded snapshots without starting another request.
    var field = document.getElementById('datebox');
    if (source === 'world' && rankingDateRevision !== dateAtRequest &&
        document.activeElement === field && !validRankingDate(field)) {
      writeRankingLink();
      notice.className = 'note';
      setText('source-notice', 'Archive rankings remain selected. To switch after editing the date, select World Rugby again.');
      return;
    }
    if (link && link.day !== null && source === 'world' && link.day > WR[WR.length-1][0]) {
      rejectRankingLink('This ranking date is newer than the latest available official snapshot. The current view is unchanged.');
      return;
    }
    // Wait for the official data, but validate before mutating the active view.
    if (link && link.milestone && milestoneTarget(link.milestone) !== link.day) {
      rejectRankingLink('The ranking date does not match this milestone. Choose the milestone again to see its update. The current view is unchanged.');
      return;
    }
    // A source choice is a navigation. Date steps and typing continue to
    // update that entry, so Back returns to the exact view the reader left.
    var changedSource = S.source !== source;
    // Play can start again while a source-button download is in flight.
    // Do not carry the archive timer into the official snapshot sequence.
    if (changedSource && timer) stop();
    var previousDay = S.day;
    var switching = !link && changedSource;
    rankingLinkNotice('');
    var followLatest = link ? link.day === null : S.day >= bounds()[1];
    S.source=source;S.unit=source==='world'?'snapshot':'day';calendarAnchor=null;S.cursor=null;S.compare='';S.sort='rank';S.dir=1;
    var day=followLatest?bounds()[1]:(link && link.day!==null?link.day:S.day);
    S.day=Math.max(bounds()[0],Math.min(bounds()[1],day));
    if(link){S.find=link.find!==null&&link.find!==undefined?link.find:link.index>=0?nameAt(link.index,S.day):'';document.getElementById('f-find').value=S.find;
      S.unit=link.unit||S.unit;S.dormant=link.dormant||'hide';S.sort=link.sort||'rank';S.dir=link.dir||1;S.cursor=link.cursor===undefined?null:link.cursor;
      selectedMilestone=link.milestone?{date:link.milestone,target:S.day,source:S.source}:null;
      document.querySelectorAll('#f-dormant button').forEach(function(b){b.classList.toggle('on',b.dataset.v===S.dormant);b.setAttribute('aria-pressed',String(b.dataset.v===S.dormant));});
    }
    document.querySelectorAll('#f-source button').forEach(function(b){b.classList.toggle('on',b.dataset.v===S.source);b.setAttribute('aria-pressed',String(b.dataset.v===S.source));});
    if (switching) writeRankingLink(true);
    sourceControls();refresh();
    if (changedSource) {
      var message = (source === 'world' ? 'World Rugby rankings' : 'Archive rankings') +
        ' shown for ' + shortDate(S.day) + '.';
      if (switching && previousDay !== S.day) {
        notice.className = 'note';
        notice.setAttribute('data-date-shift', '');
        if (followLatest) {
          message += ' Each source has its own latest date. The previous source ended on ' + shortDate(previousDay) + '.';
        } else {
          var edge = previousDay < S.day ? 'first' : 'last';
          message += ' This is the ' + edge + ' available date. ' + shortDate(previousDay) + ' is outside this range.';
        }
      }
      setText('source-notice', message);
    }
  }
  if(source!=='world'||WR.length){apply();return;}
  status.textContent='Loading World Rugby snapshots… Archive rankings remain available.';status.hidden=false;
  window.RUGBY_LOAD(document.getElementById('official-rankings-data').dataset.src).then(function(){
    var snapshots=(window.RUGBY_OFFICIAL||{}).snapshots;
    if(!Array.isArray(snapshots)||!snapshots.length)throw new Error('No official snapshots');
    D.official=window.RUGBY_OFFICIAL;WR=snapshots;WR_EVENTS=window.RUGBY_SNAPSHOTS.changes(WR);apply();
  }).catch(function(){
    if(request!==sourceRequest)return;
    pendingArchiveHash=null;
    writeRankingLink();
    status.textContent='World Rugby snapshots could not load. Archive rankings are still available. ';
    var failedView = rankingViewHash();
    var retry=document.createElement('button');retry.type='button';retry.className='ghostbtn';retry.textContent='Try again';
    retry.addEventListener('click', function () {
      // The retry button disappears while loading. Move focus before it goes
      // and respect any further navigation while the request is pending.
      if (document.activeElement === retry) {
        document.querySelector('#f-source [data-v="world"]').focus();
      }
      // Once the reader has edited the archive, retry from that view.
      chooseSource(source, failedView === rankingViewHash() ? link : null);
    });
    status.appendChild(retry);
    status.hidden = false;
  });
}
// The official table only changes at a published snapshot. Match stepping
// uses archive fixtures for context, including non-ranking matches.
var officialMatches;
function matchSteps(source) {
  if (source === 'archive') return SETS[setKey(S.mode, S.lions)].rows;
  if (!officialMatches) {
    var first = isoToDay('2003-10-06');
    officialMatches = [];
    M.forEach(function (m, i) { if (m[0] >= first) officialMatches.push(i); });
  }
  return officialMatches;
}
function eventDays() {
  if (S.source === 'world' && S.unit === 'snapshot') return WR_EVENTS.map(function (s) { return s[0]; });
  return matchSteps(S.source).map(function (i) { return M[i][0]; });
}
function officialIndex(){var i=-1;while(i+1<WR_EVENTS.length&&WR_EVENTS[i+1][0]<=S.day)i++;return i;}
function selectedIndex(){var days=eventDays(),i=-1;while(i+1<days.length&&days[i+1]<=S.day)i++;return S.cursor===null?i:S.cursor;}
function bounds(){return S.source==='world'?[isoToDay('2003-10-06'),WR.length?WR[WR.length-1][0]:isoToDay('2003-10-06')]:[DAY_FIRST,DAY_LAST];}
var selectedMilestone=null;
function milestoneTableKey(snapshot){
  var entries=[];for(var i=0;i<snapshot[1].length;i+=3)entries.push([snapshot[1][i],snapshot[1][i+1],Math.round(snapshot[1][i+2]*100)]);
  entries.sort(function(a,b){return a[0]-b[0];});return JSON.stringify(entries);
}
// A shared milestone must use the same comparison as the timeline button.
// Find the first changed published table after the match. Some saved days
// repeat the earlier table or have no snapshot of their own.
function milestoneTarget(date) {
  var matchDay = isoToDay(date);
  if (date === '2003-10-06') return matchDay;
  var i = 0;
  while (i < WR.length && WR[i][0] <= matchDay) i++;
  var before = i ? milestoneTableKey(WR[i-1]) : null;
  for (; i < WR.length; i++) {
    if (milestoneTableKey(WR[i]) !== before) return WR[i][0];
  }
  return matchDay;
}
// Identify the match in both the live status and the CSV Step field.
// The official timeline includes fixtures that do not change ratings.
function matchStepResult(index) {
  var row = matchSteps(S.source)[index], m = M[row];
  var text = nameAt(m[1], m[0]) + ' ' + m[3] + '–' + m[4] + ' ' + nameAt(m[2], m[0]);
  if (awardedResults.has(m)) text += ' · Awarded without play';
  if (uncertainDates.has(row)) text += ' · Date uncertain';
  if (recentReviews.has(m)) text += ' · Under review';
  return text;
}
// Keep the date and match context when the motion preference changes.
var stepSummary = '';
function syncTimeline(index){
  if(selectedMilestone&&(selectedMilestone.target!==S.day||selectedMilestone.source!==S.source))selectedMilestone=null;
  var milestone=JUMPS.find(function(j){return j[1]===(selectedMilestone?selectedMilestone.date:dayToISO(S.day));}),note=document.getElementById('milestone-note');
  if(note){note.hidden=!milestone;note.innerHTML=milestone?esc(shortDate(isoToDay(milestone[1]))+' · '+(milestone[2]||milestone[0]))+(window.RUGBY_SAFE.sourceURL(milestone[3])?' <a href="'+esc(window.RUGBY_SAFE.sourceURL(milestone[3]))+'" target="_blank" rel="noopener noreferrer">Source ↗</a>':''):'';}
  if (note && milestone && S.source === 'world') {
    var savedDay = officialAt(S.day).snapshot;
    var matchDate = milestone[1];
    var snapshotText = savedDay === null ? 'unavailable' : shortDate(savedDay);
    if (matchDate === '2003-10-06') {
      note.append(' · Official snapshot: ' + snapshotText + '.');
    } else {
      var next = milestoneTarget(matchDate);
      var description = 'This table may predate the result. No later changed snapshot is available.';
      if (next > isoToDay(matchDate)) {
        description = selectedMilestone
          ? 'Showing the first changed table after the match. Other results may contribute.'
          : 'The next changed table is dated ' + shortDate(next) + '. Choose this milestone to see it.';
      }
      var details = document.createElement('strong');
      details.textContent = 'Match: ' + shortDate(isoToDay(matchDate)) + '. Official snapshot: ' + snapshotText + '.';
      note.append(document.createElement('br'), details, ' ' + description);
    }
  }

  var days=eventDays(), official=S.source==='world', first=index;
  while(first>0&&days[first-1]===days[index])first--;
  var n=days.filter(function(d){return d===S.day;}).length;
  var snapshot = official && S.unit === 'snapshot';
  var between = !snapshot && index >= 0 && days[index] < S.day;
  var status;
  if (calendarUnit()) {
    status = 'Calendar ' + S.unit.replace('calendar-', '') + ' steps · latest ratings available by this date' +
      (official ? ' · published ratings may stay unchanged' : '');
  } else if (snapshot) {
    status = 'Latest changed snapshot: ' + (index >= 0 ? shortDate(days[index]) : 'none');
  } else {
    if (!n) {
      status = official ? 'No archive matches on this date' : 'No counted matches on this date';
      if (between) status += ' · Last matchday: ' + shortDate(days[index]);
    } else {
      status = S.unit === 'match' ? 'After match ' + (index - first + 1) + ' of ' + n + ' · ' + matchStepResult(index) + ' · archive order' : 'After the matchday';
    }
    status += (official ? ' · Published ratings may stay unchanged' : '');
  }
  stepSummary = status;
  var previous = document.getElementById('previous'), next = document.getElementById('next');
  var focused = document.activeElement;
  // A matchday can contain several fixtures. Only match mode can go back within the day.
  var previousIndex = S.unit === 'day' ? first : index;
  previous.disabled = calendarUnit() ? S.day <= bounds()[0] : previousIndex <= 0 && !between;
  next.disabled = calendarUnit() ? S.day >= bounds()[1] : index >= days.length - 1;
  // At either boundary, disabling a focused control would drop focus to the page body.
  if ((focused === previous || focused === next) && focused.disabled) {
    document.getElementById('step-unit').focus();
  }
  syncPlaybackControls(days.length);
  document.querySelector('.asat-label').textContent=official?'World Rugby snapshot available by':'Archive rankings after counted matches on';
  setText('buildinfo',official?'Official snapshots · October 2003 to '+shortDate(bounds()[1]):'Archive reconstruction · 1871 to '+shortDate(DAY_LAST));
}
function sourceControls(){
  // Check focus at completion. Readers may keep using the archive while
  // the official file loads, and a pre-2003 milestone can disappear.
  var active = document.activeElement;
  var idle = active.closest('#f-dormant');
  var jump = active.closest('#jumps button');
  var official=S.source==='world',b=bounds();
  ['f-dormant'].forEach(function(id){document.getElementById(id).closest('.rule').hidden=official;});
  var unit=document.getElementById('step-unit');
  unit.innerHTML=(official?'<option value="snapshot">Published update</option>':'')+'<option value="day">Matchday</option><option value="match">One match</option><option value="calendar-day">Calendar day</option><option value="week">Week</option><option value="month">Month</option><option value="year">Year</option>';
  unit.value=S.unit;
  ['datebox','slider'].forEach(function(id){var el=document.getElementById(id);el.min=id==='datebox'?dayToISO(b[0]):b[0];el.max=id==='datebox'?dayToISO(b[1]):b[1];});
  document.getElementById('sliderticks').innerHTML='';
  document.querySelectorAll('#jumps button').forEach(function(el){el.hidden=isoToDay(el.dataset.d)<b[0];});
  if (official && idle) document.getElementById('f-find').focus();
  if (jump && jump.hidden) document.querySelector('#timeline-milestones summary').focus();
}
function showRankCount() {
  setText("rowcount", numberFormatter.format(rows.length));
  if (document.getElementById("ranked-label")) {
    setText("ranked-label", rows.length === 1 ? "ranked team" : "ranked teams");
  }
}

function updateEmptyState(hasTeams, hasHistory, idleMatch) {
  // The activity filter runs before the text search. If it removed the whole
  // table, changing a search alone cannot bring back a single side.
  var allIdle = S.source === 'archive' && hasHistory && !hasTeams && S.dormant === 'hide';
  document.getElementById('show-idle-teams').hidden = !allIdle && !idleMatch;
  var noMatch = !rows.length && hasTeams && S.find && !idleMatch;
  document.getElementById('clear-team-search').hidden = !noMatch;
  emptyEl.hidden = rows.length > 0;
  emptyEl.parentElement.classList.toggle("no-results", !rows.length);
  if (rows.length) return;
  var title, detail;
  if (idleMatch && hasTeams) {
    title = 'Only idle teams match your search.';
    detail = 'Their last counted result was over four years ago. Show idle teams to see their ratings on this date.';
  } else if (S.find && hasTeams) {
    title = 'No teams match your search.';
    var query = Array.from(S.find);
    var label = query.length > 20 ? query.slice(0, 19).join('') + '…' : S.find;
    var table = S.source === 'world' ? 'World Rugby' : 'the archive';
    detail = 'You searched for “' + label + '” in ' + table + ' on ' + shortDate(S.day) +
      '. Clearing the search keeps your date and filters.';
  } else if (S.source === 'world') {
    title = 'No published ranking table is available for this date.';
    detail = 'Choose a later date or the latest available snapshot.';
  } else if (allIdle) {
    title = 'No active teams on this date.';
    detail = 'Every team’s last counted result was over four years ago. Their ratings are still available.';
  } else {
    title = 'No team has played yet on this date.';
    detail = 'The first international was 27 March 1871.';
  }
  emptyEl.querySelector('p').textContent = title;
  emptyEl.querySelector('.sub').textContent = detail;
}
function officialFixtureWindow(index) {
  return index > 0 ? {start: WR_EVENTS[index - 1][0] + 1, end: WR_EVENTS[index][0]} : null;
}
function refreshOfficial(){
  var now=officialAt(S.day),year=officialAt(S.day-365),idx=officialIndex(),prev=officialAt(idx>0?WR_EVENTS[idx-1][0]:isoToDay('2003-10-06')-1);
  if(selectedMilestone&&selectedMilestone.source==='world'&&selectedMilestone.target===S.day)prev=officialAt(isoToDay(selectedMilestone.date));
  lastNow=now;
  rows=now.order.map(function(t){return {id:t,name:nameAt(t,S.day),rank:now.pos[t],rating:now.rating[t],move:year.pos[t]===undefined?null:year.pos[t]-now.pos[t],chg:year.rating[t]===undefined?null:now.rating[t]-year.rating[t],impact:prev.rating[t]===undefined?null:now.rating[t]-prev.rating[t],rankImpact:prev.pos[t]===undefined?null:prev.pos[t]-now.pos[t]};});
  if(S.find)rows=rows.filter(function(r){return r.name.toLowerCase().includes(S.find.toLowerCase());});
  if(!cols().some(function(c){return c.key===S.sort;})){S.sort='rank';S.dir=1;}
  sortRows();
  var top=now.order[0];setText('k-no1',top===undefined?'—':nameAt(top,S.day));setText('k-no1-sub',top===undefined?'No source table available':now.rating[top].toFixed(2)+' published rating points');
  setText('k-teams',now.order.length);setText('k-teams-sub','in World Rugby’s published table');setText('k-matches','—');setText('k-matches-sub','Published snapshots do not contain match counts');
  var changes=rows.filter(function(r){return r.move!==null;}).sort(function(a,b){return b.move-a.move;}),up=changes[0],dn=changes[changes.length-1];
  setText('k-climb',up&&up.move>0?up.name:'—');setText('k-climb-sub',up&&up.move>0?'Up '+up.move+' places over 12 months':'');setText('k-fall',dn&&dn.move<0?dn.name:'—');setText('k-fall-sub',dn&&dn.move<0?'Down '+(-dn.move)+' places over 12 months':'');
  // A World Rugby update spans two changed tables. Include the same fixtures
  // as the official match timeline, without attributing rating changes to them.
  var label = 'Archive matches in this update window';
  var rec = [];
  var context = idx < 0 ? 'No saved table for this date.' :
    'This is the first saved table. There is no earlier table to compare.';
  var fixtureWindow = officialFixtureWindow(idx);
  if (fixtureWindow) {
    var start = fixtureWindow.start;
    var end = fixtureWindow.end;
    label += ' · ' + shortDate(start) + (start === end ? '' : ' – ' + shortDate(end));
    rec = M.filter(function (m) { return m[0] >= start && m[0] <= end; });
    context = rec.length ? rec.map(recentResult).join('') +
      '<li class="dnote">Match dates give context. This list does not show which results World Rugby used.</li>' :
      'No archive matches in this window.';
  }
  setText('recent-label', label);
  document.getElementById('k-recent').innerHTML = rec.length
    ? context : '<li class="dnote">' + context + '</li>';
  showRankCount();setText('asat-date',pretty(S.day));document.getElementById('datebox').value=dayToISO(S.day);document.getElementById('slider').value=S.day;document.getElementById('slider').setAttribute('aria-valuetext',pretty(S.day));
  var comparison = 'Update Δ compares the latest changed snapshot with its predecessor.';
  if (selectedMilestone && selectedMilestone.target === S.day) {
    comparison = prev.snapshot !== null && now.snapshot !== null
      ? 'Update Δ compares ' + shortDate(prev.snapshot) + ' with ' + shortDate(now.snapshot) + '.'
      : 'No saved comparison table is available.';
    if (fixtureWindow) comparison += ' The match list covers the full update window.';
  }
  setText('rulenote','World Rugby’s actual positions and ratings. Latest available snapshot: '+(now.snapshot===null?'none':pretty(now.snapshot))+'. '+comparison+' No intermediate match ratings are invented.'+((D.official.missing_dates||[]).length?' Weekly backfill is incomplete; the timeline uses saved snapshots.':'')+(now.snapshot!==null&&S.day-now.snapshot>7?' Warning: this snapshot is more than a week older than your selected date.':''));
  syncTimeline(selectedIndex());drawHead();spacer.style.height=rows.length*ROW_H+'px';updateEmptyState(now.order.length > 0);paint();setText('perf','');
}

// ------------------------------------------------------------------- wire
var JUMPS = [
  ["First international", "1871-03-27"],
  ["First official table", "2003-10-06"],
  ["1905 Originals tour", "1905-12-16"],
  ["First RWC final", "1987-06-20"],
  ["1995 RWC final", "1995-06-24"],
  ["2003 RWC final", "2003-11-22"],
  ["2007 RWC final", "2007-10-20"],
  ["2011 RWC final", "2011-10-23"],
  ["2015 RWC final", "2015-10-31"],
  ["2019 RWC final", "2019-11-02"],
  ["2023 RWC final", "2023-10-28"],
  ["France's first Test", "1906-01-01", "France played their first official Test, losing 38-8 to New Zealand in Paris.", "https://api.www.ffr.fr/wp-content/uploads/2019/06/Centenaire_complet_BAT.pdf"],
  ["USA Olympic gold", "1924-05-18", "USA beat France 17-3 to retain Olympic rugby gold in Paris.", "https://www.world.rugby/news/569389/18-mai-1924-le-jour-ou-les-usa-sont-devenus-champions-olympiques"],
  ["France first beat NZ", "1954-02-27", "France beat New Zealand for the first time, winning 3-0 at Colombes.", "https://api.www.ffr.fr/wp-content/uploads/2019/06/Centenaire_complet_BAT.pdf"],
  ["Samoa stun Wales", "1991-10-06", "Western Samoa won their Rugby World Cup debut, beating Wales 16-13 in Cardiff.", "https://www.world.rugby/news/609721/classic-rugby-world-cup-pool-matches?lang=en"],
  ["Italy's Six Nations debut", "2000-02-05", "Italy won their first Six Nations match, beating defending champions Scotland 34-20.", "https://www.federugby.it/sliding-doors-azzurre-lesordio-la-prima-vittoria-un-nuovo-capitolo-alessandro-troncon-racconta-italia-scozia-del-2000/"],
  ["Japan's Brighton miracle", "2015-09-19", "Japan beat South Africa 34-32 in one of the Rugby World Cup's greatest upsets.", "https://www.world.rugby/news/571453/1000?lang=es"],
  ["Ireland first beat NZ", "2016-11-05", "Ireland beat New Zealand for the first time, winning 40-29 in Chicago.", "https://www.irishrugby.ie/2016/11/05/in-pics-ireland-40-new-zealand-29/"],
  ["Uruguay stun Fiji", "2019-09-25", "Uruguay beat Fiji 30-27 at the Rugby World Cup in Kamaishi.", "https://www.uru.org.uy/historica-victoria-de-los-teros-en-el-debut-13?nid=1016"],
  ["Argentina first beat NZ", "2020-11-14", "Argentina beat New Zealand for the first time, winning 25-15 in Sydney.", "https://www.world.rugby/news/603830/argentina-all-blacks-tri-nations-2020?lang=en"],
  ["Portugal's first RWC win", "2023-10-08", "Portugal secured their first Rugby World Cup win, beating Fiji 24-23 in Toulouse.", "https://www.world.rugby/news/876030/fji-23-24-por-match-analysis?lang=fr"]
];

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
  document.getElementById('tmcontext').open = !(window.matchMedia && window.matchMedia('(max-width:1000px)').matches);
  /* The build timestamp said when I last ran the pipeline, which tells a
     reader nothing. How far the replay actually reaches does. */
  document.getElementById("buildinfo").innerHTML =
    "Every rating replayed from 1871<br>complete to " +
    longDate(D.last_match) + " · World Rugby rules";

  var slider = document.getElementById("slider");
  slider.min = DAY_FIRST;
  slider.max = DAY_LAST;
  slider.value = DAY_LAST;
  document.getElementById("datebox").min = D.first_match;
  document.getElementById("datebox").max = D.last_match;

  // decade ticks under the slider
  var ticks = [], span = DAY_LAST - DAY_FIRST;
  for (var y = 1880; y <= 2020; y += 20) {
    var dnum = isoToDay(y + "-01-01");
    ticks.push('<i style="left:' + (100 * (dnum - DAY_FIRST) / span) +
               '%">' + y + "</i>");
  }
  document.getElementById("sliderticks").innerHTML = ticks.join("");

  document.getElementById("jumps").innerHTML = JUMPS.slice().sort(function(a,b){return a[1].localeCompare(b[1]);}).map(function (j) {
    return '<button type="button" data-d="' + j[1] + '" title="' + esc(shortDate(isoToDay(j[1])) + (j[2] ? ' · '+j[2] : '')) + '">' + esc(j[0]) + "</button>";
  }).join("");

  slider.addEventListener("input", function () {
    rankingLinkNotice('');
    stop(); calendarAnchor=null;S.cursor=null; S.day = +this.value; refresh();
  });
  var datebox = document.getElementById("datebox");
  var dateNotice = document.createElement("p");
  dateNotice.id = "ranking-date-notice";
  dateNotice.className = "note";
  dateNotice.setAttribute("role", "alert");
  dateNotice.setAttribute("aria-atomic", "true");
  dateNotice.hidden = true;
  slider.before(dateNotice);

  function restoreDate() {
    rankingLinkNotice('');
    datebox.value = dayToISO(S.day);
    datebox.setAttribute("aria-describedby", dateNotice.id);
    dateNotice.hidden = false;
    dateNotice.textContent = "Choose a date between " + longDate(datebox.min) +
      " and " + longDate(datebox.max) + ". The rankings still show " + pretty(S.day) + ".";
  }

  // Some native date fields fire change for each digit of a year, including
  // 0002, 0020 and 0201 on the way to 2019. Leave partial edits in the field.
  datebox.addEventListener("input", function () {
    rankingDateRevision++;
    stop();
    clearDateNotice();
  });
  datebox.addEventListener("change", function () {
    stop();
    if (!validRankingDate(datebox)) {
      if (document.activeElement !== datebox) restoreDate();
      return;
    }
    rankingLinkNotice('');
    calendarAnchor=null;S.cursor=null; S.day = isoToDay(this.value);
    refresh();
  });
  // On a tap, the browser can send pointerup before the compatibility
  // mousedown that moves focus. Keep the layout stable through the click.
  var leavingByMouse = false;
  window.addEventListener("mousedown", function () {
    leavingByMouse = document.activeElement === datebox && !validRankingDate(datebox);
  }, true);
  function finishDateClick() {
    leavingByMouse = false;
    if (!dateNoticePending) return;
    setTimeout(function () {
      if (!dateNoticePending) return;
      dateNoticePending = false;
      restoreDate();
    }, 0);
  }
  window.addEventListener("mouseup", finishDateClick, true);
  window.addEventListener("blur", finishDateClick);
  datebox.addEventListener("blur", function () {
    if (validRankingDate(datebox)) return;
    if (!leavingByMouse) restoreDate();
    else {
      datebox.value = dayToISO(S.day);
      dateNoticePending = true;
    }
  });
  datebox.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !validRankingDate(datebox)) {
      event.preventDefault();
      restoreDate();
    }
  });
  document.getElementById("today").addEventListener("click", function () {
    rankingLinkNotice('');
    stop(); calendarAnchor=null;S.cursor=null; S.day = bounds()[1]; refresh();
  });
  document.getElementById("jumps").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    stop();
    [].forEach.call(this.children, function (c) { c.classList.remove("on"); });
    b.classList.add("on");
    var target = S.source === 'world' ? milestoneTarget(b.dataset.d) : isoToDay(b.dataset.d);
    calendarAnchor=null;S.cursor=null;S.day=Math.min(bounds()[1],Math.max(bounds()[0],target));
    selectedMilestone=S.source==='world'&&b.dataset.d!=='2003-10-06'?{date:b.dataset.d,target:S.day,source:S.source}:null;
    refresh();
  });

  function seg(id, key, after) {
    var box = document.getElementById(id);
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      [].forEach.call(box.children, function (c) { c.classList.remove("on"); c.setAttribute('aria-pressed',String(c===b)); });
      b.classList.add("on");
      stop(); if(key==='source'||key==='mode'||key==='lions'){calendarAnchor=null;S.cursor=null;}
      S[key] = b.dataset.v;
      if (after) after();
      refresh();
    });
  }
  document.getElementById('f-source').addEventListener('click',function(e){var button=e.target.closest('button');if(button)chooseSource(button.dataset.v);});
  seg("f-dormant", "dormant");
  document.getElementById('show-idle-teams').addEventListener('click', function () {
    document.querySelector('#f-dormant [data-v="show"]').click();
    document.getElementById('tablewrap').focus({ preventScroll: true });
  });
  seg("speed", "speed");

  var searchBox = document.getElementById('f-find');
  document.getElementById('clear-team-search').addEventListener('click', function () {
    searchBox.value = '';
    searchBox.dispatchEvent(new Event('input', { bubbles: true }));
    wrap.focus({ preventScroll: true });
  });
  searchBox.addEventListener('input', function () {
    // Keep spaces while the reader is typing. Only clean the input itself on
    // blur, except for pasted characters that cannot survive a shared link.
    var text = this.value.slice(0, this.maxLength).replace(/[\uD800-\uDBFF]$/, '').replace(/[\u0000-\u001f]/g, ' ');
    if (text !== this.value) this.value = text;
    S.find = teamSearchText(text);
    if (rejectedViewUrl) rankingLinkNotice('');
    refresh();
  });
  searchBox.addEventListener('blur', function () {
    this.value = S.find;
  });

  headEl.addEventListener("click", function (e) {
    var d = e.target.closest("[data-key]"); if (!d) return;
    var k = d.dataset.key;
    if (S.sort === k) S.dir = -S.dir;
    else { S.sort = k; S.dir = (k === "rank" || k === "team") ? 1 : -1; }
    sortRows(); drawHead(); paint(); writeRankingLink();
  });

  if (window.ResizeObserver) {
    var rankingGeometryObserver = new ResizeObserver(paint);
    rankingGeometryObserver.observe(bodyEl);
  }
  if (window.MutationObserver) {
    new MutationObserver(paint).observe(document.head,{childList:true,subtree:true,characterData:true});
  }
  wrap.addEventListener("scroll", paint, { passive: true });
  window.addEventListener("resize", paint);
  var travel = document.getElementById('time-travel-toggle');
  var lastFocused = document.activeElement;
  document.addEventListener('focusin', function (event) {
    lastFocused = event.target;
    // Each replay step rebuilds these links. Pause before it removes the focused one.
    if (timer && event.target.closest('#rulenote a, #tablebody .teamcell a')) stop();
  });
  travel.addEventListener('click', function () {
    var open = travel.getAttribute('aria-expanded') !== 'true';
    setTimeTravelOpen(open);
    if (!open) stop();
  });
  phoneTimeline.addEventListener('change', function () {
    syncMotionNote();
    if (phoneTimeline.matches && travel.getAttribute('aria-expanded') !== 'true') {
      stop();
      // Browsers may move focus to body before the media-query event fires.
      if (lastFocused && lastFocused.closest('#timecontrols, #slider, #timeline-milestones, #timeline-steps')) travel.focus();
    }
  });
  document.getElementById("play").addEventListener("click", toggle);
  document.getElementById("export").addEventListener("click", exportCSV);
  document.getElementById('step-unit').addEventListener('change',function(){stop();S.unit=this.value;calendarAnchor=null;S.cursor=null;refresh();});
  document.getElementById('previous').addEventListener('click',function(){stop();step(-1);});
  document.getElementById('next').addEventListener('click',function(){stop();step(1);});

  document.addEventListener("keydown", function (e) {
    if (e.target.closest(".tmtable")) return; // Let focused table regions scroll natively.
    if (/^(INPUT|SELECT|TEXTAREA|BUTTON|A|SUMMARY)$/.test(e.target.tagName)) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); stop(); step(-1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); stop(); step(1); }
    else if (e.key === " ") { e.preventDefault(); toggle(); }
  });

  readRankingLink();
  window.addEventListener('hashchange', function () {
    readRankingLink();
  });
  // Rejected links are replaced with the current URL. Back and Forward
  // can then move between identical fragments without a hashchange.
  window.addEventListener('popstate', function () {
    if (rejectedViewUrl === location.href) rankingLinkNotice('');
  });
  rankingLinksReady=true;sourceControls();refresh();
  document.getElementById("loading").hidden = true;
  document.getElementById("app").hidden = false;
  paint();
}

/* New links use fragments like the other tools; old query links remain valid.
   Parse the complete link before changing state, including real calendar dates. */
// Rankings share state is validated before changing the view.
var rankingLinksReady=false,pendingArchiveHash=null;
var rejectedViewUrl = null;
function rankingLinkNotice(message){
 rejectedViewUrl = null;
 var el=document.getElementById('ranking-link-notice');
 if(!el){el=document.createElement('p');el.id='ranking-link-notice';el.className='rulenote';el.setAttribute('role','alert');document.querySelector('.tool-heading').after(el);}
 el.textContent=message;el.hidden=!message;
}
function rankingMatchKey(m){return JSON.stringify([TEAMS[m[1]],TEAMS[m[2]],m[3],m[4]]);}
function rejectRankingLink(message) {
  // A rejected bookmark keeps the displayed day, superseding an unfinished edit.
  clearDateNotice();
  document.getElementById('datebox').value = dayToISO(S.day);
  // An earlier, slower World Rugby load must not replace a rejected link's
  // visible table later. Copy link must always describe the retained view.
  sourceRequest++;
  pendingArchiveHash = null;
  document.getElementById('official-status').hidden = true;
  rankingLinkNotice(message);
  writeRankingLink();
  rejectedViewUrl = location.href;
  return false;
}
function rankingViewHash(){
 var p=new URLSearchParams();p.set('source',S.source);p.set('date',dayToISO(S.day));
 if(S.find)p.set('find',S.find);if(S.dormant!=='hide')p.set('dormant',S.dormant);
 p.set('unit',S.unit);if(S.sort!=='rank')p.set('sort',S.sort);if(S.dir!==1)p.set('dir',String(S.dir));
  if (S.unit === 'match' && S.cursor !== null) {
    var m = M[matchSteps(S.source)[S.cursor]];
    if (m) p.set('after', rankingMatchKey(m));
  }
 if(selectedMilestone&&selectedMilestone.source===S.source&&selectedMilestone.target===S.day)p.set('milestone',selectedMilestone.date);
  return '#' + p.toString();
}
// Preserve an incoming address until its official snapshot can be validated.
// Copy link describes the table on screen even during that wait.
window.RUGBY_RANKING_URL = function () {
  return pendingArchiveHash ? location.origin + location.pathname + rankingViewHash() : location.href;
};
function writeRankingLink(push, startingPlayback){
  if (!rankingLinksReady) return;
  var h = rankingViewHash();
  if (pendingArchiveHash) {
    if (!startingPlayback && pendingArchiveHash === h) return;
    // An edit to the visible archive supersedes the pending navigation.
    // The downloaded snapshots can still be used on the next source switch.
    sourceRequest++;
    pendingArchiveHash = null;
    document.getElementById('official-status').hidden = true;
    setText('source-notice', 'Your changes are shown in the archive. Select World Rugby to switch rankings.');
  }
  if (location.hash === h && !location.search) return;
  if (push) history.pushState(null, '', location.pathname + h);
  else history.replaceState(null, '', location.pathname + h);
  window.dispatchEvent(new Event('rugby:view-changed'));
}
// These old replay keys changed after a date or score correction.
// Offer a replacement only when the current table has exactly one matching step.
// Keep the selected view until the reader chooses the corrected match.
function correctedReplay(source, date, after, params) {
  // Previous date, teams and points, then corrected date and points.
  var changes = [
    ['2002-07-07', 'Japan', 'Chinese Taipei', 155, 3, '2002-07-06', 155, 3],
    ['2015-05-23', 'Hong Kong', 'Japan', 0, 3, '2015-05-23', 0, 0],
    ['2021-09-11', 'Australia', 'South Africa', 28, 26, '2021-09-12', 28, 26],
    ['2021-09-11', 'Argentina', 'New Zealand', 0, 39, '2021-09-12', 0, 39],
    ['2021-11-20', 'Scotland', 'Japan', 20, 29, '2021-11-20', 29, 20],
    ['2022-07-03', 'Kyrgyzstan', 'Kazakhstan', 5, 115, '2022-07-03', 5, 113],
    ['2022-07-16', 'Uruguay', 'Romania', 26, 20, '2022-07-17', 26, 20],
    ['2023-11-01', 'Kenya', 'Zambia', 42, 12, '2023-11-01', 36, 12],
    ['2026-06-29', 'Mali', 'Guinea', 32, 7, '2026-06-28', 32, 7],
  ];
  // Only the last correction postdates match stepping in the official view.
  if (source === 'world' && date !== '2026-06-29') return false;
  var change = changes.find(function (row) {
    return row[0] === date && JSON.stringify(row.slice(1, 5)) === after;
  });
  if (!change) return false;
  var day = isoToDay(change[5]);
  var key = JSON.stringify([change[1], change[2], change[6], change[7]]);
  var matches = matchSteps(source).filter(function (i) {
    return M[i][0] === day && rankingMatchKey(M[i]) === key;
  });
  if (matches.length !== 1) return false;
  var next = new URLSearchParams();
  next.set('source', source);
  next.set('date', change[5]);
  next.set('unit', 'match');
  next.set('after', key);
  ['find', 'team', 'dormant', 'sort', 'dir'].forEach(function (name) {
    if (params.has(name)) next.set(name, params.get(name));
  });
  var field = date === change[5] ? 'score' : 'date';
  rejectRankingLink('The ' + field + ' for this match was corrected. The current view is unchanged.');
  var link = document.createElement('a');
  link.href = '#' + next.toString();
  link.textContent = 'Open ' + change[1] + ' ' + change[6] + '–' + change[7] + ' ' +
    change[2] + ' on ' + longDate(change[5]);
  document.getElementById('ranking-link-notice').append(document.createElement('br'), link);
  return true;
}
// Match pasted names and shared links the same way, including non-breaking spaces.
function teamSearchText(text) {
  return text.trim().replace(/\s+/g, ' ');
}
function readRankingLink(){
 var raw=location.hash.slice(1)||location.search.slice(1);
 if (!raw && !rankingLinksReady) return false;
 function invalid() {
   return rejectRankingLink('This link contains an unrecognised or invalid ranking value. Its settings were not applied. The current view is unchanged.');
 }
 try{decodeURIComponent(raw.replace(/\+/g,' '));}catch(_){return invalid();}
 var p=new URLSearchParams(raw),source=p.get('source')||'archive',date=p.get('date'),day=date?isoToDay(date):null,team=p.get('team'),index=team?TEAMS.indexOf(team):-1;
 var keys = ['source','team','date','unit','sort','dir','after','milestone','find','dormant'];
 if (keys.some(function (k) { return p.getAll(k).length > 1 || (k !== 'find' && p.get(k) === ''); })) return invalid();
 if(!['archive','world'].includes(source)||team&&index<0)return invalid();
 function validDate(v){var n=isoToDay(v);return /^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(n)&&dayToISO(n)===v;}
 if(date&&(!validDate(date)||day<(source==='world'?isoToDay('2003-10-06'):DAY_FIRST)||source==='archive'&&day>DAY_LAST))return invalid();
 var unit=p.get('unit')||(source==='world'?'snapshot':'day'),dormant=p.get('dormant')||'hide',find=p.get('find'),sort=p.get('sort')||'rank',dir=p.get('dir')||'1',after=p.get('after'),milestone=p.get('milestone');
 if(!['day','match','calendar-day','week','month','year'].concat(source==='world'?['snapshot']:[]).includes(unit)||!['hide','show'].includes(dormant)||find!==null&&(find.length > document.getElementById('f-find').maxLength||/[\u0000-\u001f]/.test(find))||!['rank','team','move','rating','chg','impact','rankImpact'].concat(source==='archive'?['played','last']:[]).includes(sort)||!['1','-1'].includes(dir))return invalid();
 if (find !== null) find = teamSearchText(find);
 var cursor=null;
  if (after) {
    if (unit !== 'match' || day === null) return invalid();
    var candidates = [];
    matchSteps(source).forEach(function (i, k) {
      if (M[i][0] === day && rankingMatchKey(M[i]) === after) candidates.push(k);
    });
    if (!candidates.length && date === '2020-10-25' && after === JSON.stringify(['Brazil','Chile',13,26])) {
      return rejectRankingLink('This replay step was removed. Chile XV and Brazil XV were both representative sides on 25 October 2020. The current view is unchanged.');
    }
    if (!candidates.length && !milestone && correctedReplay(source, date, after, p)) return false;
    if (candidates.length !== 1) return invalid();
    cursor = candidates[0];
  }
 if (milestone && (source !== 'world' || day === null || milestone <= '2003-10-06' ||
     !JUMPS.some(function (j) { return j[1] === milestone; }) || isoToDay(milestone) > day)) return invalid();
 // Older links used a team name. Current links store the search text.
 // Do not silently override a different selection with the other field.
 if (team && find !== null) {
   var label = nameAt(index, day === null ? DAY_LAST : day);
   if (![team, label].some(function (v) { return v.toLowerCase() === find.toLowerCase(); })) {
     return rejectRankingLink('The team and search in this link disagree. The current view is unchanged.');
   }
   find = null;
 }
 rankingLinkNotice('');
 chooseSource(source,{day:day,index:index,unit:unit,dormant:dormant,find:find,sort:sort,dir:+dir,cursor:cursor,milestone:milestone});return true;
}

/* Step to the previous/next date on which the table actually changed, so the
   arrow keys never land on a day where nothing happened. */
function calendarUnit(){return ['calendar-day','week','month','year'].indexOf(S.unit)>=0;}
// Retain the chosen day of month through short months in one stepping sequence.
// Direct date/source/unit selection and shared-link reload begin a new sequence.
var calendarAnchor = null;
function calendarAdvance(day,dir){
  if(S.unit==='calendar-day'||S.unit==='week')return day+dir*(S.unit==='week'?7:1);
  var date=new Date(Date.parse(dayToISO(day)+'T00:00:00Z')),original=date.getUTCDate();
  if (!calendarAnchor || calendarAnchor.last !== day || calendarAnchor.unit !== S.unit) calendarAnchor = {last:day,unit:S.unit,preferred:original};
  date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+dir*(S.unit==='year'?12:1));
  var end=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
  date.setUTCDate(Math.min(calendarAnchor.preferred,end));
  calendarAnchor.last = isoToDay(date.toISOString().slice(0,10));return calendarAnchor.last;
}
function playbackInterval() { return 5000 / Number(S.speed); }
function atEnd(){return calendarUnit()?S.day>=bounds()[1]:selectedIndex()>=eventDays().length-1;}
function step(dir) {
  rankingLinkNotice('');
  if(calendarUnit()){var b=bounds();S.day=Math.max(b[0],Math.min(b[1],calendarAdvance(S.day,dir)));S.cursor=null;refresh();return;}
  calendarAnchor=null;
  var days=eventDays(),i=selectedIndex();if(!days.length)return;
  // selectedIndex already points at the preceding event on an empty date.
  if (dir < 0 && i < 0) return;
  if (dir < 0 && days[i] < S.day && S.unit !== 'snapshot') {
    S.cursor = i;
    S.day = days[i];
    refresh();
    return;
  }
  if ((S.source === 'world' && S.unit === 'snapshot') || S.unit === 'match') i += dir;
  else if(dir>0){i++;if(i<days.length){var next=days[i];while(i+1<days.length&&days[i+1]===next)i++;}}
  else {var current=i>=0?days[i]:S.day;while(i>=0&&days[i]>=current)i--;}
  i=Math.max(0,Math.min(days.length-1,i));S.cursor=i;S.day=days[i];
  refresh();
}

// -------------------------------------------------------------------- play
var phoneTimeline = matchMedia('(max-width: 700px)');
function setTimeTravelOpen(open) {
  var button = document.getElementById('time-travel-toggle');
  document.querySelector('.timebar').classList.toggle('time-travel-open', open);
  button.setAttribute('aria-expanded', String(open));
  button.querySelector('span').textContent = open ? 'Collapse' : 'Expand';
  syncMotionNote();
}
var timer = null;
var reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
// Hidden elements referenced via aria-describedby still supply descriptions.
// Use the motion guidance only while the preference actually disables playback.
var expandedMotionNote = document.getElementById('motion-note').textContent.trim().replace(/\s+/g, ' ');
function syncMotionNote() {
  var compact = phoneTimeline.matches && document.getElementById('time-travel-toggle').getAttribute('aria-expanded') !== 'true';
  document.getElementById('motion-note').hidden = !reducedMotion.matches;
  setText('motion-note', compact
    ? 'Reduced motion is enabled. Expand Time travel to choose a date or step through the rankings.'
    : expandedMotionNote);
}
function syncPlayButton() {
  var play = document.getElementById('play');
  var running = timer !== null;
  var replay = !running && !play.disabled && document.getElementById('next').disabled;
  var label = running ? 'Pause' : replay ? 'Replay' : 'Play';
  setText('play', (running ? '❚❚ ' : '▶ ') + label);
  var name = replay ? 'Replay from ' + shortDate(bounds()[0]) : label;
  if (play.getAttribute('aria-label') !== name) play.setAttribute('aria-label', name);
  play.classList.toggle('on', running);
  if (play.getAttribute('aria-pressed') !== String(running)) play.setAttribute('aria-pressed', String(running));
  if (reducedMotion.matches) play.setAttribute('aria-describedby', 'motion-note');
  else play.removeAttribute('aria-describedby');
}
function playbackHint(steps) {
  if (!steps) return '';
  if (reducedMotion.matches) return ' · Manual stepping';
  var snapshot = S.source === 'world' && S.unit === 'snapshot';
  var seconds = playbackInterval() / 1000;
  return ' · ' + S.speed + '× = ' + seconds + (seconds === 1 ? ' second' : ' seconds') +
    (snapshot ? ' per update' : ' per step');
}
function syncPlaybackControls(steps) {
  var play = document.getElementById('play');
  var disabled = !steps || reducedMotion.matches;
  syncMotionNote();
  var speed = document.getElementById('speed');
  if (disabled && (document.activeElement === play || speed.contains(document.activeElement))) {
    document.getElementById('step-unit').focus();
  }
  speed.hidden = disabled;
  play.disabled = disabled;
  setText('step-status', stepSummary + playbackHint(steps));
  syncPlayButton();
}
reducedMotion.addEventListener('change', function () {
  if (reducedMotion.matches) stop();
  // No rankings changed. Keep the reader's place in the notes and table.
  syncPlaybackControls(eventDays().length);
});
S.speed = "1";
function toggle() { if (timer) stop(); else start(); }
function start() {
  if(reducedMotion.matches || !eventDays().length)return;
  if (phoneTimeline.matches) setTimeTravelOpen(true);
  // Play is an archive action even before its first date change.
  // A delayed incoming link must not start replaying another table.
  if (pendingArchiveHash) writeRankingLink(false, true);
  if (atEnd()) {calendarAnchor=null;S.cursor=null;S.day=bounds()[0];refresh();}
  timer = setInterval(function () {
    if(atEnd()){stop();return;}
    step(1);
    if(atEnd())stop();
  }, playbackInterval());
  syncPlayButton();
}
function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  syncPlayButton();
}

// --------------------------------------------------------------------- CSV
function exportCSV() {
  var key = setKey(S.mode, S.lions);
  var columns = cols(), head = columns.map(function(c){return c.label;});
  var q = window.RUGBY_CSV.quote;
  var includeDateFlag = Array.isArray(D.uncertain_dates) && columns.some(function (c) { return c.key === "last"; });
  if (includeDateFlag) head.push("Last result date uncertain");
  if (S.source === "archive") head.push("Awarded without play", "Last result awarded without play");
  var out = ["As at," + q(dayToISO(S.day)),
             "Source," + (S.source === 'world' ? 'World Rugby published snapshots' : 'Archive reconstruction'),
             "Rule set," + q(S.source === 'world' ? 'World Rugby published' : SETS[key].label),
             "Step," + q(document.getElementById('step-status').textContent),
             "Idle teams," + q(S.source === 'world' ? 'World Rugby published membership and positions retained' : S.dormant === "hide"
               ? "hidden (no counted result in four years)" : "shown"),
             "", head.map(q).join(",")];
  rows.forEach(function (x) {
    var line = columns.map(function(c){return c.key==='team'?x.name:c.key==='last'?dayToISO(x.last):['rating','impact','chg'].indexOf(c.key)!==-1?window.RUGBY_CSV.rating(x[c.key]):x[c.key];});
    if (includeDateFlag) line.push(x.lastUncertain ? "TRUE" : "FALSE");
    if (S.source === "archive") line.push(x.awards, x.lastAward ? "TRUE" : "FALSE");
    out.push(line.map(q).join(","));
  });
  var reviewMetadata = [];
  if (S.source === 'world' && selectedMilestone && selectedMilestone.target === S.day) {
    var baseline = officialAt(isoToDay(selectedMilestone.date)).snapshot;
    reviewMetadata.push(['Milestone match', selectedMilestone.date]);
    reviewMetadata.push(['Comparison snapshot', baseline === null ? 'Unavailable' : dayToISO(baseline)]);
    var fixtureWindow = officialFixtureWindow(officialIndex());
    if (fixtureWindow) {
      reviewMetadata.push(['Archive fixture window', dayToISO(fixtureWindow.start) + ' to ' + dayToISO(fixtureWindow.end)]);
    }
  }
  if (S.source === 'archive') selectedHosts.forEach(function (entry) {
    reviewMetadata.push(['Home advantage', entry.label + ' · ' + entry.host +
      ' hosted despite being listed second. https://rugbyarchive.github.io/' + entry.url]);
  });
  if (S.source === "archive") selectedGaps.forEach(function (gap) {
    var link = gap.el.querySelector("a");
    reviewMetadata.push(["Archive coverage", gap.el.firstChild.textContent +
      "Rating eligibility has not been determined. https://rugbyarchive.github.io/" + link.getAttribute("href")]);
  });
  if (S.source === 'archive' && selectedReviews.length) {
    var notices = selectedReviews.map(function (entry) {
      return entry.querySelector("a").hash.slice("#match=".length) + " " + entry.textContent.trim();
    });
    var scope = S.find ? "Matches involving teams in this search through this step. " : "Matches through this step. ";
    reviewMetadata.push(["Records under review", scope + notices.join(" | ")]);
  }
  window.RUGBY_CSV.download(out, "rankings-" + S.source + '-' + dayToISO(S.day) + "-" + key + ".csv", [
    ['Tool', 'Rankings Time Machine'],
    ['Team search', S.find || 'All teams'],
    ['Sort', (columns.filter(function(c){return c.key === S.sort;})[0] || {label:'Rank'}).label + (S.dir === 1 ? ' ascending' : ' descending')],
    ['Rating precision', 'Two decimal places for exported ratings and point changes; calculations retain stored precision']
  ].concat(window.RUGBY_RELATED_TEAMS.exportNotes(relatedRankingTeams(), TEAMS), reviewMetadata));
}

// test hook, same idea as the Super Filter's
window.__TM = {
  set: function (patch) {
    calendarAnchor=null;S.cursor=null;
    Object.keys(patch).forEach(function (k) {
      if (k === "date") S.day = isoToDay(patch[k]);
      else S[k] = patch[k];
    });
    sourceControls();refresh();
    return rows.length;
  },
  tableAt: function (mode, lions, iso) {
    var t = tableAt(setKey(mode, lions), isoToDay(iso));
    return t.order.map(function (id, i) {
      return [i + 1, nameAt(id, isoToDay(iso)),
              Math.round(t.rating[id] * 10000) / 10000];
    });
  },
  state: function () { return S; },
  view: function () { return rows; },
  step: step,
  officialAt: function(iso){return officialAt(isoToDay(iso));},
  top: function (n) {
    return rows.slice(0, n || 10).map(function (x) {
      return [x.rank, x.name, +x.rating.toFixed(2)];
    });
  }
};

init();

})();
