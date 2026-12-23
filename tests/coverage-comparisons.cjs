// Restored matches appear once. A disputed alternative date remains a link, never another score.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.SITE_URL;
const south = 'south-america-series', final = 'antwerp-final', world = 'test-count-reconciliation';
async function download(page, targets) {
  const pending = page.waitForEvent('download');
  await page.locator('#export').click();
  const csv = fs.readFileSync(await (await pending).path(), 'utf8');
  const rows = csv.split(/\r?\n/).filter(r=>r.includes('Archive coverage'));
  assert.equal(rows.length,targets.length,rows.join(' '));
  for(const url of targets) assert.equal(rows.filter(r=>r.includes(url)).length,1);
  return csv;
}
async function check(page, targets) {
  const box = page.locator('#comparison-coverage');
  assert.equal(await box.isVisible(),!!targets.length);
  const links = await box.locator('a').evaluateAll(a=>a.map(v=>v.getAttribute('href')));
  assert.deepEqual(links.sort(),[...targets].sort());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
}
(async()=>{
  const browser = await chromium.launch({channel:'msedge',headless:true});
  const errors=[];
  try {
    for(const width of [1440,390,320]) {
      const page = await browser.newPage({viewport:{width,height:890},isMobile:width<700,hasTouch:width<700});
      page.setDefaultTimeout(12000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.route(/cloudflareinsights|formspree/,r=>r.abort());
      const set = patch => page.evaluate(s=>window.__H2H.set(s),patch);
      for (const theme of ['terminal','light']) {
        if (theme==='terminal') await page.addInitScript(()=>localStorage.setItem('rugby-theme',location.search.endsWith('light')?'light':'terminal'));
        await page.goto(base+'head-to-head.html?coverage='+width+theme+'#a=USA&b=France&meetFrom=1920-09-05&meetTo=1920-09-05');
        await page.waitForFunction(()=>!!window.__H2H);
        assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
        const otherDay='index.html#match=SOUTH-RSA-1980-10-26-001';
        await check(page,[]);
        assert.equal(await page.locator('#m-total').textContent(),'1');
        const matchIds = csv=>csv.split(/\r?\n/).filter(r=>/^"?\d{4}-\d\d-\d\d/.test(r)).map(r=>r.split(',').at(-1).replaceAll('"',''));
        assert.deepEqual(matchIds(await download(page,[])),['USA-FRA-1920-09-05-001']);
        assert.equal(await set({a:'France',b:'USA',meetFrom:'1920-10-01',meetTo:'1920-10-31'}),1);
        await check(page,[]);
        assert.equal(await set({meetFrom:'1920-09-05'}),2);
        assert.deepEqual(matchIds(await download(page,[])).sort(),['FRA-USA-1920-10-10-001','USA-FRA-1920-09-05-001']);
        await check(page,[]);
        await set({b:'Ireland',meetFrom:'',meetTo:''});await check(page,[]);
        assert.equal(await set({a:'South America',b:'South Africa'}),8);
        await check(page,[]);
        const series=await download(page,[]);
        assert.equal(new Set(matchIds(series)).size,8);
        assert.match(series,/26 October.*25 October/);
        assert.equal(await set({a:'South Africa',b:'South America',meetFrom:'1980-10-25',meetTo:'1980-10-25'}),0);
        await check(page,[otherDay]);
        assert.deepEqual(matchIds(await download(page,[otherDay])),[]);
        assert.match(await page.locator('#meetempty').innerText(),/No meetings recorded/);
        const link=page.locator('#comparison-coverage a');
        await link.focus();assert(await link.evaluate(el=>el===document.activeElement));
        assert.equal(await set({meetFrom:'1980-10-26',meetTo:'1980-10-26'}),1);
        await check(page,[]);assert(await page.locator('#comparison-reviews').isVisible());
        assert.deepEqual(matchIds(await download(page,[])),['SOUTH-RSA-1980-10-26-001']);
        await set({meetFrom:'1981-01-01',meetTo:'1981-12-31'});await check(page,[]);
        await set({a:'New Zealand',b:'',meetFrom:'',meetTo:'',find:''});
        await check(page,[]);
        await page.locator('#opp-find').fill('Ireland');await check(page,[]);
        await page.locator('#opp-find').fill('');await check(page,[]);
        assert.equal(await set({b:'World XV'}),3);await check(page,[]);
        assert.equal(new Set(matchIds(await download(page,[]))).size,3);
        assert.equal(await set({b:'Pacific Islanders'}),1);await check(page,[]);
        assert.deepEqual(matchIds(await download(page,[])),['NZL-PIS-2004-07-10-001']);
        await set({mode:'compare',a:'France',b:'New Zealand',aFrom:'1920-01-01',aTo:'1920-12-31',bFrom:'1992-04-22',bTo:'1992-04-22',sameDates:false});
        await check(page,[]);
        if(width===390&&theme==='terminal')await download(page,[]);
        await set({b:'USA',bFrom:'1920-09-05',bTo:'1920-09-05'});await check(page,[]);
        await set({aTo:'1919-01-01'});await check(page,[]);
        assert(await page.locator('#export').isDisabled());
        await set({mode:'meetings',a:'Australia',b:'New Zealand',meetFrom:'1929-07-06',meetTo:'1929-07-06'});
        await check(page,[]);assert(!await page.locator('#comparison-reviews').isVisible());
        await set({a:'South America',b:'South Africa',meetFrom:'1980-10-25',meetTo:'1980-10-25'});
        if(width<700)await link.tap();else {await link.focus();await page.keyboard.press('Enter');}
        await page.waitForURL('**/'+otherDay);
        await page.locator('.drawer:visible').filter({hasText:'SOUTH-RSA-1980-10-26-001'}).first().waitFor();
        await page.goto(base+'about.html#antwerp-final');
        for(const id of [south,final,world])assert.equal(await page.locator('#'+id).count(),1);
        console.log('PASS',width,theme,'coverage notices, date bounds, reversed teams, CSV scope, missing vs under review, comparison and About');
      }
      await page.close();
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
