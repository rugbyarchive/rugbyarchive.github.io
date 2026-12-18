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

/* A historical name is a route to another selection, never an instruction to
   merge records. Suppress the route once either name leaves the team index. */
window.RUGBY_RELATED_TEAMS = (function () {
  'use strict';
  var pairs = [['Ceylon', 'Sri Lanka'], ['Taiwan', 'Chinese Taipei']];

  function related(selected, teams) {
    return pairs.filter(function (pair) {
      return pair.some(function (name) { return selected.includes(name); }) &&
        pair.every(function (name) { return teams.includes(name); });
    });
  }

  function explanation(pair) {
    return pair.join(' and ') + ' have separate match totals and rating histories.';
  }

  function render(selected, teams, linkBoth) {
    var box = document.getElementById('related-teams');
    if (!box) return;
    var groups = related(selected, teams);
    // Playback and sorting must not replace a link under keyboard focus.
    var key = JSON.stringify([groups, linkBoth ? [] : selected]);
    if (box.dataset.selection === key) return;
    box.dataset.selection = key;
    box.hidden = groups.length === 0;
    box.replaceChildren();
    if (box.hidden) return;
    function link(url, label) {
      var a = document.createElement('a');
      a.href = url;
      a.textContent = label;
      box.append(' ', a);
    }
    groups.forEach(function (pair) {
      box.append(explanation(pair));
      var other = pair.filter(function (name) { return !selected.includes(name); });
      (!linkBoth && other.length ? other : pair).forEach(function (name) {
        link('index.html#team=' + encodeURIComponent(name), 'All ' + name + ' matches');
      });
      box.append(' ');
    });
    link('about.html#historical-team-names', 'Why separate?');
  }

  function exportNotes(selected, teams) {
    return related(selected, teams).map(function (pair) {
      return ['Team names', explanation(pair) + ' https://rugbyarchive.github.io/about.html#historical-team-names'];
    });
  }

  function pairedNames(teams) {
    return related(teams, teams).reduce(function (all, pair) { return all.concat(pair); }, []);
  }

  return {render: render, exportNotes: exportNotes, pairedNames: pairedNames};
}());

