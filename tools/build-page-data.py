"""Generate small supporting-page payloads from the published archive, never the master."""
from pathlib import Path
import json,re,hashlib,sys
from datetime import date

def browser_script(data):
    """Group values by field on the wire, then expose the original rows.

    The canonical archive-data.js remains readable as a JSON assignment for
    downloads, older links and offline consumers. This file is for browsers.
    """
    fields = data['fields']
    rows = data['rows']
    if not fields or len(set(fields)) != len(fields) or any(len(row) != len(fields) for row in rows):
        raise ValueError('Archive fields and match rows must have the same width')
    columns = [[row[j] for row in rows] for j in range(len(fields))]
    # Reuse repeated team codes and display-name indexes only in transit.
    # Save literal exceptions, including IDs with unusual sequence numbers.
    from collections import Counter
    idx = {name: j for j, name in enumerate(fields)}
    counts = [Counter() for _ in data['lookups']['teams']]
    for row in rows:
        codes = row[idx['match_id']].split('-')
        for pos, side in enumerate(('home', 'away')):
            team = row[idx[side]]
            if type(team) is not int or not 0 <= team < len(counts):
                raise ValueError('Unknown team index in archive row')
            counts[team][(codes[pos] if pos < len(codes) else '', row[idx[side + '_as']])] += 1
    teams = [c.most_common(1)[0][0] if c else None for c in counts]

    # The JS decoder mirrors these defaults. The full runtime must match
    # the canonical file exactly, including historical exceptions.
    packed = ('match_id', 'home_as', 'away_as', 'margin', 'result')
    for key in packed:
        columns[idx[key]] = []
    for i, row in enumerate(rows):
        home, away = teams[row[idx['home']]], teams[row[idx['away']]]
        diff = row[idx['home_score']] - row[idx['away_score']]
        defaults = (f"{home[0]}-{away[0]}-{row[idx['date']]}-001",
                    home[1], away[1], abs(diff), 'H' if diff > 0 else 'A' if diff < 0 else 'D')
        for key, default in zip(packed, defaults):
            j = idx[key]
            if row[j] != default:
                columns[j].append((i, row[j]))
    payload = json.dumps(({**data, 'rows': columns}, teams), ensure_ascii=False,
                         allow_nan=False, separators=(',', ':'))
    payload = payload.replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    return """(function (payload) {
  'use strict';
  const [data, teams] = payload;
  const cols = data.rows;
  const at = name => cols[data.fields.indexOf(name)];
  const home = at('home'), away = at('away'), dates = at('date');
  const hs = at('home_score'), awayScore = at('away_score');
  function restore(name, defaultAt) {
    const j = data.fields.indexOf(name);
    const values = new Array(dates.length);
    for (let i = 0; i < values.length; i++) values[i] = defaultAt(i);
    for (const [i, value] of cols[j]) values[i] = value;
    cols[j] = values;
  }
  restore('match_id', i => teams[home[i]][0] + '-' + teams[away[i]][0] + '-' + dates[i] + '-001');
  restore('home_as', i => teams[home[i]][1]);
  restore('away_as', i => teams[away[i]][1]);
  restore('margin', i => Math.abs(hs[i] - awayScore[i]));
  restore('result', i => hs[i] > awayScore[i] ? 'H' : hs[i] < awayScore[i] ? 'A' : 'D');
  const rows = new Array(dates.length);
  for (let i = 0; i < rows.length; i++) {
    const row = new Array(cols.length);
    for (let j = 0; j < cols.length; j++) row[j] = cols[j][i];
    rows[i] = row;
  }
  data.rows = rows;
  window.RUGBY_DATA = data;
})(""" + payload + ");\n"


def build(site):
    source=site/'data/archive-data.js'
    data=json.loads(source.read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))
    fields={name:i for i,name in enumerate(data['fields'])};look=data['lookups'];buckets=[{} for _ in range(64)]
    def bucket(key):
        h=0
        for c in key:h=(h*31+ord(c))&0xffffffff
        return h%64
    def team(row,side):
        era=row[fields[side+'_as']]
        return look['team_era'][era] if era is not None and look.get('team_era') else look['teams'][row[fields[side]]]
    for row in data['rows']:
        key=row[fields['match_id']]
        buckets[bucket(key)][key]=[row[fields['date']],team(row,'home'),row[fields['home_score']],row[fields['away_score']],team(row,'away')]
    folder=site/'data/report';folder.mkdir(exist_ok=True)
    urls=[]
    for i,rows in enumerate(buckets):
        payload='window.RUGBY_REPORT_ROWS='+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';\n'
        target=folder/f'{i:02d}.js';target.write_text(payload,encoding='utf-8',newline='\n')
        urls.append(f'data/report/{i:02d}.js?v='+hashlib.sha256(target.read_bytes()).hexdigest()[:16])
    legacy=site/'data/legacy-match-links.js'
    meta={'meta':data['meta'],'report_shards':urls,'legacy_url':'data/legacy-match-links.js?v='+hashlib.sha256(legacy.read_bytes()).hexdigest()[:16]}
    (site/'data/page-meta.js').write_text('window.RUGBY_PAGE_META='+json.dumps(meta,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8',newline='\n')
    p=site/'about.html';html=p.read_text(encoding='utf-8')
    for key in ['matches','teams','breakdown_coverage','to_check','match_review_flags','matches_with_flags','other_review_flags','rows_left_out','must_fix']:
        html=re.sub(r'(data-stat="'+key+r'">)[^<]*',lambda m:m[1]+format(data['meta'][key],','),html)
    last=date.fromisoformat(data['meta']['last_match']);display=f'{last.day} {last.strftime("%B %Y")}'
    html=re.sub(r'(<span id="about-latest">)[^<]*',lambda m:m[1]+display,html);p.write_text(html,encoding='utf-8',newline='\n')
    p=site/'README.md';text=p.read_text(encoding='utf-8')
    summary=f"**{data['meta']['matches']:,} matches · {data['meta']['teams']:,} teams · latest recorded match {data['meta']['last_match']}**"
    text=re.sub(r'\*\*[\d,]+ matches[^\n]+\*\*',lambda _:summary,text)
    text=re.sub(r'Built .*? from `Historical Rugby Results.xlsx`\.', 'Coverage generated from the published archive. See the site for source notes and limitations.',text)
    p.write_text(text,encoding='utf-8',newline='\n')
    return meta

if __name__=='__main__':build(Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent.parent)
