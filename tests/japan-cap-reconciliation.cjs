const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 for(const width of [390,1440])for(const theme of ['terminal','light']){
  const p=await browser.newPage({viewport:{width,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
  await p.goto(new URL('about.html#japan-cap-reconciliation',process.env.SITE_URL).href);const panel=p.locator('#japan-cap-reconciliation');await panel.waitFor();
  assert.match(await panel.innerText(),/413 cap-awarding fixtures through 28 November 2026/);assert.match(await panel.innerText(),/not a list of mutually recognised national Tests/);assert.match(await panel.innerText(),/340 matches with Japan, 329 labelled Tests/);
  assert.deepEqual(await panel.locator('tbody td').allTextContents(),['324','7','6','76']);
  const region=panel.getByRole('region',{name:'Japan cap-register comparison'});await region.focus();assert(await region.evaluate(e=>e===document.activeElement));
  await panel.getByText('Which dates and side labels need care?',{exact:true}).click();assert.equal(await panel.locator('details').first().locator('li').count(),13);assert.match(await panel.innerText(),/local 28 September/);
  await panel.getByText('10 modern entries still to locate',{exact:true}).click();assert.equal(await panel.locator('details').nth(1).locator('li').count(),10);assert.match(await panel.innerText(),/not newly added archive results/);
  const downloadPromise=p.waitForEvent('download');await panel.getByRole('link',{name:'Download the full fixture comparison (CSV)'}).click();const download=await downloadPromise;assert.equal(download.suggestedFilename(),'japan-cap-comparison.csv');
  const json=await (await p.request.get(new URL('data/japan-cap-comparison.json',process.env.SITE_URL).href)).json();assert.equal(json.records.length,413);assert.equal(json.archive_only.length,3);assert.equal(json.records.find(r=>r.number===310).score_difference_explained,true);
  const dateLink=panel.locator('a[href="index.html#match=JPN-SAM-2023-09-28-001"]');await dateLink.click();await p.locator('.drawer:visible').getByText('Match ID: JPN-SAM-2023-09-28-001.',{exact:true}).waitFor();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await p.close();
 }
 const p=await browser.newPage({viewport:{width:390,height:1000},javaScriptEnabled:false});await p.goto(new URL('about.html#japan-cap-reconciliation',process.env.SITE_URL).href);const panel=p.locator('#japan-cap-reconciliation');await panel.getByText('10 modern entries still to locate',{exact:true}).click();assert.equal(await panel.locator('details').nth(1).locator('li:visible').count(),10);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.close();
 console.log('PASS Japan cap scope,413-entry comparison,76 review candidates,13 date/label links,download,stable archive navigation,keyboard table focus,390/1440 both themes,no errors,usable without JavaScript.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
