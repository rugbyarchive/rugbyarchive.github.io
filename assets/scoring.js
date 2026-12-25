/* Nuck's Rugby Archive — Score Normalisation.

   Re-scores historical matches under any scoring system rugby has used.

   The scoring values come from RUGBY_DATA.scoring.rows, which the pipeline
   exports with any supported Match-ID-bound transition corrections. Original
   scoring-era reconciliation is separate from the selected target system.

   Two numbers are computed per side:
     "as played"  - the score in the archive
     "own era"    - what the recorded tries and kicks come to under the rules
                    in force on the day. If that differs from "as played", the
                    row is flagged: either the breakdown or the score is wrong.
     "restated"   - what they come to under the chosen target system.          */

(function () {
"use strict";

var D = window.RUGBY_DATA;
if (!D || window.__dataFailed) {
  document.getElementById("loading").hidden = true;
  if (!document.getElementById("release-error")) document.getElementById("dataerror").hidden = false;
  return;
}
var SC = D.scoring, BREAK = D.breakdowns || {};

if (!SC || !Object.keys(BREAK).length) {
  document.getElementById("loading").hidden = true;
  document.getElementById("nodata").hidden = false;
  return;
}

var F = {};
D.fields.forEach(function (n, i) { F[n] = i; });
var ROWS = D.rows, LK = D.lookups, TEAMS = LK.teams;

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

var S = { target: SC.rows[SC.rows.length - 1][0], show: "all", team: "" };

function esc(s) { return window.RUGBY_SAFE.escape(s); }
function fmtDate(s) {
  return +s.slice(8, 10) + " " + MON3[+s.slice(5, 7) - 1] + " " + s.slice(0, 4);
}
var numberFormatter = new Intl.NumberFormat("en-GB");
function num(n) { return numberFormatter.format(n); }

function valuesFor(year) {
  var v = SC.rows[0].slice(1);
  for (var i = 0; i < SC.rows.length; i++) {
    if (year >= SC.rows[i][0]) v = SC.rows[i].slice(1);
  }
  return v;
}
/* How many numbers describe ONE side's scoring, and which of them counted as
   a "goal" before rugby kept points. Both come from the data rather than being
   hard-coded, so adding a scoring method (as goal-from-a-mark was) cannot
   silently slice the away side's figures into the home side's. */
var BO = (SC && SC.breakdown_order) || [];
var HALF = BO.length ? BO.length / 2 : 5;
var GOAL_IX = [];
for (var _g = 0; _g < HALF; _g++) {
  if (BO[_g] === "home_conv" || BO[_g] === "home_drop_goals" ||
      BO[_g] === "home_marks") GOAL_IX.push(_g);
}
if (!GOAL_IX.length) GOAL_IX = [1, 3];

var pointsFrom = window.RUGBY_POINTS;
/* A team index from a name that may be EITHER the ranked identity ("Russia")
   or a name that side used earlier ("Soviet Union"). A deep link carrying the
   era name used to return -1, which every caller reads as "no filter" - so the
   page showed the whole archive while claiming to show one team. */
function teamIndexOf(name) {
  var i = TEAMS.indexOf(name);
  if (i >= 0 || !ERA) return i;
  var e = ERA.indexOf(name);
  if (e < 0) return -1;
  for (var k = 0; k < ROWS.length; k++) {
    if (ROWS[k][F.home_as] === e) return ROWS[k][F.home];
    if (ROWS[k][F.away_as] === e) return ROWS[k][F.away];
  }
  return -1;
}

function goalsFrom(c) {
  var t = 0;
  for (var i = 0; i < GOAL_IX.length; i++) t += c[GOAL_IX[i]] || 0;
  return t;
}

/* "try 5 · conversion +2 · penalty 3 · drop goal 3 · penalty try 7", built
   from the column names in the data so a scoring method added to the workbook
   names itself. A method worth nothing in this era is left out. */
var VALUE_WORDS = {
  "try": "try", conversion_bonus: "conversion +", penalty_goal: "penalty",
  drop_goal: "drop goal", goal_from_mark: "goal from a mark",
  penalty_try: "penalty try"
};
function valueWords(v) {
  var cols = (SC.columns || []).slice(1), out = [];
  for (var i = 0; i < v.length; i++) {
    if (!v[i]) continue;
    var w = VALUE_WORDS[cols[i]] || cols[i] || "";
    out.push(w.slice(-1) === "+" ? w + v[i] : w + " " + v[i]);
  }
  return out.join(" · ");
}

// Only the two supported transitions use a season or mid-year boundary.
// Match-specific values come from the published scoring overrides below.
function eraLabel(fromYear) {
  if (fromYear === 1949) return '1949–1970/71';
  if (fromYear === 1971) return '1971/72–1977';
  if (fromYear === 1978) return '1978–Jun 1992';
  if (fromYear === 1992) return 'Jul 1992–2016';
  var rows = SC.rows;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i][0] === fromYear) {
      return i + 1 < rows.length ? (rows[i + 1][0] - 1 === fromYear ? String(fromYear) : fromYear + "–" + (rows[i + 1][0] - 1))
                                 : fromYear + " onwards";
    }
  }
  return String(fromYear);
}
function eraOf(year) {
  if (year <= SC.goals_era_ends) return "Goals era (to " + SC.goals_era_ends + ")";
  var rows = SC.rows, out = eraLabel(rows[0][0]);
  for (var i = 0; i < rows.length; i++) {
    if (year >= rows[i][0]) out = eraLabel(rows[i][0]);
  }
  return out;
}

