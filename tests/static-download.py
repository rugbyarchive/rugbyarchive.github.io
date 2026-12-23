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


# The flat file deliberately has no score notes. Its companion must explain
# the same early results as the match panel, even without JavaScript.
notes=runpy.run_path(str(ROOT/'tools/build-discovery.py'))['build_match_notes']
with tempfile.TemporaryDirectory() as folder:
 site=Path(folder)
 (site/'data').mkdir()
 (site/'assets').mkdir()
 js=site/'assets/app.js'
 app=(ROOT/'assets/app.js').read_text(encoding='utf-8')
 js.write_text(app,encoding='utf-8')
 source=site/'data/match-evidence.js'
 output=site/'data/match-notes.csv'
 match='ENG-SCO-1882-03-04-001'
 other='WAL-NOEN-1882-01-14-001'
 fields={k:i for i,k in enumerate(data['fields'])}
 subset={'scoring':data['scoring'],'rows':[],'breakdowns':{}}
 for i,row in enumerate(data['rows']):
  if row[fields['match_id']] in (match,other):
   subset['breakdowns'][str(len(subset['rows']))]=list(data['breakdowns'][str(i)])
   subset['rows'].append(row.copy())
 assert len(subset['rows'])==2
 def check_notes():
  notes(site,subset,fields,{other:'Review active','excluded':'Hidden'})
  with output.open(encoding='utf-8-sig',newline='') as f:
   items=list(csv.DictReader(f))
   result={r['match_id']:r for r in items}
   assert set(result)=={k[fields['match_id']] for k in subset['rows']} and len(result)==len(items)
   return result
 def must_fail():
  before=output.read_bytes() if output.exists() else None
  try: check_notes()
  except (ValueError,FileNotFoundError): pass
  else: raise AssertionError('Expected invalid input to block the build')
  assert (output.read_bytes() if output.exists() else None)==before
 must_fail()
 source.write_text('window.RUGBY_MATCH_EVIDENCE='+json.dumps({match:{'notes':['Extra context.']},'excluded':{'notes':['Excluded.']}})+';',encoding='utf-8')
 initial=check_notes()
 assert initial[match]['match_notes'].startswith('Result marker. ') and initial[match]['match_notes'].endswith(' Extra context.')
 assert initial[other]['review']=='Review active' and 'North of England won by one goal to a try' in initial[other]['match_notes']
 # A scheduled time can be disputed. Preserve the exact reason in
 # the seven-column download and leave the other fixture untouched.
 original_source=source.read_bytes()
 fixture=json.loads(original_source.decode().split('=',1)[1].strip().rstrip(';'))
 reason='Preview says 18:00, match page says "17:50".'
 fixture[match].update(kickoff_local='18:00',kickoff_qualifier=reason)
 source.write_text('window.RUGBY_MATCH_EVIDENCE='+json.dumps(fixture)+';',encoding='utf-8')
 timed=check_notes()
 assert len(timed[match])==7 and timed[match]['kickoff_local']=='18:00'
 assert timed[match]['match_notes']==initial[match]['match_notes']+' Kick-off note. '+reason
 assert timed[other]==initial[other] and check_notes()==timed
 fixture[match].pop('kickoff_local')
 source.write_text('window.RUGBY_MATCH_EVIDENCE='+json.dumps(fixture)+';',encoding='utf-8')
 must_fail()
 source.write_bytes(original_source)
 assert check_notes()==initial
 js.unlink()
 must_fail()
 for literal in ['{}','{"bad":["x"]}','{"bad":','{"k":[],"k":[]}']:
  js.write_text('var earlyScoreReadings = '+literal+';',encoding='utf-8')
  must_fail()
 js.write_text(app,encoding='utf-8')
 j=next(i for i,r in enumerate(subset['rows']) if r[fields['match_id']]==match)
 subset['breakdowns'][str(j)][0]+=1
 changed=check_notes()
 assert changed[match]['match_notes'].startswith('Scoring unit under review. ') and changed[other]==initial[other]
 subset['breakdowns'][str(j)][0]-=1
 subset['rows'][j][fields['home_score']]+=1
 assert check_notes()[match]['match_notes'].startswith('Scoring unit under review. ')
 subset['rows']=[subset['rows'][1-j]]
 subset['breakdowns']={'0':subset['breakdowns'][str(1-j)]}
 assert check_notes()=={other:initial[other]}
print('PASS early scores in match notes, stale counts and score, exclusions and malformed or missing data')
