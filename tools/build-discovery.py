"""Small static discovery pilot; uses only published fixture records."""
from pathlib import Path
import json,re,hashlib,html,runpy,subprocess
from datetime import date
from urllib.parse import quote

def date_markup(iso):
 d=date.fromisoformat(iso)
 months=('Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec')
 return '<time datetime="'+iso+'">'+str(d.day)+' '+months[d.month-1]+' '+str(d.year)+'</time>'

def current_reviews(site, data, specs, *, include_dates=False, include_venues=False):
 # Run the same checks as Super Filter against this build, including paired records.
 # Only the generated text and links reach the HTML. No runtime data download.
 script=r'''
 const fs = require("node:fs");
 global.window = {};
 require("./assets/match-reviews.js");
 const { data, scopes } = JSON.parse(fs.readFileSync(0, "utf8"));
 const fields = Object.fromEntries(data.fields.map((field, i) => [field, i]));
 const name = side => row => {
   const era = row[fields[side + "_as"]];
   return era == null ? data.lookups.teams[row[fields[side]]] : data.lookups.team_era[era];
 };
 const rules = window.RUGBY_MATCH_REVIEWS.bind(data, fields, name("home"), name("away"));
 const reviews = {}, dateReviews = [], venueReviews = {};
 for (const row of data.rows) {
   const issue = rules.match(row);
   if (issue) reviews[row[fields.match_id]] = issue.title;
   // Only use reviews whose match and result still pass the archive checks.
   if (issue && ['Result and ground under review', 'Ground under review',
                 'Home side under review', 'Home advantage under review'].includes(issue.title)) {
     venueReviews[row[fields.match_id]] = issue.note;
   }
   if (issue && issue.dateUnderReview) dateReviews.push(row[fields.match_id]);
 }
 const coverage = {};
 for (const [page, teams] of Object.entries(scopes)) {
   coverage[page] = rules.coverage(teams, null, null);
 }
 process.stdout.write(JSON.stringify([reviews, coverage, rules.coverage(null), dateReviews, venueReviews]));
 '''
 scopes={filename:[a,b] if b else [a] for filename,a,b in specs}
 result=subprocess.run(['node','-e',script],cwd=site,input=json.dumps({'data':data,'scopes':scopes},ensure_ascii=False),
                       check=True,capture_output=True,encoding='utf-8',timeout=60)
 result_data=json.loads(result.stdout)
 return result_data[:4 if include_dates else 3] + (result_data[4:] if include_venues else [])

def review_link(row, fields, lookups, reviews):
 def name(side):
  era=row[fields[side+'_as']]
  return lookups['team_era'][era] if era is not None else lookups['teams'][row[fields[side]]]
 key=row[fields['match_id']]
 teams=html.escape(name('home')+' v '+name('away'))
 link='index.html#match='+quote(key,safe='')
 label=teams+', '+date_markup(row[fields['date']])
 return f'<a href="{link}">{label}</a> · {html.escape(reviews[key])}'

def build_ranking_reviews(site, data, fields, reviews, gaps, date_reviews):
 # Bind the archive's current-value checks to this release's compact replay.
 # With zero-based steps, an eligible fixture can count without exchanging points.
 core=json.loads((site/'data/rankings-core.js').read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))
 order=core['sets']['official_no_lions']['rows']
 if order != [i for i,r in enumerate(data['rows']) if r[fields['eligible']]]:
  raise ValueError('Ranking eligibility and archive order differ')
 items=[]
 epoch=date.fromisoformat(core['epoch'])
 for step,index in enumerate(order):
  row=data['rows'][index]
  key=row[fields['match_id']]
  if key not in reviews: continue
  expected=[(date.fromisoformat(row[fields['date']])-epoch).days]
  expected += [row[fields[k]] for k in ('home','away','home_score','away_score')]
  if core['matches'][index]!=expected or any(core['teams'][k]!=data['lookups']['teams'][k] for k in expected[1:3]):
   raise ValueError('Ranking step differs from the reviewed match '+key)
  link=review_link(row,fields,data['lookups'],reviews)
  marker=' data-date-review' if key in date_reviews else ''
  items.append(f'<li data-step="{step}"{marker}>{link}</li>')
 page=site/'rankings.html'
 text=page.read_text(encoding='utf-8')
 section='\n'.join(reversed(items))
 updated,n=re.subn(r'(<ul id="ranking-review-list">).*?(</ul>)',
                   lambda m:m[1]+section+m[2],text,flags=re.S)
 if n!=1: raise ValueError('Missing ranking review list')
 # Missing matches have no step. Show context only for pairs represented
 # in the replay, from the missing fixture date, without claiming eligibility.
 participants={team for i in order for team in core['matches'][i][1:3]}
 omitted=[]
 for gap in gaps:
  sides=[core['teams'].index(name) for name in gap['teams'] if name in core['teams']]
  if len(sides)!=2 or not participants.issuperset(sides): continue
  first=min(gap['dates'])
  day=(date.fromisoformat(first)-epoch).days
  link='about.html#'+quote(gap['target'],safe='')
  omitted.append(f'<li data-day="{day}" data-sides="{sides[0]},{sides[1]}">'+html.escape(gap['text'])+' '
                 +f'<a href="{link}">'+html.escape(gap['label'])+'</a></li>')
 updated,n=re.subn(r'(<ul id="ranking-omissions-list">).*?(</ul>)',
                   lambda m:m[1]+''.join(omitted)+m[2],updated,flags=re.S)
 if n!=1: raise ValueError('Missing ranking coverage list')
 if text!=updated: page.write_text(updated,encoding='utf-8',newline='\n')

