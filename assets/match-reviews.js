/* Source comparisons for records still included in the published totals. */
(function () {
"use strict";

/* The comparison is valid only while the archive still holds these values.
   Keep historical changes in the data pipeline. Remove resolved entries. */
var reviewByMatch = {
  "SLE-GIN-2023-12-17-001": {
    "dateUnderReview": true,
    "current": ["Sierra Leone", "Guinea", 0, 49, "National Stadium", "Bo", "Sierra Leone"],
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
    "note": "The archive retains 18–18 on 10 January. Other records give 19–19 or date the game to 13 January.",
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
    "dateUnderReview": true
  },
  "NORTHL-FRA-1994-06-09-001": {
    "title": "Date under review",
    "note": "The two Rothmans tour lists give 8 and 9 June. Only the fixture on 9 June counts.",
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
    "note": "The two Rothmans tour lists give 11 and 12 June. Only the fixture on 12 June counts.",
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
    "note": "Bermuda played this fixture in Barbados. The reported day remains uncertain.",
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
    "dateUnderReview": true
  },
  "BHS-BMU-1996-11-01-001": {
    "title": "Date under review",
    "note": "Bermuda played this fixture in Barbados. The reported day remains uncertain.",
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
  return r[F.match_id] + " (" + (issue.exportNote || issue.title).replace(/\.$/, "") + ")";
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
        date: '2023-12-18',
        text: 'An earlier listing gives 18 December for Sierra Leone v Guinea in Bo. The Roon Ba and Rugby International both give 17 December but disagree about the winner. The archive counts one match on 17 December.',
        label: 'View the disputed 17 December result'
      },
      {
        target: 'SOUTH-RSA-1980-10-26-001',
        date: '1980-10-25',
        text: 'The tour itinerary gives 25 October for the Santiago match. The match report gives 26 October.',
        label: 'View the 26 October record'
      }
    ].filter(function (item) {
      item.index = reviewIndex(item.target);
      var row = ROWS[item.index], issue = row && matchReview(row);
      if (!issue || !issue.dateUnderReview) return false;
      item.teams = [homeName(row), awayName(row)];
      item.href = 'index.html#match=' + item.target;
      // Retire this context if a matching fixture is later published on that day.
      return !ROWS.some(function (r) {
        return r[F.date] === item.date && item.teams.includes(homeName(r)) &&
          item.teams.includes(awayName(r));
      });
    });
  }
  function inRange(date) { return (!from || date >= from) && (!to || date <= to); }
  return alternativeDates.filter(function (item) {
    return inRange(item.date) && !inRange(ROWS[item.index][F.date]) &&
      teams.every(function (team) { return item.teams.includes(team); }) &&
      (!accepts || accepts(item.index, item.date));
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
return { match: matchReview, dateContext: dateContext, uncertainDate: uncertainDate, exportNote: exportNote, coverage: coverage, coverageNote: coverageNote, byId: reviewByMatch, tourLinks: franceTourLinks };
}

window.RUGBY_MATCH_REVIEWS = { bind: bind };
})();
