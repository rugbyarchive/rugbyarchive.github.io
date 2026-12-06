(function () {
  'use strict';
  window.RUGBY_CSV = {
    quote: function (value) {
      if (value === null || value === undefined) return '';
      var text = String(value);
      return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    },
    rating: function (value) {
      if (value === null || value === undefined) return '';
      var rounded = Number(value).toFixed(2);
      return rounded === '-0.00' ? '0.00' : rounded;
    },
    breakdownHeading: function (name) {
      var labels = {tries:'Tries', conv:'Conversions', pens:'Penalty goals',
        drop_goals:'Drop goals', marks:'Goals from marks', pen_tries:'Penalty tries'};
      var side = name.indexOf('home_') === 0 ? 'Home' : 'Away';
      var field = name.replace(/^(home|away)_/, '');
      return side + ' ' + (labels[field] || field.replace(/_/g, ' '));
    },
    download: function (lines, filename, context) {
      if (context) {
        var metadata = [['Exported at (UTC)', new Date().toISOString()],
          ['View URL', location.href],
          ['View note', 'The link opens these settings against the current archive; later data corrections may change the results.']];
        metadata = metadata.concat(context);
        lines = metadata.map(function (row) { return row.map(window.RUGBY_CSV.quote).join(','); }).concat([''], lines);
      }
      var blob = new Blob(['\uFEFF' + lines.join('\r\n')], {type:'text/csv;charset=utf-8'});
      var anchor = document.createElement('a');
      anchor.href = URL.createObjectURL(blob); anchor.download = filename;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      setTimeout(function () { URL.revokeObjectURL(anchor.href); }, 2000);
    }
  };
})();