function originalEraYear(r) {
  return (SC.original_era_years || {})[r[F.match_id]] || +r[F.date].slice(0, 4);
}
function matchEraLabel(d) {
  if (d.year === 1971 && d.eraYear === 1970) return '1970/71 season';
  if (d.year === 1992 && d.eraYear === 1991) return 'Jan–Jun 1992';
  return eraOf(d.eraYear);
}

/* Everything we know about one restatable match. */
function detail(i) {
  var r = ROWS[i], b = BREAK[i], y = +r[F.date].slice(0, 4);
  var eraYear = originalEraYear(r);
  var tv = valuesFor(S.target);
  var bh = b.slice(0, HALF), ba = b.slice(HALF);
  var nh = pointsFrom(bh, tv, r[F.match_id], 0), na = pointsFrom(ba, tv, r[F.match_id], 1);
  var goals = y <= SC.goals_era_ends;
  var eh = goals ? goalsFrom(bh) : pointsFrom(bh, valuesFor(eraYear));
  var ea = goals ? goalsFrom(ba) : pointsFrom(ba, valuesFor(eraYear));
  var hs = r[F.home_score], as = r[F.away_score];
  var oldSign = hs === as ? 0 : (hs > as ? 1 : -1);
  var newSign = nh === na ? 0 : (nh > na ? 1 : -1);
  return {
    i: i, r: r, b: b, year: y, eraYear: eraYear, goals: goals,
    hs: hs, as: as, nh: nh, na: na, eh: eh, ea: ea,
    reconciles: (eh === hs && ea === as),
    flips: oldSign !== newSign,
    swing: Math.abs((nh - na) - (hs - as))
  };
}

var ALL = Object.keys(BREAK).map(Number).sort(function (a, b) { return a - b; });
var view = [];

// ------------------------------------------------------------------ render
/* The breakdown column heading names its own figures, in the order the data
   actually supplies them, so it can never drift out of step with the values
   underneath it. */
var ABBREV = {
  home_tries: "T", home_conv: "C", home_pens: "P", home_drop_goals: "DG",
  home_marks: "M", home_pen_tries: "PT"
};
var BD_HEAD = BO.slice(0, HALF).map(function (n) {
  return ABBREV[n] || n.replace(/^home_/, "");
}).join("·") || "T·C·P·DG·PT";

var COLS = [
  { l: "Date", c: "date" }, { l: "Home", c: "" }, { l: "As played", c: "score" },
  { l: "Away", c: "" }, { l: "Restated", c: "score" }, { l: "Swing", c: "num" },
  { l: "Home " + BD_HEAD, c: "bd" }, { l: "Away " + BD_HEAD, c: "bd" },
  { l: "Era", c: "" }, { l: "Adds up?", c: "" }
];
var GRID = "140px minmax(84px,1fr) 76px minmax(84px,1fr) 92px 58px 150px 150px " +
           "minmax(132px,0.85fr) 82px";
var ROW_H = 30, scoringGeometryObserver, scoringWatchKey = "";
var cardOffsets = null, cardKey = "", viewRevision = 0;
var fullGrid = GRID, fullGridKey = "";

