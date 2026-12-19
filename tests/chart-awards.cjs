// Chart and period labels should distinguish an awarded result from a real 28-0.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 for(const [width,theme] of [[390,'terminal'],[1440,'light'],[320,'light'],[800,'terminal'],[390,'light'],[1440,'terminal']]){
  const page=await browser.newPage({viewport:{width,height:870},isMobile:width<701,hasTouch:width<701});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route(/cloudflareinsights|formspree/,r=>r.abort());
  await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
  await page.goto(new URL('index.html#team=Czechia&opp=Luxembourg&yearFrom=2023&yearTo=2023',process.env.SITE_URL).href);
  await page.waitForFunction(()=>!!window.__ARCHIVE);
  assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
  await page.locator('[data-result-view="charts"]').click();
  const res=await page.evaluate(()=>{
   const d=RUGBY_DATA,f=k=>d.fields.indexOf(k),q=id=>document.getElementById(id);
   const list=d.rows.map(r=>({id:r[f('match_id')],date:r[f('date')],home:d.lookups.teams[r[f('home')]],away:d.lookups.teams[r[f('away')]],award:/Awarded\/(Forfeit|Walkover)/.test(d.lookups.match_type[r[f('match_type')]]||'')})).filter(o=>o.award||['URY-BRA-1963-08-15-001','CZE-ISR-1993-11-06-001','HKG-JPN-2015-05-23-001'].includes(o.id));
   function change(id,val){const s=q('chart-'+id);s.value=val;s.dispatchEvent(new Event('change'));}
   const results=[];
   for(const item of list)for(const reversed of [false,true]){
    const sel=__ARCHIVE.setFilters({team:reversed?item.away:item.home,opp:reversed?item.home:item.away,dateFrom:item.date,dateTo:item.date,yearFrom:+item.date.slice(0,4),yearTo:+item.date.slice(0,4)});
    change('group',reversed?'1':'10');
    change('metric','count');
    change('period','0');
    const texts=['chart-detail','chart-summary','wdl-label'].map(id=>q(id).textContent);
    texts.push(document.querySelector('.chart-hit title')?.textContent||'');
    const count=q('chart-title').textContent,period=q('chart-period').options[1]?.textContent;
    const perspective=q('chart-perspective').textContent;
    const label=q('k-played').nextElementSibling.textContent;
    const overflow=document.documentElement.scrollWidth-innerWidth;
    change('metric','close');change('period','0');
    results.push({...item,reversed,sel,texts,count,period,perspective,label,overflow,close:q('chart-detail').textContent});
   }
   return results;
  });
  assert.equal(res.filter(x=>!x.award).length,6);assert(res.length>=36);
  for(const x of res){
    const msg=JSON.stringify(x);assert.equal(x.sel.count,1,msg);assert(x.overflow<=1,msg);
    assert.match(x.period,/1 match$/,msg);
    assert.equal(x.label,x.award?'results':'played',msg);
    assert.equal(x.count.includes('Recorded results'),x.award,msg);
    assert.equal(x.perspective.includes('scores as recorded'),x.award,msg);
    for(const t of [...x.texts,x.close]){assert.equal(t.includes('awarded without play'),x.award,msg);if(x.award)assert(!/\bplayed\b/i.test(t),msg);}
  }
  await page.evaluate(()=>{__ARCHIVE.reset();__ARCHIVE.setFilters({team:'Belgium',opp:'Ukraine'});});
  await page.locator('#chart-group').selectOption('1');
  await page.locator('#chart-metric').selectOption('count');
  const mixed=await page.locator('#chart-summary').innerText();
  assert(mixed.includes('1 awarded without play'),mixed);
  const idx=await page.locator('#chart-period option').evaluateAll(o=>o.findIndex(v=>v.textContent.startsWith('2022 ')));
  assert(idx>0);await page.locator('#chart-period').selectOption({index:idx});
  assert((await page.locator('#chart-detail').innerText()).includes('1 awarded without play'));
  await page.locator('#chart-matches').click();
  assert.equal(await page.locator('[data-result-view="matches"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>__ARCHIVE.stats().awards),1);
  assert.deepEqual(errors,[]);
  console.log('PASS chart awards',width,theme,res.length,mixed);
  await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
