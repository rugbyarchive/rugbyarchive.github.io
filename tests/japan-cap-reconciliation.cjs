const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 for(const width of [390,1440])for(const theme of ['terminal','light']){
  const p=await browser.newPage({viewport:{width,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
  await p.goto(new URL('about.html#japan-cap-reconciliation',process.env.SITE_URL).href);const panel=p.locator('#japan-cap-reconciliation');await panel.waitFor();
  assert.match(await panel.innerText(),/413 cap-awarding fixtures through 28 November 2026/);assert.match(await panel.innerText(),/not a list of mutually recognised national Tests/);assert.match(await panel.innerText(),/350 matches with Japan, 329 labelled Tests/);
  assert.deepEqual(await panel.locator('tbody td').allTextContents(),['333','9','5','66']);
  const region=panel.getByRole('region',{name:'Japan cap-register comparison'});await region.focus();assert(await region.evaluate(e=>e===document.activeElement));
  await panel.getByText('Which dates and side labels need care?',{exact:true}).click();assert.equal(await panel.locator('details:not(.japan-australia-a):not(.japan-pacific)').first().locator('li').count(),14);assert.match(await panel.innerText(),/local 28 September/);
  assert.match(await panel.innerText(),/Every register entry since 2000/);
  const added=panel.locator('.japan-australia-a');await added.locator('summary').click();
  assert.equal(await added.locator('li').count(),4);
  assert.equal(await added.locator('a[href^="https://adeac.jp/"]').count(),4);
  assert.deepEqual(await added.locator('a[href^="index.html#match="]').evaluateAll(links=>links.map(a=>a.hash.slice(7))),["JPN-AUSA-2003-06-05-001", "JPN-AUSA-2003-06-08-001", "AUSA-JPN-2007-06-09-001", "JPN-AUSA-2008-06-08-001"]);
  assert.match(await added.innerText(),/no rating change/);
  const pacific=panel.locator('.japan-pacific');await pacific.locator('summary').click();
  assert.equal(await pacific.locator('li').count(),4);
  assert.deepEqual(await pacific.locator('a[href^="index.html#match="]').evaluateAll(links=>links.map(a=>a.hash.slice(7))),["JAB-JPN-2006-06-24-001", "JPN-JAB-2007-06-24-001", "MAOR-JPN-2008-06-28-001", "JPN-JAB-2009-06-23-001"]);
  for(const [i,n] of [215,225,238,247].entries()){
   const row=pacific.locator('li').nth(i);
   assert.ok((await row.innerText()).includes('Half-time (Japan first) '+['3–19','3–10','22–17','0–40'][i]+'.'));
   assert.ok((await row.locator('a[href^="https://adeac.jp/"]').getAttribute('href')).endsWith('/ht50'+n+'0'));
  }
  const dates=panel.locator('details:not(.japan-australia-a):not(.japan-pacific)').first(),modern=dates.locator('ul').nth(1);
  assert.equal(await dates.locator('ul').first().locator('a:visible[href^="https://"]').count(),4);
  assert.match(await dates.innerText(),/midnight on 18 November/);
  assert.match(await dates.innerText(),/01:30 on 27 August/);
  assert.match(await dates.innerText(),/04:00 on 18 September/);
  assert.doesNotMatch(await dates.innerText(),/6 July 2002|JRFU date evidence for entry 178/);
  assert.equal(await modern.locator('a[href^="https://adeac.jp/"]').count(),2);
  assert.equal(await modern.locator('a[href="https://www.rugby-japan.jp/news/40315"]').count(),2);
  assert.equal(await modern.getByText(/The JRFU reports that England did not/).count(),2);
  const reports=[187,188];
  const scores=['10–11','10–24'];
  for (const [i,n] of reports.entries()){
   const li=modern.locator('li').nth(i+7);
   assert((await li.innerText()).includes('Half-time (Japan first) '+scores[i]+'.'));
   const link=li.getByRole('link',{name:'JRFU match report '+n+' (Japanese)'});
   assert((await link.getAttribute('href')).endsWith('/ht50'+n+'0'));
   await link.focus();assert(await link.evaluate(a=>a===document.activeElement));
  }
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const downloadPromise=p.waitForEvent('download');await panel.getByRole('link',{name:'Download the full fixture comparison (CSV)'}).click();const download=await downloadPromise;assert.equal(download.suggestedFilename(),'japan-cap-comparison.csv');
  const json=await (await p.request.get(new URL('data/japan-cap-comparison.json',process.env.SITE_URL).href)).json();assert.equal(json.records.length,413);assert.equal(json.archive_only.length,3);assert.equal(json.records.find(r=>r.number===310).score_difference_explained,true);
  const dateLink=panel.locator('a[href="index.html#match=JPN-SAM-2023-09-28-001"]');await dateLink.click();await p.locator('.drawer:visible').getByText('Match ID: JPN-SAM-2023-09-28-001.',{exact:true}).waitFor();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await p.close();
 }
 const p=await browser.newPage({viewport:{width:390,height:1000},javaScriptEnabled:false});await p.goto(new URL('about.html#japan-cap-reconciliation',process.env.SITE_URL).href);const panel=p.locator('#japan-cap-reconciliation');await panel.getByText('Which dates and side labels need care?',{exact:true}).click();assert.equal(await panel.locator('a:visible[href="https://www.rugby-japan.jp/news/40315"]').count(),2);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.close();
 console.log('PASS two England A union reports and eight representative-side comparisons and half-time totals, two England cap distinctions, four date sources, Japan cap scope,413-entry comparison,66 unmatched entries,14 date/label links,download,stable archive navigation,keyboard table focus,390/1440 both themes,no errors,usable without JavaScript.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
