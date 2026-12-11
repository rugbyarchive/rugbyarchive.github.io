const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 const targets=[['NZL-FRA-2011-10-23-001','21:00',400,61079],['NZL-AUS-2011-10-16-001','21:00',399,null],['NZL-ARG-2011-10-09-001','20:30',398,57912],['NZL-CAN-2011-10-02-001','15:30',381,null]];
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  for(const [id,ko,printed,attendance] of targets){
   await p.goto(process.env.SITE_URL+'index.html#match='+id);
   const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+id+'.'});await drawer.getByText('Match ID: '+id+'.',{exact:true}).waitFor();
   const panel=drawer.locator('.match-evidence').first();await panel.getByText(/Source review, 11 December 2026/).waitFor();
   const text=await panel.innerText();assert.ok(text.includes('printed page '+printed));assert.ok(text.includes(ko));assert.match(text,/all ten existing scoring fields/);assert.match(text,/covers this match only/);
   assert.equal(await panel.locator('a[href^="https://stats.allblacks.com/match-centre/report/"]').count(),1);assert.equal(await panel.locator('a[href^="https://www.police.govt.nz/"]').count(),1);
   const fact=await p.evaluate(id=>{const d=RUGBY_DATA,fields=d.fields,row=d.rows.find(r=>r[fields.indexOf('match_id')]===id);return row[fields.indexOf('attendance')];},id);assert.equal(fact,attendance);
   if(id.includes('-AUS-')){for(const n of ['60,852','59,750','60,087'])assert.ok(text.includes(n));assert.match(text,/no one figure is selected/);}
   if(id.includes('-ARG-')){assert.match(text,/57,912/);assert.match(text,/57,192/);assert.match(text,/confidence is 60/);}
   if(id.includes('-FRA-')){assert.match(text,/61,079/);assert.match(text,/61,000/);assert.match(text,/confidence 60/);}
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log('PASS four 2011 RWC source panels, exact page locators, all four scheduled kickoffs, two supported attendances, two held gates, conflicting claims preserved, mobile/desktop, no errors or overflow.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