// Only rows included in this comparison can appear in its review notes.
var reviewRules = window.RUGBY_MATCH_REVIEWS.bind(D, F, homeName, awayName);

// Unknown scoring events cannot be classified as flips or arithmetic errors.
var scoringGaps = [];
function showScoringGaps() {
  var panel = document.getElementById("comparison-omissions");
  scoringGaps = S.show === "all" ? reviewRules.coverage(S.team ? [S.team] : null) : [];
  var key = scoringGaps.map(function (gap) { return gap.target; }).join(",");
  if (panel.dataset.gaps === key) return;
  panel.dataset.gaps = key;
  panel.hidden = !scoringGaps.length;
  panel.open = false;
  var list = panel.querySelector("ul");
  list.replaceChildren();
  scoringGaps.forEach(function (gap) {
    var item = document.createElement("li");
    var link = document.createElement("a");
    link.href = "about.html#" + gap.target;
    link.textContent = gap.label;
    item.append(gap.text + " ", link);
    list.appendChild(item);
  });
}

function selectedReviews() {
  var selected = [];
  view.forEach(function (d) {
    var issue = reviewRules.match(d.r);
    if (issue) selected.push({ row: d.r, issue: issue });
  });
  return selected;
}

function showReviews() {
  var selected = selectedReviews();
  var panel = document.getElementById("comparison-reviews");
  var key = selected.map(function (x) { return x.row[F.match_id]; }).join(",");
  if (panel.dataset.records === key) return;
  panel.dataset.records = key;
  panel.hidden = !selected.length;
  panel.open = false;
  var list = panel.querySelector("ul");
  list.replaceChildren();
  if (!selected.length) return;
  panel.querySelector("summary").textContent = selected.length +
    (selected.length === 1 ? " match under review" : " matches under review");
  selected.forEach(function (x) {
    var r = x.row, item = document.createElement("li"), link = document.createElement("a");
    link.href = "index.html#match=" + encodeURIComponent(r[F.match_id]);
    link.textContent = homeName(r) + " v " + awayName(r) + ", " + fmtDate(r[F.date]);
    item.append(link, document.createTextNode(" · " + x.issue.title + ". " + x.issue.note));
    list.appendChild(item);
  });
}

function reviewExportNotes() {
  var notes = selectedReviews().map(function (x) {
    return reviewRules.exportNote(x.row, x.issue);
  });
  if (!notes.length) return [];
  return [["Records under review", notes.join("; ") +
    ". See the match records for sources."]];
}

function build() {
  viewRevision++;
  var t0 = performance.now();
  var ti = S.team ? teamIndexOf(S.team) : -1;
  window.RUGBY_RELATED_TEAMS.render([S.team], TEAMS, true);
  view = [];
  var flips = 0, bad = 0, biggest = null, restated = 0;
  for (var k = 0; k < ALL.length; k++) {
    var d = detail(ALL[k]);
    // Early stored units and conventions are unresolved, even when a formula
    // happens to match. Exclude them from checks, swings and changed winners.
    if (d.r[F.date] < (SC.comparison_from || '1891-01-01')) continue;
    if (ti >= 0 && d.r[F.home] !== ti && d.r[F.away] !== ti) continue;
    if (S.show === "flip" && !d.flips) continue;
    if (S.show === "bad" && d.reconciles) continue;
    if (d.flips) flips++;
    if (!d.reconciles) bad++;
    if (!biggest || d.swing > biggest.swing) biggest = d;
    restated++;
    view.push(d);
  }

  var tv = valuesFor(S.target);
  document.getElementById("sccards").innerHTML =
    tile("Restatable matches in this view", num(restated),
         (100 * restated / SC.total_matches).toFixed(1) + "% of the archive. Current team and result filters apply; records before 1891 are excluded pending historical review.") +
    tile("Results that CHANGE", num(flips),
         "the winner is different under " + eraLabel(S.target) + " values") +
    tile("Biggest swing in margin", biggest ? biggest.swing + " points" : "–",
         biggest ? homeName(biggest.r) + " " + biggest.hs + "–" +
           biggest.as + " " + awayName(biggest.r) + "  →  " + biggest.nh +
           "–" + biggest.na + " · " + fmtDate(biggest.r[F.date]) : "") +
    tile("Records needing scoring review", num(bad),
         "differs from the current reference calculation; this is not proof that the recorded result is wrong") +
    tile("Target system", eraLabel(S.target), valueWords(tv));

  showScoringGaps();
  showReviews();
  document.getElementById("rowcount").textContent = num(view.length);
  var countUnit = document.getElementById("rowcount-unit");
  if (countUnit) countUnit.textContent = view.length === 1 ? "match" : "matches";
  var empty = document.getElementById("empty");
  empty.hidden = view.length > 0;
  if (!view.length) {
    var noLedger = ti >= 0 && !ALL.some(function (i) {
      return ROWS[i][F.home] === ti || ROWS[i][F.away] === ti;
    });
    empty.querySelector('p').textContent = noLedger ?
      'No complete scoring breakdowns for ' + S.team + ' yet.' : 'Nothing matches that.';
  }
  var head = document.getElementById("tablehead");
  head.style.gridTemplateColumns = GRID;
  head.innerHTML = COLS.map(function (c) {
    return '<div class="' + c.c + '">' + c.l + "</div>";
  }).join("");
  document.getElementById("tablespacer").style.height =
    (view.length * ROW_H) + "px";
  paint();
  document.getElementById("perf").textContent =
    (performance.now() - t0).toFixed(1) + " ms";
  writeHash();
}

