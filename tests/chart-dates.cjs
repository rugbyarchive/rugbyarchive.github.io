// Approximate dates in a chart must follow the same flags as Matches and its download.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.SITE_URL, file=process.env.CHART_DATES_PROOF;
const baseline=process.argv.includes('--baseline');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true}),proof=[];
 try{
  for(const width of (baseline?[390,1440]:[320,390,1440])) for(const theme of (baseline?['terminal']:['terminal','light'])){
   const page=await browser.newPage({viewport:{width,height:920},isMobile:width<700,hasTouch:width<700});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route(/cloudflareinsights|formspree/,r=>r.abort());
   await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
   const url=base+'index.html#team=England&opp=Scotland&dateFrom=1872-02-05&dateTo=1872-02-05';
   await page.goto(url);await page.waitForFunction(()=>!!window.__ARCHIVE);
   assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
   const count=await page.evaluate(()=>__ARCHIVE.stats().played);
   assert.equal(count,1);
   await page.locator('.matchtable .date-uncertain').first().waitFor({state:'visible'});
   await page.locator('[data-result-view="charts"]').click();
   const summary=page.locator('#chart-summary'),detail=page.locator('#chart-detail'),period=page.locator('#chart-period');
   const overview=async()=>({
    label:await summary.textContent(),desc:await page.locator('#chart-svg-desc').textContent(),
    title:await page.locator('.chart-hit title').first().textContent(),detail:await detail.textContent()
   });
   await period.selectOption('0');
   const single=await overview();
   for(const t of Object.values(single)) assert.equal(t.includes('uncertain date'),!baseline,t);
   if(baseline){proof.push({width,theme,url,single});await page.close();continue;}
   const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
    ['chart-summary','chart-detail'].every(id=>{const e=document.getElementById(id);return e.scrollWidth<=e.clientWidth+1;})));
   assert.equal(await detail.getAttribute('aria-live'),'polite');
   await noOverflow();
   if(file){
    await summary.scrollIntoViewIfNeeded();
    await page.screenshot({path:file.replace(/\.json$/,'-'+width+'-'+theme+'.png')});
   }
   await page.locator('#chart-group').selectOption('1');await period.selectOption('0');
   assert((await detail.innerText()).includes('uncertain date'));
   await page.locator('#chart-metric').selectOption('wins');
   assert((await detail.innerText()).includes('uncertain date'));
   await page.locator('#chart-matches').click();
   await page.locator('.matchtable .date-uncertain').first().waitFor({state:'visible'});
   await page.locator('[data-result-view="charts"]').click();
   assert.equal(await page.evaluate(()=>__ARCHIVE.setFilters({dows:[0,1,2,3,4,5,6]}).count),0);
   assert(!(await summary.innerText()).includes('uncertain'));
   const filter=f=>page.evaluate(v=>{__ARCHIVE.reset();return __ARCHIVE.setFilters(v).count;},f);
   assert.equal(await filter({team:'Portugal',opp:'Wales',yearFrom:1994,yearTo:1994}),1);
   await period.selectOption('0');
   for(const t of Object.values(await overview())) assert(!t.includes('uncertain date'),t);
   assert.equal(await filter({team:'Guinea',opp:'Sierra Leone',yearFrom:2023,yearTo:2023}),1);
   await period.selectOption('0');
   assert.match(await detail.innerText(),/under review/);
   assert.match(await detail.innerText(),/uncertain date/);
   for(const id of ['chart-reviews','chart-period-reviews'])assert.match(await page.locator('#'+id+' a').first().textContent(),/date uncertain/i);
   await filter({});
   const all=await summary.textContent();
   const [download]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>document.getElementById('export').click())]);
   const lines=fs.readFileSync(await download.path(),'utf8').split(/\r?\n/);
   const check=lines.filter(line=>/^\d{4}-\d\d-\d\d,,.*?,TRUE,[^,]+$/.test(line)).map(line=>line.slice(0,10));
   assert(check.length>=108);
   assert(all.includes(check.length+' with uncertain dates'),all);
   for(const step of [10,1]){
    await page.locator('#chart-group').selectOption(String(step));
    const bins=await page.locator('.chart-hit title').allTextContents();
    assert(bins.length>10);
    for(const t of bins){
     const year=parseInt(t,10);
     const n=check.filter(d=>Math.floor(Number(d.slice(0,4))/step)*step===year).length;
     assert.equal(t.includes('uncertain date'),n>0,t);
     if(n)assert(t.includes(n+(n===1?' with an uncertain date':' with uncertain dates')),t);
    }
    await noOverflow();
   }
   assert.deepEqual(errors,[]);
   proof.push({width,theme,single,all,dates:check.length,errors});
   await page.close();
  }
  if(file)fs.writeFileSync(file,JSON.stringify(proof,null,2));
  console.log(baseline?'Observed':'PASS',proof.length,'chart date checks',proof[0].single.label);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
