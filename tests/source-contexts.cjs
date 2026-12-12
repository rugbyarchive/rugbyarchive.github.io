const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
 for(const width of [390,1440]){const p=await b.newPage({viewport:{width,height:900}});
  for(const [mid,label,limit] of [
   ['JPN-AUS-2026-08-08-001','Japan Rugby Football Union',/do not establish which fields they support/],
   ['SCOX-ESP-1998-12-05-001','Scottish Rugby retrospective player-cap releases, 15 August and 26 October 2023',/not, by itself, evidence of mutual recognition/],
   ['ZWE-SCOX-1988-05-28-001','Rothmans 1988-89 (indirect attribution; edition as recorded)',/not a direct book citation/],
   ['DEU-FRA-1934-03-25-001','Phoenix Book of International Rugby Records, France p. 13 (PDF p. 275)',/No edition is identified/],
   ['BCOL-AUS-1909-02-25-001',"Clifton RFC club history, quoting the Wallabies' 1908-09 tour programme",/not per-match locators/],
   ['FJI-TON-1932-09-07-001','RugbyArchive tour 73 (indexed)',/must not be treated as a direct page read/]
  ]){
   await p.goto(process.env.SITE_URL+'index.html#match='+mid);
   const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+mid+'.'});
   await drawer.getByText('Match ID: '+mid+'.',{exact:true}).waitFor();
   const button=drawer.locator('[data-recorded-references]:visible').first();await button.click();
   const output=button.locator('xpath=following-sibling::div');await output.getByText(label,{exact:true}).waitFor();
   assert.match(await output.innerText(),limit);assert.equal(await output.locator('a').count(),0);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await p.evaluate(()=>{RUGBY_RECORDED_REFERENCES.contexts['FJI-TON-1932-09-07-001']='<img src=x onerror="window.contextInjection=1">';});
  const button=p.locator('[data-recorded-references]:visible').first();await button.click();await button.click();
  await button.locator('xpath=following-sibling::div').getByText('<img src=x onerror="window.contextInjection=1">',{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>window.contextInjection),undefined);
  const excluded=await p.evaluate(()=>['QLD-BISL-1908-08-29-001','QLD-NZL-1907-07-27-001'].map(id=>Object.keys(RUGBY_RECORDED_REFERENCES).filter(key=>Object.hasOwn(RUGBY_RECORDED_REFERENCES[key],id))));
  assert.deepEqual(excluded,[[],[]]);await p.close();
 }
 console.log('PASS source contexts: publisher-only limits; player caps are not Test recognition; indirect/edition/aggregate/indexed caveats; maintenance omitted; escaped context;390/1440.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
