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
  "FRA-NZL-1999-10-31-001": {
    "current": [
      "France",
      "New Zealand",
      43,
      31,
      null,
      null,
      null
    ],
    "checkWorldCup": true,
    "title": "Home advantage under review",
    "note": "World Rugby places this match at Twickenham in London, England. Neither team was playing in its own country. The archive still counts France as the home side in filters and reconstructed rankings. Both records show France 43–31 New Zealand.",
    "source": "5cf1171f-0bc0-481f-9daf-44af661ed7b2",
    "exportNote": "Home advantage under review. Played in England. The archive counts France as the home side."
  },
  "ENG-RSA-1999-10-24-001": {
    "current": [
      "England",
      "South Africa",
      21,
      44,
      null,
      null,
      null
    ],
    "checkWorldCup": true,
    "title": "Home advantage under review",
    "note": "World Rugby places this match at Stade de France in Saint-Denis, France. Neither team was playing in its own country. The archive still counts England as the home side in filters and reconstructed rankings. Both records show England 21–44 South Africa.",
    "source": "868b301c-e86d-4440-85b4-fb382ececfff",
    "exportNote": "Home advantage under review. Played in France. The archive counts England as the home side."
  },
  "ARG-WSM-1995-05-30-001": {
    "current": [
      "Argentina",
      "Western Samoa",
      26,
      32,
      "Basil Kenyon Stadium",
      "East London",
      "South Africa"
    ],
    "checkWorldCup": true,
    "title": "Home advantage under review",
    "note": "World Rugby places this match at Basil Kenyon Stadium in East London, South Africa. Neither team was playing in its own country. The archive still counts Argentina as the home side in filters and reconstructed rankings. Both records show Argentina 26–32 Western Samoa.",
    "source": "333c071d-29d3-41ac-9d0f-37749fa03d53",
    "exportNote": "Home advantage under review. Played in South Africa. The archive counts Argentina as the home side."
  },
  "ARG-WSM-1991-10-13-001": {
    "current": [
      "Argentina",
      "Western Samoa",
      12,
      35,
      "Sardis Road",
      "Pontypridd",
      "Wales"
    ],
    "checkWorldCup": true,
    "title": "Home advantage under review",
    "note": "World Rugby places this match at Sardis Road in Pontypridd, Wales. Neither team was playing in its own country. The archive still counts Argentina as the home side in filters and reconstructed rankings. Both records show Argentina 12–35 Western Samoa.",
    "source": "02e12e5d-8770-41f9-878a-b31efe1cef6f",
    "exportNote": "Home advantage under review. Played in Wales. The archive counts Argentina as the home side."
  },
  "AUS-WAL-1987-06-18-001": {
    "current": [
      "Australia",
      "Wales",
      21,
      22,
      null,
      null,
      null
    ],
    "checkWorldCup": true,
    "title": "Home advantage under review",
    "note": "World Rugby places this match at Rotorua International Stadium in New Zealand. Neither team was playing in its own country. The archive still counts Australia as the home side in filters and reconstructed rankings. Both records show Australia 21–22 Wales.",
    "source": "cf0f1e0c-519e-4191-a507-acbdda6832a9",
    "exportNote": "Home advantage under review. Played in New Zealand. The archive counts Australia as the home side."
  },
  "FJI-TON-1988-05-31-001": {
    "dateUnderReview": true,
    "current": [
      "Fiji",
      "Tonga",
      16,
      13,
      null,
      null,
      null
    ],
    "title": "Opponent and date under review",
    "note": "World Rugby records one 16–13 Fiji win against Tonga in Apia on 1 June 1988. The archive counts two 16–13 wins, against Tonga on 31 May and Western Samoa on 1 June. Both still affect totals and reconstructed rankings. The 17–17 draw on 4 June is a separate game.",
    "paired": "WSM-FJI-1988-06-01-001",
    "peerLabel": "Western Samoa v Fiji, 1 June",
    "source": "4907",
    "extraSources": [
      [
        "Pacific tournament results (French)",
        "https://www.rugby-encyclopedie.com/Pays/Competitions_internationales/Championnat_du_Pacifique.htm"
      ],
      [
        "World Rugby, 4 June draw",
        "https://api.wr-rims-prod.pulselive.com/rugby/v3/match/3430"
      ]
    ],
    "exportNote": "Opponent and date under review. World Rugby records Fiji beating Tonga on 1 June 1988"
  },
  "WSM-FJI-1988-06-01-001": {
    "dateUnderReview": true,
    "current": [
      "Western Samoa",
      "Fiji",
      13,
      16,
      null,
      null,
      null
    ],
    "title": "Opponent and date under review",
    "note": "World Rugby records one 16–13 Fiji win against Tonga in Apia on 1 June 1988. The archive counts two 16–13 wins, against Tonga on 31 May and Western Samoa on 1 June. Both still affect totals and reconstructed rankings. The 17–17 draw on 4 June is a separate game.",
    "paired": "FJI-TON-1988-05-31-001",
    "peerLabel": "Fiji v Tonga, 31 May",
    "source": "4907",
    "extraSources": [
      [
        "Pacific tournament results (French)",
        "https://www.rugby-encyclopedie.com/Pays/Competitions_internationales/Championnat_du_Pacifique.htm"
      ],
      [
        "World Rugby, 4 June draw",
        "https://api.wr-rims-prod.pulselive.com/rugby/v3/match/3430"
      ]
    ],
    "exportNote": "Opponent and date under review. World Rugby records Fiji beating Tonga on 1 June 1988"
  },
  "PRT-WAL-1994-05-18-001": {
    "dateUnderReview": true,
    "current": [
      "Portugal",
      "Wales",
      11,
      102,
      null,
      null,
      null
    ],
    "title": "Date under review",
    "note": "Portugal lost 11–102 to Wales in Lisbon. World Rugby’s match record and a newspaper report from that week point to Tuesday 17 May 1994. World Rugby’s 2023 press guide gives 18 May. The archive still lists the match on 18 May.",
    "source": "676",
    "extraSources": [
      [
        "The Independent, 19 May 1994",
        "https://www.independent.co.uk/sport/sporting-digest-rugby-union-1437101.html"
      ],
      [
        "World Rugby press guide (PDF, page 2)",
        "https://resources.worldrugby-rims.pulselive.com/worldrugby/document/2023/09/14/fdb6dca5-0212-4e54-8020-ebbdc68a6c8c/RWC2023_Rd2_Pool_C_WALvPOR_Match12_V1.pdf#page=2"
      ]
    ],
    "exportNote": "Date under review. Evidence favours 17 May 1994. Listed on 18 May 1994."
  },
  "AUS-NZL-1929-07-06-001": {
    current: ["Australia", "New Zealand", 8, 9, "Exhibition Ground", "Sydney", "Australia"],
    title: "Result and ground under review",
    exportNote: "Result and ground under review. World Rugby gives Australia a 9–8 win at the Sydney Cricket Ground. The archive counts an 8–9 loss at the Exhibition Ground.",
    note: "World Rugby records Australia beating New Zealand 9–8 at the Sydney Cricket Ground. This archive still counts an 8–9 loss for Australia at the Exhibition Ground. The difference affects totals and reconstructed rankings.",
    source: "df7d2055-0de1-42b4-85b2-1bbf329d04ba"
  },
  "SCO-FRA-1984-03-17-001": {
    current: ["Scotland", "France", 21, 12, "Parc des Princes", "Paris", "France"],
    title: "Ground under review",
    note: "World Rugby places Scotland’s 21–12 win at Murrayfield in Edinburgh. This archive still lists the Parc des Princes in Paris. The sources agree on the score.",
    source: "766e3aad-06b7-473e-8ba5-2343b0e9e551"
  },
  "SCO-IRE-1997-03-01-001": {
    current: ["Scotland", "Ireland", 38, 10, "Lansdowne Road", "Dublin", "Ireland"],
    title: "Ground under review",
    note: "World Rugby places Scotland’s 38–10 win at Murrayfield in Edinburgh. This archive still lists Lansdowne Road in Dublin. The sources agree on the score.",
    source: "fc387e5a-b3f8-434f-8fa6-cbfe67ff50cd"
  },
  "ENG-FRA-1991-10-19-001": {
    current: ["England", "France", 19, 10, "Parc des Princes", "Paris", "France"],
    title: "Home side under review",
    note: "World Rugby lists France first in this quarter-final in Paris. This archive counts England as the home side. Both records give England a 19–10 win. The home designation matters for venue filters and reconstructed rankings.",
    source: "73bea859-6d86-442e-b0fa-742505b43b5c"
  },
  "ENG-SCO-1991-10-26-001": {
    current: ["England", "Scotland", 9, 6, null, null, null],
    title: "Home side under review",
    note: "World Rugby lists Scotland first in this semi-final at Murrayfield in Edinburgh. This archive counts England as the home side. Both records give England a 9–6 win. The home designation matters for venue filters and reconstructed rankings.",
    source: "7db10f64-83d6-4934-9abc-0a24717900f7"
  },
  "MAS-RSA-1981-09-19-001": {
    current: ["Midwest All Stars", "South Africa", 12, 46, null, "Racine", "USA"],
    title: "Possible duplicate under review",
    note: "South Africa’s 46–12 win in Racine appears twice, under Midwest All Stars and Midwest RU, USA. World Rugby and the match report describe one game. Both entries still count in archive totals. Neither affects the rankings.",
    source: "dd55db3d-223a-4759-9764-0a7dab232491",
    related: "MIDWE-RSA-1981-09-19-001",
    report: "https://www.washingtonpost.com/archive/politics/1981/09/20/springboks-elude-foes-play-1st-match-in-us/ffa1b7e4-367b-45ca-8840-907c670d84d3/"
  },
  "MIDWE-RSA-1981-09-19-001": {
    current: ["Midwest RU, USA", "South Africa", 12, 46, null, null, null],
    title: "Possible duplicate under review",
    note: "South Africa’s 46–12 win in Racine appears twice, under Midwest RU, USA and Midwest All Stars. World Rugby and the match report describe one game. Both entries still count in archive totals. Neither affects the rankings.",
    source: "dd55db3d-223a-4759-9764-0a7dab232491",
    related: "MAS-RSA-1981-09-19-001",
    report: "https://www.washingtonpost.com/archive/politics/1981/09/20/springboks-elude-foes-play-1st-match-in-us/ffa1b7e4-367b-45ca-8840-907c670d84d3/"
  },
  "EAS-RSA-1981-09-22-001": {
    current: ["Eastern All Stars", "South Africa", 0, 41, null, "Albany", "USA"],
    title: "Possible duplicate under review",
    note: "South Africa’s 41–0 win in Albany appears twice, under Eastern All Stars and Eastern RU, USA. World Rugby and the match report describe one game. Both entries still count in archive totals. Neither affects the rankings.",
    source: "9d84d943-35e9-436f-814d-0c6f73b57405",
    related: "EASTER-RSA-1981-09-22-001",
    report: "https://www.washingtonpost.com/archive/politics/1981/09/23/springboks-beat-us-all-star-team-as-anti-apartheid-protesters-march/a306ad3e-2de2-4d86-8c36-d65d366f888d/"
  },
  "EASTER-RSA-1981-09-22-001": {
    current: ["Eastern RU, USA", "South Africa", 0, 41, null, null, null],
    title: "Possible duplicate under review",
    note: "South Africa’s 41–0 win in Albany appears twice, under Eastern RU, USA and Eastern All Stars. World Rugby and the match report describe one game. Both entries still count in archive totals. Neither affects the rankings.",
    source: "9d84d943-35e9-436f-814d-0c6f73b57405",
    related: "EAS-RSA-1981-09-22-001",
    report: "https://www.washingtonpost.com/archive/politics/1981/09/23/springboks-beat-us-all-star-team-as-anti-apartheid-protesters-march/a306ad3e-2de2-4d86-8c36-d65d366f888d/"
  }
};

