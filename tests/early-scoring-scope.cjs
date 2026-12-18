const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:900},acceptDownloads:true});
  await p.goto(process.env.SITE_URL+'scoring.html');await p.waitForFunction(()=>window.__SC);
  const result=await p.evaluate(()=>{
   const d=RUGBY_DATA,f=Object.fromEntries(d.fields.map((n,i)=>[n,i]));
   const expected=Object.keys(d.breakdowns).filter(i=>d.rows[i][f.date]>='1891-01-01').length;
   return {expected,from:d.scoring.comparison_from,targets:d.scoring.rows.map(r=>r[0]),early:d.rows.filter(r=>r[f.date]<'1891-01-01').length};
  });
  assert.equal(result.from,'1891-01-01');assert(result.early>0);
  for(const target of result.targets){
   const actual=await p.evaluate(target=>{__SC.set({target,show:'all',team:''});return {summary:__SC.summary(),rows:__SC.rows(20000)};},target);
   assert.equal(actual.summary.restatable,result.expected);
   assert(actual.rows.every(r=>r[0]>='1891-01-01'));
  }
  for(const id of ['coverage','goalsnote']){
   const note=p.locator('#'+id),group=note.locator('xpath=ancestor::details');
   if(await group.count() && !(await group.getAttribute('open')!==null))await group.locator('summary').first().click();
   await note.scrollIntoViewIfNeeded();
   assert.match(await note.innerText(),id==='coverage'?/before 1891/:/not a claim that every union changed/);
  }
  const downloadEvent=p.waitForEvent('download');await p.locator('#export').click();const download=await downloadEvent;
  const stream=await download.createReadStream();let csv='';for await(const chunk of stream)csv+=chunk.toString();
  assert.match(csv,/Comparison scope/);assert.match(csv,/before 1891/);
  assert(!/\b18[78]\d-\d{2}-\d{2}\b|\b1890-\d{2}-\d{2}\b/.test(csv));
  await p.goto(process.env.SITE_URL+'index.html#match=WAL-NOEN-1882-01-14-001');await p.waitForFunction(()=>window.__ARCHIVE);
  const checks=await p.evaluate(()=>{
   const d=RUGBY_DATA,f=Object.fromEntries(d.fields.map((n,i)=>[n,i]));
   return Object.keys(d.breakdowns).map(Number).filter(i=>d.rows[i][f.date]<'1891-01-01').map(i=>{
    const el=document.createElement('div');el.innerHTML=__ARCHIVE.matchDetail(i).html;
    const section=[...el.querySelectorAll('section')].find(s=>s.querySelector('h4')?.textContent==='Scoring breakdown');
    return {id:d.rows[i][f.match_id],checks:section.querySelectorAll('.ok,.bad,.restate').length,
     totals:[...section.querySelectorAll('.tot')].map(t=>+t.textContent),
     expected:[d.rows[i][f.home_score],d.rows[i][f.away_score]],note:section.textContent};
   });
  });
  assert(checks.length>=70);
  for(const row of checks){assert.equal(row.checks,0,row.id);assert.deepEqual(row.totals,row.expected,row.id);assert.match(row.note,/excluded from points checks and restatement/);}
  for(const mid of ['WAL-NOEN-1882-01-14-001','WAL-ENG-1887-01-08-001','ENG-IRE-1890-03-15-001']){
   await p.goto(process.env.SITE_URL+'index.html#match='+mid);await p.waitForFunction(()=>window.__ARCHIVE&&__ARCHIVE.linkedRow()>=0);
   // Desktop leaves previously expanded matches open on hash navigation.
   // Wait for this fixture on both layouts, even before hashchange has fired.
   const drawer=p.locator(width===390?'.mobile-match .drawer':'.drawer').filter({
    has:p.locator('a.report-link[href="report.html?match='+mid+'"]')
   });
   await drawer.waitFor({state:'visible'});
   assert.equal(await drawer.count(),1);
   const section=drawer.locator('section').filter({has:p.getByRole('heading',{name:'Scoring breakdown',exact:true})});
   await section.getByText(/excluded from points checks and restatement/).waitFor();
   assert.equal(await section.locator('.bad,.ok,.restate').count(),0);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await p.goto(process.env.SITE_URL+'head-to-head.html#a=Scotland&b=England');await p.waitForFunction(()=>window.__H2H);
  const comparison=await p.evaluate(()=>{__H2H.set({meetFrom:'1885-01-01',meetTo:'1890-12-31',basis:'played'});const before=__H2H.stats();__H2H.set({basis:'restated'});return {before,after:__H2H.stats()};});
  assert(comparison.before.played>0);assert.deepEqual(comparison.after,comparison.before);assert.equal(comparison.after.restated,0);
  assert.match(await p.locator('#basisnote').innerText(),/before 1891 are excluded/);
  await p.close();
 }
 console.log('PASS early scoring scope: every target and export excludes pre1891 arithmetic; all early breakdown totals preserved without validity flags; H2H keeps original scores;390/1440.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
