/* Nuck's Rugby Archive — the Super Filter.
   Everything runs in the browser off one preloaded array. No server, no fetch.

   Speed strategy: matches stay as the raw arrays the pipeline emitted (no
   objects per row), filtering is one pass over an index array, and only the
   ~40 visible rows are ever in the DOM. 9,892 matches filter in well under a
   millisecond, which is why it feels instant.                                */

(function () {
"use strict";

// ------------------------------------------------------------------ boot --
var D = window.RUGBY_DATA;
if (!D || window.__dataFailed) {
  document.getElementById("loading").hidden = true;
  if (!document.getElementById("release-error")) document.getElementById("dataerror").hidden = false;
  return;
}

// These deferred dependencies render on the first refresh. A failed request
// must leave the recovery controls in charge, before exposing any filters.
if (!window.RUGBY_RECORD_ORDER || typeof window.RUGBY_RECORD_ORDER.prefer !== "function" ||
    !window.RUGBY_MATCH_REVIEWS || typeof window.renderRankingRecords !== "function" ||
    !window.RugbyInsights || typeof window.RugbyInsights.render !== "function" ||
    !window.FilterCharts || typeof window.FilterCharts.render !== "function") {
  if (typeof window.RUGBY_RELEASE_ERROR === "function") {
    window.RUGBY_RELEASE_ERROR(false);
  } else {
    document.getElementById("loading").hidden = true;
    if (!document.getElementById("release-error")) document.getElementById("dataerror").hidden = false;
  }
  return;
}


var F = {};
D.fields.forEach(function (name, i) { F[name] = i; });
var ROWS = D.rows;
var LK = D.lookups;
var TEAMS = LK.teams;
var N = ROWS.length;

/* TEAMS holds the identity a match is RANKED under - one entry per lineage, so
   filtering for Russia finds the Soviet Union's matches too. ERA holds the name
   the side actually went by on the day, which is what gets printed. Older data
   files have no team_era lookup, so fall back to the ranked name. */
var ERA = LK.team_era || null;
function homeName(r) {
  return ERA && r[F.home_as] != null ? ERA[r[F.home_as]] : TEAMS[r[F.home]];
}
function awayName(r) {
  return ERA && r[F.away_as] != null ? ERA[r[F.away_as]] : TEAMS[r[F.away]];
}

var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday",
            "Saturday"];
var DAYS3 = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep",
              "Oct", "Nov", "Dec"];

// --------------------------------------------------- derived, computed once
// Per row: year, month, day-of-week. Kept in flat typed arrays so the filter
// loop touches numbers only.
var YEAR = new Int16Array(N), DOW = new Uint8Array(N), ORD = new Int32Array(N);
var VENUE = new Array(N);   // "stadium city country", lower-cased, for search
(function () {
  for (var i = 0; i < N; i++) {
    var s = ROWS[i][F.date];
    var y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
    YEAR[i] = y;
    // Day of week straight from the calendar (Sakamoto), so no Date object and
    // no timezone can move a match onto the wrong day.
    var t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
    var yy = m < 3 ? y - 1 : y;
    DOW[i] = (yy + ((yy / 4) | 0) - ((yy / 100) | 0) + ((yy / 400) | 0) +
              t[m - 1] + d) % 7;
    ORD[i] = y * 10000 + m * 100 + d;

    var r = ROWS[i], v = "";
    if (r[F.stadium] !== null) v += LK.stadium[r[F.stadium]] + " ";
    if (r[F.city] !== null) v += LK.city[r[F.city]] + " ";
    if (r[F.country] !== null) v += LK.country[r[F.country]];
    VENUE[i] = v.toLowerCase();
  }
})();

// ----------------------------------------------------------------- filters
// Saved competition links for this trophy predate the Auckland correction.
var bledisloe2025 = '2025 Bledisloe Cup';
var competitionChoices = Array.from(new Set(LK.competition.concat(bledisloe2025)));
var aprilAwards = 'Conference 1 awards (April 2023)';
var aprilAwardIds = new Set([
  'LUX-MDA-2023-04-14-001', 'CZE-LUX-2023-04-22-001',
  'MDA-HUN-2023-04-29-001', 'ISR-MLT-2023-04-29-001'
]);
var S = {
  team: "", opp: "", side: "any",
  yearFrom: null, yearTo: null, dateFrom:"", dateTo:"", dows: [],
  country: "", city: "", venue: "",
  comp: "", wc: "any", award: "any", elig: "any", mclass: "any", full: "any",
  result: "any", marginMin: null, marginMax: null,
  oppRankMin: null, oppRankMax: null, rankSource: "archive", neutralFilter: "any", breakdownFilter: "any",
  sort: "date", dir: -1
};

var LINK_DEFAULTS = Object.assign({}, S);

/* match_class, written by the pipeline from data\team_classification.csv.
   0 both sides national - a full international
   1 exactly one side national - a Lions Test, a match against an A or XV side
   2 neither side national - a touring party against a county or province
   3 both sides national but the owner has ruled it not a Test by hand
   4 a side the classification file has never seen; NEVER reported as a full
     international, because the honest answer there is "I do not know" */
var MCLASS = {0: "both sides are countries", 1: "one side is not a country",
              2: "neither side is a country", 4: "a side not classified yet"};
var MCLASS_LONG = {0: "both sides are countries", 1: "one side is not a country",
                   2: "neither side is a country",
                   4: "one side is not classified yet"};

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


var idx = new Int32Array(N);      // filtered row indices, reused every pass
var idxLen = 0;

function passes(i, contextDate, ignoreTestStatus) {
  var r = ROWS[i], t = S.teamI, o = S.oppI;
  var h = r[F.home], a = r[F.away];

  if (t >= 0) {
    if (h !== t && a !== t) return false;
    if (S.side !== "any" && reviewRules.venueSide(r, t) !== S.side) return false;
  }
  if (o >= 0 && h !== o && a !== o) return false;
  if (t >= 0 && o >= 0 && h !== o && a !== o) return false;

  var y = YEAR[i];
  // The optional date is only used to decide whether to display a source note.
  var date = contextDate || r[F.date];
  if (S.dateFrom && date < S.dateFrom) return false;
  if (S.dateTo && date > S.dateTo) return false;
  if (S.yearFrom !== null && y < S.yearFrom) return false;
  if (S.yearTo !== null && y > S.yearTo) return false;
  if (S.dows.length && (reviewRules.uncertainDate(r) || S.dows.indexOf(DOW[i]) === -1)) return false;

  if (S.countryI >= 0 && r[F.country] !== S.countryI) return false;
  if (S.cityI >= 0 && r[F.city] !== S.cityI) return false;
  if (S.venueI >= 0 && r[F.stadium] !== S.venueI) return false;
  if (S.comp === bledisloe2025) {
    if (y !== 2025 || LK.trophy[r[F.trophy]] !== 'Bledisloe Cup') return false;
  } else if (S.comp === aprilAwards) {
    if (!aprilAwardIds.has(r[F.match_id])) return false;
  } else if (S.compI >= 0 && r[F.competition] !== S.compI) return false;

  if (S.wc !== "any" && r[F.world_cup] !== +S.wc) return false;
  if (S.award !== "any" && unplayedAward(r) !== (S.award === "1")) return false;
  if (S.elig !== "any" && r[F.eligible] !== +S.elig) return false;
  if (S.mclass !== "any" && r[F.match_class] !== +S.mclass) return false;
  if (!ignoreTestStatus && S.full !== "any" && r[F.full_intl] !== +S.full) return false;

  var m = r[F.margin];
  if (S.marginMin !== null && m < S.marginMin) return false;
  if (S.marginMax !== null && m > S.marginMax) return false;

  if (S.result !== "any" && outcome(r) !== S.result) return false;

  if (S.neutralFilter !== "any" && r[F.neutral] !== +S.neutralFilter) return false;
  if (S.breakdownFilter !== "any" && !!(D.breakdowns || {})[String(i)] !== (S.breakdownFilter === "1")) return false;
  if (S.oppRankMin !== null || S.oppRankMax !== null) {
    var ranks, hf = S.rankSource === 'world' ? F.home_wr_rank : F.home_rank_before;
    var af = S.rankSource === 'world' ? F.away_wr_rank : F.away_rank_before;
    if (S.rankSource === 'world' && !r[F.wr_available]) return false;
    var perspective = perspectiveIndex();
    if (perspective >= 0) ranks = [h === perspective ? r[af] : r[hf]];
    else ranks = [r[hf], r[af]];
    var ok = false;
    for (var k = 0; k < ranks.length; k++) {
      var rk = ranks[k];
      if (!Number.isFinite(rk) || rk <= 0) continue;
      if (S.oppRankMin !== null && rk < S.oppRankMin) continue;
      if (S.oppRankMax !== null && rk > S.oppRankMax) continue;
      ok = true; break;
    }
    if (!ok) return false;
  }
  return true;
}

/* Result letter from the point of view we are analysing:
   the selected team, otherwise the selected opponent, otherwise the home team. */
function perspectiveIndex() { return S.teamI >= 0 ? S.teamI : S.oppI; }
function perspectiveName() { return S.team || S.opp || ""; }

function outcome(r) {
  var t = perspectiveIndex();
  var mine, theirs;
  if (t >= 0 && r[F.away] === t) { mine = r[F.away_score]; theirs = r[F.home_score]; }
  else { mine = r[F.home_score]; theirs = r[F.away_score]; }
  return mine > theirs ? "W" : (mine < theirs ? "L" : "D");
}

function myScores(r) {
  var t = perspectiveIndex();
  if (t >= 0 && r[F.away] === t) return [r[F.away_score], r[F.home_score], true];
  return [r[F.home_score], r[F.away_score], false];
}

// Restricted to the affected opponent pairing or period. The note describes
// gaps in the register, never an inferred count for the selected filters.
function selectionCoverage() {
  var context = reviewRules.dateContext([S.team, S.opp].filter(Boolean),
    S.dateFrom, S.dateTo, passes);
  if (context.length) return context;
  if (!S.team && !S.opp) return [];
  if (S.comp || S.wc === "1") return [];
  var selected = [S.team, S.opp].filter(Boolean);
  var lo = Math.max(S.yearFrom || 1871, +(S.dateFrom || "1871").slice(0, 4));
  var hi = Math.min(S.yearTo || 9999, +(S.dateTo || "9999").slice(0, 4));
  if (selected.length < 2 && selected[0] !== "South America" && hi - lo > 10) return [];
  var from = S.dateFrom && +S.dateFrom.slice(0, 4) === lo ? S.dateFrom : lo + "-01-01";
  var to = S.dateTo && +S.dateTo.slice(0, 4) === hi ? S.dateTo : hi + "-12-31";
  return reviewRules.coverage(selected, from, to, S);
}
function showSelectionCoverage() {
  var box = document.getElementById("selection-coverage");
  if (!box) return;
  var gaps = selectionCoverage();
  var key = JSON.stringify(gaps.map(function (gap) { return [gap.target, gap.text]; }));
  if (box.dataset.gaps === key) return;
  box.dataset.gaps = key;
  box.hidden = !gaps.length;
  var title = box.querySelector('strong');
  box.replaceChildren(title);
  gaps.forEach(function (gap, i) {
    var note = document.createElement('span'), link = document.createElement('a');
    note.id = 'selection-coverage-note' + (i ? '-' + i : '');
    note.textContent = gap.text;
    link.setAttribute('aria-describedby', note.id);
    link.href = gap.href || 'about.html#' + gap.target;
    link.textContent = gap.label;
    box.append(i ? document.createElement('br') : ' · ', note, ' ', link);
  });
}


function applyFilters() {
  S.teamI = S.team ? teamIndexOf(S.team) : -1;
  S.oppI = S.opp ? teamIndexOf(S.opp) : -1;
  // a deep link may name a side by an earlier name; show the name the filter
  // actually resolved to, so the heading and the rows agree
  if (S.teamI >= 0) S.team = TEAMS[S.teamI];
  if (S.oppI >= 0) S.opp = TEAMS[S.oppI];
  S.countryI = S.country ? LK.country.indexOf(S.country) : -1;
  S.cityI = S.city ? LK.city.indexOf(S.city) : -1;
  S.venueI = S.venue ? LK.stadium.indexOf(S.venue) : -1;
  S.compI = S.comp ? LK.competition.indexOf(S.comp) : -1;
  if (S.teamI === undefined) S.teamI = -1;
  if (S.oppI === undefined) S.oppI = -1;
  // Playing at belongs to a selected team. The neutral venue filter is independent.
  if (S.teamI < 0) S.side = "any";

  var n = 0;
  for (var i = 0; i < N; i++) if (passes(i)) idx[n++] = i;
  idxLen = n;
  updateTestRecovery();
  updateCoverage();
  showSelectionCoverage();
  window.RUGBY_RELATED_TEAMS.render([S.team, S.opp], TEAMS);
}

// Count the whole selection, including rows outside the rendered window.
// Zero is a recorded crowd. A location at city level is not a stadium.
function updateCoverage() {
  var grounds = 0, competitions = 0, crowds = 0;
  for (var j = 0; j < idxLen; j++) {
    var row = ROWS[idx[j]];
    if (row[F.stadium] != null) grounds++;
    if (row[F.competition] != null) competitions++;
    if (row[F.attendance] != null) crowds++;
  }
  function show(key, label, count) {
    var labelNode = document.getElementById(key + "-availability");
    if (!labelNode) return;
    var message = idxLen
      ? label + " recorded for " + fmtNum(count) + " of " + fmtNum(idxLen) + (idxLen === 1 ? " match." : " matches.")
      : "No matches in this selection.";
    if (labelNode.textContent !== message) labelNode.textContent = message;
  }
  show("stadium", "Stadium", grounds);
  show("competition", "Competition", competitions);
  show("attendance", "Attendance", crowds);
}

// ------------------------------------------------------------------- sort
var recordOrderCache;
function recordOrder(i) {
  if (F.excel_row !== undefined) return ROWS[i][F.excel_row];
  if (!recordOrderCache) {
    recordOrderCache = new Int32Array(N);
    var runs = D.record_order_runs;
    runs.forEach(function (run, j) {
      var end = j + 1 < runs.length ? runs[j + 1][0] : N;
      for (var k = run[0]; k < end; k++) recordOrderCache[k] = run[1] - (k - run[0]);
    });
  }
  return recordOrderCache[i];
}
var SORTERS = {
  date: function (i) { return ORD[i]; },
  dow: function (i) { return DOW[i]; },
  margin: function (i) { return ROWS[i][F.margin]; },
  total: function (i) { return ROWS[i][F.home_score] + ROWS[i][F.away_score]; },
  row: recordOrder
};
var TEXT_SORT = { home: F.home, away: F.away, comp: F.competition,
                  venue: "venue" };

/* The side that is NOT the selected team. Used by team view and by the sort
   that backs its Opponent column. */
function opponentName(r) {
  return r[F.home] === S.teamI ? awayName(r) : homeName(r);
}

function sortView() {
  var view = Array.prototype.slice.call(idx.subarray(0, idxLen));
  var dir = S.dir, key = S.sort;
  if (key === "result") {
    var order = { W: 0, D: 1, L: 2 };
    view.sort(function (x, y) {
      var d = order[outcome(ROWS[x])] - order[outcome(ROWS[y])];
      return (d || ORD[y] - ORD[x]) * (key === "result" ? dir : 1);
    });
  } else if (TEXT_SORT[key] !== undefined) {
    var fi = TEXT_SORT[key];
    // Team columns sort on the DISPLAYED name, not the ranked identity -
    // otherwise a row reading "Soviet Union" files itself under R for Russia
    // and the A-Z is one the reader cannot see.
    /* IN TEAM VIEW THE "AWAY" COLUMN IS HEADED "Opponent", and the opponent
       is whichever side is not the selected team - so half the rows would
       sort on the wrong name if this kept reading the away slot. The heading
       and the sort must mean the same thing or the A-Z is a lie. */
    var nameOf = fi === F.home ? homeName
      : (fi === F.away ? (teamView() ? opponentName : awayName)
      /* THE VENUE COLUMN IS NOT THE STADIUM COLUMN. It renders stadium, or
         city if there is no stadium, or country if there is neither. Sorting
         on the stadium field alone put the 724 rows that have a city but no
         stadium at the very end under \uffff, so the tail of an A-Z read
         "Johannesburg, Pietermaritzburg, Grahamstown, Cape Town" with nothing
         to explain why. The sort now reads exactly what the cell prints. */
      : (fi === "venue" ? function (r) { return context(r).venue || ""; }
      : null));
    var lut = fi === F.competition ? LK.competition : LK.stadium;
    view.sort(function (x, y) {
      var sx, sy;
      if (nameOf) {
        sx = nameOf(ROWS[x]); sy = nameOf(ROWS[y]);
      } else {
        var ax = ROWS[x][fi], ay = ROWS[y][fi];
        var HI = String.fromCharCode(0xffff);
        sx = ax === null ? HI : lut[ax];
        sy = ay === null ? HI : lut[ay];
      }
      return sx < sy ? -dir : (sx > sy ? dir : ORD[y] - ORD[x]);
    });
  } else {
    var get = SORTERS[key] || SORTERS.date;
    view.sort(function (x, y) { return (get(x) - get(y)) * dir || ORD[y] - ORD[x]; });
  }
  return view;
}

// -------------------------------------------------------------- analysis
function analyse(view) {
  var played = view.length, awards = 0, won = 0, drawn = 0, lost = 0, pf = 0, pa = 0;
  var bigWin = null, bigLoss = null, highest = null;
  for (var k = 0; k < view.length; k++) {
    var r = ROWS[view[k]];
    if (unplayedAward(r)) awards++;
    var sc = myScores(r), mine = sc[0], theirs = sc[1];
    pf += mine; pa += theirs;
    var diff = mine - theirs;
    if (diff > 0) { won++; if (RUGBY_RECORD_ORDER.prefer(diff, r, bigWin && bigWin.d, bigWin && bigWin.r, F)) bigWin = { d: diff, r: r }; }
    else if (diff < 0) { lost++; if (RUGBY_RECORD_ORDER.prefer(-diff, r, bigLoss && bigLoss.d, bigLoss && bigLoss.r, F)) bigLoss = { d: -diff, r: r }; }
    else drawn++;
    var tot = r[F.home_score] + r[F.away_score];
    if (RUGBY_RECORD_ORDER.prefer(tot, r, highest && highest.d, highest && highest.r, F)) highest = { d: tot, r: r };
  }

  // Streaks run in date order within whatever is currently filtered.
  var chrono = view.slice().sort(function (x, y) { return ORD[x] - ORD[y]; });
  var wS = 0, wBest = 0, uS = 0, uBest = 0, lS = 0, lBest = 0;
  var wSpan = null, uSpan = null, lSpan = null;
  var wStart = null, uStart = null, lStart = null;
  for (var j = 0; j < chrono.length; j++) {
    var rr = ROWS[chrono[j]], res = outcome(rr);
    if (res === "W") { if (!wS) wStart = rr; wS++; } else { wS = 0; }
    if (res !== "L") { if (!uS) uStart = rr; uS++; } else { uS = 0; }
    if (res === "L") { if (!lS) lStart = rr; lS++; } else { lS = 0; }
    if (wS > wBest) { wBest = wS; wSpan = [wStart, rr]; }
    if (uS > uBest) { uBest = uS; uSpan = [uStart, rr]; }
    if (lS > lBest) { lBest = lS; lSpan = [lStart, rr]; }
  }

  var form = chrono.slice(-30).map(function (i) { return outcome(ROWS[i]); });

  return {
    played: played, awards: awards, won: won, drawn: drawn, lost: lost, pf: pf, pa: pa,
    bigWin: bigWin, bigLoss: bigLoss, highest: highest,
    first: chrono.length ? ROWS[chrono[0]] : null,
    last: chrono.length ? ROWS[chrono[chrono.length - 1]] : null,
    wBest: wBest, wSpan: wSpan, uBest: uBest, uSpan: uSpan,
    lBest: lBest, lSpan: lSpan, form: form
  };
}

// ------------------------------------------------------------ formatting
/* ONE FORMAT. This printed "8 Aug 2026" while the table printed "08 Aug 2026"
   two inches away on the same screen. */
function fmtDate(s) {
  return s.slice(8, 10) + " " + MONTHS[+s.slice(5, 7) - 1] + " " + s.slice(0, 4);
}
var numberFormatter = new Intl.NumberFormat("en-GB");
function fmtNum(n) { return numberFormatter.format(n); }
function pct(a, b) { return b ? (100 * a / b).toFixed(1) + "%" : "–"; }
function scoreline(r, mineFirst) {
  var h = homeName(r), a = awayName(r);
  return h + " " + r[F.home_score] + "–" + r[F.away_score] + " " + a;
}
function esc(s) { return window.RUGBY_SAFE.escape(s); }

// ----------------------------------------------------------------- render
/* THE ROW IS ALWAYS TWO LINES.
   Line 1 is the fixture, mirrored around the dash. Line 2 carries when, where,
   what competition and how many watched, in three slots that line up down the
   whole page so each can be scanned as a column.
   It is always two lines even when line 2 is empty, because a row that
   sometimes has one line and sometimes two gives the table two different row
   heights - and the virtual table below computes scroll position from ONE
   fixed height. That is the same trap the drawer has to avoid, which is why
   the drawer is a fixed height too. */
/* ==========================================================================
   THE ROW
   Rebuilt 7 Sep 2026. What it replaces, and why, because the old shape was
   defensible and this is a real change of mind:

   The old row was TWO LINES - fixture on top, and day / venue / competition /
   crowd underneath in three slots that lined up down the page. It was dense
   and it scanned well vertically. Its failure was horizontal. The date sat at
   the far left, the fixture floated in the middle of a wide screen and the
   expander was pinned to the far right, so reading one match meant crossing
   the whole window three times. Everything on line two was secondary, and it
   was being paid for in the one dimension the reader cannot avoid.

   Now: ONE line, six things, packed left, and everything secondary moved into
   the expander or behind an optional column the reader turns on deliberately.

       Date | Home-listed | Score | Away-listed | Status | +

   The four questions a collapsed row must answer without help - when, who,
   what score, what kind of match - are the four things left.
   ========================================================================== */

/* Optional columns. OFF by default and remembered per device: the reader asked
   for them, so they are never a surprise, and the default row stays the one
   that answers the four questions and nothing else. */
var OPT = { rank: false, comp: false, venue: false, crowd: false };
var DENSITY = "comfortable";
var VIEWMODE = "fixture";        // or "team", when a team is selected
var PREF_KEY = "rugby-table-prefs";

function loadPrefs() {
  try {
    var raw = localStorage.getItem(PREF_KEY);
    if (!raw) return;
    var o = JSON.parse(raw);
    if (o && o.opt) {
      Object.keys(OPT).forEach(function (k) {
        if (typeof o.opt[k] === "boolean") OPT[k] = o.opt[k];
      });
    }
    if (o && (o.density === "compact" || o.density === "comfortable")) {
      DENSITY = o.density;
    }
    if (o && (o.view === "fixture" || o.view === "team")) VIEWMODE = o.view;
  } catch (e) { /* private mode, or a policy that refuses storage */ }
}
function savePrefs() {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(
      { opt: OPT, density: DENSITY, view: VIEWMODE }));
  } catch (e) { /* never worth throwing over a display preference */ }
}
loadPrefs();

/* TEAM VIEW. Only reachable with a team selected, and only ever offered then,
   because "Result" and "keep their score first" have no meaning without a
   point of view. The heading says whose point of view it is - an unlabelled
   perspective is worse than none. */
function teamView() { return VIEWMODE === "team" && S.teamI >= 0; }

/* Column widths are declared here and turned into a grid-template in one
   place, so the head and every row cannot drift apart. The trailing `filler`
   is what stops the fixture floating: with no flexible column switched on,
   the empty space collects at the RIGHT of the row instead of being shared
   out between date, fixture and expander. */
function activeCols() {
  var cols = [];
  cols.push({ key: "date", label: "Date", cls: "c-date", w: "var(--archive-date-width,116px)",
              tip: "Sort by date" });
  if (teamView()) {
    cols.push({ key: "away", label: "Opponent", cls: "c-opp",
                w: "minmax(130px,250px)", tip: "Sort by opponent" });
    cols.push({ key: "", label: "Result", cls: "c-res", w: "58px",
                nosort: true });
    cols.push({ key: "margin", label: "Score", cls: "c-sc", w: "var(--archive-score-width,86px)",
                tip: "Sort by score (winning margin)" });
    cols.push({ key: "", label: "Location", cls: "c-loc", w: "minmax(90px,140px)",
                nosort: true });
  } else {
    cols.push({ key: "home", label: "Home", cls: "c-home",
                w: "minmax(130px,250px)", tip: "Sort by the home-listed team" });
    cols.push({ key: "margin", label: "Score", cls: "c-sc", w: "var(--archive-score-width,86px)",
                tip: "Sort by score (winning margin)" });
    cols.push({ key: "away", label: "Away", cls: "c-away",
                w: "minmax(130px,250px)", tip: "Sort by the away-listed team" });
  }
  /* WIDE ENOUGH FOR THREE CHIPS, MEASURED RATHER THAN GUESSED. Twice now this
     column has been set to a width that "looked like enough" and twice the
     third chip was silently eaten by overflow:hidden - a row that WAS played
     at a neutral ground simply did not say so, which is the exact ambiguity
     this column exists to remove. The worst case that occurs in the data is
     "Not a Test" + "No rating change" + "Neutral", which measures 255px with
     its gaps and cell padding. The cell also carries a title with all three
     statuses spelled out, so even an unforeseen combination degrades to
     hover-and-read rather than to silence. */
  cols.push({ key: "", label: "Match status", cls: "c-status",
              w: "minmax(258px,268px)", nosort: true });
  cols.push({ key: "", label: "", cls: "c-exp", w: "44px", nosort: true,
              head: '<span class="vh">Show match details</span>' });
  if (OPT.rank) {
    cols.push({ key: "", label: "Rank before match", cls: "c-rank", w: "150px",
                nosort: true });
  }
  if (OPT.comp) {
    cols.push({ key: "comp", label: "Competition", cls: "c-comp",
                w: "minmax(140px,1fr)" });
  }
  if (OPT.venue) {
    cols.push({ key: "venue", label: "Venue", cls: "c-venue",
                w: "minmax(150px,1fr)" });
  }
  if (OPT.crowd) {
    cols.push({ key: "", label: "Attendance", cls: "c-crowd", w: "96px",
                nosort: true });
  }
  cols.push({ key: "", label: "", cls: "c-filler", w: "minmax(0,1fr)", nosort: true });
  return cols;
}
var COLS = activeCols();