function tile(label, big, sub) {
  return '<div class="card"><div class="card-label">' + esc(label) +
    '</div><div class="big small">' + esc(big) + '</div><div class="sub">' +
    esc(sub || "") + "</div></div>";
}

function scoringRowHTML(d) {
  var r = d.r;
  return '<div class="trow' + (d.flips ? " flip" : "") +
      '" style="grid-template-columns:' + fullGrid + '">' +
      '<div class="date">' + fmtDate(r[F.date]) + window.RUGBY_SAFE.dateMarker(reviewRules.uncertainDate(r)) + "</div>" +
      '<div title="' + esc(homeName(r)) + '">' + esc(homeName(r)) + "</div>" +
      '<div class="score">' + d.hs + "–" + d.as + "</div>" +
      '<div title="' + esc(awayName(r)) + '">' + esc(awayName(r)) + "</div>" +
      '<div class="score restated">' + d.nh + "–" + d.na +
        (d.flips ? '<span class="flipmark" role="img" aria-label="Winner changes under selected scoring rules" title="the winner changes">⇄</span>'
                 : "") + "</div>" +
      '<div class="num">' + (d.swing || "–") + "</div>" +
      '<div class="bd">' + d.b.slice(0, HALF).join("/") + "</div>" +
      '<div class="bd">' + d.b.slice(HALF).join("/") + "</div>" +
      "<div>" + esc(matchEraLabel(d)) + "</div>" +
      "<div>" + (d.reconciles
        ? '<span class="ok">yes</span>'
        : '<span class="no" title="' + (d.goals
            ? "goals = conversions + drop goals + goals from a mark"
            : "under the " + d.eraYear + " scoring values") + '">' +
          d.eh + "–" + d.ea + ' <span role="img" aria-label="Scoring calculation needs review">✕</span></span>') + "</div>" +
      "</div>";
}

function cardIndex(top, offsets) {
  var lo = 0, hi = offsets.length - 1;
  while (lo < hi) { var mid = Math.floor((lo + hi + 1) / 2);
    if (offsets[mid] <= top) lo = mid; else hi = mid - 1; }
  return Math.min(lo, Math.max(0, offsets.length - 2));
}

function measureCards(body, wrap) {
  var app = document.getElementById('app');
  var cell = body.querySelector('.trow > div:nth-child(2)');
  var compact = matchMedia('(max-width:700px)').matches &&
    !app.classList.contains('mobile-full-table');
  var cs = cell && getComputedStyle(cell);
  var enlarged = compact && cs && parseFloat(cs.fontSize) > 12;
  app.classList.toggle('scoring-enlarged-cards', !!enlarged);
  if (!enlarged) { cardOffsets = null; cardKey = ''; return; }
  var key = [viewRevision, wrap.clientWidth, cs.fontFamily, cs.fontSize,
    cs.lineHeight, cs.letterSpacing, cs.wordSpacing].join('|');
  if (key === cardKey) return;
  // Measure the real escaped markup in one hidden layout pass. This runs only
  // for enlarged compact cards, not during normal loading or each scroll.
  var probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  Object.assign(probe.style, {position:'absolute', visibility:'hidden',
    pointerEvents:'none', top:'0', left:'0', width:wrap.clientWidth+'px'});
  probe.innerHTML = view.map(scoringRowHTML).join('');
  body.appendChild(probe);
  var offsets = [0];
  Array.prototype.forEach.call(probe.children, function (row) {
    offsets.push(offsets[offsets.length - 1] + row.getBoundingClientRect().height);
  });
  probe.remove();
  cardOffsets = offsets; cardKey = key;
}

