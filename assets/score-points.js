// Used by both match details and Score Normalisation.
(function () {
  'use strict';

  // Only a successful conversion of the actual penalty try is absorbed by a
  // seven-point award. Don't infer that link from the number of conversions.
  // https://api.wr-rims-prod.pulselive.com/rugby/v3/match/14184/timeline
  // England, 12:11 penalty try and 12:36 conversion. Slot 0 home, 1 away.
  var convertedPenaltyTries = {
    'ENG-FJI-2015-09-18-001': [1, 0]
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
