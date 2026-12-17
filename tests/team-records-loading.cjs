const {chromium} = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const width of [1440,390]) {
      const p = await browser.newPage({viewport:{width,height:900}});
      const errors = [], requests = [];
      p.setDefaultTimeout(15000);
      p.on('pageerror', e=>errors.push(e.message));
      await p.route(/cloudflareinsights|formspree/,r=>r.abort());
      let release;
      const held = new Promise(done=>{release=done;});
      await p.route('**/data/ranking-records.js*', async r=>{
        requests.push(r.request().url());
        if(requests.length===1) return r.abort();
        await held;
        return r.continue();
      });
      await p.goto(process.env.SITE_URL+'index.html');
      await p.waitForFunction(()=>!!window.__ARCHIVE);
      const apply = (team,opp='') => p.evaluate(f=>window.__ARCHIVE.setFilters(f).count,{team,opp});
      assert.equal(requests.length,0);
      assert(await apply('England','France')>0);
      assert.equal(requests.length,0);
      assert(await apply('England')>0);
      const retry=p.locator('[data-retry-ranking]');
      await retry.waitFor({state:'attached'});
      assert.equal(requests.length,1);
      assert.equal(await p.locator('#release-error').count(),0);
      assert(await p.locator('#tablebody .trow').count()>0);
      if(width<=700){
        await p.locator('#statstoggle').click();
        await p.locator('summary').filter({hasText:'Records, streaks and rankings'}).click();
      }
      await retry.click();
      await apply('Scotland');
      await apply('');
      assert(await p.locator('#ranking-records').isHidden());
      await apply('France');
      if(width<=700) {
        // Clearing the last team closes the Stats panel.
        const stats=p.locator('#statstoggle');
        assert.equal(await stats.getAttribute('aria-expanded'),'false');
        await stats.click();
        const group=p.locator('summary').filter({hasText:'Records, streaks and rankings'});
        if(!(await group.evaluate(el=>el.closest('details').open))) await group.click();
      }
      release();
      await p.locator('#ranking-records tbody a').first().waitFor({state:'visible'});
      const links=await p.locator('#ranking-records tbody a').evaluateAll(a=>a.map(l=>l.href));
      assert.equal(links.length,4);
      assert(links.every(u=>u.includes('team=France')));
      await apply('Ireland');
      assert((await p.locator('#ranking-records tbody a').first().getAttribute('href')).includes('team=Ireland'));
      assert.equal(requests.length,2);
      assert(new URL(requests[1]).searchParams.has('retry'));
      assert.equal(new URL(requests[0]).searchParams.get('v'),new URL(requests[1]).searchParams.get('v'));
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      assert.deepEqual(errors,[]);
      console.log('PASS',width,'cold load, opponent pair, inline retry, stale response, reuse');
      await p.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