// Check both records. A later correction, merge or alias retires the warning.
// The related France records provide context only. Do not flag them in totals or exports.
var franceTourLinks = Object.create(null);
[["NORTHL-BISL-1993-06-08-001", "NORTHL-FRA-1994-06-09-001", ["Northland", "British Lions", 23, 28, null, "Whangarei", "New Zealand"],
  ["Northland", "France", 23, 28, null, "Whangarei", "New Zealand"], "The Lions’ 1993 results list no such fixture. The France tour record shows Northland 23–28 France in Whangarei on 9 June 1994. The first yearbook lists 8 June. We use the date in the later match report. Both entries still count in archive totals. Neither affects the rankings.", "9 June 1994"],
  ["NHRB-BISL-1993-06-11-001", "NHRB-FRA-1994-06-12-001", ["North Harbour", "British Lions", 27, 23, null, "Auckland", "New Zealand"],
  ["North Harbour", "France", 27, 23, null, "Auckland", "New Zealand"], "The Lions’ 1993 results list no such fixture. The France tour record shows North Harbour 27–23 France in Auckland on 12 June 1994. The first yearbook lists 11 June. We use the date in the later match report. Both entries still count in archive totals. Neither affects the rankings.", "12 June 1994"],
  ["WRBU-BISL-1993-06-15-001", "WRBU-FRA-1994-06-15-001", ["Wairarapa-Bush", "British Lions", 9, 53, null, "Masterton", "New Zealand"],
  ["Wairarapa-Bush", "France", 9, 53, null, "Masterton", "New Zealand"], "The Lions’ 1993 results list no such fixture. The France tour record shows Wairarapa-Bush 9–53 France in Masterton on 15 June 1994. Both entries still count in archive totals. Neither affects the rankings.", "15 June 1994"],
  ["NZLX-BISL-1993-06-18-001", "NZLX-FRA-1994-06-18-001", ["New Zealand XV", "British Lions", 25, 33, null, "Wanganui", "New Zealand"],
  ["New Zealand XV", "France", 25, 33, null, "Wanganui", "New Zealand"], "The Lions’ 1993 results list no such fixture. The France tour record shows New Zealand XV 25–33 France in Wanganui on 18 June 1994. Both entries still count in archive totals. Neither affects the rankings.", "18 June 1994"],
  ["NELS-BISL-1993-06-22-001", "NELS-FRA-1994-06-22-001", ["Nelson-Bays", "British Lions", 18, 46, null, "Nelson", "New Zealand"],
  ["Nelson-Bays", "France", 18, 46, null, "Nelson", "New Zealand"], "The Lions’ 1993 results list no such fixture. The France tour record shows Nelson-Bays 18–46 France in Nelson on 22 June 1994. Both entries still count in archive totals. Neither affects the rankings.", "22 June 1994"],
  ["HSBA-BISL-1993-06-29-001", "HSBA-FRA-1994-06-29-001", ["Hawke's Bay", "British Lions", 30, 25, null, "Napier", "New Zealand"],
  ["Hawke's Bay", "France", 30, 25, null, "Napier", "New Zealand"], "The Lions’ 1993 results list no such fixture. The France tour record shows Hawke's Bay 30–25 France in Napier on 29 June 1994. Both entries still count in archive totals. Neither affects the rankings.", "29 June 1994"]].forEach(function (pair) {
  var id = pair[0], france = pair[1];
  reviewByMatch[id] = {
    title: "Tour attribution under review", current: pair[2], note: pair[4],
    comparison: france, dateLabel: pair[5], expected: {current: pair[3], comparison: id}
  };
  franceTourLinks[france] = id;
});