function measureFullColumns(body) {
  var app = document.getElementById('app');
  var row = body.querySelector('.trow');
  var compact = matchMedia('(max-width:700px)').matches && !app.classList.contains('mobile-full-table');
  var cells = row ? Array.prototype.slice.call(row.children) : [];
  var styles = cells.map(function (c) { var s=getComputedStyle(c);
    return [s.fontFamily,s.fontSize,s.lineHeight,s.letterSpacing,s.wordSpacing].join('|'); });
  var enlarged = !compact && row && (parseFloat(getComputedStyle(row).fontSize)>12.5 ||
    cells.some(function(c,i){var cs=getComputedStyle(c);return parseFloat(cs.fontSize)>(i===1||i===3?12.5:16)||parseFloat(cs.letterSpacing)>.5||parseFloat(cs.wordSpacing)>.5;}));
  app.classList.toggle('scoring-enlarged-table', !!enlarged);
  var region=document.querySelector('.sctable');
  if(enlarged){region.setAttribute('tabindex','0');region.setAttribute('role','region');region.setAttribute('aria-label','Scoring table: scroll horizontally for more columns');}
  else {region.removeAttribute('tabindex');region.removeAttribute('role');region.removeAttribute('aria-label');}
  if (!enlarged) { fullGrid=GRID; fullGridKey=''; app.style.removeProperty('--scoring-table-width'); }
  else {
    var key=[viewRevision,styles.join(';')].join('|');
    if(key!==fullGridKey){
      var probe=document.createElement('div');
      probe.setAttribute('aria-hidden','true');
      Object.assign(probe.style,{position:'absolute',visibility:'hidden',pointerEvents:'none',width:'max-content',top:'0',left:'0'});
      probe.innerHTML=view.map(scoringRowHTML).join('');
      Array.prototype.forEach.call(probe.children,function(r){r.style.gridTemplateColumns='repeat(10,max-content)';});
      body.appendChild(probe);
      var widths=COLS.map(function(){return 0;});
      Array.prototype.forEach.call(probe.children,function(r){Array.prototype.forEach.call(r.children,function(c,i){widths[i]=Math.max(widths[i],Math.ceil(c.getBoundingClientRect().width));});});
      probe.remove();
      var head=document.getElementById('tablehead'), copy=head.cloneNode(true);
      copy.removeAttribute('id');copy.setAttribute('aria-hidden','true');
      Object.assign(copy.style,{position:'absolute',visibility:'hidden',width:'max-content',gridTemplateColumns:'repeat(10,max-content)'});
      head.parentNode.appendChild(copy);
      Array.prototype.forEach.call(copy.children,function(c,i){widths[i]=Math.max(widths[i],Math.ceil(c.getBoundingClientRect().width));});
      copy.remove();
      fullGrid=widths.map(function(w){return (w+2)+'px';}).join(' ');
      app.style.setProperty('--scoring-table-width',widths.reduce(function(sum,w){return sum+w+2;},0)+'px');
      fullGridKey=key;
    }
  }
  document.getElementById('tablehead').style.gridTemplateColumns=fullGrid;
}