var head = document.getElementById("tablehead");
var wrap = document.getElementById("tablewrap");
var spacer = document.getElementById("tablespacer");
var bodyEl = document.getElementById("tablebody");
var emptyEl = document.getElementById("empty");
var scopeHint = "";
var includeStatus = document.createElement("button");
includeStatus.type = "button";
includeStatus.className = "ghostbtn";
includeStatus.id = "include-other-status";
includeStatus.hidden = true;
emptyEl.appendChild(includeStatus);
includeStatus.addEventListener("click", function () {
  S.full = "any";
  syncControls();
  refresh();
  focusCurrentResults();
});

function focusCurrentResults(keepPosition) {
  var summary = document.getElementById("chart-summary");
  if (summary && summary.getClientRects().length) {
    summary.focus({preventScroll:true});
    summary.scrollIntoView({block:keepPosition ? "nearest" : "center"});
  } else {
    wrap.focus({preventScroll:!!keepPosition});
  }
}

// Only offer a way out when changing this one filter really produces rows.
// Use the same date, side, scoring and ranking rules as the main results.
function updateTestRecovery() {
  var count = 0;
  if (!idxLen && S.full !== "any") {
    for (var i = 0; i < N; i++) if (passes(i, null, true)) count++;
  }
  var kind = S.full === "1" ? "non-Test" : "Test";
  scopeHint = count ? fmtNum(count) + " " + kind +
    (count === 1 ? " fits" : "s fit") + " the other filters." : "";
  emptyEl.querySelector("p").textContent = scopeHint || "No matches fit all of those filters at once.";
  emptyEl.querySelector(".sub").hidden = !!count;
  includeStatus.hidden = !count;
  includeStatus.textContent = count ? "Include " + kind + "s" : "";
}
/* Row geometry lives in the STYLESHEET, not here. The virtual table computes
   scroll offsets arithmetically, so if CSS and JS ever disagree about how
   tall a row is, rows silently overlap or leave gaps - and nothing throws. */
var ROW_H = 34;
var enlargedNamesKey = "", rowGeometryObserver;
var enlargedNameHeights = null, enlargedRowExtra = 0, rowOffsets = [0];
var desktopGeometryKey = '', desktopGeometry = null;
function observeRowGeometry() {
  if (!rowGeometryObserver) return;
  rowGeometryObserver.disconnect();rowGeometryObserver.observe(bodyEl);
  var row=bodyEl.querySelector('.trow.fx');
  if(row) Array.prototype.forEach.call(row.querySelectorAll(':scope > div,.nm,.st'),function(c){rowGeometryObserver.observe(c);});
}
function measureDesktopColumns(sample) {
  var root = document.documentElement;
  var cells = sample ? Array.prototype.slice.call(sample.querySelectorAll(':scope > div,.nm,.st')) : [];
  var active = window.innerWidth > 700 && cells.some(function(c) {
    if (c.matches('.c-exp,.c-filler')) return false;
    var s = getComputedStyle(c), base = c.matches('.c-sc') ? 14 : c.matches('.nm,.c-home,.c-away,.c-opp,.c-status') ? 12.5 : 12;
    return parseFloat(s.fontSize) > base + 1 || parseFloat(s.letterSpacing) > .5 || parseFloat(s.wordSpacing) > .5;
  });
  var wasActive = root.classList.contains('archive-enlarged-table');
  root.classList.toggle('archive-enlarged-table', active);
  if (!active) {
    desktopGeometryKey = ''; desktopGeometry = null;
    if (wasActive) root.style.setProperty('--table-cols', COLS.map(function(c){return c.w;}).join(' '));
    return wasActive;
  }
  if (sample.children.length !== COLS.length || COLS.some(function(c,i){return !sample.children[i].classList.contains(c.cls);})) return false;
  var key = COLS.map(function(c){return c.cls;}).join('|') + Array.prototype.map.call(sample.children,function(c){
    var s=getComputedStyle(c.querySelector('.nm,.st')||c); return [s.fontFamily,s.fontSize,s.lineHeight,s.letterSpacing,s.wordSpacing].join('/');
  }).join(';');
  if (key !== desktopGeometryKey) {
    // Measure unique displayed values, not thousands of full match rows. This
    // runs only when enlarged typography or the selected columns change.
    var values=Object.create(null);
    COLS.forEach(function(c){values[c.cls]=Object.create(null);});
    function add(cls,html){if(values[cls])values[cls][html]=true;}
    TEAMS.concat(ERA||[]).forEach(function(name){
      var html='<span class="fg">'+flag(name)+'</span><span class="nm wnr">'+esc(name)+'</span>';
      ['c-home','c-away','c-opp'].forEach(function(cls){add(cls,html);});
    });
    MONTHS.forEach(function(month){add('c-date','<time>88 '+month+' 8888</time><span class="date-uncertain">?</span><strong class="review-flag">!</strong>');});
    ['Won','Lost','Drew'].forEach(function(v){add('c-res',v);});
    ['Home','Away','Neutral'].forEach(function(v){add('c-loc',v);});
    add('c-exp','<button class="expbtn" type="button">+</button>');
    add('c-rank','<span class="na">no rating yet</span>');
    ['c-venue','c-comp'].forEach(function(c){add(c,'<span class="nr">not recorded</span>');});
    add('c-crowd','<span class="na">n/a</span>');
    ROWS.forEach(function(r){
      var a=r[F.home_score],b=r[F.away_score];
      add('c-sc','<span class="wnr">'+a+'</span><span class="dash"> – </span><span class="wnr">'+b+'</span>');
      add('c-status',statusChips(r));
      add('c-rank',(r[F.home_rank_before]===null?'n/a':r[F.home_rank_before])+' v '+(r[F.away_rank_before]===null?'n/a':r[F.away_rank_before]));
      if(OPT.comp||OPT.venue||OPT.crowd){var c=context(r);if(c.comp)add('c-comp',esc(c.comp));if(c.venue)add('c-venue',esc(c.venue));if(c.crowd!==null)add('c-crowd',esc(fmtNum(c.crowd)));}
    });
    var probe=document.createElement('div');probe.className='trow fx';probe.setAttribute('aria-hidden','true');
    Object.assign(probe.style,{position:'absolute',visibility:'hidden',pointerEvents:'none',top:'0',left:'0',display:'flex',flexDirection:'column',alignItems:'flex-start',width:'max-content',height:'auto'});
    var measures=[];
    COLS.forEach(function(col,i){Object.keys(values[col.cls]).forEach(function(html){
      var cell=document.createElement('div');cell.className=col.cls;cell.innerHTML=html;
      cell.style.width='max-content';cell.style.flex='none';probe.appendChild(cell);measures.push([cell,i]);
    });});
    bodyEl.appendChild(probe);
    var widths=COLS.map(function(){return 0;}),height=Math.max(34,Math.ceil(parseFloat(getComputedStyle(sample).fontSize)*2.1));
    measures.forEach(function(pair){var box=pair[0].getBoundingClientRect();widths[pair[1]]=Math.max(widths[pair[1]],Math.ceil(box.width));height=Math.max(height,Math.ceil(box.height)+2);});
    probe.remove();
    var header=head.cloneNode(true);header.removeAttribute('id');header.setAttribute('aria-hidden','true');
    Object.assign(header.style,{position:'absolute',visibility:'hidden',pointerEvents:'none',display:'flex',flexDirection:'column',alignItems:'flex-start',width:'max-content',transform:'none'});
    Array.prototype.forEach.call(header.children,function(c){c.style.width='max-content';c.style.fontWeight='700';});
    head.parentNode.appendChild(header);
    Array.prototype.forEach.call(header.children,function(c,i){widths[i]=Math.max(widths[i]||0,Math.ceil(c.getBoundingClientRect().width));});header.remove();
    widths=widths.map(function(w,i){return /^(c-home|c-away|c-opp)$/.test(COLS[i].cls)?Math.min(350,w+4):Math.max(4,w+4);});
    // Keep both sides near the score instead of giving every row the width of
    // the archive's longest team name. Long names wrap; only their own rows
    // grow, with measured heights included in the virtual scroll offsets.
    var nameHeights=Object.create(null),nameColumn=COLS.findIndex(function(c){return /^(c-home|c-away|c-opp)$/.test(c.cls);});
    probe.innerHTML='';
    if(nameColumn>=0){
      Array.from(new Set(TEAMS.concat(ERA||[]))).forEach(function(name){
        var cell=document.createElement('div');cell.className=COLS[nameColumn].cls;
        cell.style.width=widths[nameColumn]+'px';cell.style.flex='none';
        cell.innerHTML='<span class="fg">'+flag(name)+'</span><span class="nm wnr">'+esc(name)+'</span>';
        cell.dataset.name=name;probe.appendChild(cell);
      });
      bodyEl.appendChild(probe);
      Array.prototype.forEach.call(probe.children,function(c){nameHeights[c.dataset.name]=Math.ceil(c.getBoundingClientRect().height)+2;});
      probe.remove();
    }
    desktopGeometry={grid:widths.map(function(w){return w+'px';}).join(' '),width:widths.reduce(function(n,w){return n+w;},0),height:height,nameHeights:nameHeights};
    desktopGeometryKey=key;
  }
  var changed=!wasActive || root.style.getPropertyValue('--table-cols')!==desktopGeometry.grid;
  root.style.setProperty('--table-cols',desktopGeometry.grid);
  root.style.setProperty('--archive-content-width',desktopGeometry.width+'px');
  root.style.setProperty('--archive-desktop-row-height',desktopGeometry.height+'px');
  return changed;
}
function readMetrics() {
  var cs = getComputedStyle(document.documentElement);
  var sample = bodyEl.querySelector('.trow.fx');
  // Resolve the rendered CSS height, including text-relative minimums.
  var r;
  var changed = measureDesktopColumns(sample);
  // Share text-scaled date/score widths between the header and every row.
  // Keep the existing layout at ordinary sizes; enlarged text needs room too.
  if (sample) {
    [['.c-date', '--archive-date-width', 116, 12],
     ['.c-sc', '--archive-score-width', 86, 14]].forEach(function (spec) {
      var cell = sample.querySelector(spec[0]);
      if (!cell) return;
      var size = parseFloat(getComputedStyle(cell).fontSize);
      var width = Math.ceil(spec[2] * Math.max(1, size / spec[3])) + 'px';
      if (document.documentElement.style.getPropertyValue(spec[1]) !== width) {
        document.documentElement.style.setProperty(spec[1], width);
        changed = true;
      }
    });
  }
  // At enlarged phone text sizes, names wrap instead of disappearing behind
  // ellipses. Measure every displayed team spelling once per geometry so the
  // virtual list reserves the right height even for off-screen rows.
  var name = sample && sample.querySelector('.nm');
  var nameStyle = name && getComputedStyle(name);
  var enlarged = !!(nameStyle && window.innerWidth <= 700 &&
    (parseFloat(nameStyle.fontSize) > 18 ||
     parseFloat(nameStyle.letterSpacing) > .5 ||
     parseFloat(nameStyle.wordSpacing) > .5));
  document.documentElement.classList.toggle('archive-enlarged-names', enlarged);
  if (enlarged) {
    var ns = getComputedStyle(name);
    var cells = sample.querySelectorAll('.c-home, .c-away, .c-opp');
    var available = Infinity;
    Array.prototype.forEach.call(cells, function (cell) {
      var nm = cell.querySelector('.nm');
      if (nm) available = Math.min(available, nm.getBoundingClientRect().width);
    });
    if (available > 0 && isFinite(available)) {
      var key = [available, ns.fontFamily, ns.fontSize, ns.lineHeight,
        ns.letterSpacing, ns.wordSpacing].join('|');
      if (key !== enlargedNamesKey) {
        var probe = document.createElement('div');
        probe.setAttribute('aria-hidden', 'true');
        Object.assign(probe.style, {position:'absolute', visibility:'hidden',
          pointerEvents:'none', left:'0', top:'0', width:available+'px',
          fontFamily:ns.fontFamily, fontSize:ns.fontSize, fontWeight:'700',
          lineHeight:ns.lineHeight, letterSpacing:ns.letterSpacing,
          wordSpacing:ns.wordSpacing, overflowWrap:'anywhere', whiteSpace:'normal'});
        TEAMS.concat(ERA || []).forEach(function (text) {
          var line = document.createElement('div'); line.textContent = text;
          probe.appendChild(line);
        });
        document.body.appendChild(probe);
        enlargedNameHeights = Object.create(null);
        enlargedRowExtra = 3 * parseFloat(getComputedStyle(sample).fontSize);
        Array.prototype.forEach.call(probe.children, function (line) {
          enlargedNameHeights[line.textContent] = Math.ceil(line.getBoundingClientRect().height);
        });
        probe.remove();
        enlargedNamesKey = key;
        changed = true;
      }
    }
  } else { if(enlargedNameHeights) changed = true; enlargedNamesKey = ''; enlargedNameHeights = null; }
  r = enlarged ? parseFloat(cs.getPropertyValue('--row-h')) : desktopGeometry ? desktopGeometry.height : sample ? sample.getBoundingClientRect().height : parseFloat(cs.getPropertyValue('--row-h'));
  if (r > 0 && r !== ROW_H) { ROW_H = r; changed = true; }
  if (changed && view) indexRowHeights();
  return changed;
}
var view = [];
var open = {};                 // data-row index -> true. Survives re-filtering.

function flag(name) {
  return window.RUGBY_FLAGS ? window.RUGBY_FLAGS.svg(name) : "";
}

function applyGrid() {
  var t = COLS.map(function (c) { return c.w; }).join(" ");
  document.documentElement.style.setProperty("--table-cols", t);
  /* ON <html>, NOT ON <body>. readMetrics() reads --row-h off the document
     element, so a density class on body would change nothing it can see and
     the rows would keep their old height while the CSS drew a new one - which
     is precisely how a virtual list tears. */
  document.documentElement.classList.toggle("dense", DENSITY === "compact");
  readMetrics();
}

/* The sort indicator is a WORD as well as an arrow, and the heading is a real
   button: sorting was previously reachable only with a mouse. */
function drawHead() {
  head.className = "tablehead fx";
  var refocus = grabFocus();
  head.innerHTML = COLS.map(function (c) {
    var on = !c.nosort && c.key && S.sort === c.key;
    var label = c.head || esc(c.label);
    if (c.nosort || !c.key) {
      return '<div class="' + c.cls + '" role="columnheader">' + label + "</div>";
    }
    return '<div class="' + c.cls + (on ? " sorted" : "") + '"' +
      ' role="columnheader"' + (on ? ' aria-sort="' +
      (S.dir < 0 ? "descending" : "ascending") + '"' : '') + '>' +
      '<button type="button" class="sortbtn" data-key="' + c.key + '"' +
      ' title="' + esc(c.tip || ("Sort by " + c.label)) + '"' +
      ">" + label +
      (on ? ' <span class="arrow" aria-hidden="true">' +
            (S.dir < 0 ? "▼" : "▲") + "</span>" : "") +
      "</button></div>";
  }).join("");
  restoreFocus(refocus);
  syncHeadScroll();
}

/* Everything a match knows about itself, as one object, so the row builder and
   the expander cannot disagree about what exists. */
// Use the same qualification in the table, match details and CSV. A note
// belongs to this attendance value, including a blank for a shared crowd.
function crowdLabel(row) {
  var note = D.crowd_labels && D.crowd_labels[row[F.match_id]];
  return note && row[F.attendance] === note[0] ? note[1] : "";
}
// Keep the qualification when citations are offline, but drop it when
// either the location or the reviewed record is no longer the same.
function venueNote(row, review) {
  return [recordedVenueNote(row, review), reviewRules.hostNote(row)].filter(Boolean).join(" ");
}
function recordedVenueNote(row, review) {
  var note = D.venue_notes && D.venue_notes[row[F.match_id]];
  if (!note || (note[1] && (!review || review.title !== note[1]))) return "";
  var place = note[0];
  return place[0] === row[F.stadium] && place[1] === row[F.city] &&
         place[2] === row[F.country] ? note[2] : "";
}
function context(r) {
  var stad = r[F.stadium] !== null ? LK.stadium[r[F.stadium]] : null;
  var city = r[F.city] !== null ? LK.city[r[F.city]] : null;
  var venue = stad && city ? stad + ", " + city : (stad || city ||
              (r[F.country] !== null ? LK.country[r[F.country]] : null));
  return {
    venue: venue,
    stadium: stad, city: city,
    country: r[F.country] !== null ? LK.country[r[F.country]] : null,
    comp: r[F.competition] !== null ? LK.competition[r[F.competition]] : null,
    trophy: r[F.trophy] !== null ? LK.trophy[r[F.trophy]] : null,
    type: r[F.match_type] !== null ? LK.match_type[r[F.match_type]] : null,
    crowd: r[F.attendance]
  };
}
/* EVERY row can be expanded now. It used to depend on there being a venue, a
   competition, a crowd or a breakdown - so the rows with least recorded, which
   are exactly the rows a reader most wants explained, were the ones with no
   way to ask. The expander now always opens, and says plainly what is not
   recorded. */

/* --------------------------------------------------------- match status
   THREE INDEPENDENT FACTS, NEVER MERGED INTO ONE.
     Test status        the workbook's own Is Full International
     Ranking            whether the match moved a rating
     Neutral venue      whether the ground was neutral
   A single "classification" would have to invent a rule for combining them,
   and the whole reason this archive keeps them apart is that they genuinely
   disagree - a Lions Test is a Test that moves no rating. Words, not colour:
   every chip is readable with the colour removed. */
/* The same three facts as plain prose, for the cell's title and for anywhere
   the chips cannot be shown - the phone row, most obviously. */
function statusBasis(r) {
  var data = D.test_status_basis;
  var value = data && (data.exceptions[r[F.match_id]] || data.default);
  if (value === 'recorded') return 'Classification basis: an explicit Test-status entry in the archive. This does not claim fresh confirmation against a union record.';
  if (value === 'derived') return 'Classification basis: inferred from the sides’ national-team roles because no explicit Test-status entry is recorded.';
  if (value === 'unestablished') return 'Classification basis: not established because a side’s role is unclassified.';
  return 'Classification basis is not available in this release.';
}
// These are administrative results. An abandonment can involve actual play.
function unplayedAward(r) {
  var t = r[F.match_type];
  return t != null && /\(Awarded\/(Forfeit|Walkover)\)$/i.test(LK.match_type[t] || "");
}

function statusText(r) {
  if (unplayedAward(r)) {
    return "Awarded without play. " + (r[F.full_intl] ? "Classified as a Test in this archive. " : "") +
      (r[F.eligible] ? "Counts in the archive’s reconstructed rankings." : "No rating change.");
  }
  var fi = r[F.full_intl];
  return (fi === null ? "Test status not established"
                      : (fi ? "A full international (Test)"
                            : "Not a full international")) +
    " · " + (r[F.eligible] ? "this result moved both world ratings"
                           : "no rating moved") +
    (reviewRules.hostNote(r) ? " · " + reviewRules.hostNote(r) :
     medellinHostReview(r) ? " · Colombia hosted this game. The neutral designation is under review" :
     r[F.neutral] ? " · played at a neutral ground, so Home and Away are the "
                    + "fixture as listed" : "") + " " + statusBasis(r);
}

function medellinHostReview(r) {
  if (!r || r[F.match_id] !== 'VEN-COL-2024-09-29-001' || !r[F.neutral] ||
      r[F.date] !== '2024-09-29' || r[F.home_score] !== 5 || r[F.away_score] !== 50) return false;
  var c = context(r);
  return homeName(r) === 'Venezuela' && awayName(r) === 'Colombia' &&
    c.country === 'Colombia' && c.city === 'Medellin' && c.stadium === 'Estadio Cincuentenario';
}

function statusChips(r) {
  var out = unplayedAward(r)
    ? '<span class="st st-neutral award-chip" title="The result was awarded without play.">Awarded</span>' : "";
  var fi = r[F.full_intl];
  if (fi === null) {
    out += '<span class="st st-unk" title="The archive has not established Test status for ' +
           'this match. ' + esc(statusBasis(r)) + '">Test status not established</span>';
  } else if (fi) {
    out += '<span class="st st-test" title="Archive Test classification. ' + esc(statusBasis(r)) + '">Test</span>';
  } else {
    out += '<span class="st st-nontest" title="Archive classification: not a Test. ' +
           'This does not determine whether a union awarded caps. ' + esc(statusBasis(r)) + '">Not a Test</span>';
  }
  out += r[F.eligible]
    ? '<span class="st st-rank" title="Counts in the archive’s reconstructed rankings.">Rating counts</span>'
    : '<span class="st st-norank" title="' +
      (r[F.match_class] === 0
        ? "No rating moved. Both sides are countries, but this match is "
          + "excluded from the archive ranking calculation."
        : "No rating moved: the rankings only change when both sides are "
          + "countries.") + '">No rating change</span>';
  if (medellinHostReview(r)) {
    out += '<span class="st st-neutral" title="Colombia hosted this game. The neutral designation is under review.">Neutral?</span>';
  } else if (r[F.neutral]) {
    out += '<span class="st st-neutral" title="Played at a neutral ground, so ' +
           'the Home and Away columns are fixture ordering only">Neutral</span>';
  }
  return out;
}

/* "08 Aug 2026". Sorting is untouched - it runs on ORD, an integer built from
   the ISO string, so what the reader sees and what the sort uses are
   deliberately different things. */
function rowDate(iso) {
  return iso.slice(8, 10) + " " + MONTHS[+iso.slice(5, 7) - 1] + " " +
         iso.slice(0, 4);
}

function sideCell(cls, name, won, alignEnd) {
  var fg = '<span class="fg">' + flag(name) + "</span>";
  var nm = '<span class="nm' + (won ? " wnr" : "") + '" title="' + esc(name) +
           '">' + esc(name) +
           (won ? '<span class="vh"> (winner)</span>' : "") + "</span>";
  /* NO INLINE RANK BADGE. The brief asked for "a ranking column labelled Rank
     before match, rather than unexplained numbers beside names", and a bare
     "#7" against a team name is exactly the unexplained number it named. It
     was also backwards: the badge showed by DEFAULT and switching the column
     ON removed it. Ranks now live in one place, under a heading that says
     what they are. */
  return '<div role="cell" class="' + cls + '">' +
         (alignEnd ? nm + fg : fg + nm) + "</div>";
}

var reviewRules = window.RUGBY_MATCH_REVIEWS.bind(D, F, homeName, awayName);
var matchReview = reviewRules.match;
var reviewByMatch = reviewRules.byId;
var franceTourLinks = reviewRules.tourLinks;

function reviewHTML(r) {
  var reviewId = franceTourLinks[r[F.match_id]];
  if (reviewId) {
    var linked = ROWS[rowForExcel(reviewId)];
    if (!linked || !matchReview(linked)) return "";
    return '<section class="dgroup wide tour-context"><h4>Related tour record</h4>' +
      '<p class="dnote">The archive also lists this result under the Lions in 1993. That entry is under review.</p>' +
      '<ul class="dnotes"><li><a href="index.html#match=' + encodeURIComponent(reviewId) +
      '">See the disputed Lions entry</a></li></ul></section>';
  }
  var item = matchReview(r);
  if (!item) return "";
  if (item.comparison) {
    return '<section class="dgroup wide match-review"><h4>' + esc(item.title) + '</h4>' +
      '<p class="dnote">' + esc(item.note) + '</p><ul class="dnotes"><li><a href="index.html#match=' +
      encodeURIComponent(item.comparison) + '">Compare with France on ' + esc(item.dateLabel) + '</a></li>' +
      '<li><a href="https://www.lionsrugby.com/en/history/historic-results/historic-results-1993" target="_blank" rel="noopener noreferrer">Lions results for 1993</a></li>' +
      '<li><a href="https://ferugby.es/wp-content/uploads/2020/03/Bolet%C3%ADn-0-02-10-1994.pdf#page=15" target="_blank" rel="noopener noreferrer">Spanish federation bulletin, France tour (PDF, page 15)</a></li></ul>' +
      '<p class="dnote">Rothmans Rugby Union Yearbook 1994–95, pages 21 and 76, and 1995–96, pages 70–73.</p></section>';
  }
  // The evidence section already compares these sources and links to each report.
  if (item.evidenceOnly) {
    return '<section class="dgroup wide match-review"><h4>' + esc(item.title) + '</h4>' +
      '<p class="dnote">' + esc(item.note) + '</p>' +
      (item.comparisonLink ? '<a href="' + esc(item.comparisonLink[0]) + '" target="_blank" rel="noopener noreferrer">' +
        esc(item.comparisonLink[1]) + '</a>' : '') + '</section>';
  }
  var key = item.source ? encodeURIComponent(item.source) : "";
  var related = item.related ? '<li><a href="index.html#match=' + encodeURIComponent(item.related) +
    '">Compare with ' + esc(reviewByMatch[item.related].current[0]) + '</a></li>' : '';
  if (item.paired) {
    related = '<li><a href="index.html#match=' + encodeURIComponent(item.paired) +
      '">Compare with ' + esc(item.peerLabel) + '</a></li>';
  }
  var report = item.report ? '<li><a href="' + esc(item.report) +
    '" target="_blank" rel="noopener noreferrer">Washington Post match report</a></li>' : '';
  if (item.extraSources) {
    report = item.extraSources.map(function (link) {
      return '<li><a href="' + esc(link[1]) + '" target="_blank" rel="noopener noreferrer">' + esc(link[0]) + '</a></li>';
    }).join('');
  }
  return '<section class="dgroup wide match-review"><h4>' + esc(item.title) + '</h4>' +
    '<p class="dnote">' + esc(item.note) + '</p><ul class="dnotes">' + related +
    (item.pressOnly ? '' : '<li><a href="https://www.world.rugby/beta/en/match/' + key + '" target="_blank" rel="noopener noreferrer">World Rugby match page</a></li>' +
    '<li><a href="https://api.wr-rims-prod.pulselive.com/rugby/v3/match/' + key + '" target="_blank" rel="noopener noreferrer">' +
    (item.paired ? 'World Rugby, Fiji v Tonga in Apia' : item.extraSources ? 'World Rugby date and score' : item.related ? 'World Rugby score and teams' : 'World Rugby score and venue data') + '</a></li>') + report + '</ul></section>';
}


