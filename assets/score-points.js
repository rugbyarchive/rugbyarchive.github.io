// Used by both match details and Score Normalisation.
(function () {
  'use strict';

  // Only a successful conversion of the actual penalty try is absorbed by a
  // seven-point award. Don't infer that link from the number of conversions.
  // https://api.wr-rims-prod.pulselive.com/rugby/v3/match/14184/timeline
  // England, 12:11 penalty try and 12:36 conversion. Slot 0 home, 1 away.
  var convertedPenaltyTries = {
    // CONSUR XV: Madero converted the penalty try and both ordinary tries.
    // https://www.theguardian.com/sport/2013/jun/02/england-consur-xv-match-report
    // https://www.skysports.com/rugby-union/consur-xv-vs-england/report/59527
    'SOUTH-ENG-2013-06-02-001': [1, 0],
    'ENG-FJI-2015-09-18-001': [1, 0],
    // Japan, 23:16 penalty try and 23:56 conversion. Japan is first in the archive.
    // https://api.wr-rims-prod.pulselive.com/rugby/v3/match/14200/timeline
    'JPN-SAM-2015-10-03-001': [1, 0],
    // Fiji, penalty tries at 02:38 and 26:49, converted at 02:55 and 27:28.
    // https://api.wr-rims-prod.pulselive.com/rugby/v3/match/14191/timeline
    'FJI-URY-2015-10-06-001': [2, 0],
    // South Africa, 26:58 penalty try and 27:55 conversion by Pollard.
    // https://api.wr-rims-prod.pulselive.com/rugby/v3/match/14202/timeline
    'RSA-USA-2015-10-07-001': [1, 0],
    // England, 81:29 penalty try, converted at 81:54.
    // https://api.wr-rims-prod.pulselive.com/rugby/v3/match/14193/timeline
    'ENG-URY-2015-10-10-001': [1, 0],
    // Samoa (second in the archive) converted its 69:59 penalty try at 70:58.
    // https://api.wr-rims-prod.pulselive.com/rugby/v3/match/10928/timeline
    'NAM-SAM-2011-09-14-001': [0, 1],
    // Chinese Taipei went from 20 to 27 with a penalty try and its conversion.
    // https://rugby-international.blogspot.com/2011/05/hosts-thailand-meet-chinese-taipei-in.html
    'TPE-IRN-2011-05-04-001': [1, 0],
    // Durban, New Zealand. Mehrtens converted the penalty try at 14 minutes.
    // https://api.wr-rims-prod.pulselive.com/rugby/v3/match/2477/timeline
    // https://stats.allblacks.com/match-centre/report/All-Blacks-South-Africa-10-August-2002
    // https://rugby-365.blogspot.com/2002/08/
    'RSA-NZL-2002-08-10-001': [0, 1],
    // Dunedin. Both Australian tries were converted, including the penalty try.
    // https://api.wr-rims-prod.pulselive.com/rugby/v3/match/2484/timeline
    // https://stats.allblacks.com/match-centre/report/All-Blacks-Australia-11-August-2001
    'NZL-AUS-2001-08-11-001': [0, 1],
    // Auckland. Mehrtens converted the penalty try at 55 minutes.
    // https://api.wr-rims-prod.pulselive.com/rugby/v3/match/2555/timeline
    // https://stats.allblacks.com/match-centre/report/All-Blacks-South-Africa-25-August-2001
    'NZL-RSA-2001-08-25-001': [1, 0]
  };

  window.RUGBY_POINTS = function (counts, values, matchId, side) {
    var total = 0, n = Math.min(counts.length, values.length);
    for (var i = 0; i < n; i++) total += counts[i] * values[i];
    var linked = convertedPenaltyTries[matchId];
    if (values[5] === 7 && linked && linked[side]) {
      total -= Math.min(linked[side], counts[5], counts[1]) * values[1];
    }
    return total;
  };
})();
