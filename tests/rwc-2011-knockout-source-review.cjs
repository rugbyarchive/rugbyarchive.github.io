const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
const targets=[['AUS-WAL-2011-10-21-001','20:30',400,53013,21,18],['FRA-WAL-2011-10-15-001','21:00',399,58629,9,8],['AUS-RSA-2011-10-09-001','18:00',398,34914,11,9],['ENG-FRA-2011-10-08-001','20:30',397,49105,12,19]];
for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 for(const [id,ko,folio,attendance,hs,as] of targets){
  await p.goto(process.env.SITE_URL+'index.html#match='+id);
  const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+id+'.'});await drawer.getByText('Match ID: '+id+'.',{exact:true}).waitFor();
  const panel=drawer.locator('.match-evidence').first();await panel.getByText(/Source review, 11 December 2026/).waitFor();const t=await panel.innerText();
  assert.ok(t.includes('printed page '+folio+' (PDF page '+(folio+18)+')'));
  assert.ok(t.includes(ko));assert.match(t,/all ten existing scoring fields/);assert.match(t,/covers this match only/);
  assert.ok(t.includes('printed page 102 (PDF page 55)'));
  assert.equal(await panel.locator('a[href="https://img.scoop.co.nz/media/pdfs/1212/RWC2011HostNationReport.pdf#page=55"]').count(),1);
  assert.equal(await panel.locator('a[href^="https://www.police.govt.nz/"]').count(),1);
  const facts=await p.evaluate(id=>{const d=RUGBY_DATA,r=d.rows.find(r=>r[d.fields.indexOf('match_id')]===id);return Object.fromEntries(d.fields.map((k,i)=>[k,r[i]]));},id);
  assert.equal(facts.attendance,attendance);assert.equal(facts.neutral,1);assert.equal(facts.home_score,hs);assert.equal(facts.away_score,as);
  if(id.startsWith('FRA-WAL')){for(const s of ['58,629','58,630','50,000','confidence is 60','Quarter-final','16 October','15 October 2011'])assert.ok(t.includes(s),s);}
  if(id.startsWith('AUS-RSA')){for(const s of ['34,914','29,734','confidence is 60','named side','Westpac Stadium'])assert.ok(t.includes(s),s);}
  if(id.startsWith('AUS-WAL')||id.startsWith('ENG-FRA'))assert.match(t,/attendance confidence (?:is )?95/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 assert.deepEqual(errors,[]);await p.close();
}
console.log('PASS four 2011 knockout source panels on mobile and desktop, exact printed/PDF locators, four scheduled local kickoffs and attendances, two attendance conflicts, source date/stage defects, neutral venues, no errors or overflow.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
