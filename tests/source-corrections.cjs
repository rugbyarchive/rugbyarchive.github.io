const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:950}}),errors=[];
  p.on('pageerror',error=>errors.push(error.message));
  for(const [id,origin] of [['NZL-FRA-2013-06-22-001',true],['ARG-RSA-2013-08-24-001',false]]){
   await p.goto(process.env.SITE_URL+'index.html#match='+id);
   const panel=p.locator('.drawer:visible .match-evidence').first();
   await panel.getByText(/Source correction \(11 December 2026\)/).waitFor();
   const text=await panel.innerText();assert.match(text,/book predates this fixture/);assert.match(text,/claim has been withdrawn/);assert.match(text,/have not been rechecked for this correction/);
   assert.match(text,origin?/identify no individual edition or page/:/valid source for the scoring breakdown still needs to be established/);
   assert.equal(await panel.locator('a').count(),0,'Do not fabricate a replacement source link');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  const population=await p.evaluate(()=>Object.entries(RUGBY_MATCH_EVIDENCE).filter(([id,e])=>(e.notes||[]).some(n=>n.startsWith('Source correction (11 December 2026):'))).map(([id,e])=>({id,notes:e.notes})));
  assert.equal(population.length,56);assert.equal(new Set(population.map(x=>x.id)).size,56);
  assert.equal(population.filter(x=>x.notes.some(n=>n.startsWith('Earlier extraction notes'))).length,18);
  assert.equal(population.filter(x=>x.notes.some(n=>n.startsWith('A valid source'))).length,38);
  await p.goto(process.env.SITE_URL+'about.html');await p.locator('#source-attribution-correction').waitFor();
  assert.match(await p.locator('#source-attribution-correction').innerText(),/56 matches from 2012 and 2013/);
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log('PASS source withdrawals:56 corrections visible,18 earlier yearbook origins limited,38 unresolved, no invented links,390/1440, no browser errors.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
