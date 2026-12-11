const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
const targets=[
 ['ENG-GEO-2011-09-18-001','18:00',384,8,20117,41,10,'Forsyth Barr Stadium','Dunedin',30748,[6,4,1,0,0,1,1,1,0,0]],
 ['ARG-ROU-2011-09-17-001','15:30',383,8,12605,43,8,'Rugby Park','Invercargill',20000,[6,5,1,0,0,1,0,1,0,0]],
 ['AUS-IRE-2011-09-17-001','20:30',388,9,58678,6,15,'Eden Park','Auckland',null,[0,0,2,0,0,0,0,4,1,0]],
 ['CAN-TON-2011-09-14-001','17:00',378,8,17174,25,20,'Okara Park','Whangarei',18000,[3,2,2,0,0,2,2,2,0,0]]
];
for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 for(const [id,ko,folio,irbPdf,attendance,hs,as,stadium,city,alternative,ledger] of targets){
  const base=process.env.SITE_URL.endsWith('/')?process.env.SITE_URL:process.env.SITE_URL+'/';
  await p.goto(new URL('index.html#match='+id,base).href);
  const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+id+'.'});await drawer.getByText('Match ID: '+id+'.',{exact:true}).waitFor();
  const panel=drawer.locator('.match-evidence').first();await panel.getByText(/Source review, 12 December 2026/).waitFor();const t=await panel.innerText();
  assert.ok(t.includes('printed page '+folio+' (PDF page '+(folio+18)+')'));assert.ok(t.includes(ko));assert.match(t,/mapped by team name/);assert.match(t,/covers this match only/);
  assert.ok(t.includes('printed page 101 (PDF page 54)'));assert.ok(t.includes('printed page '+(irbPdf-2)+' (PDF page '+irbPdf+')'));
  assert.match(t,/Scoring confidence is 75/);assert.match(t,/not claimed to establish source independence/);
  assert.equal(await panel.locator('a[href="https://img.scoop.co.nz/media/pdfs/1212/RWC2011HostNationReport.pdf#page=54"]').count(),1);
  assert.equal(await panel.locator('a[href^="https://www.police.govt.nz/"]').count(),1);
  const facts=await p.evaluate(id=>{const d=RUGBY_DATA,index=d.rows.findIndex(r=>r[d.fields.indexOf('match_id')]===id),r=d.rows[index],f=Object.fromEntries(d.fields.map((k,i)=>[k,r[i]]));for(const k of ['stadium','city','country'])f[k]=d.lookups[k][f[k]];f.breakdown=d.breakdowns[String(index)];return f;},id);
  assert.equal(facts.attendance,attendance);assert.equal(facts.neutral,1);assert.equal(facts.home_score,hs);assert.equal(facts.away_score,as);assert.equal(facts.stadium,stadium);assert.equal(facts.city,city);assert.equal(facts.country,'New Zealand');
  assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(i=>facts.breakdown[i]),ledger);
  if(alternative){assert.ok(t.includes(alternative.toLocaleString('en-US')));assert.match(t,/Attendance confidence is 60/);}else assert.match(t,/attendance confidence 95/);
  if(id.startsWith('ENG-GEO'))assert.match(t,/Carisbrook is a different venue/);
  if(id.startsWith('ARG-ROU')){assert.match(t,/explicitly bound to Invercargill/);assert.match(t,/different Rugby Park in New Plymouth/);assert.match(t,/projected line-up is not treated as a confirmed match line-up/);}
  if(id.startsWith('AUS-IRE')){assert.match(t,/four penalties and one drop goal, not five penalties/);assert.match(t,/zero tries and conversions come from the complete scoring account/);}
  if(id.startsWith('CAN-TON')){assert.match(t,/Tonga first/);assert.match(t,/Canada–Tonga order/);assert.match(t,/Okara Park/);assert.equal(await panel.locator('a[href="https://en.wikipedia.org/wiki/Okara_Park"]').count(),1);}
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 assert.deepEqual(errors,[]);await p.close();
}
console.log('PASS four early 2011 World Cup records: named-side ledgers, four scheduled local starts, four gates and three conflicts, grounded stadium identity, Ireland penalty/drop-goal distinction, public source links and phone/desktop without overflow or errors.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
