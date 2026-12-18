// Known gaps are not matches. Check the warning, its scope and the export.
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
  for(const url of targets) assert.equal(rows.filter(r=>r.includes('about.html#'+url)).length,1);
  return csv;
}
async function check(page, targets) {
  const box = page.locator('#comparison-coverage');
  assert.equal(await box.isVisible(),!!targets.length);
  const links = await box.locator('a').evaluateAll(a=>a.map(v=>v.getAttribute('href')));
  assert.deepEqual(links.sort(),targets.map(x=>'about.html#'+x).sort());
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
        await check(page,[final]);
        assert.match(await page.locator('#meetempty').innerText(), /No meetings recorded/);
        assert.equal(await page.locator('#m-total').textContent(),'0');
        if(theme==='terminal'){
          const csv=await download(page,[final]);
          assert.equal(csv.split(/\r?\n/).filter(r=>/^"?\d{4}-\d\d-\d\d/.test(r)).length,0);
        }
        const link=page.locator('#comparison-coverage a');
        await link.focus();
        assert(await link.evaluate(el=>el===document.activeElement));
        assert.equal(await set({a:'France',b:'USA',meetFrom:'1920-10-01',meetTo:'1920-10-31'}),1);
        await check(page,[]);
        await set({meetFrom:'1920-09-05'});await check(page,[final]);
        await set({b:'Ireland',meetFrom:'',meetTo:''});await check(page,[]);
        assert.equal(await set({a:'South America',b:'South Africa'}),1);
        await check(page,[south]);
        if(theme==='light'){
          const csv=await download(page,[south]);
          assert(csv.includes('RSA-SOUTH-1980-05-03-001'));
        }
        for(const date of ['1980-10-25','1980-10-26']){
          assert.equal(await set({a:'South Africa',b:'South America',meetFrom:date,meetTo:date}),0);
          await check(page,[south]);
        }
        await set({meetFrom:'1981-01-01',meetTo:'1981-12-31'});await check(page,[]);
        await set({a:'New Zealand',b:'',meetFrom:'',meetTo:'',find:''});
        await check(page,[world]);
        await page.locator('#opp-find').fill('Ireland');
        await check(page,[]);
        if(width===1440&&theme==='terminal')await download(page,[world]);
        await page.locator('#opp-find').fill('');
        await check(page,[world]);
        await set({b:'Australia'});await check(page,[]);
        await set({mode:'compare',a:'France',b:'New Zealand',aFrom:'1920-01-01',aTo:'1920-12-31',bFrom:'1992-04-22',bTo:'1992-04-22',sameDates:false});
        await check(page,[final,world]);
        if(width===390&&theme==='terminal')await download(page,[final,world]);
        await set({b:'USA',bFrom:'1920-09-05',bTo:'1920-09-05'});await check(page,[final]);
        await set({aTo:'1919-01-01'});await check(page,[]);
        assert(await page.locator('#export').isDisabled());
        await set({mode:'meetings',a:'Australia',b:'New Zealand',meetFrom:'1929-07-06',meetTo:'1929-07-06'});
        await check(page,[]);assert(await page.locator('#comparison-reviews').isVisible());
        await set({a:'USA',b:'France',meetFrom:'1920-09-01',meetTo:'1920-09-30'});
        if(process.env.COVERAGE_SHOTS)await page.screenshot({path:process.env.COVERAGE_SHOTS+width+'-'+theme+'.png',fullPage:true});
        if(width<700)await link.tap();else {await link.focus();await page.keyboard.press('Enter');}
        await page.waitForURL('**/about.html#antwerp-final');
        for(const id of [south,final,world])assert.equal(await page.locator('#'+id).count(),1);
        console.log('PASS',width,theme,'coverage notices, date bounds, reversed teams, CSV scope, missing vs under review, comparison and About');
      }
      await page.close();
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
