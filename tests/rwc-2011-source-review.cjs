const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 const targets=[['NZL-FRA-2011-10-23-001','21:00',400,61079],['NZL-AUS-2011-10-16-001','21:00',399,60087],['NZL-ARG-2011-10-09-001','20:30',398,57912],['NZL-CAN-2011-10-02-001','15:30',381,37665],['NZL-FRA-2011-09-24-001','20:30',380,60856],['NZL-JPN-2011-09-16-001','20:00',378,30484],['NZL-TON-2011-09-09-001','20:30',377,60214]];
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  for(const [id,ko,printed,attendance] of targets){
   await p.goto(process.env.SITE_URL+'index.html#match='+id);
   const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+id+'.'});await drawer.getByText('Match ID: '+id+'.',{exact:true}).waitFor();
   const panel=drawer.locator('.match-evidence').first();await panel.getByText(/Source review, 11 December 2026/).waitFor();
   const text=await panel.innerText();assert.ok(text.includes('printed page '+printed));assert.ok(text.includes(ko));assert.match(text,/all ten existing scoring fields/);assert.match(text,/covers this match only/);
   assert.equal(await panel.locator('a[href^="https://stats.allblacks.com/match-centre/report/"]').count(),1);assert.equal(await panel.locator('a[href^="https://www.police.govt.nz/"]').count(),1);
   const fact=await p.evaluate(id=>{const d=RUGBY_DATA,fields=d.fields,row=d.rows.find(r=>r[fields.indexOf('match_id')]===id);return row[fields.indexOf('attendance')];},id);assert.equal(fact,attendance);
   if(id.includes('-AUS-')){for(const n of ['60,852','59,750','60,087'])assert.ok(text.includes(n));assert.match(text,/earlier hold is released/);assert.ok(!text.includes('no one figure is selected'));}
   if(id.includes('-ARG-')){assert.match(text,/57,912/);assert.match(text,/57,192/);assert.match(text,/confidence is 60/);}
   if(id==='NZL-FRA-2011-10-23-001'){assert.match(text,/61,079/);assert.match(text,/61,000/);assert.match(text,/confidence 60/);}
   if(id==='NZL-FRA-2011-09-24-001'){assert.match(text,/60,856/);assert.match(text,/60,300/);}
   if(id.includes('-JPN-')){assert.match(text,/30,484/);assert.match(text,/30,500/);}
   if(id.includes('-TON-')){for(const n of ['60,214','60,124','55,554'])assert.ok(text.includes(n));assert.match(text,/provisionally/);}
   if(id.includes('-CAN-')){assert.match(text,/37,665/);assert.match(text,/33,000/);assert.ok(!text.includes('Attendance remains unknown'));}
   if(!id.includes('-ARG-')&&id!=='NZL-FRA-2011-10-23-001'){
    const folio=id.includes('2011-09-')?101:102,pdf=id.includes('2011-09-')?54:55;
    assert.match(text,/attendance confidence (?:is )?60/i);assert.ok(text.includes('printed page '+folio+' (PDF page '+pdf+')'));
    assert.equal(await panel.locator('a[href="https://img.scoop.co.nz/media/pdfs/1212/RWC2011HostNationReport.pdf#page='+pdf+'"]').count(),1);
   }
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log('PASS seven 2011 RWC source panels, precise book and government PDF/folio locators, five new attendances with explicit conflicts, two former holds updated without contradictory public notes, seven local scheduled kickoffs retained, mobile/desktop, no errors or overflow.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