def coverage_notes(gaps):
 return ''.join(
  '<p class="discovery-coverage">'+html.escape(gap['text'])+' '
  '<a href="about.html#'+quote(gap['target'],safe='')+'">'+html.escape(gap['label'])+'</a></p>'
  for gap in gaps
 )

def review_panel(rows, fields, lookups, reviews):
 links=['<li>'+review_link(r,fields,lookups,reviews)+'</li>' for r in rows if r[fields['match_id']] in reviews]
 if not links: return ''
 count='1 match' if len(links)==1 else f'{len(links)} matches'
 return ('<details class="discovery-reviews">'
         f'<summary>These totals include {count} under review</summary>'
         '<ul>'+''.join(links)+'</ul></details>')

def early_readings(site):
 # The match panel keeps these labels beside its rendering logic. Read its
 # literal data only. Never execute the browser script during CSV generation.
 app=(site/'assets/app.js').read_text(encoding='utf-8')
 marker='var earlyScoreReadings = '
 if app.count(marker)!=1:
  raise ValueError('Expected one early score table in app.js')
 literal=app.split(marker,1)[1].lstrip()
 def unique(pairs):
  values=dict(pairs)
  if len(pairs)!=len(values): raise ValueError('Duplicate early score ID')
  return values
 readings,end=json.JSONDecoder(object_pairs_hook=unique).raw_decode(literal)
 if not isinstance(readings,dict) or not readings or not literal[end:].lstrip().startswith(';'):
  raise ValueError('Invalid early score table')
 for key,entry in readings.items():
  if (not key.strip() or not isinstance(entry,list) or len(entry)!=3
      or not all(isinstance(v,str) and v.strip() for v in entry)
      or len(entry[0].split(','))!=14):
   raise ValueError('Invalid early score reading for '+key)
 return readings