function rowHTML(i, k) {
  var r = ROWS[i];
  var hs = r[F.home_score], as = r[F.away_score];
  var hn = homeName(r), an = awayName(r);
  var hw = hs > as, aw = as > hs;
  var isOpen = !!open[i];
  var c = context(r);
  var review = matchReview(r);
  var cells = '<div role="cell" class="c-date"><time datetime="' + r[F.date] + '">' +
              rowDate(r[F.date]) + "</time>" + window.RUGBY_SAFE.dateMarker(reviewRules.uncertainDate(r)) +
              (unplayedAward(r) ? '<strong class="award-date"> · Awarded</strong>' : '') +
              (review ? '<strong class="review-flag" aria-hidden="true" title="' + esc(review.title) + '">!</strong>' : '') + "</div>";

  if (teamView()) {
    var mine = r[F.home] === S.teamI;
    var myScore = mine ? hs : as, theirScore = mine ? as : hs;
    var oppName = opponentName(r);
    var res = myScore > theirScore ? "Won" : (myScore < theirScore ? "Lost" : "Drew");
    var loc = {home: "Home", away: "Away", neutral: "Neutral"}[reviewRules.venueSide(r, S.teamI)];
    cells += '<div role="cell" class="c-opp"><span class="fg">' + flag(oppName) +
             '</span><span class="nm" title="' + esc(oppName) + '">' +
             esc(oppName) + "</span></div>" +
      '<div role="cell" class="c-res r-' + res.toLowerCase() + '">' + res + "</div>" +
      /* The selected team's score comes FIRST - that is the perspective the
         header names - but the bold still marks the WINNER, the same as the
         fixture view. Bolding "my score" would mean two different things in
         two views, and the reader would have to know which they were in. */
      '<div role="cell" class="c-sc"><span class="' + (myScore > theirScore ? "wnr" : "") +
        '">' + myScore + '</span><span class="dash"> – </span><span class="' +
        (theirScore > myScore ? "wnr" : "") + '">' + theirScore +
        "</span></div>" +
      '<div role="cell" class="c-loc">' + loc + "</div>";
  } else {
    cells += sideCell("c-home", hn, hw, true) +
      '<div role="cell" class="c-sc">' +
        '<span class="' + (hw ? "wnr" : "") + '">' + hs + "</span>" +
        '<span class="dash"> – </span>' +
        '<span class="' + (aw ? "wnr" : "") + '">' + as + "</span></div>" +
      sideCell("c-away", an, aw, false);
  }

  cells += '<div role="cell" class="c-status" title="' + esc(statusText(r)) + '">' +
    statusChips(r) + "</div>" +
    '<div role="cell" class="c-exp">' +
      '<button type="button" class="expbtn" data-exp="' + i + '"' +
      ' id="exp-' + esc(r[F.match_id]) + '"' +
      ' aria-expanded="' + isOpen + '" aria-controls="det-' + i + '"' +
      ' aria-label="' + (isOpen ? 'Hide' : 'Show') + ' match details for ' + esc(hn) + " versus " +
      esc(an) + " on " + rowDate(r[F.date]) +
      (unplayedAward(r) ? ". Awarded without play" : "") +
      (review ? '. ' + esc(review.title) : '') +
      (isOpen && history.state?.chartVisit === r[F.match_id] ? '. Return to charts' :
       isOpen && history.state?.statsVisit === r[F.match_id] ? '. Return to stats' : '') + '">' +
      '<span aria-hidden="true">' + (isOpen ? "−" : "+") + "</span></button></div>";

  if (OPT.rank) {
    /* In team view the two ranks are shown in the SAME ORDER as the score -
       the selected team first. Leaving them as home-v-away would have the two
       columns disagree about which number belongs to whom. */
    var hr = r[F.home_rank_before], ar = r[F.away_rank_before];
    if (teamView() && r[F.home] !== S.teamI) { var t2 = hr; hr = ar; ar = t2; }
    cells += '<div role="cell" class="c-rank">' +
      (hr === null && ar === null
        ? '<span class="na" title="Neither side had a rating yet">no rating ' +
          "yet</span>"
        : (hr === null ? '<span class="na" title="No rating yet">n/a</span>' : hr) +
          " v " +
          (ar === null ? '<span class="na" title="No rating yet">n/a</span>' : ar)) +
      "</div>";
  }
  if (OPT.comp) {
    cells += '<div role="cell" class="c-comp" title="' + esc(c.comp || "") + '">' +
      (c.comp ? esc(c.comp) : '<span class="nr">not recorded</span>') + "</div>";
  }
  if (OPT.venue) {
    var venueWarning = venueNote(r, review);
    var venueText = (c.venue || "Venue not recorded") + (venueWarning ? " · " + venueWarning : "");
    cells += '<div role="cell" class="c-venue" title="' + esc(venueText) + '"' +
      (venueWarning ? ' aria-label="' + esc(venueText) + '"' : '') + '>' +
      (c.venue ? esc(c.venue) : '<span class="nr">not recorded</span>') + "</div>";
  }
  if (OPT.crowd) {
    /* The same two kinds of absence the expander is built around. An awarded
       or walked-over match HAS no crowd; every other blank is simply not
       established. One dash for both threw that distinction away in the one
       place a reader scans it in bulk. */
    var awarded = /awarded|walkover|abandon/i.test(c.type || "");
    var crowdNote = crowdLabel(r);
    var description = crowdNote || (c.crowd != null ? fmtNum(c.crowd) + " recorded"
      : (awarded ? "Not applicable - this match was awarded or never played"
                 : "Attendance has never been established for this match"));
    cells += '<div role="cell" class="c-crowd" title="' + esc(description) + '"' +
      (crowdNote ? ' aria-label="' + esc(crowdNote) + '"' : '') + '>' + (c.crowd != null ? fmtNum(c.crowd)
        : (awarded ? '<span class="na">n/a</span>'
                   : '<span class="nr">–</span>')) + "</div>";
  }
  cells += '<div role="cell" class="c-filler"></div>';

  return '<div' + (enlargedNameHeights || desktopGeometry ? ' style="height:' + rowHeight(i) + 'px"' : '') + ' class="trow fx' + (isOpen ? " open" : "") + '" data-i="' + i +
    '" role="row">' + cells + "</div>" + (isOpen ? drawerHTML(i) : "");
}

/* ------------------------------------------------------------- the drawer */
var SC = D.scoring || null;
var BREAK = D.breakdowns || {};
var BO = (SC && SC.breakdown_order) || [];
var HALF = BO.length ? BO.length / 2 : 6;
var BD_HEAD = ["Tries", "Conv", "Pen", "Drop", "Mark", "Pen try"];

/* NULL BEFORE THE FIRST TABLE. This used to fall back to SC.rows[0], whose
   from_year is 1885 - so a match in 1871 was scored under an 1885 table, its
   own recorded score was declared not to add up, and a sentence underneath
   asserted "the points values in force in 1871". Three inventions in one
   block. 39 matches carry a breakdown before 1885. */
function valuesFor(year) {
  if (!SC.rows.length || year < SC.rows[0][0]) return null;
  var v = SC.rows[0].slice(1), i;
  for (i = 0; i < SC.rows.length; i++) if (year >= SC.rows[i][0]) v = SC.rows[i].slice(1);
  return v;
}
var pointsFrom = window.RUGBY_POINTS;

/* ------------------------------------------------------------ the expander
   FOUR LABELLED GROUPS, in the order a reader asks for them:
     Match context     where, when, in what
     Rankings at kickoff   what the archive reconstructs, said to be a
                           reconstruction
     Scoring breakdown     what was actually recorded
     Record notes          the honesty group - what is estimated, what is
                           missing, why a classification came out as it did

   TWO KINDS OF ABSENCE, AND THEY ARE NOT THE SAME.
     "not recorded"    the archive has never established this. It may exist.
     "not applicable"  there is nothing to record. An awarded match has no
                       crowd; a match with no breakdown cannot be restated.
   Printing one blank for both was the ambiguity the reader named, and a blank
   that means two different things is worse than either. Nothing is invented:
   where the archive is silent, this says so in words. */
function NR() { return '<span class="nr">not recorded</span>'; }
function NA(why) {
  return '<span class="na" title="' + esc(why || "") + '">not applicable</span>';
}

/* Match-specific readings from the 1882 and 1883 record notes. Fall back
   to the open question if the result or any recorded event count changes. */
var earlyScoreReadings = {
  "WAL-NOEN-1882-01-14-001": ["0,1,1,0,0,0,0,0,1,1,0,0,0,0", "Goals only", "North of England won by one goal to a try. Wales’s try did not count as a goal. Marshall (1892, pp. 172 and 252) does not say how the goal was kicked. The recorded conversion is unconfirmed."],
  "ENG-SCO-1882-03-04-001": ["0,1,0,0,0,0,0,0,2,0,0,0,0,0", "Result marker", "Neither team scored a goal. Scotland won on two unconverted tries. The 1 marks the winner."],
  "SCO-IRE-1882-02-18-001": ["1,0,2,0,0,0,0,0,0,0,0,0,0,0", "Result marker", "Neither team scored a goal. Scotland won on two unconverted tries. The 1 marks the winner."],
  "SCO-ENG-1883-03-03-001": ["0,1,1,0,0,0,0,0,2,0,0,0,0,0", "Result marker", "Neither team scored a goal. England won by two tries to one. The 1 marks the winner."],
  "IRE-ENG-1882-02-06-001": ["0,0,2,0,0,0,0,0,2,0,0,0,0,0", "Goals", "Each team scored two unconverted tries. The 0–0 records the goals, and the tries were level too."],
  "IRE-WAL-1882-01-28-001": ["0,2,1,0,0,0,0,0,4,2,0,0,0,0", "Goals", "Wales converted two of four tries. Ireland’s one try was unconverted. The score gives the goals."],
  "WAL-ENG-1882-12-16-001": ["0,2,0,0,0,0,0,0,4,2,0,0,0,0", "Goals", "England converted two of four tries. The score gives the goals."],
  "SCO-WAL-1883-01-08-001": ["3,1,3,3,0,0,0,0,1,1,0,0,0,0", "Goals", "Scotland converted three tries and Wales converted one. The score gives the goals."],
  "ENG-IRE-1883-02-05-001": ["1,0,4,1,0,0,0,0,1,0,0,0,0,0", "Goals", "England converted one of four tries and Ireland’s try was unconverted. The score gives the goals."],
  "IRE-SCO-1883-02-17-001": ["0,1,0,0,0,0,0,0,2,1,0,0,0,0", "Goals", "Scotland scored two tries and converted one. The score gives the goals."]
};
function earlyScoreFields(row, counts) {
  if (!SC || row[F.date] >= (SC.comparison_from || '1891-01-01')) return '';
  var reading = earlyScoreReadings[row[F.match_id]];
  var signature = [row[F.home_score], row[F.away_score]].concat(counts || []).join(',');
  return reading && reading[0] === signature ? reading.slice(1) :
    ['Scoring unit under review', 'The recorded score is preserved as supplied. Early records can show goals, points or a marker for the winning side.'];
}
function earlyScoreNote(row, counts) {
  var fields = earlyScoreFields(row, counts);
  if (!fields) return '';
  return '<p class="dnote early-score-note"><strong>' + esc(fields[0]) +
    '.</strong> ' + esc(fields[1]) + '</p>';
}

function scoringBlock(r, i) {
  if (unplayedAward(r)) {
    return '<section class="dgroup"><h4>Scoring breakdown</h4>' +
      '<p class="none">The score was awarded without play. There are no scoring events to convert.</p></section>';
  }
  var b = BREAK[i], earlyNote = earlyScoreNote(r, b);
  if (!b || !SC) {
    return '<section class="dgroup"><h4>Scoring breakdown</h4>' + earlyNote +
      '<p class="none">No try-and-kick breakdown is recorded for this match, ' +
      'so its score cannot be restated in another era\'s points. ' +
      fmtNum(Object.keys(BREAK).length) + ' of the ' + fmtNum(D.rows.length) +
      ' matches carry one.</p></section>';
  }
  var y = +r[F.date].slice(0, 4);
  var eraYear = (SC.original_era_years || {})[r[F.match_id]] || y;
  var era = valuesFor(eraYear), latest = SC.rows[SC.rows.length - 1];
  var checkable = era !== null && r[F.date] >= (SC.comparison_from || '1891-01-01');
  var sides = [
    { name: homeName(r), counts: b.slice(0, HALF), got: r[F.home_score] },
    { name: awayName(r), counts: b.slice(HALF), got: r[F.away_score] }
  ];
  var head = "<tr><th>Side</th>" + BD_HEAD.slice(0, HALF).map(function (h) {
    return "<th>" + h + "</th>";
  }).join("") + (earlyNote ? "<th>Score</th>" : "<th>Total</th>") +
    (checkable ? "<th>Adds up?</th>" : "") + "</tr>";
  /* A GOAL FROM A MARK IS THE ONE FIGURE THAT MAY BE ABSENT rather than nil on
     an otherwise complete breakdown, and printing "·" for it said "none were
     scored" on 1,483 matches where the truth is that nobody wrote it down -
     547 of them before 1978, while a mark was still a legal way to score. The
     pipeline now ships which sides actually have one, and this prints an
     em dash where it does not. The total is unaffected: an unrecorded mark
     cannot be added to anything either way. */
  var MARKS = (SC && SC.marks_recorded) || {};
  var markSeen = MARKS[String(i)] || [0, 0];
  var markCol = BO.indexOf("home_marks");
  var body = sides.map(function (s2, si) {
    var cells = "<tr><td>" + esc(s2.name) + "</td>" +
      s2.counts.map(function (n, ci) {
        if (ci === markCol && !markSeen[si]) {
          return '<td><span class="na" title="No goal-from-a-mark figure is ' +
            'recorded for this side. It is not counted in the total.">' +
            "&mdash;</span></td>";
        }
        return "<td>" + (n || "·") + "</td>";
      }).join("") +
      '<td class="tot">' + s2.got + "</td>";
    if (checkable) {
      var calc = pointsFrom(s2.counts, era);
      var ok = calc === s2.got;
      cells += '<td class="' + (ok ? "ok" : "bad") + '">' +
        (ok ? "✓" : "≠ " + calc) + "</td>";
    }
    return cells + "</tr>";
  }).join("");
  var rest = checkable
    ? '<tr class="restate"><td>restated under ' + latest[0] + " rules</td>" +
      '<td colspan="' + HALF + '"></td><td class="tot">' +
      pointsFrom(sides[0].counts, latest.slice(1), r[F.match_id], 0) + " – " +
      pointsFrom(sides[1].counts, latest.slice(1), r[F.match_id], 1) + "</td><td></td></tr>"
    : "";
  var note = checkable
    ? 'Counted using the ' + eraYear + ' scoring values' +
      (eraYear !== y ? ' applicable to this match' : '') + '. A "·" is a zero, not a gap.'
    : (SC.comparison_note || 'Early scoring conventions remain under review; this record is not checked or restated.') +
      ' A "·" is a zero, not a gap.';
  return '<section class="dgroup wide"><h4>Scoring breakdown</h4>' + earlyNote +
    '<div class="dscroll"><table>' + head + body + rest + "</table></div>" +
    '<p class="dnote">' + note + "</p></section>";
}

var evidenceLoading = false, evidenceError = false;
var retriedEvidenceId = null;
function loadMatchEvidence(retry) {
  if (window.RUGBY_MATCH_EVIDENCE || evidenceLoading || (evidenceError && !retry)) return;
  evidenceLoading = true; evidenceError = false;
  function showEvidence() {
    if (!evidenceError && !evidenceLoading) return;
    evidenceLoading = false;
    evidenceError = false;
    paint();
    document.dispatchEvent(new Event('rugby-evidence-change'));
  }
  function lateEvidence() {
    if (window.RUGBY_MATCH_EVIDENCE) showEvidence();
  }
  var source = document.getElementById('match-evidence-data').dataset.src;
  window.RUGBY_LOAD(source, lateEvidence).then(showEvidence).catch(function () {
    if (window.RUGBY_MATCH_EVIDENCE) { showEvidence(); return; }
    evidenceLoading = false; evidenceError = true;
    paint();
    document.dispatchEvent(new Event('rugby-evidence-change'));
  });
}
document.addEventListener('click', function (event) {
  var retry = event.target.closest && event.target.closest('[data-evidence-retry]');
  if (retry) {
    retriedEvidenceId = retry.getAttribute('data-evidence-retry');
    loadMatchEvidence(true); paint();
    document.dispatchEvent(new Event('rugby-evidence-change'));
  }
});
function drawerHTML(i) {
  loadMatchEvidence(false);
  var r = ROWS[i], c = context(r);
  var evidence = (window.RUGBY_MATCH_EVIDENCE || {})[r[F.match_id]];
  // The source list loads separately. Keep the local schedule and the
  // attendance explanation available even if that request is slow or fails.
  var start = D.scheduled_kickoffs && D.scheduled_kickoffs[r[F.match_id]];
  var kickoff = start ? start[0] : evidence && evidence.kickoff_local;
  var timeNote = start ? start[1] : evidence && evidence.kickoff_qualifier;
  var attendance = crowdLabel(r) || (evidence && evidence.attendance_text);
  // Historical disputes already have their own review panel in this view.
  var venueWarning = D.venue_notes ? venueNote(r, null) : (evidence && evidence.venue_qualifier);
  var hn = homeName(r), an = awayName(r);
  var hr = r[F.home_rank_before], ar = r[F.away_rank_before];
  var hR = r[F.home_rating_before], aR = r[F.away_rating_before];
  var awarded = /awarded|walkover|abandon/i.test(c.type || "");

  function dd(label, val) {
    return "<dt>" + label + "</dt><dd>" + (val === null || val === undefined ||
      val === "" ? NR() : val) + "</dd>";
  }

  /* ---- 1. match context ---- */
  var unplayed = unplayedAward(r);
  var ctx = "<dl>" +
    (unplayed ? dd("Result", "<strong>Awarded without play</strong>") : "") +
    dd("Competition or tour", c.comp ? esc(c.comp) : null) +
    (c.trophy ? "<dt>Trophy</dt><dd>" + esc(c.trophy) + "</dd>" : "") +
    dd(unplayed ? "Listed stadium" : "Stadium", (c.stadium ? esc(c.stadium) : NR()) +
      (venueWarning ? " · " + esc(venueWarning) : "")) +
    dd(unplayed ? "Listed city" : "City", c.city ? esc(c.city) : null) +
    dd(unplayed ? "Listed country" : "Country", c.country ? esc(c.country) : null) +
    /* 167 dates are typed as text in the workbook and could mean two days.
       Naming a weekday on those asserts something the data cannot support. */
    dd("Weekday", reviewRules.uncertainDate(r)
        ? '<span class="na">the date is uncertain, so no weekday is shown</span>'
        : DAYS[DOW[i]]) +
    (kickoff ? dd("Scheduled kick-off", esc(kickoff) + " (local)" +
      (timeNote ? " · " + esc(timeNote) : "")) : "") +
    dd("Attendance", unplayed ? "Not applicable (no match played)"
        : attendance ? esc(attendance)
        : c.crowd != null ? fmtNum(c.crowd)
        : awarded ? NA("An awarded or walkover match was never played") : null) +
    dd("Match type", c.type ? esc(c.type) : null) +
    "</dl>";

  /* ---- 2. rankings at kickoff ---- */
  var rank;
  if (hr === null && ar === null) {
    rank = '<p class="none">Neither side had a rating yet on this date.</p>';
  } else {
    rank = "<dl>" +
      "<dt>" + esc(hn) + "</dt><dd>" +
        (hr === null ? '<span class="na">no rating yet</span>'
          : "#" + hr + (hR === null ? "" :
            ' <span class="rt">' + hR.toFixed(2) + "</span>")) + "</dd>" +
      "<dt>" + esc(an) + "</dt><dd>" +
        (ar === null ? '<span class="na">no rating yet</span>'
          : "#" + ar + (aR === null ? "" :
            ' <span class="rt">' + aR.toFixed(2) + "</span>")) + "</dd>" +
      "</dl>";
  }
  rank += '<p class="dnote">Reconstructed by this archive by replaying every ' +
    "match from 1871 under World Rugby's points exchange. These are not " +
    "World Rugby's published tables, which begin in 2003.</p>";
  rank += '<p class="dnote">These pre-match ranks include idle sides and use archive match order. ' +
    'The Rankings Time Machine shows a selected date or step, hides idle sides by default and renumbers the remaining positions. ' +
    'Those views can therefore show different ranks without a change in rating.</p>';

  /* ---- 2b. World Rugby's own published ranking ----
     A SECOND SOURCE, SHOWN ALONGSIDE. Not a check on the block above and not
     a correction of it. The two count different populations - this archive
     ranks 177 sides, World Rugby ranks 114 - and World Rugby seeded its
     ratings in October 2003 while these are replayed from 1871. Same scale,
     different origin. Sampled over 28 dates they agree on which side was
     higher 93% of the time and on the actual rank number 26% of the time;
     both numbers are expected, and neither says one table is wrong.
     THREE KINDS OF ABSENCE HERE, AND THEY ARE DIFFERENT:
       before 6 Oct 2003   no published table existed at all
       side not ranked     World Rugby's table does not include that side
       one side only       show the one it has, name the one it does not */
  var WR_FIRST = "2003-10-06";
  var whr = r[F.home_wr_rank], wha = r[F.away_wr_rank];
  var whR = r[F.home_wr_rating], waR = r[F.away_wr_rating];
  var wr;
  if (r[F.date] < WR_FIRST) {
    wr = '<p class="none">World Rugby published no ranking before ' +
      "6 October 2003, so there is nothing to show for this match. The " +
      "reconstructed figures are this archive's own calculations.</p>";
  } else if (!r[F.wr_available]) {
    wr = '<p class="none">Official rankings unavailable for this date.</p>';
  } else if (whr === null && wha === null) {
    wr = '<p class="none">World Rugby ranked neither side on this date.</p>';
  } else {
    function wrLine(name, pos, pts) {
      return "<dt>" + esc(name) + "</dt><dd>" +
        (pos === null
          ? '<span class="na" title="World Rugby\'s table does not include ' +
            'this side">not ranked by World Rugby</span>'
          : "#" + pos + (pts === null ? "" :
            ' <span class="rt">' + pts.toFixed(2) + "</span>")) + "</dd>";
    }
    wr = "<dl>" + wrLine(hn, whr, whR) + wrLine(an, wha, waR) + "</dl>";
  }
  /* The explanatory note belongs under numbers. On a pre-2003 match there are
     none, and "the table as it stood on the day" would then be describing a
     table that did not exist. */
  if (r[F.date] >= WR_FIRST && r[F.wr_available]) {
    wr += '<p class="dnote">World Rugby\'s published table as it stood on the ' +
      "day of the match. A separate measurement from the archive reconstruction, not " +
      "a correction of it: World Rugby ranks fewer sides and started its " +
      "ratings in 2003, so the two use different numbers for the same team.</p>";
  }

  /* ---- 4. record notes ---- */
  var notes = [];
  if (r[F.date_guessed]) {
    notes.push("The recorded date is ambiguous and could mean two " +
      "different days. It is read here as written, and no weekday is stated.");
  }
  notes.push("Test status: " + (r[F.full_intl] === null
    ? "not established in the archive."
    : (r[F.full_intl] ? "a full international." : "not a full international.")));
  notes.push(statusBasis(r));
  notes.push("Sides: " + MCLASS_LONG[r[F.match_class]] + ".");
  /* TWO ROWS ARE EXCLUDED FOR A REASON THIS SENTENCE DID NOT COVER, and it
     printed "the rankings only change when both sides are countries" directly
     under "Sides: both sides are countries" - a flat self-contradiction on
     France v South Africa 1907 and Ireland v Scotland 1885, which the master
     workbook excludes by name in its own ranking column. */
  notes.push("Rankings: " + (r[F.eligible]
    ? (unplayed ? "this award counts in the archive’s reconstructed rankings." : "this result moved both ratings.")
    : (r[F.match_class] === 0
        ? "no rating moved, even though both sides are countries - this match "
          + "is excluded from the archive ranking calculation."
        : "no rating moved. A match changes the rankings only when both sides "
          + "are countries.")));
  if (medellinHostReview(r)) {
    notes.push("The current reconstruction gives neither team home advantage, although Colombia hosted the game.");
  } else if (r[F.neutral]) {
    notes.push("Played at a neutral ground, so Home and Away here are the " +
      "fixture as listed and carry no home advantage.");
  }
  notes.push("Match ID: " + r[F.match_id] + ".");
  var noteHTML = "<ul class=\"dnotes\">" + notes.map(function (t) {
    return "<li>" + t + "</li>";
  }).join("") + "</ul>";

  var evidenceHTML = window.RUGBY_MATCH_EVIDENCE ? "" : '<section class="dgroup wide match-evidence"><h4>Sources and additional details</h4><p role="status">' + (evidenceError ? 'Additional details could not load. ' : 'Loading sources and additional details…') + '</p>' + (evidenceError ? '<button type="button" class="linkbtn" data-evidence-retry="' + esc(r[F.match_id]) + '">Retry additional details</button>' : '') + '</section>';
  // Keep a focus destination when a successful retry finds no extra notes.
  if (window.RUGBY_MATCH_EVIDENCE && !evidence && retriedEvidenceId === r[F.match_id]) {
    evidenceHTML = '<section class="dgroup wide match-evidence"><h4>No additional notes for this match</h4></section>';
  }
  if (evidence) {
    var sourceLinks = (evidence.sources || []).filter(function (source) {
      return /^https?:\/\//i.test(source.url);
    }).map(function (source) {
      var notice = window.RUGBY_SAFE.sourceNotice(source.url);
      if (notice) return '<li>' + esc(window.RUGBY_SAFE.sourceLabel(source)) + '. ' + esc(notice) + '</li>';
      return '<li><a href="' + esc(source.url) + '" target="_blank" rel="noopener noreferrer">' + esc(window.RUGBY_SAFE.sourceLabel(source)) + '</a></li>';
    }).join("");
    evidenceHTML = '<section class="dgroup wide match-evidence"><h4>Sources and uncertainty</h4><ul class="dnotes">' +
      (evidence.notes || []).map(function (note) { return '<li>' + esc(note) + '</li>'; }).join("") +
      '</ul><ul class="dnotes">' + sourceLinks + '</ul></section>';
  }

  var link = location.pathname + linkHashFor(i);
  return '<div class="drawer" id="det-' + i + '" role="region"' +
    ' aria-label="Match details">' + reviewHTML(r) +
    '<section class="dgroup"><h4>Match context</h4>' + ctx + "</section>" +
    '<section class="dgroup"><h4>' +
      (unplayed ? "Archive ranking before the award" : "This archive&rsquo;s ranking at kickoff") + "</h4>" +
      rank + "</section>" +
    '<section class="dgroup"><h4>World Rugby&rsquo;s published ranking</h4>' +
      wr + "</section>" +
    scoringBlock(r, i) + evidenceHTML +
    window.RUGBY_REFERENCE_SECTION(r[F.match_id]) +
    '<section class="dgroup wide"><h4>Record notes</h4>' + noteHTML +
      matchCopyControl(link) +
      '<p class="dnote"><a class="report-link" href="report.html?match=' +
      encodeURIComponent(r[F.match_id] || '') + '">Report an error in this match</a></p>' +
    "</section></div>";
}

