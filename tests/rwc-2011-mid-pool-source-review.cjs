const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
const targets=[
 ['AUS-USA-2011-09-23-001','20:30',389,9,33824,67,5,'Westpac Stadium',36000,[11,6,0,0,0,1,0,0,0,0]],
 ['JPN-TON-2011-09-21-001','19:30',379,8,17364,18,31,'Northland Events Centre',null,[3,0,1,0,0,3,2,4,0,0]],
 ['ITA-RUS-2011-09-20-001','19:30',389,9,12415,53,17,'Trafalgar Park',12418,[9,4,0,0,0,3,1,0,0,0]],
 ['CAN-FRA-2011-09-18-001','20:30',379,8,14230,19,46,'McLean Park',15000,[1,1,2,2,0,4,4,5,1,0]]
];
for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 for(const [id,ko,folio,irbPdf,attendance,hs,as,stadium,alternative,ledger] of targets){
  const base=process.env.SITE_URL.endsWith('/')?process.env.SITE_URL:process.env.SITE_URL+'/';
  await p.goto(new URL('index.html#match='+id,base).href);
  const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+id+'.'});await drawer.getByText('Match ID: '+id+'.',{exact:true}).waitFor();
  const panel=drawer.locator('.match-evidence').first();await panel.getByText(/Source review, 11 December 2026/).waitFor();const t=await panel.innerText();
  assert.ok(t.includes('printed page '+folio+' (PDF page '+(folio+18)+')'));assert.ok(t.includes(ko));assert.match(t,/mapped by team name/);assert.match(t,/covers this match only/);
  assert.ok(t.includes('printed page 101 (PDF page 54)'));assert.ok(t.includes('printed page '+(irbPdf-2)+' (PDF page '+irbPdf+')'));
  assert.equal(await panel.locator('a[href="https://img.scoop.co.nz/media/pdfs/1212/RWC2011HostNationReport.pdf#page=54"]').count(),1);
  assert.equal(await panel.locator('a[href^="https://www.police.govt.nz/"]').count(),1);
  const facts=await p.evaluate(id=>{const d=RUGBY_DATA,index=d.rows.findIndex(r=>r[d.fields.indexOf('match_id')]===id),r=d.rows[index],f=Object.fromEntries(d.fields.map((k,i)=>[k,r[i]]));f.stadium=d.lookups.stadium[f.stadium];f.breakdown=d.breakdowns[String(index)];return f;},id);
  assert.equal(facts.attendance,attendance);assert.equal(facts.neutral,1);assert.equal(facts.home_score,hs);assert.equal(facts.away_score,as);assert.equal(facts.stadium,stadium);
  // Published order inserts each side's goal-from-mark before its penalty-try field.
  assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(i=>facts.breakdown[i]),ledger);
  assert.equal(facts.breakdown[4],0);assert.equal(facts.breakdown[10],0);
  if(alternative){assert.ok(t.includes(alternative.toLocaleString('en-US')));assert.match(t,/Attendance confidence is 60/);}else assert.match(t,/attendance confidence 95/);
  if(id.startsWith('AUS-USA')){assert.match(t,/actual book page prints 24 September/);assert.match(t,/retains 23 September/);assert.match(t,/Athletic Park is a different ground/);}
  if(id.startsWith('JPN-TON')){for(const s of ['Scoring confidence is 95','attendance is shown as missing, not zero','19:30 local time from 16:30 in Japan','Japan–Tonga order'])assert.ok(t.includes(s),s);assert.equal(await panel.locator('a[href="https://www.rugby-japan.jp/match/5484/print"]').count(),1);}
  if(id.startsWith('ITA-RUS')){assert.match(t,/eight player tries and one penalty try/);assert.match(t,/nine-try total/);assert.match(t,/does not mean no penalty try occurred/);}
  if(id.startsWith('CAN-FRA')){assert.match(t,/two penalties and two drop goals remain distinct/);assert.match(t,/five penalties and one drop goal/);}
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 assert.deepEqual(errors,[]);await p.close();
}
console.log('PASS four 2011 pool source panels, precise book/official locators, four scheduled local starts and gates, three attendance conflicts, Australia book-date caveat, JRFU local/Japan time and blank attendance distinction, Italy inclusive penalty try, all40 retained event values and named-side order, mobile/desktop without errors or overflow.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
