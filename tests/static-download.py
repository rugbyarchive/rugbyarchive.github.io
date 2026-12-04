from pathlib import Path
import csv,hashlib,io,json,runpy,tempfile
ROOT=Path(__file__).resolve().parents[1]
build=runpy.run_path(str(ROOT/'tools/build-download.py'))['build']
data=json.loads((ROOT/'data/archive-data.js').read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))
with tempfile.TemporaryDirectory() as folder:
 site=Path(folder);(site/'data').mkdir();source=site/'data/archive-data.js';source.write_text('window.RUGBY_DATA='+json.dumps(data)+';',encoding='utf-8')
 first=build(site);payload=(site/'data/archive.csv').read_bytes();rows=list(csv.DictReader(io.StringIO(payload.decode('utf-8-sig'))));assert len(rows)==len(data['rows'])
 assert len({r['match_id'] for r in rows})==len(rows)
 assert 'excel_row' not in rows[0] and 'seq' not in rows[0]
 lookups={'home':'teams','away':'teams','home_as':'team_era','away_as':'team_era',**{k:k for k in ['stadium','city','country','competition','match_type','trophy']}}
 for i,(raw,export) in enumerate(zip(data['rows'],rows)):
  for field,value in zip(data['fields'],raw):
   if field in ('seq','excel_row'):continue
   if field in lookups and value is not None:value=data['lookups'][lookups[field]][value]
   assert export[field]==('' if value is None else str(value)),(i,field)
  ledger=data['breakdowns'].get(str(i),[])
  for j,field in enumerate(data['scoring']['breakdown_order']):
   v=ledger[j] if j<len(ledger) else None
   assert export[field]==('' if v is None else str(v)),(i,field)
 assert build(site)==first and (site/'data/archive.csv').read_bytes()==payload
 # A clock/build-only change must not pretend the dataset changed.
 state=site/'data/archive-download.json';saved=json.loads(state.read_text());saved['dateModified']='2001-01-01';state.write_text(json.dumps(saved));data['meta']['built']='2099-01-01';source.write_text('window.RUGBY_DATA='+json.dumps(data)+';',encoding='utf-8');assert build(site)['dateModified']=='2001-01-01'
 # Values needing CSV quoting survive, while zero and unknown remain distinct.
 team_index=data['rows'][0][data['fields'].index('home')];data['lookups']['teams'][team_index]='Test, "quoted"\nCôte';data['rows'][0][data['fields'].index('attendance')]=0;data['rows'][1][data['fields'].index('attendance')]=None
 source.write_text('window.RUGBY_DATA='+json.dumps(data)+';',encoding='utf-8');updated=build(site);assert updated['sha256']!=first['sha256'] and updated['dateModified']!='2001-01-01';rows=list(csv.DictReader(io.StringIO((site/'data/archive.csv').read_text(encoding='utf-8-sig'))));assert rows[0]['home']=='Test, "quoted"\nCôte';assert rows[0]['attendance']=='0' and rows[1]['attendance']==''
print('PASS static CSV: every public field and scoring cell round-trips, stable IDs/exclusions, decoded names, zero versus unknown, quoting/Unicode, deterministic bytes and content-based modified date')