// Both tools use the same current-value checks, including linked records.
function bind(data, F, homeName, awayName) {
var ROWS = data.rows, LK = data.lookups;
var positions = Object.create(null);
ROWS.forEach(function (r, i) {
  var id = r[F.match_id];
  if (reviewByMatch[id] || franceTourLinks[id]) positions[id] = i;
});
function reviewIndex(id) { return positions[id]; }
function reviewMatchesRow(r, id, item) {
  if (!r || !item || !item.current || r[F.match_id] !== id || r[F.neutral] ||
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
// Known omissions are context, never rows. A new game on a candidate
// date invalidates that series note until the evidence is reconciled.
var coverageNotes;
// Use the dates and grounds in the About comparisons to decide whether a
// missing game could be in these filters. These are not result rows.
// Each comparison is checked against the current archive below.
function place(country, city, ...grounds) {
  return {country, city, grounds};
}

function fitsSelection(date, location, filters) {
  if (!filters) return true;
  if (filters.dows && filters.dows.length &&
      !filters.dows.includes(new Date(date + "T00:00:00Z").getUTCDay())) return false;
  const city = filters.city === "Santiago de Chile" ? "Santiago" : filters.city;
  return (!filters.country || filters.country === location.country) &&
    (!city || city === location.city) &&
    (!filters.venue || location.grounds.includes(filters.venue));
}

function coverage(teams, from, to, filters) {
  // null requests every current gap. An empty selection still means none.
  if (teams !== null && !teams.length) return [];
  if (!coverageNotes) {
    const pretoria = place("South Africa", "Pretoria", "Loftus Versfeld", "Loftus Versfeld Stadium", "Loftus Versfeld, Pretoria");
    const santiago = place("Chile", "Santiago", "Prince of Wales Country Club");
    coverageNotes = [
      {
        teams: ["South Africa", "South America"],
        places: {
          "1980-04-26": place("South Africa", "Johannesburg", "Wanderers", "Wanderers Stadium"),
          "1980-10-18": place("Uruguay", "Montevideo", "Wanderers Club"),
          // One Santiago fixture with two candidate dates.
          "1980-10-25": santiago, "1980-10-26": santiago,
          "1982-03-27": pretoria,
          "1982-04-03": place("South Africa", "Bloemfontein", "Free State Stadium", "Free State Stadium, Bloemfontein"),
          "1984-10-20": pretoria,
          "1984-10-27": place("South Africa", "Cape Town", "Newlands Stadium", "Newlands")
        },
        target: "south-america-series", label: "Check the eight results",
        text: "Seven South Africa matches against South American selections from 1980 to 1984 are missing from the archive."
      },
      {
        teams: ["USA", "France"], places: {
          "1920-09-05": place("Belgium", "Antwerp", "Olympisch Stadion", "Olympic Stadium")
        },
        target: "antwerp-final", label: "Compare the two games",
        text: "The 1920 Olympic final between the USA and France is missing from the archive. Their October rematch is recorded."
      },
      {
        teams: ["New Zealand", "World XV"], places: {
          "1992-04-18": place("New Zealand", "Christchurch", "Lancaster Park", "Christchurch (Lancaster Park)"),
          "1992-04-22": place("New Zealand", "Wellington", "Athletic Park"),
          "1992-04-25": place("New Zealand", "Auckland", "Eden Park", "Eden Park, Auckland", "Auckland (Eden Park)", "Eden Park Auckland")
        },
        target: "test-count-reconciliation", label: "Compare Test totals",
        text: "New Zealand Rugby counts three April 1992 matches against a World XV as Tests. They are missing from the archive."
      }
    ].filter(function (gap) {
      // The static rankings builder uses the earliest date in the series.
      gap.dates = Object.keys(gap.places);
      // A comparison also depends on the record still counted for that pair.
      var reference = gap.target === 'south-america-series' ? '1980-05-03' :
        gap.target === 'antwerp-final' ? '1920-10-10' : '';
      if (reference && !ROWS.some(function (r) {
        return r[F.date] === reference && gap.teams.every(function (team) {
          return team === LK.teams[r[F.home]] || team === LK.teams[r[F.away]];
        });
      })) return false;
      return !ROWS.some(function (r) {
        return gap.dates.indexOf(r[F.date]) >= 0 &&
          (LK.teams[r[F.home]] === gap.teams[0] || LK.teams[r[F.away]] === gap.teams[0]);
      });
    });
  }
  return coverageNotes.filter(function (gap) {
    return (teams === null || teams.every(function (team) { return gap.teams.includes(team); })) &&
      gap.dates.some(function (date) {
        return (!from || date >= from) && (!to || date <= to) && fitsSelection(date, gap.places[date], filters);
      });
  });
}

// A source may give a different day from the archive. Explain a search
// that includes only the source day, without creating or counting a result.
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
        target: 'PRT-WAL-1994-05-18-001',
        date: '1994-05-17',
        text: 'World Rugby lists Portugal v Wales on 17 May 1994 in its match record and 18 May in its press guide. The archive counts the match on 18 May.',
        label: 'View the 18 May record'
      },
      {
        target: 'FJI-TON-1988-05-31-001',
        date: '1988-06-01',
        text: 'World Rugby lists Fiji v Tonga on 1 June 1988. The archive lists Fiji v Tonga on 31 May and Samoa v Fiji on 1 June. Both records are under review.',
        label: 'Compare the records'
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