/* ------------------------------------------- virtual list, variable height
   The expander used to be a FIXED 132px, which is why its contents had to be
   trimmed to fit rather than the other way round. Four labelled groups cannot
   live inside a fixed box, so heights are now MEASURED.

   How it stays honest: every open row has an assumed height (ESTIMATE until
   it has been seen). After each paint the real heights are read back, and if
   any differ the spacer and offsets are recomputed and the row is repainted.
   Crucially, when a correction lands ABOVE the current scroll position the
   scrollTop is adjusted by the same delta - otherwise measuring would yank
   the page under the reader's eyes, which is exactly the thing the brief
   asked to preserve. Convergence is guaranteed: a height is written once per
   open row and never oscillates, and the loop is capped anyway. */
/* THE ESTIMATE LEARNS. A fixed 260px guess against real drawers of 430-490px
   meant that with many rows open the arithmetic put the painted block off
   screen entirely - "Expand all" produced a blank table at most scroll
   positions. Every measurement now feeds a running mean that becomes the
   estimate for every drawer not yet seen, so after the first painted row the
   model is within a few percent instead of out by 45%. */
var DRAWER_EST = 300;
var estSum = 0, estN = 0;
var drawerH = {};              // data-row index -> measured px
function noteHeight(h) {
  estSum += h; estN++;
  DRAWER_EST = Math.round(estSum / estN);
}
function hOf(i) { return open[i] ? (drawerH[i] || DRAWER_EST) : 0; }

var openAt = [];               // sorted view positions that are open
function rowHeight(i) {
  if (desktopGeometry) {
    var record=ROWS[i],names=teamView()?[opponentName(record)]:[homeName(record),awayName(record)];
    return Math.max.apply(Math,[ROW_H].concat(names.map(function(n){return desktopGeometry.nameHeights[n]||0;})));
  }
  if (!enlargedNameHeights) return ROW_H;
  var r = ROWS[i];
  return Math.max(ROW_H, Math.ceil(enlargedRowExtra + ((enlargedNameHeights[homeName(r)] || 0) + (enlargedNameHeights[awayName(r)] || 0))));
}
function indexRowHeights() {
  rowOffsets = [0];
  for (var k = 0; k < view.length; k++) rowOffsets.push(rowOffsets[k] + rowHeight(view[k]));
}
function reindexOpen() {
  indexRowHeights();
  openAt = [];
  for (var k = 0; k < view.length; k++) if (open[view[k]]) openAt.push(k);
}
function openBefore(k) {
  var n = 0;
  for (var j = 0; j < openAt.length && openAt[j] < k; j++) n += hOf(view[openAt[j]]);
  return n;
}
function yOf(k) { return (rowOffsets[k] || 0) + openBefore(k); }
function totalH() {
  var extra = 0;
  for (var j = 0; j < openAt.length; j++) extra += hOf(view[openAt[j]]);
  return (rowOffsets[view.length] || 0) + extra;
}
function firstAt(y) {
  var lo = 0, hi = view.length;
  while (lo < hi) {
    var mid = (lo + hi) >> 1;
    if (yOf(mid) < y) lo = mid + 1; else hi = mid;
  }
  return Math.max(0, lo - 1);
}

var measuring = false;
/* One measuring pass. Returns true if anything moved, so the caller can settle
   in a bounded loop rather than converging one step per repaint - which is
   what left the paint window stale when many rows were open at once. */
function measurePass() {
  var nodes = bodyEl.querySelectorAll(".drawer");
  var changed = 0, above = 0, top = wrap.scrollTop;
  var wrapTop = wrap.getBoundingClientRect().top;
  for (var n = 0; n < nodes.length; n++) {
    var el = nodes[n];
    var i = +el.id.slice(4);
    var h = el.offsetHeight;
    if (!h) continue;
    if (drawerH[i] !== h) {
      var delta = h - (drawerH[i] || DRAWER_EST);
      drawerH[i] = h;
      noteHeight(h);
      changed++;
      /* A correction ABOVE the viewport would slide everything the reader is
         looking at; move the scroll by the same amount so nothing appears to
         jump. Corrections below the viewport are invisible and need nothing. */
      if (el.getBoundingClientRect().bottom < wrapTop) above += delta;
    }
  }
  if (!changed) return false;
  spacer.style.height = totalH() + "px";
  if (above) wrap.scrollTop = top + above;
  return true;
}

function measureOpen() {
  if (measuring) return false;
  measuring = true;
  var moved = false;
  /* Bounded: each pass writes a height that is never written again, so this
     terminates on its own; the cap is only a guard against a pathological
     layout that reports a different height every read. */
  for (var pass = 0; pass < 4; pass++) {
    if (!measurePass()) break;
    moved = true;
    paintOnce();
  }
  measuring = false;
  return moved;
}

// The viewport can move thousands of matches while focus stays on a control.
// Keep that match and its Tab neighbours at their real positions. Never render
// the intervening gap or duplicate a row already inside the painted range.
function focusedMatchPosition() {
  var el = document.activeElement;
  if (!el || !bodyEl.contains(el)) return -1;
  var detail = el.closest(".drawer");
  var row = el.closest(".trow[data-i]");
  var index = detail ? +detail.id.slice(4) : row ? +row.dataset.i : -1;
  return index < 0 ? -1 : view.indexOf(index);
}
function keepKeyboardRows(position, first, end, yTop) {
  if (position < 0) return;
  var start = Math.max(0, position - 1), stop = Math.min(view.length, position + 2);
  if (start >= first && stop <= end) return;
  var before = start < first;
  if (before) stop = Math.min(stop, first);
  else start = Math.max(start, end);
  var group = document.createElement("div"), html = "";
  var fragment = document.createDocumentFragment();
  fragment.appendChild(group);
  for (var k = start; k < stop; k++) html += rowHTML(view[k], k);
  group.innerHTML = html;
  window.RUGBY_TABLE(head, group, view.length + openAt.length,
    start + openAt.filter(function (k) { return k < start; }).length,
    'Matches matching the current filters');
  var cursor = start;
  Array.from(group.children).forEach(function (el) {
    var detail = el.classList.contains("detail-table-row");
    var pos = detail ? cursor - 1 : cursor++;
    el.style.position = "absolute";
    el.style.top = (yOf(pos) - yTop + (detail ? rowHeight(view[pos]) : 0)) + "px";
    el.style.left = el.style.right = "0";
  });
  var nodes = Array.from(group.children);
  if (before) bodyEl.prepend.apply(bodyEl, nodes);
  else bodyEl.append.apply(bodyEl, nodes);
}

function paintOnce() {
  var top = wrap.scrollTop;
  /* BOTH BOUNDS ARE IN PIXELS, AND BOTH ARE MEASURED FROM THE SCROLL
     POSITION. They used to be mixed: the start over-scanned FOUR ROWS
     backwards while the stop budget was counted forward from wherever those
     four rows began. Once two of them were open, `yTop` sat a thousand pixels
     above the viewport, `limit` fell BELOW `top`, and the loop finished before
     it reached a single row that was actually on screen - two clicks and a
     scroll and all 11,243 matches vanished into blank space, with no error.
     Backing off by four ROW HEIGHTS instead of four rows keeps the over-scan
     bounded no matter how tall the open rows above happen to be. */
  var first = firstAt(Math.max(0, top - ROW_H * 4));
  var yTop = yOf(first);
  var html = "", k = first, y = yTop;
  var limit = top + wrap.clientHeight + ROW_H * 10;
  while (k < view.length && y < limit) {
    html += rowHTML(view[k], k);
    y += rowHeight(view[k]) + hOf(view[k]);
    k++;
  }
  bodyEl.style.transform = "translateY(" + yTop + "px)";
  var refocus = grabFocus();
  var focusedPosition = focusedMatchPosition();
  bodyEl.innerHTML = html;
  if (rowGeometryObserver) {
    observeRowGeometry();
  }
  window.RUGBY_TABLE(head, bodyEl, view.length + openAt.length,
    first + openAt.filter(function (k) { return k < first; }).length,
    'Matches matching the current filters');
  keepKeyboardRows(focusedPosition, first, k, yTop);
  restoreFocus(refocus);
  syncHeadScroll();
}

function paint() {
  /* A measuring pass can move scrollTop, which fires the scroll listener,
     which calls this again. Re-entering would restart the settling loop from
     the middle of itself, so a nested call just repaints and returns. */
  if (measuring) { paintOnce(); return; }
  paintOnce();
  if (!openAt.length) return;
  /* Settle the height model, then paint ONE more time. Without this last
     pass the rendered block is the one computed BEFORE the final correction,
     which with many drawers open could sit entirely outside the viewport -
     the table looked empty at some scroll positions even though every row
     was accounted for in the spacer. */
  if (measureOpen()) paintOnce();
  ensureVisible();
}

/* THE INVARIANT: while there are rows, the viewport is never empty.
   Heights are estimated until each drawer has been seen once, so with many
   drawers open the error accumulates down the list and a long jump can land
   between the painted block and the truth. Rather than chase ever-better
   estimates, this asserts the thing that actually matters and repairs it: if
   nothing intersects the viewport, snap the scroll onto the row the model
   says belongs there and paint again. Costs one measurement per paint and
   makes a blank table impossible by construction. */
function ensureVisible() {
  if (!view.length || measuring) return;
  var wt = wrap.getBoundingClientRect();
  var rows = bodyEl.children, n = rows.length, i;
  for (i = 0; i < n; i++) {
    var b = rows[i].getBoundingClientRect();
    if (b.bottom > wt.top && b.top < wt.bottom) return;   // something is there
  }
  var k = Math.min(view.length - 1, firstAt(wrap.scrollTop));
  measuring = true;
  wrap.scrollTop = yOf(k);
  paintOnce();
  measuring = false;
}

/* THE HEADING AND THE ROWS ARE SIBLINGS, not one nested inside the other, so
   the horizontal scrollbar belongs to the rows alone and the heading cannot
   follow it. With the optional columns on, or below about 950px with none of
   them, the body scrolled sideways while the heading stayed put - and every
   label then sat over the wrong column, which is worse than no heading at all.
   The stylesheet already says this out loud for the other three pages; this
   one had never applied it. Translating the heading is the cheapest fix that
   keeps a single grid definition for both. */
function syncHeadScroll() {
  head.style.transform = "translateX(" + (-wrap.scrollLeft) + "px)";
}

/* KEEPING FOCUS ALIVE ACROSS A REPAINT.
   Every activation replaced innerHTML, which destroys the element that was
   just pressed - so an expander worked exactly once, Tab restarted at the top
   of the document afterwards, and Space on a sort heading scrolled the page
   instead of sorting it. These two remember what was focused by its stable
   attribute and put focus back on the replacement. */
// A URL can occur twice on the same match. Keep a reader in the list
// they chose, even when the original drawer has already been detached.
function matchActionKey(el) {
  var control = el && el.closest('.copylink, [data-recorded-references], a[href]');
  return { recovery:el.matches('[data-evidence-retry], .match-evidence h4'),
    manual:el.matches('.match-copy-url'),
    copy:control && control.matches('.copylink'),
    references:control && control.hasAttribute('data-recorded-references'),
    href:control && control.getAttribute('href'),
    evidence:!!el.closest('.match-evidence'), group:!!el.closest('[data-reference-panel]') };
}
function findMatchAction(drawer, sel) {
  // During a retry the error button is replaced by a status and heading.
  // Keep the reader in that section while loading, on failure and on success.
  if (sel.recovery) {
    var target = drawer.querySelector('[data-evidence-retry]') || drawer.querySelector('.match-evidence h4');
    if (target && target.tagName === 'H4') target.tabIndex = -1;
    return target;
  }
  if (sel.manual) return drawer.querySelector('.match-copy-url:not([hidden])') || drawer.querySelector('.copylink');
  if (sel.copy) return drawer.querySelector('.copylink');
  if (sel.references) return drawer.querySelector('[data-recorded-references]');
  if (!sel.href) return null;
  return Array.from(drawer.querySelectorAll('a[href]')).find(function (link) {
    return link.getAttribute('href') === sel.href &&
      !!link.closest('[data-reference-panel]') === sel.group &&
      !!link.closest('.match-evidence') === sel.evidence;
  });
}
function grabFocus() {
  var a = document.activeElement;
  if (!a) return null;
  var drawer = a.closest && a.closest(".drawer");
  if (drawer) {
    // Sources can insert several links before the active button while loading.
    // Remember the control itself so a new link cannot inherit its focus.
    var bounds = a.getBoundingClientRect(), viewport = wrap.getBoundingClientRect();
    var visible = bounds.bottom > Math.max(0, viewport.top) && bounds.top < Math.min(innerHeight, viewport.bottom);
    return Object.assign(matchActionKey(a), { drawer:drawer.id, visible:visible });
  }
  if (a.hasAttribute && a.hasAttribute("data-exp")) {
    return '[data-exp="' + a.getAttribute("data-exp") + '"]';
  }
  if (a.hasAttribute && a.hasAttribute("data-key")) {
    return '[data-key="' + a.getAttribute("data-key") + '"]';
  }
  return null;
}
function restoreFocus(sel) {
  if (!sel) return;
  var el;
  if (typeof sel === "object") {
    var drawer = document.getElementById(sel.drawer);
    if (!drawer) return;
    el = findMatchAction(drawer, sel);
    if (!el && sel.evidence) {
      el = drawer.querySelector('[data-evidence-retry]') || drawer.querySelector('.match-evidence h4');
      if (el && el.tagName === 'H4') el.tabIndex = -1;
    }
    if (!el) el = drawer.querySelector('.copylink');
    if (sel.visible && el) {
      var rect = el.getBoundingClientRect(), limits = wrap.getBoundingClientRect();
      if (rect.bottom > Math.min(innerHeight, limits.bottom) || rect.top < Math.max(0, limits.top)) {
        el.scrollIntoView({ block:'nearest', inline:'nearest' });
      }
    }
  } else el = document.querySelector(sel);
  if (el) el.focus({ preventScroll: true });
}

function renderTable() {
  COLS = activeCols();
  applyGrid();
  drawHead();
  syncDisplayControls();
  /* The note explains Home and Away. In team view there is no Home or Away
     column, so it described a table that was not on screen. It lived in
     renderAnalysis, which the perspective switch never calls. */
  var tn = document.getElementById("tablenote");
  if (tn) tn.hidden = teamView();
  var live = document.getElementById("livecount");
  if (live) {
    var message = view.length === 0
      ? "No matches fit the current filters."
      : fmtNum(view.length) + (view.length === 1 ? " match" : " matches") +
        " shown.";
    if (!view.length && scopeHint) message += " " + scopeHint;
    // The count can stay at zero while a missing game becomes relevant.
    // Keep one status inside the active dialog, even while results are inert.
    var coverage = document.getElementById("selection-coverage");
    if (coverage && !coverage.hidden) {
      coverage.querySelectorAll('span').forEach(function (note) { message += " " + note.textContent; });
    }
    if (live.textContent !== message) live.textContent = message;
  }
  reindexOpen();
  spacer.style.height = totalH() + "px";
  emptyEl.hidden = view.length > 0;
  if (wrap.scrollTop > totalH()) wrap.scrollTop = 0;
  paint();
  syncExpandAll();
}

// Closing a linked match should also close it on reload. Preserve the exact
// filter fragment, including encoded team names, and the current history entry.
function dismissMatchLink(i) {
  var id = matchFromHash();
  if (id === null || i < 0 || rowForExcel(id) !== i) return;
  if (history.state?.chartVisit === id || history.state?.statsVisit === id) {
    history.back();
    return;
  }
  clearMatchNotice();
  var rest = location.hash.slice(1).split('&').filter(function (part) {
    return part && part.slice(0, 6) !== 'match=';
  }).join('&');
  history.replaceState(history.state, '', location.pathname + location.search + (rest ? '#' + rest : ''));
  window.dispatchEvent(new Event('rugby:view-changed'));
}
function toggleRow(i, force) {
  if (force === undefined) {
    manualMatchRevision++;
    var notice = document.querySelector('#chipset [data-pending-match]');
    if (notice && notice.dataset.pendingMatch === ROWS[i][F.match_id]) clearMatchNotice();
  }
  if (force === undefined && window.__MOBILE_MATCH_OPEN) {
    window.__MOBILE_MATCH_OPEN(i); return;
  }
  var want = force === undefined ? !open[i] : !!force;
  // A forced collapse can transfer the same open match to the phone panel.
  if (!want && force === undefined) dismissMatchLink(i);
  if (want) open[i] = true; else delete open[i];
  renderTable();
}

/* EXPAND ALL / COLLAPSE ALL.
   "Expand all" marks every row in the current view as open - a flag per row,
   which is cheap even at 11,243 - and the virtual list still paints only what
   fits on screen, so nothing renders thousands of expanders. The one real
   cost is the height model: an unmeasured drawer uses the estimate, and the
   scrollbar settles as the reader travels. That is honest and cheap; the
   alternative is measuring 11,243 drawers up front, which is not. */
var EXPAND_LIMIT = 500;
function expandAll() {
  if (view.length > EXPAND_LIMIT) {
    if (!window.confirm("Expand all " + fmtNum(view.length) +
        " matches?\n\nThe scrollbar will settle as you travel, because each " +
        "expander is measured as it is drawn. Filtering down to " +
        fmtNum(EXPAND_LIMIT) + " or fewer first is smoother.")) return;
  }
  for (var k = 0; k < view.length; k++) open[view[k]] = true;
  renderTable();
}
function collapseAll() {
  var id = matchFromHash();
  if (id !== null) {
    var linked = rowForExcel(id);
    if (open[linked] && view.indexOf(linked) >= 0) dismissMatchLink(linked);
  }
  open = {};
  renderTable();
}
function allOpen() {
  if (!view.length) return false;
  for (var k = 0; k < view.length; k++) if (!open[view[k]]) return false;
  return true;
}
function syncExpandAll() {
  var b = document.getElementById("expandall");
  if (!b) return;
  var all = allOpen();
  b.textContent = all ? "Collapse all" : "Expand all";
  b.classList.toggle('collapse-action', all);
  b.disabled = !view.length;
}

/* Share a stable Match ID without carrying the sender's unrelated filters. */
function linkHashFor(i) {
  return "#match=" + encodeURIComponent(ROWS[i][F.match_id]);
}

function rowForExcel(n) {
  if (typeof n === "number") n = (window.RUGBY_LEGACY_MATCH_IDS || {})[n] || null;
  n = (window.RUGBY_MATCH_ID_ALIASES || {})[n] || n;
  for (var i = 0; i < N; i++) {
    if (ROWS[i][F.match_id] === n) return i;
  }
  return -1;
}
function revealOpenScore(el, i) {
  // A narrow table can put the expander outside both the horizontal
  // scroll area and the lower edge of a short viewport.
  el.scrollIntoView({ block:'nearest', inline:'nearest' });
  // A deep link or resize can leave the expanded score alone at the bottom of a
  // landscape screen. Reveal the start of the details while keeping the
  // focused button in view. The phone dialog returns earlier.
  var results = wrap.closest('.results');
  var details = document.getElementById('det-' + i);
  if (results && details) {
    var bounds = results.getBoundingClientRect();
    var space = Math.min(bounds.bottom, window.innerHeight) - details.getBoundingClientRect().top;
    var room = el.getBoundingClientRect().top - Math.max(0, bounds.top) - 4;
    var shift = Math.min(150 - space, room);
    if (shift > 0) results.scrollTop += shift;
  }
}

/* Open the linked match and put it on screen. Called after the first render,
   so `view` is already built. */
function gotoMatch(excelRow) {
  var i = rowForExcel(excelRow);
  if (i < 0) return false;
  var k = view.indexOf(i);
  if (k < 0) return false;           // filtered out of the current view
  if (window.FilterCharts.chartState().mode === 'charts') window.FilterCharts.matches();
  if (window.__MOBILE_MATCH_OPEN) {
    wrap.scrollTop = Math.max(0, yOf(k) - ROW_H * 2);
    paint(); window.__MOBILE_MATCH_OPEN(i); return true;
  }
  open[i] = true;
  renderTable();
  wrap.scrollTop = Math.max(0, yOf(k) - ROW_H * 2);
  paint();
  /* Measuring can move it once; put it back where the reader expects it. */
  wrap.scrollTop = Math.max(0, yOf(view.indexOf(i)) - ROW_H * 2);
  paint();
  var el = bodyEl.querySelector('[data-exp="' + i + '"]');
  if (el) {
    el.focus({ preventScroll: true });
    revealOpenScore(el, i);
  }
  return true;
}

/* Keep the return point on this history entry. Shared URLs and reloads
   still use the ordinary filter or match defaults. */
function rememberReturn(link) {
  if (!link) return;
  const report = link.matches('.report-link');
  const coverage = link.closest('#selection-coverage');
  const recovery = link.closest('#chipset [data-pending-match]');
  const navigation = link.closest('.mainnav,.mobile-nav');
  const comparison = link.closest('.match-review') && link.origin === location.origin &&
    link.pathname === new URL('index.html', location.href).pathname && matchFromHash(link.hash);
  if (!report && !coverage && !recovery && !navigation && !comparison) return;
  const chart = window.FilterCharts?.chartState?.();
  if (navigation && (chart?.mode !== 'charts' || link.hasAttribute('aria-current'))) return;
  const archiveReturn = {
    url: location.href, source: link.href, chart,
    kind: comparison ? 'comparison' : report ? 'report' : coverage ? 'coverage' : recovery ? 'recovery' : 'navigation'
  };
  // An alternate date can lead to a match in this document. Keep the chart
  // on the search entry so another Forward and Back can revisit it.
  if (coverage && matchFromHash(link.hash) && link.href.split('#')[0] === location.href.split('#')[0]) {
    try {
      const nav = window.navigation;
      if (nav?.currentEntry && nav.updateCurrentEntry) {
        nav.updateCurrentEntry({ state: {
          ...nav.currentEntry.getState(), coverageReturn: archiveReturn
        } });
        return true;
      }
    } catch { /* Fall back to history.state. */ }
  }
  // Forward can revisit the same report repeatedly. Use the Navigation
  // entry for those returns. Replacing history.state clears that entry's
  // marker, so keep the single-use history fallback separate.
  if (report) {
    try {
      const nav = window.navigation;
      if (nav?.currentEntry && nav.updateCurrentEntry) {
        nav.updateCurrentEntry({ state: {
          ...nav.currentEntry.getState(), archiveReport: link.href, reportReturn: archiveReturn
        } });
        return true;
      }
    } catch { /* Use the single-visit fallback below. */ }
  }
  try {
    if (comparison) {
      const source = link.closest('.drawer')?.querySelector('.copylink')?.dataset.link;
      if (!source) return;
      archiveReturn.match = matchFromHash(new URL(source, location.href).hash);
    }
    history.replaceState({ ...history.state, archiveReturn }, '');
  } catch { /* Navigation still works if history storage is unavailable. */ }
}

