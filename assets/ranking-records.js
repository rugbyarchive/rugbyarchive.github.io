(function(){
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Only the single-team view uses the all-time high and low rankings.
let selection = null, pending = false, failed = false;
const box = document.getElementById('ranking-records');

function render() {
  box.hidden = !selection;
  if (box.hidden) {
    box.replaceChildren();
    return;
  }
  const team = selection;
  const data = window.RUGBY_RANKING_RECORDS;
  if (!data || !data.teams || !data.aliases) {
    if (failed) {
      box.innerHTML = '<p role="status">Ranking records could not load. Match results are available.</p>' +
        '<button type="button" class="ghostbtn" data-retry-ranking>Retry ranking records</button>';
      box.querySelector('button').addEventListener('click', function () {
        failed = false;
        render();
        const target = box.querySelector('[tabindex], button, a');
        if (target) target.focus({preventScroll:true});
      });
      return;
    }
    if (pending && box.querySelector('[role="status"]')) return;
    box.innerHTML = '<p tabindex="-1" role="status">Loading ranking records…</p>';
    if (pending) return;
    pending = true;
    const file = document.getElementById('ranking-records-data');
    const finish = function (ok) {
      const returnFocus = box.contains(document.activeElement);
      pending = false;
      failed = !ok;
      // The user may have changed teams or cleared filters during the request.
      render();
      if (returnFocus && !box.hidden) {
        const next = box.querySelector('button, a') || box;
        if (next === box) box.tabIndex = -1;
        next.focus({preventScroll:true});
      }
    };
    if (!file || !window.RUGBY_LOAD) { finish(false); return; }
    window.RUGBY_LOAD(file.dataset.src).then(function () {
      const loaded = window.RUGBY_RANKING_RECORDS;
      finish(!!(loaded && loaded.teams && loaded.aliases));
    }, function () { finish(false); });
    return;
  }
 const canonical=data&&data.aliases[team],records=data&&data.teams[canonical];
 function cell(record,source){if(!record)return 'Unavailable';const link='rankings.html#source='+source+'&date='+record[1]+'&team='+encodeURIComponent(canonical);return '<a href="'+link+'"><strong>No. '+record[0]+'</strong><span>'+esc(record[1])+'</span></a>';}
 box.innerHTML='<div class="card-label">All-time ranking records</div><table class="rank-record-table"><thead><tr><th>Rankings</th><th>Highest</th><th>Lowest</th></tr></thead><tbody>'+[['world','World Rugby'],['archive','Reconstructed']].map(([source,label])=>{const r=records&&records[source];return '<tr><th scope="row">'+label+'</th><td>'+cell(r&&r.highest,source)+'</td><td>'+cell(r&&r.lowest,source)+'</td></tr>';}).join('')+'</tbody></table><p class="note">All-time records ignore match filters. Official: highest and lowest ranks within saved World Rugby snapshots; dates show the first saved occurrence, not necessarily the first time a rank was reached. Missing or unsaved updates can make those dates later. Reconstructed: first end-of-day occurrence, with idle sides hidden after four years.</p>'+(canonical&&canonical!==team?'<p class="note">Records follow the '+esc(canonical)+' ranking lineage.</p>':'');
}

window.renderRankingRecords = function (team, opponent) {
  selection = team && !opponent ? team : null;
  render();
};
})();