function paint() {
  var wrap = document.getElementById('tablewrap');
  var body = document.getElementById('tablebody');
  var previous = cardOffsets;
  var anchor = previous ? cardIndex(wrap.scrollTop, previous) : Math.floor(wrap.scrollTop / ROW_H);
  measureFullColumns(body);
  measureCards(body, wrap);
  var sample = body.querySelector('.trow');
  var nextHeight = sample ? sample.getBoundingClientRect().height :
    (matchMedia('(max-width:700px)').matches &&
    !document.getElementById('app').classList.contains('mobile-full-table') ? 100 : 30);
  if (!(nextHeight > 0)) nextHeight = ROW_H;
  var changed = previous !== cardOffsets || (!cardOffsets && nextHeight !== ROW_H);
  if (!cardOffsets) ROW_H = nextHeight;
  document.getElementById('tablespacer').style.height =
    (cardOffsets ? cardOffsets[view.length] : view.length * ROW_H) + 'px';
  if (changed) {
    anchor = Math.min(anchor, Math.max(0, view.length - 1));
    wrap.scrollTop = cardOffsets ? cardOffsets[anchor] : anchor * ROW_H;
  }
  var first = cardOffsets ? cardIndex(Math.max(0, wrap.scrollTop - 400), cardOffsets) :
    Math.max(0, Math.floor(wrap.scrollTop / ROW_H) - 6);
  var last = cardOffsets ? Math.min(view.length, cardIndex(wrap.scrollTop + wrap.clientHeight + 600, cardOffsets) + 1) :
    Math.min(view.length, first + Math.ceil(wrap.clientHeight / ROW_H) + 12);
  var out = '';
  for (var k = first; k < last; k++) out += scoringRowHTML(view[k]);
  body.style.transform = 'translateY(' + (cardOffsets ? cardOffsets[first] : first * ROW_H) + 'px)';
  body.innerHTML = out;
  if (scoringGeometryObserver) {
    scoringGeometryObserver.disconnect();
    scoringGeometryObserver.observe(body);
    var observedName = body.querySelector('.trow > div:nth-child(2)');
    if (observedName) scoringGeometryObserver.observe(observedName);
  }
  window.RUGBY_TABLE(document.getElementById('tablehead'), body, view.length, first, 'Scores under the selected scoring system');
}

function renderReference() {
  if (SC.table_note) document.getElementById("scoring-review-note").textContent = SC.table_note;
  document.getElementById("src").textContent = "Archive reference values";
  /* Headings and cells both come from SC.columns, so a scoring method added
     to the workbook (goal from a mark, say) appears here by itself and the
     values can never end up under the wrong heading. */
  var COLHEAD = {
    "try": "Try", conversion_bonus: "Conv", penalty_goal: "Pen",
    drop_goal: "DG", goal_from_mark: "Mark", penalty_try: "Pen try"
  };
  var vcols = SC.columns.slice(1);
  var rows = SC.rows;
  document.getElementById("eratable").innerHTML =
    "<thead><tr><th>Era</th>" +
    vcols.map(function (c) {
      return "<th>" + esc(COLHEAD[c] || c) + "</th>";
    }).join("") + "</tr></thead><tbody>" +
    rows.map(function (r) {
      return "<tr" + (r[0] === S.target ? ' class="on"' : "") + "><td>" +
        eraLabel(r[0]) + "</td>" +
        vcols.map(function (c, j) {
          var val = r[j + 1];
          if (!val) return "<td>–</td>";
          return "<td>" + (c === "conversion_bonus" ? "+" : "") + val + "</td>";
        }).join("") + "</tr>";
    }).join("") + "</tbody>";
  document.getElementById("goalsnote").textContent = SC.goals_rule;

  var cov = {};
  ALL.forEach(function (i) {
    var e = eraOf(originalEraYear(ROWS[i]));
    cov[e] = (cov[e] || 0) + 1;
  });
  var total = {};
  for (var i = 0; i < ROWS.length; i++) {
    var e = eraOf(originalEraYear(ROWS[i]));
    total[e] = (total[e] || 0) + 1;
  }
  var order = ["Goals era (to " + SC.goals_era_ends + ")"].concat(
    SC.rows.map(function (r) { return eraLabel(r[0]); }));
  document.getElementById("covtable").innerHTML =
    "<thead><tr><th>Era</th><th>With</th><th>Total</th><th>%</th></tr></thead>" +
    "<tbody>" + order.filter(function (e) { return total[e]; }).map(function (e) {
      var c = cov[e] || 0;
      return "<tr><td>" + e + "</td><td>" + num(c) + "</td><td>" +
        num(total[e]) + "</td><td>" +
        (100 * c / total[e]).toFixed(0) + "%</td></tr>";
    }).join("") + "</tbody>";
}

