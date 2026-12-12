const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 const resolved=[['NZL-FRA-2013-06-22-001','19:35'],['NZL-FRA-2013-06-08-001','19:35'],['ENG-NZL-2012-12-01-001','14:30'],['WAL-NZL-2012-11-24-001','17:15'],['ITA-NZL-2012-11-17-001','15:00'],['NZL-IRE-2012-06-16-001','19:35']];
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  for(const [id,ko] of resolved){
   await p.goto(process.env.SITE_URL+'index.html#match='+id);
   await p.locator('.drawer:visible').getByText('Match ID: '+id+'.',{exact:true}).waitFor();
   const panel=p.locator('.drawer:visible').filter({hasText:'Match ID: '+id+'.'}).locator('.match-evidence').first();await panel.getByText(/Subsequent source review/).waitFor();
   const text=await panel.innerText();assert.match(text,/claim has been withdrawn/);assert.match(text,/all ten scoring-breakdown values agree/);assert.ok(text.includes(ko),id+' expected '+ko+' in '+text);
   assert.doesNotMatch(text,/A valid source for the scoring breakdown still needs to be established/);
   assert.equal(await panel.locator('a[href^="https://stats.allblacks.com/match-centre/report/"]').count(),1);
   if(id==='NZL-IRE-2012-06-16-001'){assert.match(text,/opening sentence says 19-16/);assert.match(text,/22-19 is retained/);assert.match(text,/20,669/);}
   if(id==='ITA-NZL-2012-11-17-001'){assert.match(text,/73,000/);assert.match(text,/75,000/);}
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  await p.goto(process.env.SITE_URL+'index.html#match=ARG-RSA-2013-08-24-001');
  await p.locator('.drawer:visible').getByText('Match ID: ARG-RSA-2013-08-24-001.',{exact:true}).waitFor();
  const panel=p.locator('.drawer:visible').filter({hasText:'Match ID: ARG-RSA-2013-08-24-001.'}).locator('.match-evidence').first();await panel.getByText(/Source correction \(11 December 2026\)/).waitFor();
  assert.match(await panel.innerText(),/Subsequent source review/);assert.ok(await panel.locator('a').count()>=3);
  assert.doesNotMatch(await panel.innerText(),/valid source for the scoring breakdown still needs/);
  const population=await p.evaluate(()=>Object.entries(RUGBY_MATCH_EVIDENCE).filter(([id,e])=>(e.notes||[]).some(n=>n.startsWith('Source correction (11 December 2026):'))).map(([id,e])=>({id,notes:e.notes})));
  assert.equal(population.length,56);assert.equal(new Set(population.map(x=>x.id)).size,56);
  assert.equal(population.filter(x=>x.notes.some(n=>n.startsWith('Earlier extraction notes'))).length,4);
  assert.equal(population.filter(x=>x.notes.some(n=>n.startsWith('A valid source'))).length,0);
  assert.equal(population.filter(x=>x.notes.some(n=>n.startsWith('Subsequent source review'))).length,56);
  await p.goto(process.env.SITE_URL+'about.html');await p.locator('#source-attribution-correction').waitFor();
  assert.match(await p.locator('#source-attribution-correction').innerText(),/all 56 matches/);
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log('PASS source follow-up:56 withdrawals preserved,56 directly supported ledgers,0 unresolved-origin notes,4 unlocalized yearbook attributions retained,all6 local kickoffs and source links,390/1440,no overflow or errors.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