def build_match_notes(site, data, fields, reviews, venue_reviews=None):
 """Keep archive.csv flat. Join public notes to the same edition by Match ID."""
 import csv, io
 src=(site/'data/match-evidence.js').read_text(encoding='utf-8')
 evidence=json.loads(src.split('=',1)[1].strip().rstrip(';'))
 output=io.StringIO(newline='')
 writer=csv.writer(output,lineterminator='\n')
 writer.writerow(['match_id','date','review','kickoff_local','attendance_note','match_notes','match_url'])
 seen=set()
 crowd_labels={}
 scheduled_kickoffs={}
 venue_notes={}
 readings=early_readings(site)
 cutoff=data['scoring']['comparison_from']
 for index,row in enumerate(data['rows']):
  key=row[fields['match_id']]
  early=row[fields['date']] < cutoff
  if key not in reviews and key not in evidence and not early: continue
  if key in seen: raise ValueError('Duplicate match notes key '+key)
  seen.add(key)
  extra=evidence.get(key,{})
  # Bind clocks to the same published IDs as the notes, independent of row order.
  start=extra.get('kickoff_local')
  qualifier=extra.get('kickoff_qualifier') or ''
  if start:
   if not isinstance(start,str) or not re.fullmatch(r'(?:[01][0-9]|2[0-3]):[0-5][0-9]',start):
    raise ValueError('Invalid local kick-off for '+key)
   if not isinstance(qualifier,str) or qualifier.lstrip().startswith(('=','+','-','@')):
    raise ValueError('Invalid kick-off note for '+key)
   scheduled_kickoffs[key]=[start,qualifier]
  elif qualifier:
   raise ValueError('Kick-off note without a scheduled start for '+key)
  # Keep the numeric column usable while surfacing reported qualifiers in
  # filtered downloads, without requesting the full evidence bundle.
  attendance=row[fields['attendance']]
  label=extra.get('attendance_text')
  if attendance is not None and label and label!=f'{attendance:,}':
   if not re.search(r'(?<![\d,])'+re.escape(f'{attendance:,}')+r'(?![\d,])',label):
    raise ValueError('Check the attendance label against the numeric crowd for '+key)
   crowd_labels[key]=[attendance,label]
  elif attendance is None and label and label.strip().casefold() not in {
   '', 'not reported', 'unknown, no count reported', 'exact attendance unknown',
   'not applicable (no match played)'
  }:
   # Word-only estimates, disputes and shared gates also qualify a blank.
   # The export handles awards separately and keeps the numeric field empty.
   crowd_labels[key]=[None,label]
  notes=list(extra.get('notes') or [])
  # Bind the qualification to the displayed ground, city and country. The
  # existing public review must still be active for a historical dispute.
  review_note=(venue_reviews or {}).get(key)
  venue_note=extra.get('venue_qualifier') or review_note
  if venue_note:
   if not isinstance(venue_note,str) or not venue_note.strip() or venue_note.lstrip().startswith(('=','+','-','@')):
    raise ValueError('Invalid venue note for '+key)
   place=[row[fields[name]] for name in ('stadium','city','country')]
   venue_notes[key]=[place,reviews.get(key) if review_note else None,venue_note]
   if review_note and review_note not in notes:
    notes.append(review_note)
  # The standalone notes file must keep the same timing caveat as the
  # interactive export, including when a fixture has no other match notes.
  if qualifier:
   notes.append('Kick-off note. '+qualifier)
  if early:
   scores=[row[fields['home_score']],row[fields['away_score']]]
   counts=data['breakdowns'].get(str(index)) or []
   sig=','.join('' if value is None else str(value) for value in scores+counts)
   reading=readings.get(key)
   if reading and reading[0]==sig:
    notes.insert(0,reading[1]+'. '+reading[2])
   else:
    notes.insert(0,'Scoring unit under review. The recorded score is preserved as supplied. Early records can show goals, points or a marker for the winning side.')
  cells=[key,row[fields['date']],reviews.get(key,''),extra.get('kickoff_local') or '',
         extra.get('attendance_text') or '',' '.join(notes),
         'https://rugbyarchive.github.io/index.html#match='+quote(key,safe='')]
  for i,value in enumerate(cells):
   if value.lstrip().startswith(('=','+','-','@')): cells[i]="'"+value
  writer.writerow(cells)
 # Only the currently published IDs can appear. An excluded record may retain
 # research notes for later decisions without exposing them in the download.
 target=site/'data/match-notes.csv'
 target.write_bytes(output.getvalue().encode('utf-8-sig'))
 # Derive this lookup afresh from the same published IDs used for the notes.
 if data.get('crowd_labels')!=crowd_labels or data.get('scheduled_kickoffs')!=scheduled_kickoffs or data.get('venue_notes')!=venue_notes:
  data['crowd_labels']=crowd_labels
  data['scheduled_kickoffs']=scheduled_kickoffs
  data['venue_notes']=venue_notes
  payload='window.RUGBY_DATA='+json.dumps(data,separators=(',',':'))+';\n'
  (site/'data/archive-data.js').write_text(payload,encoding='utf-8',newline='\n')

