const {chromium}=require('playwright'),assert=require('node:assert/strict');
const targets=[
 ['GEO-SCO-2011-09-14-001','19:30',383,8,10267,6,15,'Rugby Park','Invercargill',null,[0,0,2,0,0,0,0,4,1,0]],
 ['RSA-WAL-2011-09-11-001','20:30',392,9,33331,17,16,'Westpac Stadium','Wellington',34500,[2,2,1,0,0,1,1,3,0,0]],
 ['ARG-ENG-2011-09-10-001','20:30',382,8,27477,9,13,'Forsyth Barr Stadium','Dunedin',27000,[0,0,3,0,0,1,1,2,0,0]],
 ['FRA-JPN-2011-09-10-001','18:00',377,8,28519,47,21,'North Harbour Stadium','Auckland',30000,[6,4,3,0,0,2,1,3,0,0]],
 ['AUS-ITA-2011-09-11-001','15:30',387,9,25731,32,6,'North Harbour Stadium','Auckland',30000,[4,3,2,0,0,0,0,2,0,0]],
 ['NAM-RSA-2011-09-22-001','20:00',394,9,26839,0,87,'North Harbour Stadium','Auckland',25000,[0,0,0,0,0,12,12,1,0,0]],
 ['SAM-RSA-2011-09-30-001','20:30',396,9,29754,5,13,'North Harbour Stadium','Auckland',null,[1,0,0,0,0,1,1,2,0,0]]
];
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:950}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const base=process.env.SITE_URL.replace(/\/?$/,'/');
  for(const [id,ko,folio,irbPdf,attendance,hs,as,stadium,city,alternative,ledger] of targets){
   await p.goto(new URL('index.html#match='+id,base).href);
   const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+id+'.'});
   await drawer.getByText('Match ID: '+id+'.',{exact:true}).waitFor();
   const panel=drawer.locator('.match-evidence').first();
   await panel.getByText(/final host report lists/).waitFor();
   const t=await panel.innerText(),hostPage=id.startsWith('SAM-RSA')?55:54;
   assert.ok(t.includes('p. '+folio+' (PDF page '+(folio+18)+')'),id);
   assert.ok(t.includes(ko));assert.ok(t.includes(attendance.toLocaleString('en-US')));
   assert.ok(t.includes('Table 9, page '+(hostPage+47)));
   assert.ok(t.includes('IRB pool results on page '+(irbPdf-2)));
   assert.equal(await panel.locator('a[href="https://img.scoop.co.nz/media/pdfs/1212/RWC2011HostNationReport.pdf#page='+hostPage+'"]').count(),1);
   assert.equal(await panel.locator('a[href^="https://www.police.govt.nz/"]').count(),1);
   const facts=await p.evaluate(id=>{
    const d=RUGBY_DATA,index=d.rows.findIndex(r=>r[d.fields.indexOf('match_id')]===id),r=d.rows[index];
    const f=Object.fromEntries(d.fields.map((k,i)=>[k,r[i]]));
    for(const k of ['stadium','city','country','match_type'])f[k]=d.lookups[k][f[k]];
    f.breakdown=d.breakdowns[String(index)];return f;
   },id);
   assert.equal(facts.attendance,attendance);assert.equal(facts.neutral,1);assert.equal(facts.home_score,hs);assert.equal(facts.away_score,as);
   assert.equal(facts.stadium,stadium);assert.equal(facts.city,city);assert.equal(facts.country,'New Zealand');assert.equal(facts.match_type,'Official International');
   assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(i=>facts.breakdown[i]),ledger);
   if(alternative){assert.ok(t.includes(alternative.toLocaleString('en-US')));assert.match(t,/provisionally/);}
   else assert.doesNotMatch(t,/provisionally/);
   if(id.startsWith('NAM-RSA'))assert.match(t,/12 tries include the penalty try[\s\S]+five points[\s\S]+All 12 tries were converted/);
   if(id.startsWith('FRA-JPN')){
    assert.match(t,/Sky lists a drop goal and two penalties/);assert.match(t,/retain three penalties/);
    assert.equal(await panel.locator('a[href="https://www.rugby-japan.jp/match/5482/print"]').count(),1);
    assert.equal(await panel.locator('a[href$="RWC_Analysis_2011.pdf#page=62"]').count(),1);
   }
   if(id.startsWith('AUS-ITA'))assert.match(t,/scoring plays total 32/);
   if(id.startsWith('RSA-WAL'))assert.match(t,/Wellington Regional Stadium/);
   if(id.startsWith('GEO-SCO'))assert.match(t,/four penalties and a drop goal/);
   if(id.startsWith('ARG-ENG'))assert.match(t,/Otago Stadium/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log('PASS seven 2011 matches at 390 and 1440px, scheduled local times, gates, source links, five alternative attendances, retained scores, disputed Japanese kick and separately converted penalty try.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
