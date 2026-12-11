const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
const targets=[['ENG-SCO-2011-10-01-001','20:30',386,58213,16,12,'Eden Park'],['FRA-TON-2011-10-01-001','18:00',381,32763,14,19,'Westpac Stadium'],['GEO-ROU-2011-09-28-001','19:30',385,13228,25,9,'Arena Manawatu'],['CAN-JPN-2011-09-27-001','17:00',380,14335,23,23,'McLean Park']];
for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 for(const [id,ko,folio,attendance,hs,as,stadium] of targets){
  await p.goto(process.env.SITE_URL+'index.html#match='+id);
  const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+id+'.'});await drawer.getByText('Match ID: '+id+'.',{exact:true}).waitFor();
  const panel=drawer.locator('.match-evidence').first();await panel.getByText(/Source review, 11 December 2026/).waitFor();const t=await panel.innerText();
  assert.ok(t.includes('printed page '+folio+' (PDF page '+(folio+18)+')'));assert.ok(t.includes(ko));assert.match(t,/all ten existing scoring fields, matched by named side/);assert.match(t,/covers this match only/);
  assert.ok(t.includes('printed page 102 (PDF page 55)'));assert.ok(t.includes('printed page 6 (PDF page 8)'));
  assert.equal(await panel.locator('a[href="https://img.scoop.co.nz/media/pdfs/1212/RWC2011HostNationReport.pdf#page=55"]').count(),1);
  assert.equal(await panel.locator('a[href^="https://www.police.govt.nz/"]').count(),1);
  const facts=await p.evaluate(id=>{const d=RUGBY_DATA,r=d.rows.find(r=>r[d.fields.indexOf('match_id')]===id),f=Object.fromEntries(d.fields.map((k,i)=>[k,r[i]]));f.stadium=d.lookups.stadium[f.stadium];return f;},id);
  assert.equal(facts.attendance,attendance);assert.equal(facts.neutral,1);assert.equal(facts.home_score,hs);assert.equal(facts.away_score,as);assert.equal(facts.stadium,stadium);
  if(id.startsWith('FRA-TON')){for(const s of ['32,763','30,000','confidence is 60','Roundness alone','winner-first'])assert.ok(t.includes(s),s);}
  else assert.match(t,/attendance confidence 95/);
  if(id.startsWith('ENG-SCO')){assert.match(t,/printed page 19 \(PDF page 19\)/);assert.match(t,/Scotland replacement list disagrees/);assert.match(t,/one drop goal for each side/);}
  if(id.startsWith('CAN-JPN')){for(const s of ['two Japan penalties','narrative describes three','Scoring confidence is 60','Canada–Japan order is preserved'])assert.ok(t.includes(s),s);assert.equal(await panel.locator('a[href="https://www.planetrugby.com/japan-held-by-gutsy-canada"]').count(),1);}
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 assert.deepEqual(errors,[]);await p.close();
}
console.log('PASS four 2011 pool source panels, exact printed/PDF locators, four scheduled local kickoffs and attendances, France attendance conflict, Canada-Japan scoring-source discrepancy, named-side binding, preserved scores, mobile/desktop, no errors or overflow.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
