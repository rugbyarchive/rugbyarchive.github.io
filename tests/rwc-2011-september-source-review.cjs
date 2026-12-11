const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
const targets=[
 ['ITA-USA-2011-09-27-001','19:30',390,14977,27,10,'Trafalgar Park',102,55,14997],
 ['NAM-WAL-2011-09-26-001','19:30',395,14710,7,81,'Rugby Park',102,55,13710],
 ['ARG-SCO-2011-09-25-001','20:30',385,26937,13,12,'Westpac Stadium',102,55,35000],
 ['ENG-ROU-2011-09-24-001','18:00',384,25687,67,3,'Forsyth Barr Stadium',101,54,null]
];
for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 for(const [id,ko,folio,attendance,hs,as,stadium,hostFolio,hostPdf,alternative] of targets){
  await p.goto(process.env.SITE_URL+'index.html#match='+id);
  const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+id+'.'});await drawer.getByText('Match ID: '+id+'.',{exact:true}).waitFor();
  const panel=drawer.locator('.match-evidence').first();await panel.getByText(/Source review, 11 December 2026/).waitFor();const t=await panel.innerText();
  assert.ok(t.includes('printed page '+folio+' (PDF page '+(folio+18)+')'));assert.ok(t.includes(ko));assert.match(t,/matched by named side/);assert.match(t,/covers this match only/);
  const irbPdf=id.startsWith('ITA-USA')||id.startsWith('NAM-WAL')?9:8;
  assert.ok(t.includes('printed page '+hostFolio+' (PDF page '+hostPdf+')'));assert.ok(t.includes('printed page '+(irbPdf-2)+' (PDF page '+irbPdf+')'));
  assert.equal(await panel.locator('a[href="https://img.scoop.co.nz/media/pdfs/1212/RWC2011HostNationReport.pdf#page='+hostPdf+'"]').count(),1);
  assert.equal(await panel.locator('a[href^="https://www.police.govt.nz/"]').count(),1);
  const facts=await p.evaluate(id=>{const d=RUGBY_DATA,index=d.rows.findIndex(r=>r[d.fields.indexOf('match_id')]===id),r=d.rows[index],f=Object.fromEntries(d.fields.map((k,i)=>[k,r[i]]));f.stadium=d.lookups.stadium[f.stadium];f.city=d.lookups.city[f.city];f.breakdown=d.breakdowns[String(index)];return f;},id);
  assert.equal(facts.attendance,attendance);assert.equal(facts.neutral,1);assert.equal(facts.home_score,hs);assert.equal(facts.away_score,as);assert.equal(facts.stadium,stadium);
  if(alternative){assert.ok(t.includes(alternative.toLocaleString('en-US')));assert.match(t,/Attendance confidence is 60/);}else assert.match(t,/attendance confidence 95/);
  if(id.startsWith('ITA-USA')){for(const s of ['three player tries and one penalty try','four-try total','does not mean no penalty try occurred','header assigns a second try to Parisse'])assert.ok(t.includes(s),s);}
  if(id.startsWith('NAM-WAL')){for(const s of ['printed page 108 (PDF page 108)','Scoring confidence is 95','Namibia–Wales order is preserved','no other ground called Rugby Park'])assert.ok(t.includes(s),s);assert.equal(facts.city,'New Plymouth');}
  if(id.startsWith('ARG-SCO')){assert.match(t,/two penalty goals and two drop goals/);assert.match(t,/Roundness alone/);}
  if(id.startsWith('ENG-ROU'))assert.match(t,/Carisbrook is a different venue/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 assert.deepEqual(errors,[]);await p.close();
}
console.log('PASS four September2011 source panels, printed/PDF locators, scheduled kickoffs, three attendance conflicts, Italy inclusive penalty-try explanation, named-side binding and explicit venue identities, mobile/desktop, no errors or overflow.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