def build(site, *, defer_sitemap=False):
 data=json.loads((site/'data/archive-data.js').read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))
 f={n:i for i,n in enumerate(data['fields'])};teams=data['lookups']['teams'];esc=html.escape
 download=runpy.run_path(str(site/'tools/build-download.py'))['build'](site)
 dataset={'@context':'https://schema.org','@type':'Dataset','name':"Nuck’s Rugby Archive",'description':"Published men’s rugby match data. Coverage and individual fields may be incomplete; supporting source notes are available in the interactive archive.",'url':'https://rugbyarchive.github.io/','temporalCoverage':min(r[f['date']] for r in data['rows'])+'/'+data['meta']['last_match'],'keywords':['rugby union','international rugby','match results','historical sports data'],'dateModified':download['dateModified'],'distribution':{'@type':'DataDownload','contentUrl':'https://rugbyarchive.github.io/data/archive.csv','encodingFormat':'text/csv'}}
 schema='<script id="archive-dataset" type="application/ld+json">'+json.dumps(dataset,ensure_ascii=False).replace('<','\\u003c')+'</script>'

 template=(site/'about.html').read_text(encoding='utf-8');head=template.split('</head>')[0]+'</head>';header=template.split('<header class="topbar">')[1].split('</header>')[0] if '<header class="topbar">' in template else None
 head=re.sub(r'<script id="archive-dataset".*?</script>','',head,flags=re.S).replace('</head>',schema+'\n</head>')
 # Reuse the established header, avoiding a misleading current-page marker.
 start=template.index('<header');end=template.index('</header>',start)+len('</header>');nav=template[start:end];nav=re.sub(r' class="here"| aria-current="page"','',nav)
 nav=re.sub(r'<h1 class="site-brand">(.*?)</h1>',r'<div class="site-brand">\1</div>',nav,flags=re.S)
 # Stable editorial selection: retain URLs if rankings later change.
 selected_teams=['Argentina','Australia','Chile','England','Fiji','France','Georgia','Ireland','Italy','Japan','New Zealand','Portugal','Samoa','Scotland','South Africa','Spain','Tonga','USA','Uruguay','Wales']
 specs=[('team/'+name.lower().replace(' ','-')+'.html',name,None) for name in selected_teams]
 specs += [('rivalry/japan-fiji.html','Japan','Fiji'),('rivalry/france-new-zealand.html','France','New Zealand'),('rivalry/australia-south-africa.html','Australia','South Africa')]
 reviews,coverage,gaps,date_reviews,venue_reviews=current_reviews(site,data,specs,include_dates=True,include_venues=True)
 build_ranking_reviews(site,data,f,reviews,gaps,date_reviews)
 build_match_notes(site,data,f,reviews,venue_reviews)
 # Match notes complete the public data with local times, crowds and venues.
 # Generate the compact version only after those lookups are final.
 browser_script=runpy.run_path(str(site/'tools/build-page-data.py'))['browser_script']
 (site/'data/archive-data-web.js').write_text(browser_script(data),encoding='utf-8',newline='\n')
 pages=[]
 for filename,a,b in specs:
  ai=teams.index(a);bi=teams.index(b) if b else None
  rows=[r for r in data['rows'] if ai in [r[f['home']],r[f['away']]] and (bi is None or bi in [r[f['home']],r[f['away']]])]
  rows.sort(key=lambda r:(r[f['date']],r[f['match_id']]),reverse=True)
  won=drawn=lost=0
  for r in rows:
   diff=r[f['home_score']]-r[f['away_score']];diff=diff if r[f['home']]==ai else -diff
   won+=diff>0;drawn+=diff==0;lost+=diff<0
  title=a+(' v '+b if b else '')+' rugby results';desc=f'{len(rows):,} recorded matches; {a} won {won:,}, drew {drawn:,} and lost {lost:,}. Explore recorded scores and source notes.'
  pagehead=re.sub(r'<title>.*?</title>',"<title>"+esc("Nuck's Rugby Archive — "+title)+"</title>",head)
  pagehead=re.sub(r'(<meta (?:name="description"|property="og:description") content=")[^"]*',lambda m:m[1]+esc(desc),pagehead)
  pagehead=re.sub(r'(<meta property="og:title" content=")[^"]*',lambda m:m[1]+esc("Nuck's Rugby Archive — "+title),pagehead)
  pagehead=re.sub(r'(<link rel="canonical" href=")[^"]*',lambda m:m[1]+'https://rugbyarchive.github.io/'+filename,pagehead)
  pagehead=pagehead.replace('<head>','<head><base href="/">')
  url='head-to-head.html#a='+quote(a)+'&b='+quote(b) if b else 'index.html#team='+quote(a)
  table=''
  for r in rows[:12]:
   def name(s):
    era=r[f[s+'_as']];return data['lookups']['team_era'][era] if era is not None else teams[r[f[s]]]
   table+='<tr><td>'+date_markup(r[f['date']])+'</td><td><a href="index.html#match='+quote(r[f['match_id']])+'">'+esc(name('home'))+' '+str(r[f['home_score']])+'–'+str(r[f['away_score']])+' '+esc(name('away'))+'</a></td></tr>'
  body='<main id="main-content" tabindex="-1" class="about"><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p><p>Coverage: '+date_markup(rows[-1][f['date']])+' to '+date_markup(rows[0][f['date']])+'. Scores are as played. This is the archive’s recorded selection, not a claim that every fixture or field is complete.</p>'+coverage_notes(coverage[filename])+'<p><a class="ghostbtn" href="'+esc(url)+'">Explore all these matches</a></p>'+review_panel(rows,f,data['lookups'],reviews)+'<h2>Latest recorded meetings</h2><div class="insight-scroll" tabindex="0" aria-label="Latest recorded matches"><table><thead><tr><th scope="col">Date</th><th scope="col">Match and full record</th></tr></thead><tbody>'+table+'</tbody></table></div><p>Statistics are from '+esc(a)+"’s point of view. Historical names follow the match record; team selection follows the archive’s team lineage.</p><p><a href=\"about.html#scope\">Scope and sources</a> · <a href=\"discover.html\">More teams and rivalries</a></p></main>"
  text=pagehead+'<body><a class="skip-link" href="'+filename+'#main-content">Skip to content</a>'+nav+body+'<script src="assets/mobile.js" defer></script></body></html>';target=site/filename;target.parent.mkdir(exist_ok=True);target.write_text(text,encoding='utf-8',newline='\n');pages.append((filename,title,len(rows)))
 links=''.join('<h2>'+heading+'</h2><ul>'+''.join('<li><a href="'+p+'">'+esc(title)+'</a> · '+str(n)+' recorded matches</li>' for p,title,n in pages if p.startswith(prefix))+'</ul>' for heading,prefix in [('Teams','team/'),('Rivalries','rivalry/')])
 dh=re.sub(r'<title>.*?</title>',"<title>Nuck's Rugby Archive — Explore teams and rivalries</title>",head)
 dh=re.sub(r'(<meta property="og:title" content=")[^"]*',lambda m:m[1]+esc("Nuck's Rugby Archive — Explore teams and rivalries"),dh)
 dh=re.sub(r'(<link rel="canonical" href=")[^"]*',lambda m:m[1]+'https://rugbyarchive.github.io/discover.html',dh)
 dh=re.sub(r'(<meta (?:name="description"|property="og:description") content=")[^"]*',lambda m:m[1]+'Explore recorded rugby results by team and rivalry, with links to full match records.',dh)
 (site/'discover.html').write_text(dh+'<body><a class="skip-link" href="#main-content">Skip to content</a>'+nav+'<main id="main-content" tabindex="-1" class="about"><h1>Explore teams and rivalries</h1><p>Selected team histories and rivalries, with recorded results available without JavaScript. The interactive tools cover the full archive.</p>'+links+'<p><a href="index.html">Explore every recorded match</a></p></main><script src="assets/mobile.js" defer></script></body></html>',encoding='utf-8',newline='\n')
 for name in ['index','about']:
  p=site/(name+'.html');s=p.read_text(encoding='utf-8');s=re.sub(r'<noscript><p id="discovery-links">.*?</p></noscript>','',s,flags=re.S);s=re.sub(r'<p id="discovery-links">.*?</p>','',s,flags=re.S)
  discovery='<p id="discovery-links"><a class="ghostbtn" href="discover.html">Explore team histories and rivalries</a></p>'
  s=s.replace('</main>',('</main><noscript>'+discovery+'</noscript>') if name=='index' else (discovery+'</main>'))
  s=re.sub(r'<script id="archive-dataset".*?</script>','',s,flags=re.S)
  s=s.replace('</head>','<script id="archive-dataset" type="application/ld+json">'+json.dumps(dataset,ensure_ascii=False).replace('<','\\u003c')+'</script>\n</head>');s=re.sub(r'\n{3,}','\n\n',s);p.write_text(s,encoding='utf-8',newline='\n')
 runpy.run_path(str(site/'tools/build-navigation.py'))['build'](site)
 runpy.run_path(str(site/'tools/build-social.py'))['build'](site)
 files=['index.html','about.html','head-to-head.html','rankings.html','scoring.html','discover.html']+[p for p,_,_ in pages]
 if not defer_sitemap:
  write_sitemap(site,files)
 return files

def write_sitemap(site,files):
 # lastmod changes only when non-cache-key page content changes.
 statefile=site/'data/discovery-state.json';old=json.loads(statefile.read_text()) if statefile.exists() else {};state={};urls=[]
 for filename in files:
  raw=(site/filename).read_text(encoding='utf-8');raw=re.sub(r'\?v=[a-f0-9]{16}','',raw);raw=re.sub(r'>\s+<','><',raw)
  digest=hashlib.sha256(raw.encode()).hexdigest();prior=old.get(filename,{})
  modified=prior['lastmod'] if prior.get('sha256')==digest else date.today().isoformat();state[filename]={'sha256':digest,'lastmod':modified}
  loc='https://rugbyarchive.github.io/'+('' if filename=='index.html' else filename);urls.append('<url><loc>'+loc+'</loc><lastmod>'+modified+'</lastmod></url>')
 statefile.write_text(json.dumps(state,indent=2),encoding='utf-8');(site/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+'\n'.join(urls)+'\n</urlset>\n',encoding='utf-8')

if __name__=='__main__':build(Path(__file__).resolve().parent.parent)
