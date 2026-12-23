// The list and the picker must lead to the same rivalry, with the same scoring basis.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const site = process.env.SITE_URL;
assert(site);
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1440, 320]) {
      const phone = width < 700;
      const p = await browser.newPage({ viewport: { width, height: 850 }, isMobile: phone, hasTouch: phone });
      await p.route(/cloudflareinsights|formspree/, r => r.abort());
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      p.setDefaultTimeout(19000);
      const visible = id => p.locator('#' + id).isVisible();
      const hash = () => new URL(p.url()).hash;
      const select = team => p.locator('#f-b').selectOption(team);
      const csv = async () => {
        const pending = p.waitForEvent('download');
        await p.locator('#export').click();
        return fs.readFileSync(await (await pending).path(), 'utf8');
      };
      await p.addInitScript(() => localStorage.setItem('rugby-theme', location.search.endsWith('light') ? 'light' : 'terminal'));
      for (const theme of ['terminal', 'light']) {
        const url = site+'head-to-head.html?scope='+theme;
        const range = '#a=South%20Africa&b=South%20America&meetFrom=1980-10-25&meetTo=1980-10-25';
        await p.goto(url + range);
        await p.waitForFunction(() => !!window.__H2H);
        assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
        assert.equal(await p.locator('#m-total').textContent(),'0');
        assert(await visible('comparison-coverage'));
        await select('');
        assert(await visible('allopp'));
        assert.match(await p.locator('#opp-sub').textContent(),/across all dates/);
        assert(!await visible('meeting-dates'));
        assert.doesNotMatch(hash(),/meetFrom|meetTo|[ab](From|To)|mode=compare/);
        await p.locator('#opp-find').fill('South America');
        assert.equal(await p.locator('#oppcount').textContent(),'1');
        assert.match(await p.locator('#comparison-reviews').textContent(),/25 October/);
        if (theme === 'terminal') {
          const all = await csv();
          assert.match(all,/All recorded dates/);
          assert.match(all,/SOUTH-RSA-1980-10-26-001/);
        }
        await select('South America');
        assert.equal(await p.locator('#m-total').textContent(),'8');
        assert(!await visible('comparison-coverage'));
        const drop = hash();
        await select('');
        await p.locator('#opp-find').fill('South America');
        const link = p.locator('#oppbody a').first();
        if (phone) await link.tap(); else await link.press('Enter');
        await p.waitForFunction(() => !document.getElementById('rivalry').hidden);
        assert.equal(hash(),drop);
        assert.equal(await p.locator('#m-total').textContent(),'8');
        await p.goto(url+'#a=France&b=France');
        await p.waitForFunction(() => !document.getElementById('meeting-team-note').hidden);
        assert.match(await p.locator('#meeting-team-note').textContent(),/France twice.*Compare eras/);
        assert(!await visible('rivalry') && !await visible('allopp') && !await visible('meeting-dates'));
        assert(await p.locator('#export').isDisabled());
        assert(await p.locator('#copy-view-link').isDisabled());
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        await p.locator('[data-mode="compare"]').press('Enter');
        assert(await visible('era-comparison') && !await visible('meeting-team-note'));
        assert(await p.locator('#export').isEnabled());
        if (theme === 'terminal') assert.match(await csv(),/Compare overall records/);
        await p.locator('[data-mode="meetings"]').press('Enter');
        assert(await visible('meeting-team-note'));
        await select('New Zealand');
        assert(await visible('rivalry') && !await visible('meeting-team-note'));
        assert(await p.locator('#export').isEnabled());
        assert.equal(await p.locator('#m-total').textContent(),'68');
        await select('France');
        assert(await visible('meeting-team-note') && await p.locator('#export').isDisabled());
        await select('');
        assert(!await visible('meeting-team-note') && await visible('allopp'));
        await p.locator('#f-basis [data-v="restated"]').press('Enter');
        const era = await p.locator('#f-era').inputValue();
        await p.locator('#opp-find').fill('New Zealand');
        const nz = p.locator('#oppbody a').filter({hasText: phone ? 'View rivalry' : 'New Zealand'}).first();
        assert.equal(new URLSearchParams((await nz.getAttribute('href')).slice(1)).get('era'),era);
        await nz.press('Enter');
        await p.waitForFunction(()=>!document.getElementById('rivalry').hidden);
        assert.equal(await p.locator('#f-era').inputValue(),era);
        assert.equal(new URLSearchParams(hash().slice(1)).get('era'),era);
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        await p.goto(url+'#a=Barbarians&b=Wales&mode=compare&aFrom=2026-06-27&aTo=2026-06-27&bFrom=2026-06-27&bTo=2026-06-27&testsOnly=0');
        await p.waitForFunction(()=>document.getElementById('aFrom').value==='2026-06-27');
        await select('');
        assert.match(await p.locator('#opp-sub').textContent(),/return to Compare eras/);
        await p.reload();
        await p.waitForFunction(()=>!!window.__H2H);
        await p.locator('#opp-find').fill('Wales');
        const target = p.locator('#oppbody a').filter({hasText:phone ? 'Compare eras' : /^Wales$/}).first();
        await target.press('Enter');
        await p.waitForFunction(()=>!document.getElementById('era-comparison').hidden);
        assert.equal(await p.locator('#f-b').inputValue(),'Wales');
        assert.equal(await p.locator('#bFrom').inputValue(),'2026-06-27');
        assert.equal(await p.locator('#testsOnly').isChecked(),false);
        const restored=hash();
        await select('');
        await select('Wales');
        assert.equal(hash(),restored);
        assert.deepEqual(errors,[]);
        console.log('PASS',width,theme,'date scope, download, comparison, same side and score basis');
      }
      await p.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
