/* Tied match records use the earliest recorded date, then stable Match ID.
   This is a display tie-break, not a claim about same-day kickoff order. */
(function () {
  'use strict';
  function earlier(a, b, fields) {
    var ad = a[fields.date], bd = b[fields.date];
    if (ad !== bd) return ad < bd;
    return String(a[fields.match_id]) < String(b[fields.match_id]);
  }
  window.RUGBY_RECORD_ORDER = {
    prefer: function (value, row, previousValue, previousRow, fields) {
      return !previousRow || value > previousValue ||
        (value === previousValue && earlier(row, previousRow, fields));
    }
  };
})();