// -------------------------------------------------------------------- wire
function writeHash() {
  var p = [];
  if (S.target !== SC.rows[SC.rows.length - 1][0]) p.push("target=" + S.target);
  if (S.show !== "all") p.push("show=" + S.show);
  if (S.team) p.push("team=" + encodeURIComponent(S.team));
  var h = p.length ? "#" + p.join("&") : "";
  if (location.hash !== h || (!h && location.href.endsWith("#"))) {
    history.replaceState(null, "", location.pathname + location.search + h);
    window.dispatchEvent(new Event('rugby:view-changed'));
  }
}
function readHash() {
  var L=window.RUGBY_LINK,patch=L.parse(location.hash,{team:L.team(D),show:L.choice(['all','flip','bad']),target:function(v){return SC.rows.some(function(r){return String(r[0])===v;})?+v:undefined;}});
  if(patch===null)return false;
  Object.assign(S,{target:SC.rows[SC.rows.length-1][0],show:'all',team:''},patch);return true;
}

function init() {
  var eligible = ALL.filter(function (i) { return ROWS[i][F.date] >= (SC.comparison_from || '1891-01-01'); }).length;
  document.getElementById("buildinfo").innerHTML =
    num(eligible) + " of " + num(SC.total_matches) +
    " matches have a points-era scoring breakdown<br>" +
    "eligible for restatement under another era's points";

  document.getElementById("coverage").innerHTML =
    "<b>About these restated scores.</b> This view includes only the <b>" +
    num(eligible) + " of " + num(SC.total_matches) + "</b> archived matches (" +
    (100 * eligible / SC.total_matches).toFixed(1) +
    "%) with complete scoring breakdowns for both teams. Records before 1891 and matches without " +
    "enough detail are excluded from this view but remain in the match archive. Early records mix scoring conventions that remain under review; the cutoff is a comparison policy, not a universal law-change date. " +
    "As further research fills in scoring details, more matches will become available for comparison. " +
    "Restated scores apply a different era’s point values to the recorded scoring " +
    "events. A seven-point penalty try already includes the conversion. We exclude the kick when the record links it to that try.";

  document.getElementById("f-target").innerHTML = SC.rows.slice().reverse()
    .map(function (r) {
      return '<option value="' + r[0] + '">' + eraLabel(r[0]) +
        " — try " + r[1] + "</option>";
    }).join("");

  var teams = {};
  ALL.forEach(function (i) {
    teams[TEAMS[ROWS[i][F.home]]] = 1; teams[TEAMS[ROWS[i][F.away]]] = 1;
  });
  // Keep the historical selection visible when a shared link has no score detail.
  window.RUGBY_RELATED_TEAMS.pairedNames(TEAMS).forEach(function (name) {
    if (!teams[name]) teams[name] = 0;
  });
  document.getElementById("f-team").innerHTML =
    '<option value="">Any team</option>' +
    Object.keys(teams).sort().map(function (t) {
      return '<option value="' + esc(t) + '">' + esc(t) + (teams[t] ? "" : " (no breakdowns)") + "</option>";
    }).join("");


  RUGBY_TEAM_SEARCH(document.getElementById("f-team"));
  var rejectedURL = null;
  function clearRejectedLink() {
    if (rejectedURL) window.RUGBY_LINK.notice('');
    rejectedURL = null;
  }
  // An invalid link is replaced by the current address. Back can traverse
  // two identical addresses without another hashchange.
  window.addEventListener('popstate', clearRejectedLink);
  window.addEventListener('hashchange',function(){
    if (!readHash()) {
      writeHash();
      rejectedURL = location.href;
      return;
    }
    document.getElementById('f-target').value=S.target;document.getElementById('f-team').value=S.team;
    document.querySelectorAll('#f-show [data-v]').forEach(function(b){b.classList.toggle('on',b.dataset.v===S.show);});renderReference();build();
  });
  if (!readHash()) rejectedURL = location.href;
  document.getElementById("f-target").value = S.target;
  document.getElementById("f-team").value = S.team;
  [].forEach.call(document.getElementById("f-show").children, function (c) {
    c.classList.toggle("on", c.dataset.v === S.show);
  });

  document.getElementById("f-target").addEventListener("change", function () {
    clearRejectedLink();
    S.target = +this.value; renderReference(); build();
  });
  document.getElementById("f-team").addEventListener("change", function () {
    clearRejectedLink();
    S.team = this.value; build();
  });
  document.getElementById("f-show").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    [].forEach.call(this.children, function (c) { c.classList.remove("on"); });
    clearRejectedLink();
    b.classList.add("on"); S.show = b.dataset.v; build();
  });
  document.getElementById("tablewrap").addEventListener("scroll", paint,
                                                        { passive: true });
  window.addEventListener("resize", paint);
  if (window.ResizeObserver) {
    scoringGeometryObserver = new ResizeObserver(function () {
      var body = document.getElementById('tablebody');
      var cell = body.querySelector('.trow > div:nth-child(2)');
      if (!cell) return;
      var cs = getComputedStyle(cell);
      var key = [body.clientWidth, document.getElementById('app').classList.contains('mobile-full-table'),
        cs.fontFamily, cs.fontSize, cs.lineHeight, cs.letterSpacing, cs.wordSpacing,
        cardOffsets ? 0 : cell.parentNode.getBoundingClientRect().height].join('|');
      if (key !== scoringWatchKey) { scoringWatchKey = key; paint(); }
    });
    scoringGeometryObserver.observe(document.getElementById('tablebody'));
  }
  // A text-spacing stylesheet can change intrinsic widths without resizing
  // the clipped cells. Re-measure when a user stylesheet is added or edited.
  if (window.MutationObserver) {
    new MutationObserver(paint).observe(document.head, {childList:true, subtree:true, characterData:true});
  }
  document.getElementById("export").addEventListener("click", exportCSV);

  renderReference();
  build();
  document.getElementById("loading").hidden = true;
  document.getElementById("app").hidden = false;
  paint();
}