document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
      event.ctrlKey || event.altKey || event.shiftKey) return;
  const link = event.target.closest?.('a[href]');
  if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
  const box = link.closest('.chart-reviews');
  const insight = window.RugbyInsights.remember(link);
  if (!box && !insight) {
    const savedReport = rememberReturn(link);
    if (savedReport || !link.matches('.report-link')) return;
    const filters = location.hash.slice(1).split('&').filter(p => p && !p.startsWith('match='));
    if (filters.length) {
      const destination = new URL(link.href);
      destination.hash = 'results=' + encodeURIComponent(filters.join('&'));
      event.preventDefault();
      location.assign(destination.href);
    }
    return;
  }
  // A copied link still identifies a single match. For an in-page visit
  // preserve the filtered results and remember which disclosure the reader used.
  const id = matchFromHash(link.hash);
  const index = rowForExcel(id);
  if (index < 0 || !view.includes(index)) return;
  const filters = location.hash.slice(1).split('&').filter(p => p && !p.startsWith('match='));
  const destination = new URL(location.href);
  destination.hash = [...filters, link.hash.slice(1)].join('&');
  const reviewReturn = {
    chart: box ? window.FilterCharts.chartState() : null, box: box?.id, insight, source: link.href,
    url: location.href, destination: destination.href, wasOpen: !!open[index]
  };
  try {
    history.replaceState({ ...history.state, reviewReturn }, '');
    const visit = insight ? { statsVisit: id } : { chartVisit: id };
    history.pushState({ ...visit, sameReviewURL: destination.href === location.href }, '', destination.href);
  } catch { return; } // Keep native link behaviour when history is unavailable.
  event.preventDefault();
  openLinkedMatch();
});
// A comparison may start in a manually opened row with no match in the URL.
// Resolve the row again after Back since the list recycles off-screen details.
function restoreComparison(saved) {
  if (saved.url !== location.href || !saved.match) return;
  const index = rowForExcel(saved.match);
  if (index < 0 || !view.includes(index)) return;
  const findLink = () => Array.from(document.querySelectorAll('.match-review a'))
    .find(a => a.href === saved.source && a.getClientRects().length &&
      a.closest('.drawer')?.querySelector('.copylink')?.dataset.link?.endsWith(linkHashFor(index)));
  let link = findLink();
  if (!link && gotoMatch(saved.match)) link = findLink();
  if (!link) return;
  link.focus({preventScroll:true});
  link.scrollIntoView({block:'center',inline:'nearest'});
}

function reportReturnPoint() {
  try {
    const nav = window.navigation;
    const entry = nav?.currentEntry;
    const saved = entry?.getState()?.reportReturn;
    // A visit elsewhere can replace the report in forward history.
    if (saved?.kind === 'report' && saved.url === location.href &&
        nav.entries()[entry.index + 1]?.url === saved.source) return saved;
  } catch { /* Navigation state is optional. */ }
}

