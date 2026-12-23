// If a result is present but the selection is incomplete, do not scroll past why.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const base = process.env.SITE_URL;
  assert(base);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 320, 1440]) {
      const phone = width < 700;
      const page = await browser.newPage({ viewport: { width, height: 760 }, isMobile: phone, hasTouch: phone });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route(/cloudflareinsights|formspree/, r => r.abort());
      page.setDefaultTimeout(16000);
      for (const theme of ['terminal', 'light']) {
        await page.addInitScript(() => localStorage.setItem('rugby-theme', location.search.endsWith('light') ? 'light' : 'terminal'));
        await page.goto(base + 'index.html?positive=' + theme + '#team=Bermuda&dateFrom=1996-11-01&dateTo=1996-11-01');
        await page.waitForFunction(() => !!window.__ARCHIVE);
        await page.evaluate(t => localStorage.setItem('rugby-theme', t),theme);
        if (await page.locator('html').getAttribute('data-theme') !== theme) await page.reload();
        assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
        const note = page.locator('#selection-coverage'), link = note.locator('a');
        const status = page.locator('#livecount'), opponent = page.locator('#f-opp');
        const text = await status.textContent();
        assert.match(text,/^1 match shown\. .*31 October/);
        assert.equal(await link.getAttribute('href'),'index.html#match=TTO-BMU-1996-11-02-001');
        assert.equal(await link.getAttribute('aria-describedby'), 'selection-coverage-note');
        if (width === 320) await note.evaluate(el => el.style.fontSize = '28px');
        for (const mode of ['charts', 'matches']) {
          const toggle = page.locator('[data-result-view="'+mode+'"]');
          await toggle.press('Enter');
          assert.equal(await toggle.getAttribute('aria-pressed'),'true');
          assert.equal(await page.locator('#filter-charts').isVisible(),mode==='charts');
          for (const gap of [false,true]) {
            if (phone) await page.locator('#filtertoggle').press('Enter');
            if (!await opponent.isVisible()) await page.locator('[data-filter-group=who] > summary').press('Enter');
            await opponent.focus();
            if (gap) await opponent.press('Home');
            else await opponent.selectOption({value:'Bahamas'});
            await page.waitForFunction(g => document.querySelector('#selection-coverage').hidden !== g,gap);
            assert.equal(await status.textContent(),gap ? text : '1 match shown.');
            assert.equal(await status.count(),1);
            if (phone) {
              await page.getByRole('button',{name:'View 1 match',exact:true}).press('Enter');
              if (gap) {
                assert(await link.evaluate(n=>n===document.activeElement));
                await page.waitForFunction(() => {
                  // A wrapping link can have empty space at the centre
                  // of its bounding rectangle. Check each visible line.
                  const link=document.querySelector('#selection-coverage a');
                  const lines = Array.from(link.getClientRects());
                  return lines.length>0 && lines.every(r => r.top>=0 && r.bottom<=innerHeight &&
                    link.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
                });
                assert((await note.boundingBox()).y>=-1);
                await page.keyboard.press('Tab');
                assert(await page.evaluate(()=>document.querySelector('#match-controls').contains(document.activeElement)));
              } else assert.equal(await page.evaluate(()=>document.activeElement.id),mode==='charts'?'match-controls':'tablewrap');
            } else assert(await opponent.evaluate(n=>document.activeElement===n));
            assert.equal(await page.locator('dialog[open]').count(),0);
            assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
          }
        }
        if (phone) {
          await page.locator('#filtertoggle').press('Enter');
          await page.setViewportSize({width:920,height:760});
          await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
          assert.equal(await status.count(),1);
          assert.equal(await status.textContent(),text);
          await page.setViewportSize({width,height:760});
        }
        assert.deepEqual(errors,[]);
        console.log('PASS', width, theme, 'Charts and Matches, coverage on/off');
      }
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
