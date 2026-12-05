/* Optional search keeps the native team selector and its complete list intact. */
(function () {
  'use strict';
  function key(value) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  window.RUGBY_TEAM_SEARCH = function (select) {
    if (!select || select.dataset.searchReady) return;
    select.dataset.searchReady = 'true';
    var panel = document.createElement('details'); panel.className = 'team-search';
    var summary = document.createElement('summary'); summary.textContent = 'Search team names'; panel.appendChild(summary);
    var label = document.createElement('label'); label.textContent = 'Type part of a team name';
    var input = document.createElement('input'); input.type = 'search'; input.id = select.id + '-search';
    input.autocomplete = 'off'; label.htmlFor = input.id; panel.appendChild(label); panel.appendChild(input);
    var status = document.createElement('p'); status.className = 'team-search-status'; status.id = input.id + '-status';
    status.setAttribute('role', 'status'); input.setAttribute('aria-describedby', status.id); panel.appendChild(status);
    var results = document.createElement('div'); results.className = 'team-search-results'; panel.appendChild(results);
    select.after(panel);
    function render() {
      results.replaceChildren(); var query = key(input.value.trim());
      if (!query) { status.textContent = 'Search here, or use the complete list above.'; return; }
      var seen = new Set(), matches = Array.from(select.options).filter(function (option) {
        if (!option.value || seen.has(option.value) || !key(option.value).includes(query)) return false;
        seen.add(option.value); return true;
      }).sort(function (a,b) { return a.value.localeCompare(b.value); });
      status.textContent = !matches.length ? 'No matching teams. Try another spelling.' :
        matches.length + ' matching team' + (matches.length === 1 ? '' : 's') + (matches.length > 20 ? '. Showing the first 20; type more to narrow the list.' : '. Choose a result below.');
      matches.slice(0,20).forEach(function (option) {
        var button = document.createElement('button'); button.type = 'button'; button.className = 'ghostbtn'; button.textContent = option.value;
        button.addEventListener('click', function () {
          select.value = option.value; select.dispatchEvent(new Event('change', {bubbles:true}));
          panel.open = false; input.value = ''; render(); select.focus({preventScroll:true});
        }); results.appendChild(button);
      });
    }
    input.addEventListener('input', render);
    panel.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { event.preventDefault(); panel.open = false; summary.focus(); }
    });
    render();
  };
})();