window.addEventListener('pageshow', event => {
  const pending = history.state?.archiveReturn;
  const saved = pending || reportReturnPoint();
  if (!saved || saved.kind === 'recovery') return;
  if (pending) {
    try {
      const state = { ...history.state };
      delete state.archiveReturn;
      history.replaceState(state, '');
    } catch { /* Ignore storage restrictions. */ }
  }
  if (saved.url !== location.href ||
      (!event.persisted && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward')) return;
  requestAnimationFrame(() => {
    if (saved.url !== location.href) return;
    const focused = document.activeElement;
    const canFocus = focused === document.body || focused.href === saved.source;
    let link;
    if (saved.kind === 'comparison') {
      if (canFocus || focused.closest('.mobile-match,.fx.open')) restoreComparison(saved);
      return;
    }
    if (saved.kind === 'report') {
      if (!canFocus && !focused.closest('.mobile-match,.fx.open')) return;
      const report = new URL(saved.source, location.href);
      if (report.origin !== location.origin || report.pathname !== new URL('report.html', location.href).pathname) return;
      const id = report.searchParams.get('match');
      if (!id) return;
      if (!event.persisted && saved.chart?.mode === 'matches') window.FilterCharts?.restoreChart?.(saved.chart);
      const findReport = () => Array.from(document.querySelectorAll('.report-link'))
        .find(a => a.href === saved.source && a.getClientRects().length);
      link = findReport();
      if (!link && gotoMatch(id)) link = findReport();
    } else {
      const selector = saved.kind === 'coverage' ? '#selection-coverage:not([hidden]) a' : '.mainnav a,.mobile-nav a';
      const links = Array.from(document.querySelectorAll(selector)).filter(a => a.href === saved.source);
      link = links.find(a => !a.closest('details:not([open])') && a.getClientRects().length);
      if (!link && canFocus && saved.kind === 'navigation') {
        const mobile = links.find(a => a.closest('.mobile-menu'));
        const menu = mobile?.closest('.mobile-menu');
        if (menu?.getClientRects().length) {
          menu.open = true;
          link = mobile;
        }
      }
      if (links.length && saved.chart && !event.persisted) window.FilterCharts?.restoreChart?.(saved.chart);
      if (!canFocus) return;
    }
    if (link && link.getClientRects().length) {
      link.focus({preventScroll:true});
      link.scrollIntoView({block:saved.kind === 'report' ? 'center' : 'nearest',inline:'nearest'});
    }
  });
});

/* Called on first load AND on every hashchange. Pasting a link into the
   address bar of a page that is already open is a HASHCHANGE, not a load, and
   the first version of this only ran at init - so the very gesture the
   feature exists for (someone sends you a link, you paste it) was the one
   that silently did nothing. */
var linkedRequest = 0;
var manualMatchRevision = 0;
function loadLegacyLinks() {
  if (window.RUGBY_LEGACY_MATCH_IDS && window.RUGBY_MATCH_ID_ALIASES) return Promise.resolve();
  return window.RUGBY_LOAD(document.getElementById('legacy-match-data').dataset.src).then(function () {
    if (!window.RUGBY_LEGACY_MATCH_IDS || !window.RUGBY_MATCH_ID_ALIASES) throw new Error('Older match links could not load');
  });
}
// Offer a keyboard route to the linked fixture, before the long filter
// panel. Use the standard skip handler to keep the current URL intact.
function matchShortcut(action, label) {
  const prior = document.getElementById('skip-linked-match');
  if (!action) { prior?.remove(); return; }
  action.id = 'linked-match-action';
  const skip = prior || document.createElement('a');
  skip.id = 'skip-linked-match';
  skip.className = 'skip-link';
  skip.href = '#linked-match-action';
  skip.textContent = label || 'Skip to linked match options';
  if (prior) return;
  document.querySelector('.skip-controls')?.after(skip);
}
function clearMatchNotice() {
  matchShortcut(null);
  var notice = document.querySelector('#chipset .fchip.warn');
  if (!notice) return;
  notice.remove();
  if (!document.querySelector('#chipset [data-chip]')) document.getElementById('chipbar').hidden = true;
}
function openLinkedMatch(raw, retry, leavingMatch) {
  var request = ++linkedRequest;
  var wanted = matchFromHash(raw);
  if (!retry) clearMatchNotice();
  if (wanted === null) return;
  function open() {
    var focused = retry && document.activeElement === retry;
    if (retry) clearMatchNotice();
    if (rowForExcel(wanted) >= 0 && gotoMatch(wanted)) return;
    showMatchNotice(wanted);
    var status = document.querySelector('.fchip.warn');
    if (focused && status) {
      status.tabIndex = -1;
      status.focus();
    } else if (leavingMatch && status && !status.hasAttribute('data-pending-match')) {
      // History traversal may leave focus in the previous drawer, or on
      // the page body as a mobile dialog closes. Respect subsequent input.
      const previousFocus = document.activeElement;
      requestAnimationFrame(() => {
        if (request !== linkedRequest || matchFromHash() !== wanted || !status.isConnected) return;
        const active = document.activeElement;
        if (active !== document.body &&
            (active !== previousFocus || !active.closest('#tablewrap, dialog.mobile-match'))) return;
        if (document.querySelector('dialog[open]')) return;
        status.tabIndex = -1;
        status.focus({preventScroll:true});
        status.scrollIntoView({block:'center',inline:'nearest'});
      });
    }
  }
  if (rowForExcel(wanted) >= 0 ||
      (window.RUGBY_LEGACY_MATCH_IDS && window.RUGBY_MATCH_ID_ALIASES)) {
    open(); return;
  }
  // Keep one button in the tab order through every attempt. Do not open a
  // dialog over someone who moved on while the older link was resolving.
  var start = document.activeElement;
  if (retry) {
    retry.setAttribute('aria-disabled', 'true');
    retry.previousElementSibling.textContent = 'Looking up the older match link… ';
  }
  var lookupHash = location.hash;
  var lookupMode = window.FilterCharts.chartState().mode;
  var lookupRevision = manualMatchRevision;
  loadLegacyLinks().then(function () {
    if (request !== linkedRequest || matchFromHash() !== wanted) return;
    // Opening or closing another match can leave the original URL intact.
    // Honour that choice even if the reader has since closed the details.
    // The reader can be editing a filter before the URL changes. Never
    // move focus from a field or stack match details over the filter dialog.
    var editingFilters = document.querySelector('.mobile-filters[open]') ||
      (document.activeElement && document.activeElement.closest('#filters, #filtertoggle, .mobile-filters'));
    if (lookupRevision !== manualMatchRevision || editingFilters) {
      clearMatchNotice();
      showMatchNotice(wanted);
      return;
    }
    // A slow first lookup must not pull someone out of a new search or chart.
    if (!retry && (location.hash !== lookupHash || window.FilterCharts.chartState().mode !== lookupMode)) {
      showMatchNotice(wanted);
      return;
    }
    if (retry && !retry.isConnected) return;
    if (retry && document.activeElement !== retry && document.activeElement !== start &&
        rowForExcel(wanted) >= 0) {
      // Respect the current filters when the reader has moved on.
      clearMatchNotice();
      showMatchNotice(wanted);
      return;
    }
    open();
  }, function () {
    if (request !== linkedRequest || matchFromHash() !== wanted) return;
    var bar = document.getElementById('chipbar'), set = document.getElementById('chipset');
    if (!bar || !set) return;
    if (!retry) {
      bar.hidden = false;
      var warning = document.createElement('span'); warning.className = 'fchip warn';
      warning.setAttribute('role', 'status');
      const reason = document.createElement('span');
      reason.id = 'match-lookup-error';
      warning.appendChild(reason);
      retry = document.createElement('button'); retry.type = 'button'; retry.className = 'linkbtn'; retry.textContent = 'Try again';
      retry.addEventListener('click', function () {
        if (!retry.hasAttribute('aria-disabled')) openLinkedMatch(undefined, retry);
      });
      retry.setAttribute('aria-describedby', reason.id);
      retry.style.scrollMarginBlock = '20vh';
      warning.appendChild(retry); set.appendChild(warning);
      matchShortcut(retry, 'Skip to retry match lookup');
    }
    retry.previousElementSibling.textContent = 'The older match-link lookup could not load. ';
    retry.removeAttribute('aria-disabled');
  });
}

function matchExplanation(notice) {
  notice.tabIndex = -1;
  notice.style.scrollMarginBlock = "12vh";
  matchShortcut(notice, 'Skip to match link message');
}
function showMatchNotice(excelRow) {
  var bar = document.getElementById("chipbar");
  var set = document.getElementById("chipset");
  if (!bar || !set) return;
  bar.hidden = false;
  var matchId = typeof excelRow === 'number' ? (window.RUGBY_LEGACY_MATCH_IDS || {})[excelRow] : excelRow;
  if (matchId === 'ENGA-PRT-2024-02-25-001') {
    set.insertAdjacentHTML('beforeend',
      '<span class="fchip warn" role="status">England A v Portugal A, 25 Feb 2024. Neither side was a senior national team. <a href="about.html#leicester-2024">Why this match is excluded</a></span>');
    matchExplanation(set.lastElementChild);
    return;
  }
  if (matchId === 'BRA-CHL-2020-10-25-001') {
    set.insertAdjacentHTML('beforeend',
      '<span class="fchip warn" role="status">Chile XV v Brazil XV, 25 Oct 2020. Both were representative sides. <a href="about.html#montevideo-2020">Why this match is excluded</a></span>');
    matchExplanation(set.lastElementChild);
    return;
  }
  var linkedIndex = rowForExcel(excelRow);
  if (linkedIndex < 0) {
    const missing = document.createElement('span');
    missing.className = 'fchip warn';
    missing.setAttribute('role', 'status');
    missing.textContent = 'The linked match (' + excelRow + ') was not found in the archive. Check the match link.';
    set.appendChild(missing);
    matchExplanation(missing);
    return;
  }

  // Old links can contain a spreadsheet number or an obsolete date.
  // Use the resolved match and preserve the archive's date qualification.
  const row = ROWS[linkedIndex];
  const inResults = view.indexOf(linkedIndex) >= 0;
  const notice = document.createElement('span');
  notice.className = 'fchip warn';
  notice.setAttribute('role', 'status');
  notice.dataset.pendingMatch = row[F.match_id];
  const summary = document.createElement('span');
  summary.id = 'linked-match-summary';
  summary.textContent = homeName(row) + ' v ' + awayName(row) + ' (' + rowDate(row[F.date]) +
    (reviewRules.uncertainDate(row) ? ', date uncertain' : '') + ')' +
    (inResults ? ' is now in your results. ' : ' is hidden by your current filters. ');
  const action = document.createElement(inResults ? 'button' : 'a');
  action.setAttribute('aria-describedby', summary.id);
  action.style.scrollMarginBlock = '20vh';
  if (inResults) {
    action.type = 'button';
    action.className = 'linkbtn';
    action.textContent = 'Show linked match';
    action.addEventListener('click', function () { openLinkedMatch(); });
  } else {
    action.href = '#match=' + encodeURIComponent(row[F.match_id]);
    action.textContent = 'Show match without filters';
  }
  notice.append(summary, action);
  set.appendChild(notice);
  matchShortcut(action);
}

function setText(id, v) { document.getElementById(id).textContent = v; }

/* WITHOUT A TEAM OR AN OPPONENT, MOST OF THIS PANEL IS MEANINGLESS.
   Every W/D/L figure here runs through outcome(), which falls back to the
   HOME team when no side is selected - so "won 5,779" means "the side listed
   at home won 5,779 times", and the "17 match winning streak" is 17
   consecutive matches won by whoever happened to be at home. Those describe
   nothing. Same for win rate, points for/against and the form strip.
   So the cards are hidden until there is a point of view to compute them
   from. The HEADING stays: it is the only place the active filters are
   confirmed back to you, and it is accurate with or without a team. */
/* NOT `MONTHS`. There is already a MONTHS in this file - the three-letter one
   the table and the CSV use - and a second `var MONTHS` in the same function
   scope silently replaces it, because var declarations hoist and the later
   assignment wins. That is exactly what happened on 7 Sep 2026: every short
   date on the page quietly became a long one, and nothing threw. */
var MONTHS_LONG = ["January", "February", "March", "April", "May", "June",
                   "July", "August", "September", "October", "November",
                   "December"];

/* "2026-08-11" -> "11 August 2026". Built by hand from the string rather than
   through Date(), because new Date("2026-08-11") is parsed as UTC midnight and
   prints as the 10th for anyone west of Greenwich. */
function longDate(iso) {
  var p = String(iso).split("-");
  if (p.length !== 3) return String(iso);
  return String(+p[2]) + " " + MONTHS_LONG[+p[1] - 1] + " " + p[0];
}

/* Whole years ELAPSED between the first and last match. 1871-03-27 to
   2026-08-11 is 155. Two other numbers are nearby and neither is this one:
   the span in year LABELS is 156 (2026 - 1871 + 1), and the number of years
   that actually contain a match is 150 - 1915-1919 and 1941 have none. The
   tile says "years of international rugby", which is a span, so elapsed is
   the honest one. */
function yearSpan(fromIso, toIso) {
  var a = String(fromIso).split("-"), b = String(toIso).split("-");
  if (a.length !== 3 || b.length !== 3) return null;
  var y = +b[0] - +a[0];
  if (+b[1] < +a[1] || (+b[1] === +a[1] && +b[2] < +a[2])) y -= 1;
  return y;
}

function hasPerspective() { return S.teamI >= 0 || S.oppI >= 0; }

/* ONE description of the active filters, used by BOTH the analysis heading
   and the chip bar. They used to be two lists that happened to agree; a chip
   that clears a filter the sentence does not mention is how a reader ends up
   not trusting either. `clear` names the state keys this chip switches off. */
function activeFilters() {
  var team = S.team, out = [];
  function add(key, label, clear) { out.push({ key: key, label: label, clear: clear }); }
  if (team) add("team", team, ["team", "side"]);
  if (S.opp) add("opp", (team ? "against " : "involving ") + S.opp, ["opp"]);
  if (S.side === "home") add("side", team ? team + " at home" : "at home", ["side"]);
  if (S.side === "away") add("side", team ? team + " away" : "away", ["side"]);
  if (S.side === "neutral") add("side", "at neutral venues", ["side"]);
  if (S.dateFrom || S.dateTo) {
    var dates = S.dateFrom === S.dateTo ? fmtDate(S.dateFrom) :
      (S.dateFrom ? fmtDate(S.dateFrom) : "Start") + " to " + (S.dateTo ? fmtDate(S.dateTo) : "latest");
    add("dates", dates, ["dateFrom", "dateTo"]);
  }
  if (S.yearFrom || S.yearTo) {
    var fromYear = S.yearFrom || 1871, toYear = S.yearTo || 2026;
    add("years", fromYear === toYear ? String(fromYear) : fromYear + "–" + toYear,
        ["yearFrom", "yearTo"]);
  }
  if (S.dows.length) {
    add("dows", S.dows.map(function (d) { return DAYS[d] + "s"; }).join(", "),
        ["dows"]);
  }
  if (S.comp) add("comp", S.comp, ["comp"]);
  if (S.country) add("country", "in " + S.country, ["country"]);
  if (S.city) add("city", "in " + S.city, ["city"]);
  if (S.venue) add("venue", "at " + S.venue, ["venue"]);
  if (S.mclass !== "any") add("mclass", MCLASS[+S.mclass], ["mclass"]);
  if (S.full === "1") add("full", "full internationals only", ["full"]);
  if (S.full === "0") add("full", "excluding full internationals", ["full"]);
  if (S.award !== "any") add("award", S.award === "1" ? "only awards without play" : "exclude awards without play", ["award"]);
  if (S.elig === "1") add("elig", "counts towards rankings", ["elig"]);
  if (S.elig === "0") add("elig", "does not count towards rankings", ["elig"]);
  if (S.wc === "1") add("wc", "World Cup only", ["wc"]);
  if (S.wc === "0") add("wc", "excluding the World Cup", ["wc"]);
  if (S.result !== "any") {
    add("result", { W: "wins", D: "draws", L: "defeats" }[S.result] + " only",
        ["result"]);
  }
  if (S.marginMin !== null || S.marginMax !== null) {
    add("margin", "margin " + (S.marginMin === null ? "0" : S.marginMin) + "–" +
        (S.marginMax === null ? "any" : S.marginMax),
        ["marginMin", "marginMax"]);
  }
  if (S.oppRankMin !== null || S.oppRankMax !== null) {
    add("opprank", (S.rankSource === "world" ? "World Rugby: " : "Archive: ") + (hasPerspective() ? "opponent" : "a side") + " ranked " +
        (S.oppRankMin === null ? "1" : S.oppRankMin) + "–" +
        (S.oppRankMax === null ? "any" : S.oppRankMax) + " at the time",
        ["oppRankMin", "oppRankMax"]);
  }
  if (S.neutralFilter !== "any") add("neutralFilter", S.neutralFilter === "1" ? "marked neutral" : "not marked neutral", ["neutralFilter"]);
  if (S.breakdownFilter !== "any") add("breakdownFilter", S.breakdownFilter === "1" ? "complete scoring breakdown" : "incomplete scoring breakdown", ["breakdownFilter"]);
  return out;
}

var DEFAULTS = {dateFrom:"",dateTo:"", rankSource: "archive", neutralFilter: "any", breakdownFilter: "any", team: "", opp: "", country: "", city: "", venue: "", comp: "",
                 side: "any", wc: "any", award: "any", elig: "any", result: "any",
                 mclass: "any", full: "any", yearFrom: null, yearTo: null,
                 marginMin: null, marginMax: null, oppRankMin: null,
                 oppRankMax: null };

// Respect a shared link even when the visitor prefers the compact panel.
// Normal filtering must not reopen a group the reader has just collapsed.
var filterLayoutKey = 'rugby.filterLayout.v1';
function restoreFilterLayout() {
  var all = false;
  try { all = localStorage.getItem(filterLayoutKey) === 'all'; } catch (e) {}
  document.querySelectorAll('[data-filter-group]').forEach(function (group) {
    var active = group.querySelector('.filter-group-count').textContent;
    group.open = all || group.dataset.filterGroup === 'who' || Boolean(active);
  });
}
function renderChips() {
  var list = activeFilters();
  var groupKeys = {
    who: ['team', 'opp', 'side'], when: ['dates', 'years', 'dows'],
    where: ['country', 'city', 'venue'], status: ['comp', 'wc', 'full', 'mclass', 'award', 'elig'],
    result: ['result', 'margin', 'opprank', 'neutralFilter', 'breakdownFilter']
  };
  document.querySelectorAll('[data-filter-group]').forEach(function (group) {
    var selected = list.filter(function (f) { return groupKeys[group.dataset.filterGroup].indexOf(f.key) >= 0; });
    group.querySelector('.filter-group-count').textContent = selected.length ? '(' + selected.length + ' active)' : '';
  });
  var bar = document.getElementById("chipbar");
  var set = document.getElementById("chipset");
  if (!bar || !set) return;
  // Removing a filter redraws the chips. Keep an unresolved match available
  // without reopening a dismissed match or stealing focus from the search.
  var pending = set.querySelector('.fchip.warn');
  if (pending && (pending.hasAttribute('data-pending-match') || matchFromHash() === null)) matchShortcut(null);
  bar.hidden = !list.length;
  set.innerHTML = list.map(function (f, n) {
    return '<button type="button" class="fchip" data-chip="' + n + '"' +
      ' aria-label="Remove filter: ' + esc(f.label) + '">' + esc(f.label) +
      ' <span class="x" aria-hidden="true">×</span></button>';
  }).join("");
  if (pending) {
    var match = matchFromHash();
    var index = match === null ? -1 : rowForExcel(match);
    if (match !== null && !pending.hasAttribute('data-pending-match')) {
      // Keep an in-flight retry attached to the same button and request.
      set.appendChild(pending);
      bar.hidden = false;
    } else if (index >= 0 && ROWS[index][F.match_id] === pending.dataset.pendingMatch) {
      showMatchNotice(match);
    }
  }
}

function renderAnalysis(a) {
  var team = S.team;
  var persp = perspectiveName() || "the home team";
  document.getElementById("an-title").textContent =
    team ? team : (S.opp ? S.opp + " — all matches" : "Every match");
  var bits = activeFilters().map(function (f) { return f.label; });
  renderChips();

  document.getElementById("an-sub").textContent =
    bits.length ? activeFilters().filter(function(f){return f.key !== "team" && !(f.key === "opp" && !S.team);}).map(function(f){return f.label;}).join(" · ") || "all matches" : "no filters — the whole archive";

  /* THE HOME/AWAY CONTROL IS DEAD WITHOUT A TEAM. The side branch in passes()
     sits inside `if (t >= 0)`, so with no team chosen all three buttons
     return the identical 10,128 rows - you could click Home, watch nothing
     move, and get no explanation. It is disabled until a team is picked, and
     its label names the team so it is obvious whose home matches you are
     asking for. Note: TEAM only, not opponent - an opponent gives the stats a
     perspective but does not make this control do anything. */
  var sideWrap = document.getElementById("f-side-wrap");
  if (sideWrap) {
    var live = S.teamI >= 0;
    sideWrap.classList.toggle("disabled", !live);
    [].forEach.call(sideWrap.querySelectorAll("#f-side button"), function (btn) {
      btn.disabled = !live;
      var pressed = btn.dataset.v === S.side;
      btn.classList.toggle("on", pressed);
      btn.setAttribute("aria-pressed", String(pressed));
    });
    document.getElementById("side-label").textContent =
      live ? team + " playing at" : "Playing at";
    document.getElementById("side-note").textContent = live
      ? "Home means the team hosted, even when listed second. Neutral matches count only under Neutral."
      : "Pick a team above first — this filters that team's matches, so it "
        + "does nothing on its own.";
  }

  var cards = document.querySelector(".analysis .cards");
  var show = hasPerspective();
  if (cards) cards.hidden = !show;

  /* THE HERO IS THE EMPTY STATE, and only the empty state. It appears when no
     team, no opponent and no other filter is set - the one moment the stats
     cards have nothing to say and the space is otherwise blank. The moment
     any filter lands it disappears and the analysis header takes over, so the
     two never both claim to describe what is on screen. */
  var virgin = !show && bits.length === 0;
  var hero = document.getElementById("hero");
  if (hero) hero.hidden = !virgin;
  var ahead = document.querySelector(".analysis .analysis-head");
  if (ahead) ahead.hidden = virgin;
  /* With both its children hidden the analysis block was still painting its
     own padding and bottom border - a ~30px dead band between the hero and
     the table. Hide the container too. Safe on a phone: the Stats toggle that
     opens this block is itself hidden whenever `virgin` is true. */
  var abox = document.getElementById("analysis");
  if (abox) abox.hidden = virgin;
  /* the phone Stats toggle has nothing to toggle when the cards are gone */
  var stog = document.getElementById("statstoggle");
  if (stog) {
    stog.hidden = !show;
    if (!show) {
      document.body.classList.remove("stats-open");
      stog.textContent = "Stats";
      stog.setAttribute("aria-expanded", "false");
    }
  }

  /* Phone only: the filter panel is collapsed by default there, so the count
     has to be visible on the bar or an active filter becomes invisible and
     the row count looks wrong. */
  var trigger = document.getElementById("filtertoggle");
  if (trigger) {
    trigger.setAttribute("aria-describedby", "filtercount");
    if (bits.length) trigger.dataset.count = bits.length;
    else delete trigger.dataset.count;
  }
  var fc = document.getElementById("filtercount");
  if (fc) {
    fc.textContent = bits.length
      ? bits.length + (bits.length === 1 ? " filter on" : " filters on")
      : "showing everything";
  }

  document.getElementById("wdl-label").textContent =
    (a.awards ? "Results" : "Played") + " / Won / Drawn / Lost — from " + persp + "'s point of view" +
    (a.awards ? " · " + fmtNum(a.awards) + " awarded without play" : "");
  document.querySelector("#k-played + span").textContent = a.awards ? "results" : "played";
  document.getElementById("result-label").textContent =
    "Result (" + persp + ")";

  setText("k-played", fmtNum(a.played));
  setText("k-won", fmtNum(a.won));
  setText("k-drawn", fmtNum(a.drawn));
  setText("k-lost", fmtNum(a.lost));
  setText("k-winpct", pct(a.won, a.played));
  setText("k-winpct-sub", a.played
    ? "with draws as half a win: " + pct(a.won + a.drawn / 2, a.played)
    : "");
  setText("k-points", a.played ? fmtNum(a.pf) + " – " + fmtNum(a.pa) : "–");
  setText("k-points-sub", a.played
    ? (a.pf - a.pa >= 0 ? "+" : "") + fmtNum(a.pf - a.pa) + " difference"
    : "");
  setText("k-avg", a.played
    ? (a.pf / a.played).toFixed(1) + " – " + (a.pa / a.played).toFixed(1)
    : "–");
  setText("k-avg-sub", a.played ? "per match" : "");

  var bar = document.getElementById("winbar");
  var tot = a.played || 1;
  bar.children[0].style.width = (100 * a.won / tot) + "%";
  bar.children[1].style.width = (100 * a.drawn / tot) + "%";
  bar.children[2].style.width = (100 * a.lost / tot) + "%";

  function recordDate(row) {
    return fmtDate(row[F.date]) + (reviewRules.uncertainDate(row) ? " (date uncertain)" : "");
  }
  function rec(x, unit) {
    if (!x) return "–";
    return scoreline(x.r) + "  ·  " + x.d + " " + unit + "  ·  " +
           recordDate(x.r);
  }
  setText("k-bigwin", rec(a.bigWin, "pt margin"));
  setText("k-bigloss", rec(a.bigLoss, "pt margin"));
  setText("k-highest", rec(a.highest, "pts total"));
  setText("k-span", a.first
    ? (a.first === a.last ? recordDate(a.first) : recordDate(a.first) + "  →  " + recordDate(a.last)) : "–");

  function runTxt(n, span) {
    if (!n) return "–";
    return n + " match" + (n === 1 ? "" : "es") + "  (" +
      span[0][F.date].slice(0, 4) +
      (span[0][F.date].slice(0, 4) === span[1][F.date].slice(0, 4) ? "" :
        "–" + span[1][F.date].slice(0, 4)) + ")";
  }
  setText("k-winstreak", runTxt(a.wBest, a.wSpan));
  setText("k-unbeaten", runTxt(a.uBest, a.uSpan));
  setText("k-losestreak", runTxt(a.lBest, a.lSpan));

  document.getElementById("k-form").innerHTML = a.form.map(function (r) {
    return '<i class="' + r + '">' + r + "</i>";
  }).join("");

  setText("rowcount", fmtNum(a.played));
  var unit = document.getElementById("result-unit");
  if (unit) unit.textContent = a.played === 1 ? "match" : "matches";
  /* THE EXPORT SAYS WHAT IT WILL EXPORT. "Download this list as CSV" gave no
     clue whether "this list" meant the filtered set or all 11,243. */
  var ex = document.getElementById("export");
  if (ex) {
    ex.textContent = "Export " + fmtNum(view.length) +
      (activeFilters().length ? " filtered" : "") + (view.length === 1 ? " match" : " matches");
  }
  /* Team view only exists with a team selected, and it says whose view it is
     rather than leaving "Result" to be read from nowhere. */
  var vsw = document.getElementById("viewswitch");
  if (vsw) {
    vsw.hidden = S.teamI < 0;
    if (S.teamI >= 0) {
      document.getElementById("vs-team").textContent = S.team + "'s view";
      document.getElementById("vs-label").textContent = "Perspective";
    }
  }

  var percentOfArchive = 100 * a.played / N;
  document.getElementById("pctall").textContent =
    a.played === N ? "" : "of " + fmtNum(N) + " (" +
      (percentOfArchive > 0 && percentOfArchive < 0.1 ? "<0.1" : percentOfArchive.toFixed(1)) + "%)";
}

var lastRefreshMs = 0;

function refresh() {
  var t0 = performance.now();
  applyFilters();
  view = sortView();
  var a = analyse(view);
  renderAnalysis(a);
  window.renderRankingRecords(S.team, S.opp);
  window.RugbyInsights.render(D, view, perspectiveIndex(), a, function(source,lo,hi){
    S.rankSource=source;S.oppRankMin=lo;S.oppRankMax=hi;syncControls();refresh();
  },unplayedAward,reviewRules.uncertainDate);
  drawHead();
  renderTable();
  /* Kept as a number, no longer painted on the page: how many milliseconds a
     recompute took is a fact about my code, not about rugby, and it sat in the
     toolbar next to the match count as though the two were comparable.
     verify_site.py times this independently and never read the element. */
  lastRefreshMs = performance.now() - t0;
  // Use the same current record checks as the table and the filtered CSV.
  function chartReview(r, uncertain) {
    var item = matchReview(r);
    if (!item) return null;
    return {
      id: r[F.match_id],
      label: fmtDate(r[F.date]) + (uncertain ? " (date uncertain)" : "") + " · " + homeName(r) + " v " + awayName(r),
      reason: item.exportNote || item.title
    };
  }
  window.FilterCharts.render({
    recovery: { button:includeStatus, home:emptyEl, hint:scopeHint },
    team:perspectiveName()||null,from:S.yearFrom,to:S.yearTo,stats:a,
    rows:view.map(function(i) {
      var r=ROWS[i], sc=myScores(r), uncertain=reviewRules.uncertainDate(r);
      var home=r[F.home]===perspectiveIndex();
      return {
        date:r[F.date], uncertain, review:chartReview(r,uncertain), award:unplayedAward(r),
        pf:sc[0], pa:sc[1],
        archiveRank:r[home?F.away_rank_before:F.home_rank_before],
        worldRank:r[F.wr_available]?r[home?F.away_wr_rank:F.home_wr_rank]:null
      };
    }),
    open:function(from,to){S.yearFrom=from;S.yearTo=to;syncControls();refresh();}
  });
  writeHash();
}


/* The theme switch lives in assets/theme.js, loaded from the <head> of every
   page. It used to live here, which meant it only ran on this page - the
   other three drew the buttons and wired them to nothing. */

// ------------------------------------------------------------------- wire
function fill(sel, values, placeholder) {
  var el = document.getElementById(sel);
  var html = '<option value="">' + placeholder + "</option>";
  for (var i = 0; i < values.length; i++) {
    html += '<option value="' + esc(values[i]) + '">' + esc(values[i]) + "</option>";
  }
  el.innerHTML = html;
  return el;
}

/* CASCADING VENUE PICKERS.
   Country narrows City; Country and City together narrow Venue. Nothing is
   fetched - every row already carries its country, city and stadium index,
   so this is one pass over the rows counting which values survive.

   Two things this has to get right:
   1. A selection can be INVALIDATED by a change above it. Pick Cardiff, then
      switch the country to France, and Cardiff is no longer a legal choice -
      it is cleared rather than left set to something the list cannot show,
      which would silently filter to zero matches.
   2. It deliberately keys on COUNTRY and CITY ONLY, not on the whole filter
      state. Narrowing the venue list by year or team as well would mean the
      list shifted under you every time you touched an unrelated control. */
function venueOptionsFor(field, whereCountry, whereCity) {
  var seen = Object.create(null);
  for (var i = 0; i < N; i++) {
    var r = ROWS[i];
    if (r[F[field]] === null) continue;
    if (whereCountry >= 0 && r[F.country] !== whereCountry) continue;
    if (whereCity >= 0 && r[F.city] !== whereCity) continue;
    var name = LK[field === "stadium" ? "stadium" : field][r[F[field]]];
    seen[name] = (seen[name] || 0) + 1;
  }
  return Object.keys(seen).sort().map(function (name) {
    return { name: name, n: seen[name] };
  });
}

function fillCounted(sel, rows, placeholder) {
  var el = document.getElementById(sel);
  var html = '<option value="">' + placeholder + "</option>";
  for (var i = 0; i < rows.length; i++) {
    html += '<option value="' + esc(rows[i].name) + '">' + esc(rows[i].name) +
            " (" + fmtNum(rows[i].n) + ")</option>";
  }
  el.innerHTML = html;
  return el;
}

/* Rebuild City and Venue for the current Country (and City). Returns true if
   it had to drop a selection that is no longer reachable, so the caller knows
   a refresh is needed. */
function syncVenuePickers() {
  var ci = S.country ? LK.country.indexOf(S.country) : -1;
  var cityRows = venueOptionsFor("city", ci, -1);
  var dropped = false;
  if (S.city && !cityRows.some(function (o) { return o.name === S.city; })) {
    S.city = ""; dropped = true;
  }
  fillCounted("f-city", cityRows,
              ci >= 0 ? "Any city in " + S.country : "Any city");
  document.getElementById("f-city").value = S.city;

  var cy = S.city ? LK.city.indexOf(S.city) : -1;
  var venueRows = venueOptionsFor("stadium", ci, cy);
  if (S.venue && !venueRows.some(function (o) { return o.name === S.venue; })) {
    S.venue = ""; dropped = true;
  }
  fillCounted("f-venue", venueRows,
              S.city ? "Any venue in " + S.city
                     : (ci >= 0 ? "Any venue in " + S.country : "Any venue"));
  document.getElementById("f-venue").value = S.venue;
  return dropped;
}

function countPresent(field) {
  var n = 0;
  for (var i = 0; i < N; i++) if (ROWS[i][field] !== null) n++;
  return n;
}

function init() {
  ['collapse', 'expand'].forEach(function (action) {
    document.getElementById(action + '-filter-groups').addEventListener('click', function () {
      try { localStorage.setItem(filterLayoutKey, action === 'expand' ? 'all' : 'compact'); } catch (e) {}
      document.querySelectorAll('[data-filter-group]').forEach(function (group) {
        group.open = action === 'expand';
      });
    });
  });
  /* A build timestamp to the second and a source filename are things only I
     need. How far the record reaches is what a reader wants.
     IT MUST NOT SAY "COMPLETE TO". This string is generated from the last row,
     so it would assert completeness whatever the archive happened to be
     missing - and on 7 Sep 2026 it was missing three senior internationals
     (South Africa v New Zealand on 22 and 29 August, Argentina v Australia on
     29 August). A statement of fact about the last row is always true; a
     statement of completeness is a promise this line cannot keep. */
  document.getElementById("buildinfo").textContent =
    "Latest match in the archive: " + longDate(D.meta.last_match);

  setText("hero-matches", fmtNum(D.meta.matches));
  setText("hero-teams", fmtNum(D.meta.teams));
  var yrs = yearSpan(D.meta.first_match, D.meta.last_match);
  setText("hero-years", yrs === null ? "–" : fmtNum(yrs));

  // Teams sorted by how much they played — the ones he wants are at the top,
  // and the full alphabetical list follows.
  var counts = {};
  for (var i = 0; i < N; i++) {
    counts[ROWS[i][F.home]] = (counts[ROWS[i][F.home]] || 0) + 1;
    counts[ROWS[i][F.away]] = (counts[ROWS[i][F.away]] || 0) + 1;
  }
  var byName = TEAMS.slice().sort();
  var top = TEAMS.slice().sort(function (a, b) {
    return (counts[teamIdx[b]] || 0) - (counts[teamIdx[a]] || 0);
  }).slice(0, 12);

  function teamOptions(placeholder) {
    var h = '<option value="">' + placeholder + "</option>";
    h += '<optgroup label="Most played">';
    top.forEach(function (t) {
      h += '<option value="' + esc(t) + '">' + esc(t) + " (" +
           fmtNum(counts[teamIdx[t]]) + ")</option>";
    });
    h += "</optgroup><optgroup label=\"All teams, A–Z\">";
    byName.forEach(function (t) {
      h += '<option value="' + esc(t) + '">' + esc(t) + " (" +
           fmtNum(counts[teamIdx[t]] || 0) + ")</option>";
    });
    return h + "</optgroup>";
  }
  document.getElementById("f-team").innerHTML = teamOptions("Any team");
  document.getElementById("f-opp").innerHTML = teamOptions("Any opponent");
  RUGBY_TEAM_SEARCH(document.getElementById("f-team")); RUGBY_TEAM_SEARCH(document.getElementById("f-opp"));

  var unclassified = document.querySelector('#f-mclass [data-v="4"]');
  var hasUnclassified = ROWS.some(function (row) { return row[F.match_class] === 4; });
  unclassified.hidden = !hasUnclassified;
  unclassified.disabled = !hasUnclassified;


  /* Country, city and venue are now three exact pickers rather than one
     substring box. NOTE THE COST, it is deliberate and accepted: 42 stadium
     entries are the same ground under different names - Murrayfield appears
     four times - so picking one returns that spelling's matches only. The
     substring search used to catch all four at once. This becomes correct
     when the stadium names are deduplicated in the source data.
     The "— recorded on N of 10,128" coverage notes were removed on request. */
  fillCounted("f-country", venueOptionsFor("country", -1, -1), "Anywhere");
  fill("f-comp", competitionChoices.slice().sort(), "Any competition");
  syncVenuePickers();

  // --- events
  function onSel(id, key) {
    document.getElementById(id).addEventListener("change", function () {
      if ((key === 'team' || key === 'opp') && this.value && this.value === S[key === 'team' ? 'opp' : 'team']) {
        this.value = S[key];
        window.RUGBY_LINK.notice('Choose different teams for Team and Opponent. Your current filters are unchanged.');
        return;
      }
      window.RUGBY_LINK.notice('');
      S[key] = this.value; refresh();
    });
  }
  onSel("f-team", "team"); onSel("f-opp", "opp");
  onSel("f-venue", "venue"); onSel("f-comp", "comp");
  ["f-country", "f-city"].forEach(function (id) {
    document.getElementById(id).addEventListener("change", function () {
      S[id === "f-country" ? "country" : "city"] = this.value;
      syncVenuePickers();
      refresh();
    });
  });

  function onNum(id, key) {
    document.getElementById(id).addEventListener("input", function () {
      var pair = key.indexOf('year') === 0 ? ['f-year-from','f-year-to','yearFrom','yearTo',1,9999,'Years'] :
        key.indexOf('margin') === 0 ? ['f-margin-min','f-margin-max','marginMin','marginMax',0,100000,'Margins'] :
        ['f-oppr-min','f-oppr-max','oppRankMin','oppRankMax',1,TEAMS.length,'Ranks'];
      var inputs = [document.getElementById(pair[0]),document.getElementById(pair[1])];
      var values = inputs.map(function (el) { return el.value.trim() === '' ? null : Number(el.value); });
      var message = '';
      if (inputs.some(function(el,i) { return el.validity.badInput || (values[i] !== null && (!Number.isSafeInteger(values[i]) || values[i] < pair[4] || values[i] > pair[5])); })) {
        message = pair[6] + ' must be whole numbers from ' + pair[4] + ' to ' + pair[5] + ', or left blank.';
      } else if (values[0] !== null && values[1] !== null && values[0] > values[1]) {
        message = 'The first value must not exceed the last value.';
      }
      var errorId = pair[0] + '-error', error = document.getElementById(errorId);
      if (!error) {
        error = document.createElement('p'); error.id = errorId; error.className = 'rulenote numeric-error';
        error.setAttribute('role','alert'); inputs[0].closest('.f').appendChild(error);
        inputs.forEach(function(el) { var ids = (el.getAttribute('aria-describedby') || '').split(' ').filter(Boolean); ids.push(errorId); el.setAttribute('aria-describedby',ids.join(' ')); });
      }
      error.textContent = message ? message + ' Your last valid filters remain applied.' : ''; error.hidden = !message;
      inputs.forEach(function(el) { el.setCustomValidity(message); if (message) el.setAttribute('aria-invalid','true'); else el.removeAttribute('aria-invalid'); });
      if (message) return;
      S[pair[2]] = values[0]; S[pair[3]] = values[1]; refresh();
    });
  }
  onNum("f-year-from", "yearFrom"); onNum("f-year-to", "yearTo");
  onNum("f-margin-min", "marginMin"); onNum("f-margin-max", "marginMax");
  onSel('f-award','award');
  onSel('f-rank-source','rankSource');onSel('f-neutral','neutralFilter');onSel('f-breakdown','breakdownFilter');
  document.getElementById('rank-preset').addEventListener('change',function(){var v=this.value;if(v==='custom'){document.getElementById('rank-custom').hidden=false;return;}S.oppRankMin=v?(v.indexOf('top')===0?1:+v):null;S.oppRankMax=v?+v.replace('top',''):null;syncControls();refresh();});
  onNum("f-oppr-min", "oppRankMin"); onNum("f-oppr-max", "oppRankMax");

  function segGroup(id, key) {
    var box = document.getElementById(id);
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      [].forEach.call(box.children, function (c) { c.classList.remove("on"); });
      b.classList.add("on");
      S[key] = b.dataset.v;
      refresh();
    });
  }
  segGroup("f-side", "side");
  segGroup("f-wc", "wc"); segGroup("f-elig", "elig");
  segGroup("f-mclass", "mclass"); segGroup("f-full", "full");
  segGroup("f-result", "result");

  document.getElementById("f-dow").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    b.classList.toggle("on");
    var v = +b.dataset.v, at = S.dows.indexOf(v);
    if (at === -1) S.dows.push(v); else S.dows.splice(at, 1);
    refresh();
  });

  document.getElementById("f-era").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    var on = b.classList.contains("on");
    [].forEach.call(this.children, function (c) { c.classList.remove("on"); });
    if (on) { S.yearFrom = S.yearTo = null; }
    else {
      b.classList.add("on");
      S.yearFrom = +b.dataset.from; S.yearTo = +b.dataset.to;
    }
    document.getElementById("f-year-from").value = S.yearFrom || "";
    document.getElementById("f-year-to").value = S.yearTo || "";
    refresh();
  });

  /* One listener on the body, not one per button: the table repaints
     constantly, so per-row listeners would be attached and thrown away
     thousands of times a minute. */
  bodyEl.addEventListener("click", function (e) {
    var cp = e.target.closest ? e.target.closest(".copylink") : null;
    if (cp) {
      var url = location.origin === "null" || location.protocol === "file:"
        ? location.href.split("#")[0] + cp.getAttribute("data-link").replace(
            location.pathname + location.search, "")
        : location.origin + cp.getAttribute("data-link");
      copyText(url, cp);
      return;
    }
    var btn = e.target.closest ? e.target.closest("[data-exp]") : null;
    if (!btn) return;
    toggleRow(+btn.getAttribute("data-exp"));
  });

  // A repaint while Space is down replaces the focused button. The new
  // button gets keyup but the browser never activates the removed one.
  var heldExpander = null;
  bodyEl.addEventListener('keydown', function (event) {
    if (event.key !== ' ' || event.repeat) return;
    heldExpander = !event.defaultPrevented && !event.altKey && !event.ctrlKey &&
      !event.metaKey && event.target.matches('button[data-exp]') ? event.target : null;
  });
  window.addEventListener('blur', function () { heldExpander = null; });
  document.addEventListener('focusin', function (event) {
    if (heldExpander && event.target.id !== heldExpander.id) heldExpander = null;
  });
  document.addEventListener('keyup', function (event) {
    if (event.key !== ' ' || !heldExpander) return;
    var original = heldExpander;
    heldExpander = null;
    if (original.isConnected || event.defaultPrevented || document.activeElement !== event.target ||
        !event.target.matches('button[data-exp]') || !bodyEl.contains(event.target) ||
        event.target.id !== original.id || event.target.dataset.exp !== original.dataset.exp ||
        event.target.getAttribute('aria-expanded') !== original.getAttribute('aria-expanded')) return;
    event.preventDefault();
    event.target.click();
  });

  /* The heading cells are real <button>s now, so Enter and Space work without
     a keydown handler of their own; the click listener catches both. */
  head.addEventListener("click", function (e) {
    var d = e.target.closest("[data-key]"); if (!d) return;
    var key = d.dataset.key; if (!key) return;
    if (S.sort === key) S.dir = -S.dir;
    else { S.sort = key; S.dir = (key === "home" || key === "away" ||
                                  key === "comp" || key === "venue") ? 1 : -1; }
    view = sortView(); renderTable();
    /* The hash carries sort and dir, but this handler never wrote it - so a
       sort was in the URL only if some LATER filter change happened to flush
       it, which is a URL that is right sometimes for reasons the reader
       cannot see. */
    writeHash();
  });

  if (window.ResizeObserver) {
    rowGeometryObserver = new ResizeObserver(function () {
      var anchor = view.length ? firstAt(wrap.scrollTop) : 0;
      if (readMetrics()) {
        spacer.style.height = totalH() + 'px';
        wrap.scrollTop = yOf(Math.min(anchor, Math.max(0, view.length - 1)));
        paint();
      }
    });
    observeRowGeometry();
  }
  // A tiny scroll during a press used to replace the button between
  // pointerdown and click. Keep native hit testing, including drag-away.
  var tablePress = null;
  function paintOnScroll() {
    if (tablePress && tablePress.control.isConnected &&
        Math.abs(wrap.scrollTop - tablePress.top) <= 8 &&
        Math.abs(wrap.scrollLeft - tablePress.left) <= 8) {
      syncHeadScroll();
      tablePress.pending = true;
      return;
    }
    tablePress = null;
    paint();
  }
  function finishTablePress() {
    if (!tablePress) return;
    var pending = tablePress.pending;
    tablePress = null;
    // Keep the native click that follows pointerup or Space keyup.
    if (pending) requestAnimationFrame(paintOnScroll);
  }
  bodyEl.addEventListener('pointerdown', function (e) {
    if (!e.isPrimary || e.button !== 0) return;
    var control = e.target.closest('button, a[href]');
    if (control) tablePress = { control: control, id: e.pointerId,
      top: wrap.scrollTop, left: wrap.scrollLeft, pending: false };
  }, true);
  function endTablePress(e) {
    if (tablePress && e.pointerId === tablePress.id) finishTablePress();
  }
  window.addEventListener('pointerup', endTablePress, true);
  window.addEventListener('pointercancel', endTablePress, true);
  bodyEl.addEventListener('keydown', function (e) {
    if (e.key !== ' ' || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    var control = e.target.closest('button:enabled');
    if (control) tablePress = { control: control, id: 'Space',
      top: wrap.scrollTop, left: wrap.scrollLeft, pending: false };
  }, true);
  window.addEventListener('keyup', function (e) {
    if (e.key === ' ' && tablePress && tablePress.id === 'Space') finishTablePress();
  }, true);
  bodyEl.addEventListener('focusout', function (e) {
    if (tablePress && tablePress.id === 'Space' && e.target === tablePress.control) {
      finishTablePress();
    }
  }, true);
  window.addEventListener('blur', finishTablePress);
  wrap.addEventListener('scroll', paintOnScroll, { passive: true });
  // Headings move with the rows, but sit outside the scroll container.
  // Reveal the focused control by moving the rows and heading together.
  function revealTableControl(e) {
    // Focus can arrive before the scroll event. Align the heading even
    // when the focused button already fits and needs no further scrolling.
    syncHeadScroll();
    var target = e.target;
    if (target === wrap || wrap.scrollWidth <= wrap.clientWidth || !target.matches(":focus-visible")) return;
    var rect = target.getBoundingClientRect();
    var left = wrap.getBoundingClientRect().left + wrap.clientLeft;
    var right = left + wrap.clientWidth;
    if (rect.left < left) wrap.scrollLeft -= Math.ceil(left - rect.left);
    else if (rect.right > right) wrap.scrollLeft += Math.ceil(rect.right - right);
    else return;
    syncHeadScroll();
  }
  head.addEventListener("focusin", revealTableControl);
  wrap.addEventListener("focusin", revealTableControl);
  // Rapid Tab repeats can reach the edge of the rendered rows before the
  // browser delivers its queued scroll event. Supply the next real row now.
  // Leave Tab to the browser, including at both ends of the filtered list.
  wrap.addEventListener("keydown", function (e) {
    if (e.key !== "Tab" || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
    var row = e.target.closest(".trow, .detail-table-row");
    if (!row || row.parentNode !== bodyEl) return;
    if (e.shiftKey ? row.previousElementSibling : row.nextElementSibling) return;
    var pos = focusedMatchPosition();
    if (pos >= 0 && (e.shiftKey ? pos > 0 : pos + 1 < view.length)) paint();
  });
  document.addEventListener('rugby-reference-change', paint);
  /* Re-read the row height before repainting: crossing the phone breakpoint
     changes it, and painting on stale numbers is how a virtual table tears. */
  window.addEventListener("resize", function () {
    if (readMetrics()) renderTable(); else paint();
    // When a team is selected the summary can wrap onto more lines on
    // resize. Keep the focused score visible without stealing focus from
    // a dialog, a filter, or a reader already inside the details.
    var trigger = document.activeElement;
    if (bodyEl.contains(trigger) && trigger.matches('[data-exp][aria-expanded="true"]')) {
      revealOpenScore(trigger, Number(trigger.dataset.exp));
    }
  });

  var ftog = document.getElementById("filtertoggle");
  if (ftog) {
    ftog.addEventListener("click", function () {
      var openNow = document.body.classList.toggle("filters-open");
      ftog.setAttribute("aria-expanded", String(openNow));
      ftog.textContent = openNow ? "Hide filters" : "Filters";
      /* The table is below the panel, so its height changes when the panel
         opens. Repaint or the virtual rows sit at stale offsets. */
      paint();
    });
  }

  var stog = document.getElementById("statstoggle");
  if (stog) {
    stog.addEventListener("click", function () {
      var openNow = document.body.classList.toggle("stats-open");
      stog.setAttribute("aria-expanded", String(openNow));
      stog.textContent = openNow ? "Hide stats" : "Stats";
      /* This control exists only on phones, where the table keeps its 66vh
         viewport. Opening stats moves the table but does not resize its rows
         or viewport. Rebuilding those rows here forced synchronous layout
         of the newly opened panel and delayed the button's next paint. */
    });
  }

  document.getElementById("reset").addEventListener("click", function () {
    history.replaceState(null, '', location.pathname + location.search);
    window.RUGBY_LINK.notice('');
    resetAll();
  });

  document.getElementById("export").addEventListener("click", exportCSV);
  var tableGuide = document.querySelector(".tableguide");
  if (tableGuide) tableGuide.addEventListener("toggle", renderTable);

  /* ---- filter chips ---- */
  // Removing a filter can resize the summary or hide it completely.
  // Keep keyboard focus in view after layout, without chasing a later Tab.
  function revealFilterFocus(event) {
    if (event.detail !== 0) return;
    var target = document.activeElement;
    if (!target || target === document.body) return;
    requestAnimationFrame(function () {
      if (document.activeElement !== target) return;
      var box = target.getBoundingClientRect();
      var x = box.left + box.width / 2;
      var y = box.top + Math.min(box.height / 2, 16);
      if (target === wrap) {
        // Keep the column headings together with the start of the table.
        var table = wrap.closest('.matchtable');
        var bounds = table.getBoundingClientRect();
        if (bounds.top < 0 || box.top + 90 > innerHeight ||
            !wrap.contains(document.elementFromPoint(x, y))) {
          table.scrollIntoView({block: 'start', inline: 'nearest'});
        }
        return;
      }
      if (box.top < 4 || box.bottom > innerHeight - 4 ||
          !target.contains(document.elementFromPoint(x, y))) {
        target.scrollIntoView({block: "center", inline: "nearest"});
      }
    });
  }
  document.getElementById("chipset").addEventListener("click", function (e) {
    var b = e.target.closest("[data-chip]"); if (!b) return;
    var chipIndex = +b.getAttribute("data-chip"), restoreFocus = document.activeElement === b;
    var f = activeFilters()[chipIndex];
    if (!f) return;
    f.clear.forEach(function (k) {
      S[k] = (k === "dows") ? [] : DEFAULTS[k];
    });
    if (S.team === "") VIEWMODE = "fixture";
    syncControls(); refresh();
    if (restoreFocus) {
      var remaining = document.querySelectorAll('#chipset [data-chip]');
      if (remaining.length) remaining[Math.min(chipIndex,remaining.length-1)].focus({preventScroll:true});
      else {
        var show = document.querySelector('#chipset [data-pending-match] button');
        if (show) show.focus();
        else focusCurrentResults(true);
      }
      revealFilterFocus(e);
    }
  });
  document.getElementById("chipclear").addEventListener("click", function (e) {
    var restoreFocus = document.activeElement === this;
    history.replaceState(null, '', location.pathname + location.search);
    window.RUGBY_LINK.notice(''); resetAll();
    if (restoreFocus) { focusCurrentResults(true); revealFilterFocus(e); }
  });

  /* ---- row density ---- */
  document.getElementById("f-density").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-v]"); if (!b) return;
    DENSITY = b.dataset.v;
    savePrefs(); syncDisplayControls();
    drawerH = {};              // a density change re-flows every expander
    renderTable();
  });

  /* ---- fixture view vs team view ---- */
  document.getElementById("f-view").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-v]"); if (!b) return;
    VIEWMODE = b.dataset.v;
    savePrefs(); syncDisplayControls();
    /* RE-SORT. The away column becomes the OPPONENT column in team view, and
       the opponent is whichever side is not the selected team - so half the
       rows sort on a different name in one view than the other. Without this
       the heading said "Opponent A-Z" over an order that was still filed by
       the away side, which for Wales meant 190 inversions and a 400-row block
       under "W". A heading that lies about the order is worse than no sort. */
    view = sortView();
    renderTable();
  });

  /* ---- optional columns ---- */
  var colbtn = document.getElementById("colbtn");
  var colpanel = document.getElementById("colpanel");
  var colmenu = colbtn.closest(".colmenu");
  function showColumns(open) {
    colpanel.hidden = !open;
    colbtn.setAttribute("aria-expanded", String(open));
  }
  colbtn.addEventListener("click", function () {
    showColumns(colpanel.hidden);
  });
  function dismissColumnsOutside(e) {
    if (!colpanel.hidden && !colmenu.contains(e.target)) showColumns(false);
  }
  document.addEventListener("click", dismissColumnsOutside);
  document.addEventListener("focusin", dismissColumnsOutside);
  colmenu.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || colpanel.hidden) return;
    showColumns(false);
    colbtn.focus();
  });

  // The mobile layout hides the chooser. Keep its keyboard user at the
  // results controls, without moving focus away from any other widget.
  var phoneColumns = window.matchMedia("(max-width: 700px)");
  function leaveHiddenColumns() {
    showColumns(false);
    requestAnimationFrame(function () {
      if (phoneColumns.matches &&
          (document.activeElement === document.body || colmenu.contains(document.activeElement))) {
        document.getElementById("match-controls").focus();
      }
    });
  }
  colmenu.addEventListener("focusout", function (e) {
    if (!e.relatedTarget && phoneColumns.matches) leaveHiddenColumns();
  });
  phoneColumns.addEventListener("change", function () {
    if (!phoneColumns.matches) return;
    if (colmenu.contains(document.activeElement)) leaveHiddenColumns();
    else showColumns(false);
  });
  colpanel.addEventListener("change", function (e) {
    var cb = e.target.closest("input[data-col]"); if (!cb) return;
    OPT[cb.getAttribute("data-col")] = cb.checked;
    savePrefs(); renderTable();
  });

  /* ---- expand all / collapse all ---- */
  document.getElementById("expandall").addEventListener("click", function () {
    if (allOpen()) collapseAll(); else expandAll();
  });

  syncDisplayControls();
  // An invalid search must not leave a match in the URL for refresh()
  // to keep and open independently of the rejected filters.
  if (!readHash()) history.replaceState(null, '', location.pathname + location.search);
  syncControls();
  refresh();
  restoreFilterLayout();

  document.getElementById("loading").hidden = true;
  document.getElementById("app").hidden = false;
  paint();

  /* A link to one match opens it and scrolls to it. THIS HAS TO RUN AFTER THE
     APP IS UNHIDDEN. While #app is hidden the scroller's clientHeight is 0, so
     setting scrollTop does nothing and the virtual list paints almost no rows
     - the linked match was being opened into a viewport that did not exist
     yet, and the final paint then started again from the top. */
  openLinkedMatch();
}

