"""Plain, published-only match export; no workbook or research-only fields."""
import csv,hashlib,io,json
from datetime import date
from pathlib import Path

def build(site):
 data=json.loads((site/'data/archive-data.js').read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))
 fields=[k for k in data['fields'] if k not in ('seq','excel_row')]
 breakdown=data['scoring']['breakdown_order']
 headers=fields+breakdown
 # Breakdown order already describes each half; assert rather than silently shift.
 assert len(headers)==len(set(headers))
 lookup={'home':'teams','away':'teams','home_as':'team_era','away_as':'team_era'}
 lookup.update({k:k for k in ['stadium','city','country','competition','match_type','trophy']})
 index={k:i for i,k in enumerate(data['fields'])}
 out=io.StringIO(newline='');w=csv.writer(out,lineterminator='\n');w.writerow(headers)
 for i,row in enumerate(data['rows']):
  values=[]
  for k in fields:
   v=row[index[k]]
   if k in lookup and v is not None:v=data['lookups'][lookup[k]][v]
   values.append(v)
  ledger=data['breakdowns'].get(str(i),[])
  assert len(ledger)<=len(breakdown)
  w.writerow(values+ledger+[None]*(len(breakdown)-len(ledger)))
 payload=('\ufeff'+out.getvalue()).encode('utf-8');digest=hashlib.sha256(payload).hexdigest()
 state=site/'data/archive-download.json';old=json.loads(state.read_text(encoding='utf-8')) if state.exists() else {}
 modified=old['dateModified'] if old.get('sha256')==digest else date.today().isoformat()
 meta={'dateModified':modified,'sha256':digest,'rows':len(data['rows']),'columns':headers,'bytes':len(payload)}
 (site/'data/archive.csv').write_bytes(payload);state.write_text(json.dumps(meta,indent=2),encoding='utf-8')
 return meta
