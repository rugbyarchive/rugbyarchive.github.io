// Results, period summaries, chart titles and CSV must use the same review set.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.SITE_URL, id='SLE-GIN-2023-12-17-001';
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [1440,390,320]){
   const p=await browser.newPage({viewport:{width,height:880},isMobile:width<700,hasTouch:width<700});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.addInitScript(()=>localStorage.setItem('rugby-theme',location.search.endsWith('light')?'light':'terminal'));
   for(const theme of ['terminal','light']){
    await p.goto(base+'index.html?chartChecks='+theme+'#team=Guinea&opp=Sierra%20Leone&yearFrom=2023&yearTo=2023');
    await p.waitForFunction(()=>!!window.__ARCHIVE);
    assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
    const apply=filters=>p.evaluate(filters=>{__ARCHIVE.reset();return __ARCHIVE.setFilters(filters).count},filters);
    const charts=p.locator('[data-result-view="charts"]');
    await charts.click();
    const info=p.locator('#chart-reviews'),sum=info.locator('summary'),links=info.locator('a');
    const checkWidth=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const selected=p.locator('#chart-period-reviews');
    const periodLinks=selected.locator('a');
    const inspect=async year=>{
     const index=await p.locator('#chart-period option').evaluateAll((opts,y)=>opts.findIndex(o=>o.textContent.startsWith(y+' ')),String(year));
     assert(index>0);
     await p.locator('#chart-period').selectOption({index});
     return await p.locator('#chart-detail').innerText();
    };
    await sum.waitFor({state:'visible'});
    assert.match(await sum.innerText(),/1 match under review/i);
    assert.match(await p.locator('#chart-summary').innerText(),/1 played/);
    await sum.focus();await p.keyboard.press('Enter');
    await links.first().waitFor({state:'visible'});
    assert.equal(await links.count(),1);
    assert.equal(await links.first().getAttribute('href'),'index.html#match='+id);
    assert.match(await info.innerText(),/Winner and date under review/);
    await checkWidth();
    assert.match(await inspect('2020s'),/1 under review/);
    await p.locator('#chart-group').selectOption('1');
    assert.match(await inspect('2023'),/1 under review/);
    assert.match(await p.locator('#chart-period option:checked').innerText(),/1 under review/);
    await selected.locator('summary').focus();
    await p.keyboard.press('Enter');
    assert.equal(await periodLinks.count(),1);
    assert.equal(await periodLinks.first().getAttribute('href'),'index.html#match='+id);
    assert.match(await selected.innerText(),/Winner and date under review/);
    await checkWidth();
    const title=p.locator('#chart-canvas .chart-hit title').first();
    assert.match(await title.textContent(),/1 under review/);
    await p.locator('#chart-metric').selectOption('wins');
    assert.match(await inspect('2023'),/100(?:\.0)?% wins.*1 under review/);
    assert(await links.first().isVisible());
    if(theme==='terminal'){
     const button=p.locator('#export');
     const group=p.locator('details:not([open])').filter({has:button});
     if(await group.count())await group.first().locator(':scope > summary').click();
     await button.waitFor({state:'visible'});
     const [file]=await Promise.all([p.waitForEvent('download'),button.click()]);
     const out=fs.readFileSync(await file.path(),'utf8');
     assert(out.split(/\r?\n/).some(s=>s.includes('Records under review')&&s.includes(id)));
    }
    for(const [filter,count] of [
      [{team:'Australia',opp:'New Zealand',dateFrom:'1929-07-07',dateTo:'1929-12-31'},0],
      [{team:'Australia',opp:'New Zealand',yearFrom:1929,yearTo:1929,dateTo:'1929-07-05'},0],
      [{team:'USA',opp:'France',yearFrom:1920,yearTo:1920},0],
      [{team:'Sierra Leone',opp:'Guinea',yearFrom:2023,yearTo:2023},1],
      [{},12],
      [{team:'Australia',opp:'New Zealand',dateFrom:'1929-07-06',dateTo:'1929-07-06'},0],
      [{team:'Guinea',opp:'Sierra Leone',yearFrom:2023,yearTo:2023},1]
    ]){
     await apply(filter);
     if('true'!==await charts.getAttribute('aria-pressed'))await charts.click();
     assert.equal(await links.count(),count,JSON.stringify(filter));
     assert.equal(await info.isVisible(),!!count);
     assert.equal(await periodLinks.count(),0);
     assert(await selected.isHidden());
     if(count===12){
      await sum.click();
      assert.equal(new Set(await links.evaluateAll(a=>a.map(l=>l.hash))).size,12);
      await inspect('2023');
      assert.equal(await periodLinks.count(),1);
      assert.equal(await periodLinks.first().getAttribute('href'),'index.html#match='+id);
      await inspect('2024');
      assert.doesNotMatch(await p.locator('#chart-period option:checked').innerText(),/under review/);
      assert(await selected.isHidden());
      assert.equal(await periodLinks.count(),0);
      await checkWidth();
     }
    }
    await sum.click();await links.first().focus();await p.keyboard.press('Enter');
    await p.locator((width<700?'.mobile-match':'.drawer')+' .match-review').first().waitFor({state:'visible'});
    await checkWidth();
    if(width<700)await p.getByRole('button',{name:'Back to charts'}).tap();
    else await p.locator('#exp-'+id).press('Enter');
    await p.waitForFunction(()=>document.activeElement.matches('#chart-reviews a'));
    assert.equal(await links.first().getAttribute('href'),'index.html#match='+id);
    assert.equal(await charts.getAttribute('aria-pressed'),'true');
    await inspect('2023');
    await selected.locator('summary').click();
    await periodLinks.first().press('Enter');
    await p.locator((width<700?'.mobile-match':'.drawer')+' .match-review').first().waitFor({state:'visible'});
    await p.goBack();
    await p.waitForFunction(()=>document.activeElement.matches('#chart-period-reviews a'));
    assert.match(await p.locator('#chart-period option:checked').innerText(),/2023.*1 under review/);
    await checkWidth();
    // Rotate or resize while reading a disputed match. Closing it must
    // focus the original review link even if the details UI has changed.
    const prior = await p.evaluate(() => ({url:location.href,chart:FilterCharts.chartState()}));
    const original = p.viewportSize();
    await periodLinks.first().press('Enter');
    const panel = narrow => p.locator((narrow ? 'dialog.mobile-match[open]' : '.drawer:visible') + ' .match-review').first();
    await panel(width < 700).waitFor({state:'visible'});
    const next = width < 700 ? {width:844,height:390} : {width:390,height:844};
    await p.setViewportSize(next);
    await panel(next.width < 700).waitFor({state:'visible'});
    assert.equal(new URLSearchParams(new URL(p.url()).hash.slice(1)).get('match'),id);
    if (next.width < 700) await p.getByRole('button',{name:'Back to charts'}).press('Enter');
    else await p.locator('#exp-'+id).tap();
    await p.waitForFunction(() => document.activeElement.matches('#chart-period-reviews a'));
    assert.deepEqual(await p.evaluate(() => ({url:location.href,chart:FilterCharts.chartState()})),prior);
    assert.equal(await p.locator('dialog.mobile-match[open]').count(),0);
    await checkWidth();
    await p.setViewportSize(original);
    console.log('PASS',width,theme,'selection, chart, period, export scope, review close, Back and resize');
   }
   assert.deepEqual(errors,[]);await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