function resetAll() {
  S.dateFrom=S.dateTo="";
  S.team = S.opp = S.country = S.city = S.venue = S.comp = "";
  S.side = S.wc = S.award = S.elig = S.result = S.mclass = S.full = "any";
  S.yearFrom = S.yearTo = S.marginMin = S.marginMax = null;
  S.oppRankMin = S.oppRankMax = null;S.rankSource="archive";S.neutralFilter=S.breakdownFilter="any";
  S.dows = [];
  S.sort = "date"; S.dir = -1;
  syncControls();
  refresh();
}

function syncControls() {
  ['f-year-from','f-year-to','f-margin-min','f-margin-max','f-oppr-min','f-oppr-max'].forEach(function(id) {
    var el = document.getElementById(id); el.setCustomValidity(''); el.removeAttribute('aria-invalid');
  });
  document.querySelectorAll('.numeric-error').forEach(function(el) { el.hidden = true; el.textContent = ''; });
  document.getElementById('f-rank-source').value=S.rankSource;
  document.getElementById('f-award').value=S.award;
  document.getElementById('f-neutral').value=S.neutralFilter;document.getElementById('f-breakdown').value=S.breakdownFilter;
  var rankPreset=S.oppRankMin===null&&S.oppRankMax===null?'':S.oppRankMin===S.oppRankMax&&[1,2,3,4,5].includes(S.oppRankMin)?String(S.oppRankMin):S.oppRankMin===1&&[5,10].includes(S.oppRankMax)?'top'+S.oppRankMax:'custom';
  document.getElementById('rank-preset').value=rankPreset;
  document.getElementById('rank-custom').hidden=rankPreset!=='custom';
  document.getElementById("f-team").value = S.team;
  document.getElementById("f-opp").value = S.opp;
  document.getElementById("f-country").value = S.country;
  var competition = document.getElementById('f-comp');
  // This saved selection is a group of matches, not a tournament in the picker.
  var selection = competition.querySelector('[data-saved-awards]');
  if (S.comp === aprilAwards && !selection) {
    selection = new Option(aprilAwards, aprilAwards);
    selection.dataset.savedAwards = 'true';
    selection.hidden = true;
    competition.add(selection);
  } else if (S.comp !== aprilAwards && selection) {
    selection.remove();
  }
  competition.value = S.comp;
  /* rebuilds City and Venue for whatever Country is now set, and re-applies
     their values - a deep link or a reset can change all three at once */
  syncVenuePickers();
  document.getElementById("f-year-from").value = S.yearFrom === null ? "" : S.yearFrom;
  document.getElementById("f-year-to").value = S.yearTo === null ? "" : S.yearTo;
  document.getElementById("f-margin-min").value = S.marginMin === null ? "" : S.marginMin;
  document.getElementById("f-margin-max").value = S.marginMax === null ? "" : S.marginMax;
  document.getElementById("f-oppr-min").value = S.oppRankMin === null ? "" : S.oppRankMin;
  document.getElementById("f-oppr-max").value = S.oppRankMax === null ? "" : S.oppRankMax;
  [["f-side", S.side], ["f-wc", S.wc], ["f-mclass", S.mclass],
   ["f-full", S.full],
   ["f-elig", S.elig], ["f-result", S.result]].forEach(function (p) {
    var box = document.getElementById(p[0]);
    [].forEach.call(box.children, function (c) {
      c.classList.toggle("on", c.dataset.v === p[1]);
    });
  });
  [].forEach.call(document.getElementById("f-dow").children, function (c) {
    c.classList.toggle("on", S.dows.indexOf(+c.dataset.v) !== -1);
  });
  [].forEach.call(document.getElementById("f-era").children, function (c) {
    c.classList.toggle("on", +c.dataset.from === S.yearFrom &&
                             +c.dataset.to === S.yearTo);
  });
}

/* Paint the display switches from the remembered preferences, so a reload
   shows the state it is actually in rather than the markup's defaults. */
