const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
const targets=[['IRE-WAL-2011-10-08-001','18:00',397,35787,10,22,'Westpac Stadium'],['ARG-GEO-2011-10-02-001','13:00',386,13754,25,7,'Arena Manawatu'],['IRE-ITA-2011-10-02-001','20:30',391,28027,36,6,'Forsyth Barr Stadium'],['AUS-RUS-2011-10-01-001','15:30',391,16307,68,22,'Trafalgar Park']];
for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 for(const [id,ko,folio,attendance,hs,as,stadium] of targets){
  await p.goto(process.env.SITE_URL+'index.html#match='+id);
  const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+id+'.'});await drawer.getByText('Match ID: '+id+'.',{exact:true}).waitFor();
  const panel=drawer.locator('.match-evidence').first();await panel.getByText(/Source review, 11 December 2026/).waitFor();const t=await panel.innerText();
  assert.ok(t.includes('printed page '+folio+' (PDF page '+(folio+18)+')'));assert.ok(t.includes(ko));assert.match(t,/all ten existing scoring fields/);assert.match(t,/covers this match only/);
  assert.ok(t.includes('printed page 102 (PDF page 55)'));
  assert.equal(await panel.locator('a[href="https://img.scoop.co.nz/media/pdfs/1212/RWC2011HostNationReport.pdf#page=55"]').count(),1);
  assert.equal(await panel.locator('a[href^="https://www.police.govt.nz/"]').count(),1);
  const facts=await p.evaluate(id=>{const d=RUGBY_DATA,r=d.rows.find(r=>r[d.fields.indexOf('match_id')]===id),f=Object.fromEntries(d.fields.map((k,i)=>[k,r[i]]));f.stadium=d.lookups.stadium[f.stadium];return f;},id);
  assert.equal(facts.attendance,attendance);assert.equal(facts.neutral,1);assert.equal(facts.home_score,hs);assert.equal(facts.away_score,as);assert.equal(facts.stadium,stadium);
  if(id.startsWith('ARG-GEO')){for(const s of ['13,754','15,000','confidence is 60','Roundness alone'])assert.ok(t.includes(s),s);}
  if(id.startsWith('AUS-RUS')){for(const s of ['16,307','17,000','confidence is 60'])assert.ok(t.includes(s),s);}
  if(id.startsWith('IRE-'))assert.match(t,/attendance confidence 95/);
  if(id.startsWith('IRE-ITA')){assert.match(t,/printed page 37 \(PDF page 22\)/);assert.match(t,/Carisbrook is a different venue/);}
  if(id.startsWith('IRE-WAL')){assert.match(t,/printed page 110 \(PDF page 110\)/);assert.match(t,/Quarter Final 1/);}
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 assert.deepEqual(errors,[]);await p.close();
}
console.log('PASS four October2011 source panels, exact book/official report locators, four scheduled local kickoffs and attendances, two attendance conflicts, physical venue names, preserved scores, mobile/desktop, no errors or overflow.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
