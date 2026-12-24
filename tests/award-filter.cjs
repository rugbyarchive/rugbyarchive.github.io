const {chromium} = require('playwright');
const {fork} = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

(async () => {
  let server, browser;
  const proof = [];
  try {
    let base = process.env.SITE_URL;
    if (!base) {
      server = fork(path.join(__dirname, 'server.cjs'));
      base = await new Promise(resolve => server.once('message', resolve));
    }
    browser = await chromium.launch({channel:'msedge', headless:true});
    for (const width of [390,1440]) for (const theme of ['terminal','light']) {
      const phone = width < 700;
      const page = await browser.newPage({viewport:{width,height:844},isMobile:phone,hasTouch:phone});
      const errors = [];
      page.setDefaultTimeout(14000);
      page.on('pageerror', e => errors.push(e.message));
      await page.route(/cloudflareinsights|formspree/, r => r.abort());
      await page.addInitScript(t => localStorage.setItem('rugby-theme',t),theme);
      await page.goto(base+'index.html');
      await page.waitForFunction(() => !!window.__ARCHIVE);
      const group = page.locator('[data-filter-group=status]');
      const select = page.getByLabel('Results awarded without play',{exact:true});
      async function open() {
        if (phone) await page.locator('#filtertoggle').click();
        if (!await group.evaluate(el => el.open)) await group.locator('summary').first().click();
        await select.scrollIntoViewIfNeeded();
      }
      async function done() {
        if (phone) await page.locator('#filters .mobile-primary').click();
      }
      async function count() {
        return page.locator('#rowcount').evaluate(el => Number(el.textContent.replace(/\D/g,'')));
      }
      const all = await count();
      await open();
      assert.equal(await select.inputValue(),'any');
      if (phone) await select.selectOption('1');
      else {
        await select.focus();
        await page.keyboard.press('ArrowDown');
      }
      await page.waitForFunction(() => location.hash.includes('award=1'));
      assert.equal(await select.inputValue(),'1');
      assert.match(await group.locator('.filter-group-count').textContent(),/1/);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      if (process.env.AWARD_PROOF) await page.screenshot({path:path.join(path.dirname(process.env.AWARD_PROOF),path.basename(process.env.AWARD_PROOF,'.json')+'-'+width+'-'+theme+'.png')});
      await done();
      const awards = await count();
      assert(awards>0 && awards<all);
      const only = await page.evaluate(()=>__ARCHIVE.rowsOut(20000));
      assert.equal(only.length,awards);
      assert(only.some(s=>s.includes('South Korea 20-0 Sri Lanka')));
      assert(!only.some(s=>s.includes('Hong Kong') && s.includes('Japan')));
      await page.reload();
      await page.waitForFunction(()=>window.__ARCHIVE && __ARCHIVE.state().award==='1');
      assert.deepEqual(await page.evaluate(()=>__ARCHIVE.rowsOut(20000)),only);
      if (phone) await page.getByText('More actions',{exact:true}).first().click();
      const [download] = await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
      const csv = fs.readFileSync(await download.path(),'utf8');
      assert(csv.includes('only awards without play') && csv.includes('awarded without play. See Match Type'));
      assert.equal((csv.match(/\(Awarded\/(?:Forfeit|Walkover)\)/gi)||[]).length,awards);
      assert(csv.includes('SVK-HUN-2026-04-12-001') && !csv.includes('BIH-SRB-2023-04-29-001'));
      await open();
      await select.selectOption('0');
      await page.waitForFunction(()=>location.hash.includes('award=0'));
      await done();
      const rest = await count();
      assert.equal(rest+awards,all);
      const other = await page.evaluate(()=>__ARCHIVE.rowsOut(20000));
      assert(!other.some(s=>only.includes(s)));
      assert(other.some(s=>s.includes('Hong Kong') && s.includes('Japan') && s.startsWith('2015-05-23')));
      assert(other.some(s=>s.includes(' 28-0 ')));
      await page.locator('#chipset button[data-chip]').filter({hasText:'exclude awards without play'}).click();
      assert.equal(await count(),all);
      assert.equal(await select.inputValue(),'any');
      await page.goto(base+'index.html#award=1&yearFrom=2026&yearTo=2026');
      await page.waitForFunction(()=>__ARCHIVE.state().award==='1' && +__ARCHIVE.state().yearFrom===2026);
      const year = await count();
      assert(year>=4 && year<awards);
      await open();
      await page.locator('#reset').click();
      assert.equal(await count(),all);
      assert.equal(await select.inputValue(),'any');
      await page.waitForFunction(()=>!location.hash.includes('award='));
      assert.deepEqual(errors,[]);
      proof.push({width,theme,all,awards,rest,year,errors});
      console.log('PASS',width,theme,all,awards,rest,year);
      await page.close();
    }
    if (process.env.AWARD_PROOF) fs.writeFileSync(process.env.AWARD_PROOF,JSON.stringify(proof,null,2));
  } finally {
    if (browser) await browser.close();
    if (server) server.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