function syncDisplayControls() {
  [].forEach.call(document.querySelectorAll("#f-density button"), function (b) {
    b.classList.toggle("on", b.dataset.v === DENSITY);
    b.setAttribute("aria-pressed", String(b.dataset.v === DENSITY));
  });
  [].forEach.call(document.querySelectorAll("#f-view button"), function (b) {
    var on = b.dataset.v === (teamView() ? "team" : "fixture");
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
  [].forEach.call(document.querySelectorAll("#colpanel input[data-col]"),
    function (cb) { cb.checked = !!OPT[cb.getAttribute("data-col")]; });
}

/* Clipboard, with a fallback: navigator.clipboard is unavailable on a
   file:// page in several browsers, which is exactly how he opens this. */
// Drawers can be rebuilt while the browser is answering a clipboard request.
// Keep a manual link tied to its match, including across a change of layout.
var matchCopies = new Map();
document.addEventListener('focusin', event => {
  if (event.target.matches('.match-copy-url')) event.target.select();
});
function matchCopyControl(link) {
  var copy = matchCopies.get(link);
  return '<div class="dnote match-copy">' +
    '<button type="button" class="linkbtn copylink" data-link="' + esc(link) +
      '">Copy a link to this match</button>' +
    ' <span class="share-status" role="status" aria-live="polite" aria-atomic="true">' +
      esc(copy?.message || '') + '</span>' +
    '<textarea rows="3" class="match-copy-url" aria-label="Link to this match" readonly' +
      (copy?.manual ? '>' + esc(copy.url) : ' hidden>') + '</textarea></div>';
}

async function copyText(text, btn) {
  const path = btn.dataset.link;
  const request = { url:text };
  matchCopies.set(path, request);
  const active = document.activeElement;
  btn.parentElement.querySelector('.share-status').textContent = '';
  try {
    await navigator.clipboard.writeText(text);
    request.message = 'Link copied.';
  } catch {
    request.manual = true;
    request.message = 'Automatic copy unavailable. Copy the link below.';
  }
  if (matchCopies.get(path) !== request) return;
  const current = () => Array.from(document.querySelectorAll('.drawer .copylink'))
    .find(el => el.dataset.link === path && el.getClientRects().length);
  const button = current();
  if (!button) {
    matchCopies.delete(path);
    return;
  }
  const group = button.parentElement;
  const input = group.querySelector('.match-copy-url');
  input.hidden = !request.manual;
  input.value = request.manual ? text : '';
  group.querySelector('.share-status').textContent = request.message;
  // Never take focus back from someone who has moved on to another action.
  if (request.manual && (document.activeElement === button ||
      (document.activeElement === active && active === document.body))) {
    input.focus();
    input.select();
    input.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  if (bodyEl.contains(button)) measureOpen();
  if (!request.manual) {
    setTimeout(() => {
      if (matchCopies.get(path) !== request) return;
      matchCopies.delete(path);
      const control = current();
      if (!control) return;
      control.parentElement.querySelector('.share-status').textContent = '';
      if (bodyEl.contains(control)) measureOpen();
    }, 3000);
  }
}

function matchFromHash(raw) {
  var h = (raw === undefined ? location.hash : raw).replace(/^#/, ""), out = null;
  h.split("&").forEach(function (p) {
    var at = p.indexOf('=');
    if (at >= 0) {
      try {
        if (decodeURIComponent(p.slice(0, at)) !== 'match') return;
        var value = decodeURIComponent(p.slice(at + 1));
        out = /^\d+$/.test(value) ? Number(value) : value || null;
      } catch (_) { out = null; }
    }
  });
  return out;
}

// ---------------------------------------------- shareable / bookmarkable
var HASH_KEYS = ["dateFrom","dateTo","rankSource", "neutralFilter", "breakdownFilter", "team", "opp", "side", "yearFrom", "yearTo", "country",
                 "city", "venue", "comp", "wc", "award", "elig", "mclass", "full", "result",
                 "marginMin", "marginMax", "oppRankMin", "oppRankMax",
                 "sort", "dir"];
var writingHash = false;

function writeHash() {
  var parts = [];
  HASH_KEYS.forEach(function (k) {
    var v = S[k];
    if (v === "" || v === null || v === "any") return;
    if (k === "rankSource" && v === "archive") return;
    if (k === "sort" && v === "date") return;
    if (k === "dir" && v === -1) return;
    parts.push(k + "=" + encodeURIComponent(v));
  });
  if (S.dows.length) parts.push("dows=" + S.dows.join(","));
  /* A match= deep link survives a filter change: the reader followed a link to
     one match, and changing a filter should not silently drop it from the URL
     they might copy next. */
  var m = matchFromHash();
  if (m !== null) parts.push("match=" + encodeURIComponent(m));
  writingHash = true;
  var h = parts.length ? "#" + parts.join("&") : "";
  if (location.hash !== h || (!h && location.href.endsWith("#"))) {
    history.replaceState(null, "", location.pathname + location.search + h);
    window.dispatchEvent(new Event('rugby:view-changed'));
  }
  writingHash = false;
}

/* Takes the hash string as an ARGUMENT, because by the time this runs on a
   hashchange the hash may no longer say what the reader typed - see the
   listener below. */
function readHash(raw) {
  var oldGround = 'Kalevi Keskstaadion';
  var oldCity = 'Yverdon', oldSwissGround = 'Stade Yverdon';
  var previousGrounds = [
    {from:'Kai Tak Sports Park', to:'Kai Tak Stadium',
     note:'Hong Kong played Japan XV at Kai Tak Stadium in October 2025. This search now uses the main stadium and excludes the separate youth ground.'},
    {from:'Incheon Namdong Asiad Rugby Field', to:'Namdong Asiad Rugby Stadium',
     note:'This search now uses the common name Namdong Asiad Rugby Stadium for all matches at the ground.'},
    {from:'Incheon Munhak Stadium', to:'Namdong Asiad Rugby Stadium',
     note:'Korea played Hong Kong at Namdong Asiad Rugby Stadium in July 2025. This search now shows all matches there.'},
    {from:'Sepp-Doll- Stadion', to:'Sepp-Doll-Stadion',
     note:'We corrected the spacing in Sepp-Doll-Stadion. This search includes both spellings.'},
    {from:'Atatürk Olympic Stadium', to:'Atatürk Olympic Stadium (athletics field)',
     note:'The Istanbul matches took place on the athletics field at the stadium complex. This search includes both listings.'}
  ].filter(function (entry) {
    return !LK.stadium.includes(entry.from) && LK.stadium.includes(entry.to);
  });
  var oldJurongCity = 'Jurong West';
  var oldHakunila = 'Hakunila Sports Park';
  var oldValmiera = 'Valmeira', oldLatvianGround = 'Valmiera Daliņu Stadions';
  var formerFinals = '2026 Rugby Europe International Championship';
  var formerAwards = '2023 Rugby Europe International Championship';
  var L=window.RUGBY_LINK, schema={team:L.team(D),opp:L.team(D),dateFrom:L.date,dateTo:L.date,
    country:L.choice(['','Korea'].concat(LK.country)),city:L.choice(['','Tallinn',oldCity,oldValmiera,oldJurongCity].concat(LK.city)),venue:L.choice(['',oldGround,oldSwissGround,oldLatvianGround,oldHakunila].concat(previousGrounds.map(function (entry) { return entry.from; }),LK.stadium)),comp:L.choice(['',formerFinals,formerAwards,aprilAwards].concat(competitionChoices)),
    side:L.choice(['any','home','away','neutral']),result:L.choice(['any','W','D','L']),rankSource:L.choice(['archive','world']),
    sort:L.choice(Object.keys(SORTERS).concat(Object.keys(TEXT_SORT),['result'])),dir:function(v){return v==='1'||v==='-1'?+v:undefined;},
    dows:function(v){if(!v)return [];var a=v.split(',');return a.every(function(n){return /^[0-6]$/.test(n);})?Array.from(new Set(a.map(Number))):undefined;}
  };
  ['wc','award','elig','full','neutralFilter','breakdownFilter'].forEach(function(k){schema[k]=L.choice(['any','0','1']);});
  schema.mclass=L.choice(['any','0','1','2','3','4']);
  ['yearFrom','yearTo'].forEach(function(k){schema[k]=L.integer(1,9999);});
  ['marginMin','marginMax'].forEach(function(k){schema[k]=L.integer(0,100000);});
  ['oppRankMin','oppRankMax'].forEach(function(k){schema[k]=L.integer(1,TEAMS.length);});
  // Include the match in conflict detection without treating it as a filter.
  schema.match = function (v) { return v; };
  var patch=L.parse(raw===undefined?location.hash:raw,schema,[['dateFrom','dateTo'],['yearFrom','yearTo'],['marginMin','marginMax'],['oppRankMin','oppRankMax']]);
  if(patch===null)return false;
  delete patch.match;
  if (patch.team && patch.team === patch.opp) {
    L.notice('This link selects the same Team and Opponent. Choose different teams. Your current filters are unchanged.');
    return false;
  }
  // The old competition label covered exactly four matches on finals day.
  // Keep that scope on old links without widening a narrower date search.
  var finalsLink = patch.comp === formerFinals && !LK.competition.includes(formerFinals);
  if (finalsLink) {
    var finalsDay = '2026-03-15';
    if ((patch.dateFrom && patch.dateFrom > finalsDay) ||
        (patch.dateTo && patch.dateTo < finalsDay) ||
        (patch.yearFrom && patch.yearFrom > 2026) ||
        (patch.yearTo && patch.yearTo < 2026)) {
      L.notice('The dates in this link exclude finals day, 15 March 2026. Your filters are unchanged.');
      return false;
    }
    patch.comp = '2026 Rugby Europe Championship';
    patch.dateFrom = patch.dateTo = finalsDay;
  }
  // Check the city and country against the current ground name.
  var oldKorea = patch.country === 'Korea' && !LK.country.includes('Korea') && LK.country.includes('South Korea');
  if (oldKorea) patch.country = 'South Korea';
  // Earlier links paired this La Plata ground with Buenos Aires.
  // Leave Buenos Aires searches alone unless this exact pair has retired.
  var wasHirschi = patch.venue === 'Estadio Jorge Hirschi' && patch.city === 'Buenos Aires' &&
    !ROWS.some(function (r) {
      return LK.stadium[r[F.stadium]] === patch.venue && LK.city[r[F.city]] === patch.city;
    });
  if (wasHirschi) patch.city = 'La Plata';
  var groundChange = previousGrounds.find(function (entry) { return patch.venue === entry.from; });
  if (groundChange) patch.venue = groundChange.to;
  // Bookmarks used both the park and the name of the rugby pitch within it.
  var wasHakunila = patch.venue === oldHakunila && !LK.stadium.includes(oldHakunila);
  if (wasHakunila) patch.venue = 'Ruutisavu Areena';
  // The only ground previously indexed under this district was Jurong West Stadium.
  // Preserve its scope even if we later add other Singapore stadiums.
  var wasJurong = patch.city === oldJurongCity && !LK.city.includes(oldJurongCity);
  if (wasJurong) {
    var jurongGround = 'Jurong West Stadium';
    if ((patch.country && patch.country !== 'Singapore') ||
        (patch.venue && patch.venue !== jurongGround) ||
        !LK.city.includes('Singapore') || !LK.stadium.includes(jurongGround)) {
      L.notice('The locations in this link do not go together in the archive. Your filters are unchanged.');
      return false;
    }
    patch.city = 'Singapore';
    patch.venue = jurongGround;
  }
  // Resolve former spellings before checking the location combination.
  var wasValmiera = patch.city === oldValmiera && !LK.city.includes(oldValmiera);
  var wasDalina = patch.venue === oldLatvianGround && !LK.stadium.includes(oldLatvianGround);
  if (wasValmiera) patch.city = 'Valmiera';
  if (wasDalina) patch.venue = 'Jana Dalina Stadions';
  // These two retired labels identify the same town and ground.
  // Stade Municipal alone would also select matches in Toulouse.
  var renameCity = patch.city === oldCity && !LK.city.includes(oldCity);
  var renameGround = patch.venue === oldSwissGround && !LK.stadium.includes(oldSwissGround);
  if (renameCity || renameGround) {
    if (renameCity) patch.city = 'Yverdon-les-Bains';
    if (renameGround) patch.venue = 'Stade Municipal';
    if ((patch.country && patch.country !== 'Switzerland') ||
        (patch.city && patch.city !== 'Yverdon-les-Bains') ||
        (patch.venue && patch.venue !== 'Stade Municipal')) {
      L.notice('The locations in this link do not go together in the archive. Your filters are unchanged.');
      return false;
    }
    patch.country = 'Switzerland';
    patch.city = 'Yverdon-les-Bains';
  }
  // Reject incompatible place names before the cascading pickers can
  // silently discard one of them and broaden a shared search.
  // Tallinn and Kalevi are real search terms again. Only offer a correction
  // when the teams and dates fit a displaced fixture and no current one.
  var nationalField = 'Estonian National Cricket and Rugby Field';
  function estoniaTarget(venue, id) {
    var team = patch.team && teamIndexOf(patch.team);
    var opp = patch.opp && teamIndexOf(patch.opp);
    var stadium = LK.stadium.indexOf(venue);
    var city = LK.city.indexOf('Tallinn');
    return ROWS.some(function (row, i) {
      if (id && row[F.match_id] !== id) return false;
      if (venue ? row[F.stadium] !== stadium : row[F.city] !== city) return false;
      if (patch.team && row[F.home] !== team && row[F.away] !== team) return false;
      if (patch.opp && row[F.home] !== opp && row[F.away] !== opp) return false;
      return (!patch.yearFrom || YEAR[i] >= patch.yearFrom) &&
        (!patch.yearTo || YEAR[i] <= patch.yearTo) &&
        (!patch.dateFrom || row[F.date] >= patch.dateFrom) &&
        (!patch.dateTo || row[F.date] <= patch.dateTo);
    });
  }
  if (patch.venue === oldGround && (!patch.country || patch.country === 'Estonia') &&
      (!patch.city || patch.city === 'Tallinn') && !estoniaTarget(oldGround) &&
      estoniaTarget(nationalField, 'EST-NOR-2026-05-02-001')) {
    L.notice('Kalevi Keskstaadion was listed in error for Estonia v Norway on 2 May 2026. The match was played in Tiskre. Your filters are unchanged.');
    var link = document.createElement('a');
    link.href = '#match=EST-NOR-2026-05-02-001';
    link.textContent = 'Open the corrected match';
    document.getElementById('link-notice').append(document.createElement('br'), link);
    return false;
  }
  // Before the venue review five games at this field used Tallinn.
  // Offer the corrected location without replacing an active search.
  if (patch.city === 'Tallinn' && (patch.venue === nationalField ||
      (!patch.venue && !estoniaTarget() && estoniaTarget(nationalField)))) {
    if ((patch.country && patch.country !== 'Estonia') || (patch.venue && patch.venue !== nationalField)) {
      L.notice('The locations in this link do not go together in the archive. Your filters are unchanged.');
      return false;
    }
    L.notice('The national cricket and rugby field is in Tiskre, outside Tallinn. Your filters are unchanged.');
    var corrected = Object.assign({}, patch, {city:'Tiskre', venue:nationalField});
    var target = '#' + Object.keys(corrected).filter(function (k) {
      return corrected[k] != null && corrected[k] !== '';
    }).map(function (k) { return k + '=' + encodeURIComponent(corrected[k]); }).join('&');
    var route = document.createElement('a');
    route.href = target;
    route.textContent = 'Search this ground in Tiskre';
    route.addEventListener('click', function () { L.notice(''); });
    document.getElementById('link-notice').append(document.createElement('br'), route);
    return false;
  }
  if ([patch.country, patch.city, patch.venue].filter(Boolean).length > 1) {
    var ci = LK.country.indexOf(patch.country);
    var cy = LK.city.indexOf(patch.city);
    var ground = LK.stadium.indexOf(patch.venue);
    if (!ROWS.some(function (row) {
      return (ci < 0 || row[F.country] === ci) &&
        (cy < 0 || row[F.city] === cy) &&
        (ground < 0 || row[F.stadium] === ground);
    })) {
      L.notice('The locations in this link do not go together in the archive. Check the country, city and stadium. Your filters are unchanged.');
      return false;
    }
  }
  var updates = [];
  if (oldKorea) updates.push('Matches previously filed under Korea are now included under South Korea.');
  if (wasHirschi) updates.push('Estadio Jorge Hirschi is in La Plata. This search now uses the corrected city.');
  if (groundChange) updates.push(groundChange.note);
  if (wasHakunila) {
    updates.push('Ruutisavu Areena is the rugby ground in Hakunila Sports Park. This search includes both names. Other filters still apply.');
  }
  if (wasJurong) {
    updates.push('We now list Jurong West Stadium under Singapore. This search includes all matches at the ground that meet your other filters.');
  }
  if (wasValmiera || wasDalina) {
    updates.push('We corrected the spelling of Valmiera and now list the ground as Jana Dalina Stadions. This search includes both spellings. Other filters still apply.');
  }
  if (patch.comp === formerAwards && !LK.competition.includes(formerAwards)) {
    patch.comp = aprilAwards;
    updates.push('These four results were awarded without play in Conference 1 North and South. This saved search keeps the four original fixtures and any other filters.');
  }
  if (renameCity || renameGround) {
    updates.push('We now list Stade Yverdon as Stade Municipal in Yverdon-les-Bains, Switzerland. This search includes matches listed under both names.');
  }
  if (finalsLink) {
    updates.push('The finals are now part of the 2026 Rugby Europe Championship. This link keeps 15 March selected. Clear the date to include earlier rounds.');
  }
  if (updates.length) L.notice(updates.join(' '));
  Object.assign(S,LINK_DEFAULTS,{dows:[]},patch);return true;
}

function restoreReview(saved) {
  const box = document.getElementById(saved.box);
  if (!saved.insight && !box?.matches('.chart-reviews')) return;
  const index = rowForExcel(matchFromHash(new URL(saved.source).hash));
  if (!saved.wasOpen && open[index]) toggleRow(index, false);
  if (saved.insight && saved.wasOpen && !open[index] && !window.__MOBILE_MATCH_OPEN &&
      index >= 0 && view.includes(index)) toggleRow(index, true);
  let link;
  if (saved.insight) {
    link = window.RugbyInsights.restore(saved.insight, saved.source);
    if (!link) return;
  } else {
    window.FilterCharts.restoreChart(saved.chart);
    link = Array.from(box.querySelectorAll('a')).find(a => a.href === saved.source);
    if (!link || box.hidden) return;
    box.open = true;
  }
  requestAnimationFrame(() => {
    if (location.href !== saved.url || !link.getClientRects().length) return;
    link.focus({preventScroll:true});
    link.scrollIntoView({block:'center',inline:'nearest'});
  });
}

// Editing filters or closing the other record can replace its URL.
// The source entry still knows which link the reader followed. A traversal
// can fire both popstate and hashchange, or just popstate for identical URLs.
let comparisonFrame;
function queueComparisonReturn(saved) {
  cancelAnimationFrame(comparisonFrame);
  comparisonFrame = requestAnimationFrame(() => {
    if (history.state?.archiveReturn?.source === saved.source) restoreComparison(saved);
  });
}

// Visiting the very match already named in a shared URL has no hashchange.
let rejectedSearchURL;
window.addEventListener('popstate', event => {
  // Restoring the previous URL after a bad link can leave two identical
  // history entries. Back between them has no hashchange to clear the alert.
  if (rejectedSearchURL === location.href) window.RUGBY_LINK.notice('');
  rejectedSearchURL = undefined;
  const comparison = event.state?.archiveReturn;
  if (comparison?.kind === 'comparison' && comparison.url === location.href) {
    queueComparisonReturn(comparison);
    return;
  }
  const saved = event.state?.reviewReturn;
  if (saved?.url === location.href && saved.destination === saved.url) restoreReview(saved);
  if ((event.state?.sameReviewURL || event.state?.sameChartURL) &&
      (event.state.chartVisit || event.state.statsVisit) === matchFromHash()) openLinkedMatch();
});
window.addEventListener("hashchange", function (event) {
  if (writingHash) return;
  /* READ THE HASH BEFORE resetAll TOUCHES IT. resetAll() calls refresh(),
     refresh() calls writeHash(), and writeHash() overwrites location.hash from
     the freshly-defaulted state - so by the time readHash() ran, the thing it
     was meant to read had already been replaced by an empty one. Pasting a
     shared link into a tab that was already open therefore cleared every
     filter and looked like the link was broken. It had been that way since the
     hash was introduced; nothing caught it because a link opened in a NEW tab
     is a load, not a hashchange, and that is how it was always tested. */
  // A link to a match in this document changes just the fragment.
  // Returning to its search does not fire pageshow.
  let saved = history.state?.archiveReturn;
  if (!saved) {
    try { saved = window.navigation?.currentEntry?.getState()?.coverageReturn; }
    catch { /* Navigation state is optional. */ }
  }
  const returning = saved?.url === location.href;
  const fromCoverage = returning && saved.kind === 'coverage' && saved.source === event.oldURL;
  const fromRecovery = returning && saved.kind === 'recovery';
  const oldMatch = event.oldURL && matchFromHash(new URL(event.oldURL).hash);
  const leavingMatch = oldMatch != null && rowForExcel(oldMatch) >= 0 &&
    (document.activeElement === document.body ||
     !!document.activeElement?.closest('#tablewrap, dialog.mobile-match'));
  var raw = location.hash;
  if (!readHash(raw)) {
    // writeHash would retain the *incoming* match, even though we kept
    // the previous filters. Restore the whole previous selection together.
    const oldHash = event.oldURL ? new URL(event.oldURL).hash : '';
    history.replaceState(null, '', location.pathname + location.search + oldHash);
    rejectedSearchURL = location.href;
    // A pasted search may arrive while the reader is far down the results.
    requestAnimationFrame(function () {
      var note = document.getElementById('link-notice');
      if (!note || note.hidden) return;
      var box = note.getBoundingClientRect();
      if (box.top < 0 || box.bottom > innerHeight) {
        note.scrollIntoView({block:'center',inline:'nearest'});
      }
    });
    return;
  }
  // This is a new navigation. The new link handles its own lookup and focus.
  clearMatchNotice();
  syncControls();
  refresh();
  restoreFilterLayout();
  const review = history.state?.reviewReturn;
  // A filter edit in the match view replaces its URL, but Back still
  // belongs to the saved statistics link on this history entry.
  if (review?.url === location.href && (review.insight || review.destination === event.oldURL)) {
    restoreReview(review);
    return;
  }
  if (returning && saved.kind === 'comparison') {
    // Let the phone close the previous dialog before reopening the source row.
    queueComparisonReturn(saved);
    return;
  }
  openLinkedMatch(raw, undefined, leavingMatch && !fromRecovery && !fromCoverage);
  if (fromCoverage || fromRecovery) {
    if (fromCoverage && history.state?.archiveReturn) {
      try {
        const state = { ...history.state };
        delete state.archiveReturn;
        history.replaceState(state, '');
      } catch { /* Restricted history storage. */ }
    }
    const url = location.href;
    requestAnimationFrame(() => {
      // Closing a match on a narrower layout can leave focus inside its
      // hidden dialog for one frame. Preserve any real focus change.
      const focused = document.activeElement;
      if (location.href !== url || (focused !== document.body &&
          !focused?.closest('dialog.mobile-match:not([open])'))) return;
      const link = Array.from(document.querySelectorAll(fromRecovery
        ? '#chipset [data-pending-match] a'
        : '#selection-coverage:not([hidden]) a')).find(a => a.href === saved.source);
      if (link?.href !== saved.source || !link.getClientRects().length) return;
      if (saved.chart && (fromCoverage || saved.chart.mode === 'charts')) window.FilterCharts.restoreChart(saved.chart);
      link.focus({preventScroll:true});
      // Nearest-edge scrolling can round the last fraction of a pixel away.
      // Leave room for the focus outline when returning to a coverage link.
      const rect = link.getBoundingClientRect();
      const atEdge = fromCoverage && (rect.top < 8 || rect.bottom > innerHeight - 8);
      link.scrollIntoView({block:atEdge ? 'center' : 'nearest',inline:'nearest'});
    });
  }
});

// -------------------------------------------------------------- CSV out
function exportCSV() {
  /* The export always contains every column for every filtered match, one row
     per match, whatever is open on screen. Expanding a row is a view state,
     never a data state - so the drawer's contents are columns here, not extra
     rows. */
  var bdHead = [];
  ["Home", "Away"].forEach(function (side) {
    BD_HEAD.slice(0, HALF).forEach(function (h) { bdHead.push(side + " " + h); });
  });
  if (BO.length) bdHead = BO.map(window.RUGBY_CSV.breakdownHeading);
  // Bundle only published times and their qualifications. Export must give
  // the same result whether or not someone opened a match before downloading.
  var clocks = D.scheduled_kickoffs;
  var timeHead = clocks ? ["Scheduled kick-off (local)", "Kick-off note"] : [];
  var head = ["Date", "Day", "Home", "Home Score", "Away Score", "Away",
              "Result (" + (perspectiveName() || "home") + ")", "Margin", "Competition",
              "Trophy", "Match Type", "Stadium", "City", "Country", "Attendance",
              "Neutral", "World Cup", "Counts for rankings", "Full international",
              "Sides",
              "Home rank before",
              "Home rating before", "Away rank before", "Away rating before"]
             .concat(bdHead, ["Venue note", "Attendance context", "Record review"], timeHead, ["Date uncertain", "Match ID"]);
  var q = window.RUGBY_CSV.quote;
  var out = [head.map(q).join(",")];
  for (var k = 0; k < view.length; k++) {
    var i = view[k], r = ROWS[i];
    /* 167 dates are typed as text in the workbook and could mean two different
       days, so the table prints no weekday for them. The export must not
       assert what the table refuses to. */
    var b = BREAK[i] || [];
    var issue = matchReview(r);
    var contextCells = [venueNote(r, issue), crowdLabel(r), issue ? issue.title : ""];
    var start = clocks && clocks[r[F.match_id]];
    var timeCells = clocks ? (start || ["", ""]) : [];
    var bd = [];
    for (var c2 = 0; c2 < HALF * 2; c2++) {
      bd.push(b.length > c2 ? b[c2] : "");
    }
    out.push([r[F.date], reviewRules.uncertainDate(r) ? "" : DAYS[DOW[i]],
      homeName(r), r[F.home_score],
      r[F.away_score], awayName(r), outcome(r), r[F.margin],
      r[F.competition] === null ? "" : LK.competition[r[F.competition]],
      r[F.trophy] === null ? "" : LK.trophy[r[F.trophy]],
      r[F.match_type] === null ? "" : LK.match_type[r[F.match_type]],
      r[F.stadium] === null ? "" : LK.stadium[r[F.stadium]],
      r[F.city] === null ? "" : LK.city[r[F.city]],
      r[F.country] === null ? "" : LK.country[r[F.country]],
      r[F.attendance] === null ? "" : r[F.attendance],
      r[F.neutral] ? "TRUE" : "FALSE", r[F.world_cup] ? "TRUE" : "FALSE",
      r[F.eligible] ? "TRUE" : "FALSE",
      r[F.full_intl] === null ? "" : (r[F.full_intl] ? "TRUE" : "FALSE"),
      MCLASS_LONG[r[F.match_class]],
      r[F.home_rank_before] === null ? "" : r[F.home_rank_before],
      window.RUGBY_CSV.rating(r[F.home_rating_before]),
      r[F.away_rank_before] === null ? "" : r[F.away_rank_before],
      window.RUGBY_CSV.rating(r[F.away_rating_before])]
      .concat(bd, contextCells, timeCells, [reviewRules.uncertainDate(r) ? "TRUE" : "FALSE", r[F.match_id]]).map(q).join(","));
  }
  var details = [
    ['Tool', 'Super Filter'],
    ['Filters', activeFilters().map(function (f) { return f.label; }).join('; ') || 'All recorded matches'],
    ['Result perspective', perspectiveName() || 'Home team'],
    ['Rating precision', 'Two decimal places for exported ratings; calculations retain stored precision']
  ];
  details = details.concat(window.RUGBY_RELATED_TEAMS.exportNotes([S.team, S.opp], TEAMS));
  var awards = view.filter(function (i) { return unplayedAward(ROWS[i]); });
  if (awards.length) {
    details.push(["Awarded results", awards.length + (awards.length === 1 ? " result was" : " results were") +
      " awarded without play. See Match Type. Dates and venues for these entries are listings. " +
      "No scoring events or attendance apply."]);
  }
  // Use the same selection for the crowd caveats as for the exported rows.
  var describedCrowds = new Set();
  function selectedCrowd(id, expected) {
    var i = rowForExcel(id);
    var selected = i >= 0 && view.indexOf(i) >= 0 && ROWS[i][F.attendance] === expected;
    if (selected) describedCrowds.add(id);
    return selected;
  }
  if (selectedCrowd('BHR-JOR-2025-05-23-001', 2000)) {
    details.push(['Bahrain crowd', 'Asie Rugby reported 2,000 spectators for Bahrain v Jordan on 23 May 2025. The figure may be rounded.']);
  }
  if (selectedCrowd('PER-CRI-2023-10-21-001', 400)) {
    details.push(['Lima crowd estimate', 'The host university estimated about 400 spectators for Peru v Costa Rica on 21 October 2023.']);
  }
  if (selectedCrowd('GIB-SWE-2026-03-21-001', 750)) {
    details.push(['Gibraltar crowd estimate', 'Gibraltar v Sweden on 21 March 2026. The Gibraltar Chronicle estimated about 750 spectators.']);
  }
  if (selectedCrowd('GIB-FIN-2026-01-10-001', null)) {
    details.push(['Gibraltar crowd lower bound', 'Gibraltar v Finland on 10 January 2026. The Gibraltar Chronicle reported more than 700 spectators. The exact attendance is unknown.']);
  }
  if (selectedCrowd('CHL-BRA-2024-10-06-001', null)) {
    var pintana = ROWS[rowForExcel('CHL-BRA-2024-10-06-001')];
    if (pintana[F.date] === '2024-10-06' && context(pintana).stadium === 'Estadio Municipal de La Pintana' &&
        homeName(pintana) === 'Chile' && awayName(pintana) === 'Brazil') {
      details.push(['La Pintana crowd', 'Chile v Brazil on 6 October 2024. Vilas Radio reported more than 10,000 spectators. Emol lists a 5,000 capacity. The attendance is disputed.']);
    }
  }
  var medellin = rowForExcel('VEN-COL-2024-09-29-001');
  if (medellin >= 0 && view.indexOf(medellin) >= 0 && medellinHostReview(ROWS[medellin])) {
    details.push(['Medellín venue', 'Colombia hosted Venezuela on 29 September 2024. The archive treats the match as neutral. This is under review.']);
  }
  if (selectedCrowd('GEO-NZXV-2024-11-10-001', 14000)) {
    details.push(['Montpellier crowd', 'Georgia v All Blacks XV on 10 November 2024. RugbyPass and Midi Olympique reported 14,000 spectators. The figure may be rounded.']);
  }
  if (selectedCrowd('MNE-KOS-2024-04-14-001', 500)) {
    details.push(['Bar crowd', 'Montenegro v Kosovo on 14 April 2024. The match sheet lists 500 spectators. Women’s sevens was advertised at the same ground that morning. The count may cover both events.']);
  }
  if (selectedCrowd('UKR-CZE-2024-03-23-001', 1500)) {
    details.push(['Havířov crowd', 'Ukraine v Czechia on 23 March 2024. The match sheet lists 1,500. A later youth game was advertised at the same ground. The figure may cover both matches.']);
  }
  if (selectedCrowd('CZE-CHE-2024-03-09-001', 600)) {
    details.push(['Prague crowd', 'Czechia v Switzerland on 9 March 2024. The match sheet lists 600. A later youth game was advertised at the same ground. The figure may cover both matches.']);
  }
  if (selectedCrowd('CHE-UKR-2024-04-13-001', 2500)) {
    details.push(['Zurich crowd', 'Switzerland v Ukraine on 13 April 2024. The match sheet lists 2,500 spectators and Suisse Rugby reports 2,000. Three games shared the programme. The count may cover more than one match.']);
  }
  if (selectedCrowd('SWE-UKR-2024-04-06-001', 1200)) {
    details.push(['Trelleborg crowd', 'Sweden v Ukraine on 6 April 2024. The match sheet lists 1,200 spectators. The Rugby Paper reports more than 1,200.']);
  }
  if (selectedCrowd('BRA-PRY-2024-08-18-001', 1000)) {
    details.push(['São Paulo crowd', 'Brazil v Paraguay on 18 August 2024 drew about 1,000 spectators according to RugbyPass. This is an estimate.']);
  }
  if (selectedCrowd('ESP-URY-2024-11-09-001', 3800)) {
    details.push(['Madrid crowd', 'Spain v Uruguay on 9 November 2024 drew an estimated 3,800 spectators.']);
  }
  if (selectedCrowd('ROU-CAN-2024-11-16-001', null)) {
    details.push(['Bucharest crowd', 'Romania v Canada on 16 November 2024 drew more than 4,500 spectators. The exact figure is unknown.']);
  }
  var chamberyJapan = selectedCrowd('JPN-URY-2024-11-16-001', null);
  var chamberyUSA = selectedCrowd('USA-TON-2024-11-16-001', null);
  if (chamberyJapan || chamberyUSA) {
    details.push(['Chambéry crowd', 'The city reported 6,000 spectators for the double-header on 16 November 2024. Separate figures for Japan v Uruguay and USA v Tonga are unknown.']);
  }
  // Report ranges and shared gates as notes even when every exact crowd is blank.
  var hasCrowds = view.some(function (n) { return ROWS[n][F.attendance] != null; });
  if (hasCrowds || D.crowd_labels) {
    var crowdNote = hasCrowds
      ? 'Attendance may include estimates. See match details for sources and uncertainty.'
      : 'No individual attendance figure is available. See match details for the reported context.';
    // Keep the shared figure attached to one fixture in numeric exports.
    var osaka = rowForExcel('FJI-JPN-2024-09-21-001');
    if (osaka >= 0 && view.indexOf(osaka) >= 0 && ROWS[osaka][F.attendance] === 14437 &&
        ROWS[osaka][F.date] === '2024-09-21') {
      describedCrowds.add('FJI-JPN-2024-09-21-001');
      crowdNote += ' The 14,437 listed for Fiji v Japan on 21 September 2024 covers both matches at Hanazono.';
    }
    // A null-bound label describes missing attendance and cannot supply a number.
    // A missing lookup (older dataset) still leaves the general warning.
    var selectedNotes = [];
    if (D.crowd_labels) view.forEach(function (n) {
      var row = ROWS[n], id = row[F.match_id], note = crowdLabel(row);
      if (note && !describedCrowds.has(id)) {
        selectedNotes.push(id + ' — ' + note);
      }
    });
    // Keep the preamble short for large exports.
    if (selectedNotes.length > 5) {
      crowdNote += ' For ' + selectedNotes.length + ' additional attendance notes, check Attendance context on each row or join Match ID to match_id in https://rugbyarchive.github.io/data/match-notes.csv.';
    } else if (selectedNotes.length) {
      details.push([selectedNotes.length === 1 ? 'Attendance note' : 'Attendance notes', selectedNotes.join('; ')]);
    }
    if (hasCrowds || selectedNotes.length) details.push(['Crowd figures', crowdNote]);
  }
  if (SC && view.some(function (n) { return ROWS[n][F.date] < (SC.comparison_from || '1891-01-01'); })) {
    details.push(['Early scores', 'Before 1891, recorded figures may represent goals, points or a result marker. See the match details for the scoring unit and disputed results.']);
  }
  selectionCoverage().forEach(function (gap) { details.push(reviewRules.coverageNote(gap)); });
  var reviews = [];
  view.forEach(function (n) {
    var r = ROWS[n], issue = matchReview(r);
    if (issue) reviews.push(reviewRules.exportNote(r, issue));
    if (SC && r[F.date] < (SC.comparison_from || '1891-01-01')) {
      var reading = earlyScoreFields(r, BREAK[n]);
      if (reading && reading[0] === 'Goals only' && r[F.match_id] === 'WAL-NOEN-1882-01-14-001') {
        details.push(['Unconfirmed conversion', r[F.match_id] + ' — ' + reading[1]]);
      } else if (reading && reading[0] === 'Result disputed') {
        details.push(['Disputed result', r[F.match_id] + ' — ' + reading[1]]);
      }
    }
  });
  if (reviews.length) details.push(['Records under review', reviews.join('; ') + '. See match details for the sources.']);
  window.RUGBY_CSV.download(out, "nucks-rugby-archive-filtered.csv", details);
}

// expose a tiny hook so the build can be tested from outside the page
window.__ARCHIVE = {
  correspondingAction: function (root, previous) {
    return findMatchAction(root, matchActionKey(previous));
  },
  matchDetail: function (i) {
    if (!Number.isInteger(i) || i < 0 || i >= N) return null;
    var r = ROWS[i];
    return {html:drawerHTML(i),id:r[F.match_id],date:fmtDate(r[F.date]) + (unplayedAward(r) ? " · Awarded without play" : ""),
      title:homeName(r)+' '+r[F.home_score]+' – '+r[F.away_score]+' '+awayName(r)};
  },
  dismissMatchLink: dismissMatchLink,
  // A phone dialog can outlive a change in row height. The old scroll
  // offset may now point to another fixture outside the rendered slice.
  matchTrigger: function (i) {
    var position = view.indexOf(i);
    if (position < 0) return null;
    var selector = '[data-exp="' + i + '"]';
    paint();
    var button = bodyEl.querySelector(selector);
    if (button) return button;
    wrap.scrollTop = Math.max(0, yOf(position) - ROW_H * 2);
    paint();
    return bodyEl.querySelector(selector);
  },
  linkedRow: function () {
    // Rotating a phone must not accept the invitation to open a match.
    if (document.querySelector('#chipset [data-pending-match]')) return -1;
    var i = rowForExcel(matchFromHash());
    return view.indexOf(i) >= 0 ? i : -1;
  },
  // Only carry an open row from the visible results into the phone dialog.
  focusedOpenMatch: function (control) {
    // Carry a manual selection when the delayed result is in the list.
    // A link hidden by filters still requires an explicit filter change.
    if (!control || !bodyEl.contains(control)) return -1;
    var drawer = control.closest('.drawer');
    var i = drawer ? Number(drawer.id.slice(4)) :
      control.hasAttribute('data-exp') ? Number(control.getAttribute('data-exp')) : -1;
    var pending = document.querySelector('#chipset [data-pending-match]');
    if (pending && (!pending.querySelector('button') ||
        (ROWS[i] && pending.dataset.pendingMatch === ROWS[i][F.match_id]))) return -1;
    return open[i] && view.indexOf(i) >= 0 ? i : -1;
  },
  restoreWideMatch: function (i) {
    if (ROWS[i] && !window.__MOBILE_MATCH_OPEN) gotoMatch(ROWS[i][F.match_id]);
  },
  collapseRow: function (i) { toggleRow(i, false); },
  copyMatchLink: function (button) {
    copyText(new URL(button.getAttribute('data-link'),location.href).href,button);
  },
  setFilters: function (patch) {
    Object.keys(patch).forEach(function (k) { S[k] = patch[k]; });
    syncControls(); refresh();
    return { count: view.length };
  },
  reset: resetAll,
  stats: function () { return analyse(view); },
  state: function () { return S; },
  rowsOut: function (n) {
    return view.slice(0, n || 5).map(function (i) {
      var r = ROWS[i];
      return r[F.date] + " " + homeName(r) + " " + r[F.home_score] + "-" +
             r[F.away_score] + " " + awayName(r);
    });
  }
};

init();

})();
