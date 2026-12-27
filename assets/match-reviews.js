/* Source comparisons for records still included in the published totals. */
(function () {
"use strict";

/* The comparison is valid only while the archive still holds these values.
   Keep historical changes in the data pipeline. Remove resolved entries. */
var reviewByMatch = {
  "SLE-GIN-2023-12-17-001": {
    "dateUnderReview": true,
    "current": [
      "Sierra Leone",
      "Guinea",
      0,
      49,
      "National Stadium",
      "Bo",
      "Sierra Leone"
    ],
    "pressOnly": true,
    "evidenceOnly": true,
    "title": "Winner and date under review",
    "note": "This result counts as a Guinea win in the archive totals and rankings. Both teams have been credited with the win in different reports. The date may be one day later.",
    "exportNote": "Winner and date under review. Guinea is credited with the 49–0 win on 17 December 2023. Rugby International credits Sierra Leone. Another listing gives 18 December."
  },
  "BMU-GUY-1994-05-15-001": {
    "dateUnderReview": true,
    "current": [
      "Bermuda",
      "Guyana",
      28,
      3,
      null,
      null,
      null
    ],
    "paired": "BMU-MTQ-1994-05-16-001",
    "peerLabel": "Bermuda v Martinique, 16 May 1994",
    "pressOnly": true,
    "title": "Date and opponent under review",
    "note": "The archive counts two 28–3 Bermuda wins on consecutive days in May 1994. The Royal Gazette reported a 28–3 win over Guyana and a 30–7 win over Martinique in December 1993. It is unclear whether the May entries represent separate games. Both still affect totals and reconstructed rankings.",
    "extraSources": [
      [
        "Royal Gazette, Guyana result, 2 December 1993",
        "https://www.royalgazette.com/other/sport/article/20110209/flu-ridden-bermuda-reach-caribbean-final/"
      ],
      [
        "Royal Gazette, Martinique final, 4 December 1993",
        "https://www.royalgazette.com/other/sport/article/20110209/champagne-bermuda/"
      ],
      [
        "Royal Gazette, 1993 season review",
        "https://www.royalgazette.com/other/sport/article/20110208/this-year-that-was-a-look-back-at-1993/"
      ],
      [
        "Rugby International, Bermuda results by year",
        "https://www.rugbyinternational.net/countries/bermuda.htm"
      ]
    ],
    "exportNote": "Date and opponent under review. Two May 1994 wins are counted. December 1993 reports give 28–3 against Guyana and 30–7 against Martinique."
  },
  "BMU-MTQ-1994-05-16-001": {
    "dateUnderReview": true,
    "current": [
      "Bermuda",
      "Martinique",
      28,
      3,
      null,
      null,
      null
    ],
    "paired": "BMU-GUY-1994-05-15-001",
    "peerLabel": "Bermuda v Guyana, 15 May 1994",
    "pressOnly": true,
    "title": "Date and opponent under review",
    "note": "The archive counts two 28–3 Bermuda wins on consecutive days in May 1994. The Royal Gazette reported a 28–3 win over Guyana and a 30–7 win over Martinique in December 1993. It is unclear whether the May entries represent separate games. Both still affect totals and reconstructed rankings.",
    "extraSources": [
      [
        "Royal Gazette, Guyana result, 2 December 1993",
        "https://www.royalgazette.com/other/sport/article/20110209/flu-ridden-bermuda-reach-caribbean-final/"
      ],
      [
        "Royal Gazette, Martinique final, 4 December 1993",
        "https://www.royalgazette.com/other/sport/article/20110209/champagne-bermuda/"
      ],
      [
        "Royal Gazette, 1993 season review",
        "https://www.royalgazette.com/other/sport/article/20110208/this-year-that-was-a-look-back-at-1993/"
      ],
      [
        "Rugby International, Bermuda results by year",
        "https://www.rugbyinternational.net/countries/bermuda.htm"
      ]
    ],
    "exportNote": "Date and opponent under review. Two May 1994 wins are counted. December 1993 reports give 28–3 against Guyana and 30–7 against Martinique."
  },
  "TTO-BMU-1993-05-15-001": {
    "dateUnderReview": true,
    "current": [
      "Trinidad and Tobago",
      "Bermuda",
      5,
      78,
      null,
      null,
      null
    ],
    "paired": "BMU-TTO-1994-05-17-001",
    "peerLabel": "Bermuda v Trinidad and Tobago, 17 May 1994",
    "pressOnly": true,
    "title": "Date and team under review",
    "note": "The archive counts two 78–5 wins for Bermuda against Trinidad and Tobago, in May 1993 and May 1994. The Royal Gazette reported that score against Trinidad B in November 1993. We cannot yet establish whether either record refers to that match. Both still affect totals and reconstructed rankings.",
    "extraSources": [
      [
        "Royal Gazette, tour schedule, 24 November 1993",
        "https://www.royalgazette.com/other/sport/article/20110209/key-injuries-force-bermuda-to-do-last-minute-juggling/"
      ],
      [
        "Royal Gazette, Trinidad B result, 30 November 1993",
        "https://www.royalgazette.com/other/sport/article/20110209/bermuda-wallop-hosts/"
      ],
      [
        "Royal Gazette, follow-up, 1 December 1993",
        "https://www.royalgazette.com/other/sport/article/20110209/injuries-flue-bug-bite-squad/"
      ],
      [
        "Rugby International, Bermuda results by year",
        "https://www.rugbyinternational.net/countries/bermuda.htm"
      ]
    ],
    "exportNote": "Date and team under review. Two 78–5 wins are counted. A November 1993 report names Trinidad B."
  },
  "BMU-TTO-1994-05-17-001": {
    "dateUnderReview": true,
    "current": [
      "Bermuda",
      "Trinidad and Tobago",
      78,
      5,
      null,
      null,
      null
    ],
    "paired": "TTO-BMU-1993-05-15-001",
    "peerLabel": "Trinidad and Tobago v Bermuda, 15 May 1993",
    "pressOnly": true,
    "title": "Date and team under review",
    "note": "The archive counts two 78–5 wins for Bermuda against Trinidad and Tobago, in May 1993 and May 1994. The Royal Gazette reported that score against Trinidad B in November 1993. We cannot yet establish whether either record refers to that match. Both still affect totals and reconstructed rankings.",
    "extraSources": [
      [
        "Royal Gazette, tour schedule, 24 November 1993",
        "https://www.royalgazette.com/other/sport/article/20110209/key-injuries-force-bermuda-to-do-last-minute-juggling/"
      ],
      [
        "Royal Gazette, Trinidad B result, 30 November 1993",
        "https://www.royalgazette.com/other/sport/article/20110209/bermuda-wallop-hosts/"
      ],
      [
        "Royal Gazette, follow-up, 1 December 1993",
        "https://www.royalgazette.com/other/sport/article/20110209/injuries-flue-bug-bite-squad/"
      ],
      [
        "Rugby International, Bermuda results by year",
        "https://www.rugbyinternational.net/countries/bermuda.htm"
      ]
    ],
    "exportNote": "Date and team under review. Two 78–5 wins are counted. A November 1993 report names Trinidad B."
  },
  "SOUTH-RSA-1980-10-26-001": {
    "title": "Date under review",
    "note": "The archive follows the match report and World Rugby on 26 October. The itinerary gives 25 October.",
    "evidenceOnly": true,
    "current": [
      "South America",
      "South Africa",
      16,
      30,
      "Prince of Wales Country Club",
      "Santiago",
      "Chile"
    ],
    "neutral": false,
    "dateUnderReview": true
  },
  "HKG-MYS-1980-11-11-001": {
    "title": "Score under review",
    "note": "The archive retains 91–6. World Rugby reports 36–3. Japan also played Malaysia in this pool. A second report is needed.",
    "evidenceOnly": true,
    "current": [
      "Hong Kong",
      "Malaysia",
      91,
      6,
      null,
      "Taipei",
      "Taiwan"
    ],
    "neutral": true,
    "dateUnderReview": false
  },
  "THA-CEY-1970-01-10-001": {
    "title": "Score and date under review",
    "note": "Rugby International lists Thailand v Ceylon on 13 January 1970 at 19–19. The archive carries 18–18 on 10 January. Both the date and score remain disputed.",
    "evidenceOnly": true,
    "current": [
      "Thailand",
      "Ceylon",
      18,
      18,
      null,
      null,
      null
    ],
    "neutral": false,
    "dateUnderReview": true,
    "comparisonLink": [
      "https://www.rugbyinternational.net/countries/thailand.htm",
      "Rugby International, Thailand results"
    ]
  },
  "NORTHL-FRA-1994-06-09-001": {
    "title": "Date under review",
    "note": "The 1994–95 Rothmans yearbook dates Northland v France to 8 June 1994. The 1995–96 itinerary and match report give 9 June. The archive counts one game on 9 June.",
    "evidenceOnly": true,
    "current": [
      "Northland",
      "France",
      23,
      28,
      null,
      "Whangarei",
      "New Zealand"
    ],
    "neutral": false,
    "dateUnderReview": true
  },
  "NHRB-FRA-1994-06-12-001": {
    "title": "Date under review",
    "note": "The 1994–95 Rothmans yearbook dates North Harbour v France to 11 June 1994. The 1995–96 itinerary and match report give 12 June. The archive counts one game on 12 June.",
    "evidenceOnly": true,
    "current": [
      "North Harbour",
      "France",
      27,
      23,
      null,
      "Auckland",
      "New Zealand"
    ],
    "neutral": false,
    "dateUnderReview": true
  },
  "TTO-BMU-1996-11-02-001": {
    "title": "Date under review",
    "note": "The Royal Gazette report dated 1 November 1996 points to 31 October for the Trinidad and Tobago v Bermuda final. Rugby International lists 1 November. The archive lists 2 November. The date is uncertain.",
    "evidenceOnly": true,
    "current": [
      "Trinidad and Tobago",
      "Bermuda",
      8,
      29,
      null,
      null,
      "Barbados"
    ],
    "neutral": true,
    "dateUnderReview": true,
    "comparisonLink": [
      "https://www.rugbyinternational.net/countries/bermuda.htm",
      "Rugby International, Bermuda results"
    ]
  },
  "BHS-BMU-1996-11-01-001": {
    "title": "Date under review",
    "note": "The Royal Gazette report dated 30 October 1996 suggests the Bahamas v Bermuda semi-final was on 29 October. The archive lists it on 1 November. The date is uncertain.",
    "evidenceOnly": true,
    "current": [
      "Bahamas",
      "Bermuda",
      14,
      22,
      null,
      null,
      "Barbados"
    ],
    "neutral": true,
    "dateUnderReview": true
  }
};
var franceTourLinks = Object.create(null);

function bind(data, F, homeName, awayName) {
var ROWS = data.rows, LK = data.lookups;
// The build checks each exception against the same teams, score, date and
// venue as the rankings replay. Never infer the host from a country alone.
var hostedSecond = new Set(data.second_listed_hosts || []);
function venueSide(r, team) {
  if (r[F.neutral]) return "neutral";
  var host = hostedSecond.has(r[F.match_id]) ? r[F.away] : r[F.home];
  return team === host ? "home" : "away";
}
function hostNote(r) {
  if (r[F.neutral] || !hostedSecond.has(r[F.match_id])) return "";
  return awayName(r) + " hosted this match and is listed second. Home and Away filters use the host.";
}

var positions = Object.create(null);
ROWS.forEach(function (r, i) {
  var id = r[F.match_id];
  if (reviewByMatch[id] || franceTourLinks[id]) positions[id] = i;
});
function reviewIndex(id) { return positions[id]; }
function reviewMatchesRow(r, id, item) {
  if (!r || !item || !item.current || r[F.match_id] !== id || !!r[F.neutral] !== !!item.neutral ||
      r[F.date] !== id.slice(-14, -4) || ((item.related || item.comparison) && r[F.eligible])) return false;
  if (item.pressOnly && (!r[F.full_intl] || r[F.date_guessed])) return false;
  if (item.checkWorldCup && (!r[F.world_cup] || !r[F.eligible])) return false;
  var c = {
    stadium: r[F.stadium] == null ? null : LK.stadium[r[F.stadium]],
    city: r[F.city] == null ? null : LK.city[r[F.city]],
    country: r[F.country] == null ? null : LK.country[r[F.country]]
  };
  var values = [homeName(r), awayName(r), r[F.home_score], r[F.away_score], c.stadium, c.city, c.country];
  return values.every(function (value, i) { return value === item.current[i]; });
}

function matchReview(r) {
  var id = r[F.match_id], item = reviewByMatch[id];
  if (!item || !reviewMatchesRow(r, id, item)) return null;
  if (item.paired) {
    var peer = reviewByMatch[item.paired], peerRow = ROWS[reviewIndex(item.paired)];
    if (!peer || peer.paired !== id || !reviewMatchesRow(peerRow, item.paired, peer) ||
        !r[F.eligible] || !peerRow[F.eligible]) return null;
  }
  if (item.comparison && !reviewMatchesRow(ROWS[reviewIndex(item.comparison)], item.comparison, item.expected)) return null;
  if (item.related) {
    var other = reviewByMatch[item.related];
    if (!other || other.related !== id ||
        !reviewMatchesRow(ROWS[reviewIndex(item.related)], item.related, other)) return null;
  }
  return item;
}

function exportNote(r, issue) {
  // The short row label alone does not identify the conflicting account.
  var detail = issue.exportNote || issue.title + (issue.note ? ". " + issue.note : "");
  return r[F.match_id] + " (" + detail.replace(/\.$/, "") + ")";
}
// No active, fixture-bound omissions in this release.
function coverage() { return []; }
var alternativeDates;
function dateContext(teams, from, to, accepts) {
  if ((!from && !to) || (!teams.length && from !== to)) return [];
  if (!alternativeDates) {
    alternativeDates = [
      {
        target: 'SLE-GIN-2023-12-17-001',
        dates: ['2023-12-18'],
        text: 'An earlier listing gives 18 December for Sierra Leone v Guinea in Bo. The Roon Ba and Rugby International both give 17 December but disagree about the winner. The archive counts one match on 17 December.',
        label: 'View the disputed 17 December result'
      },
      {
        target: 'SOUTH-RSA-1980-10-26-001',
        dates: ['1980-10-25'],
        text: 'The tour itinerary gives 25 October for the Santiago match. The match report gives 26 October.',
        label: 'View the 26 October record'
      },
      { target: 'THA-CEY-1970-01-10-001', dates: ['1970-01-13'],
        text: reviewByMatch['THA-CEY-1970-01-10-001'].note, label: 'View the 10 January record' },
      { target: 'NORTHL-FRA-1994-06-09-001', dates: ['1994-06-08'],
        text: reviewByMatch['NORTHL-FRA-1994-06-09-001'].note, label: 'View Northland v France on 9 June' },
      { target: 'NHRB-FRA-1994-06-12-001', dates: ['1994-06-11'],
        text: reviewByMatch['NHRB-FRA-1994-06-12-001'].note, label: 'View North Harbour v France on 12 June' },
      { target: 'BHS-BMU-1996-11-01-001', dates: ['1996-10-29'],
        text: reviewByMatch['BHS-BMU-1996-11-01-001'].note, label: 'View the semi-final on 1 November' },
      { target: 'TTO-BMU-1996-11-02-001', dates: ['1996-10-31', '1996-11-01'],
        text: reviewByMatch['TTO-BMU-1996-11-02-001'].note, label: 'View the final on 2 November' }
    ].filter(function (item) {
      item.index = reviewIndex(item.target);
      var row = ROWS[item.index], issue = row && matchReview(row);
      if (!issue || !issue.dateUnderReview) return false;
      item.teams = [homeName(row), awayName(row)];
      item.href = 'index.html#match=' + item.target;
      // Retire this context if a matching fixture is later published on that day.
      item.dates = item.dates.filter(function (day) {
        return !ROWS.some(function (r) {
          return r[F.date] === day && item.teams.includes(homeName(r)) &&
            item.teams.includes(awayName(r));
        });
      });
      return item.dates.length > 0;
    });
  }
  function inRange(date) { return (!from || date >= from) && (!to || date <= to); }
  return alternativeDates.filter(function (item) {
    return !inRange(ROWS[item.index][F.date]) &&
      teams.every(function (team) { return item.teams.includes(team); }) &&
      item.dates.some(function (day) { return inRange(day) && (!accepts || accepts(item.index, day)); });
  });
}
function coverageNote(gap) {
  if (gap.href) return ['Archive coverage', gap.text + ' https://rugbyarchive.github.io/' + gap.href];
  return ['Archive coverage', gap.text + ' https://rugbyarchive.github.io/about.html#' + gap.target];
}

// Preserve the source date flag. A live date dispute is a distinct reason
// to suppress a weekday and show uncertainty in the tools and their CSVs.
function uncertainDate(r) {
  if (r[F.date_guessed]) return true;
  const entry = reviewByMatch[r[F.match_id]];
  return !!(entry && entry.dateUnderReview && matchReview(r));
}
return { venueSide: venueSide, hostNote: hostNote, match: matchReview, dateContext: dateContext, uncertainDate: uncertainDate, exportNote: exportNote, coverage: coverage, coverageNote: coverageNote, byId: reviewByMatch, tourLinks: franceTourLinks };
}

window.RUGBY_MATCH_REVIEWS = { bind: bind };
})();