function exportCSV() {
  var q = window.RUGBY_CSV.quote;
  var tv = valuesFor(S.target);
  var out = [
    ["Restated under", eraLabel(S.target)].map(q).join(","),
    ["Values", valueWords(tv).replace(/ · /g, ", ")].map(q).join(","),
    ["Scoring reference", "Archive reference values; earlier historical boundaries remain under review"].map(q).join(","),
    ["Comparison scope", SC.comparison_note].map(q).join(","),
    "",
    // The breakdown headings are generated from the data, not typed out. They
    // were typed out once, five per side, and adding the mark column silently
    // shifted every value right of "Home pen tries" by one.
    ["Date", "Home", "Away", "Home as played", "Away as played",
     "Home restated", "Away restated", "Swing", "Result changes?"]
      .concat(BO.map(window.RUGBY_CSV.breakdownHeading))
      .concat(["Own-era home", "Own-era away", "Adds up?", "Record review", "Date uncertain", "Match ID"])
      .map(q).join(",")
  ];
  view.forEach(function (d) {
    var issue = reviewRules.match(d.r);
    out.push([d.r[F.date], homeName(d.r), awayName(d.r), d.hs, d.as,
      d.nh, d.na, d.swing, d.flips ? "yes" : "no"]
      .concat(d.b)
      .concat([d.eh, d.ea, d.reconciles ? "yes" : "no", issue ? issue.title : "",
               reviewRules.uncertainDate(d.r) ? "TRUE" : "FALSE", d.r[F.match_id]])
      .map(q).join(","));
  });
  window.RUGBY_CSV.download(out, "scores-restated-" + S.target + ".csv", [
    ['Tool', 'Score Normalisation'], ['Penalty tries', 'A seven-point award includes the conversion. A linked kick counts only once.'], ['Team', S.team || 'All teams'],
    ['Selection', {all:'All comparable matches',flip:'Results that change winner',bad:'Own-era scores requiring review'}[S.show]]
  ].concat(window.RUGBY_RELATED_TEAMS.exportNotes([S.team], TEAMS), reviewExportNotes(), scoringGaps.map(reviewRules.coverageNote)));
}

window.__SC = {
  set: function (patch) {
    Object.keys(patch).forEach(function (k) { S[k] = patch[k]; });
    renderReference(); build();
    return view.length;
  },
  summary: function () {
    var flips = 0, bad = 0;
    view.forEach(function (d) {
      if (d.flips) flips++;
      if (!d.reconciles) bad++;
    });
    return { restatable: view.length, flips: flips, notReconciling: bad,
             target: S.target, shown: view.length };
  },
  rows: function (n) {
    return view.slice(0, n || 10).map(function (d) {
      return [d.r[F.date], homeName(d.r), d.hs, d.as, awayName(d.r),
              d.nh, d.na, d.flips];
    });
  }
};

init();

})();
