const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const root = process.env.SITE_URL, proof = [];
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [320, 390, 1440]) {
      for (const src of ['archive', 'world']) {
        const p = await b.newPage({ isMobile: width < 700, hasTouch: width < 700,
          reducedMotion: 'reduce', viewport: { width, height: 920 } });
        const errors = [];
        p.on('pageerror', err => errors.push(err.message));
        await p.route(/cloudflareinsights|formspree/, r => r.abort());
        const toggle = p.locator('#time-travel-toggle'), date = p.locator('#datebox');
        const note = p.locator('#motion-note');
        await p.goto(root + 'rankings.html#source=' + src + '&date=2023-10-31&unit=' + (src === 'world' ? 'snapshot' : 'match'));
        await p.waitForFunction(s => window.__TM?.state().source === s, src);
        await p.evaluate(() => document.fonts.ready);
        async function observe(collapsed) {
          const phrase = collapsed ? 'Expand Time travel' : 'Use Previous';
          await p.waitForFunction(s => document.getElementById('motion-note').innerText.includes(s), phrase);
          assert(await note.isVisible());
          assert.equal(await p.locator('#previous').isVisible(), !collapsed);
          assert.equal(await p.locator('#speed').isVisible(), false);
          assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          const text = await note.innerText();
          assert.equal(text.includes('Previous'), !collapsed);
          return { text, date: await date.inputValue(), hash: new URL(p.url()).hash };
        }
        const phone = width < 700;
        const initial = await observe(phone);
        if (phone) await toggle.tap();
        await date.fill('2023-10-21');
        await date.press('Enter');
        await p.waitForFunction(() => location.hash.includes('2023-10-21'));
        const selected = await observe(false);
        assert.equal(selected.date, '2023-10-21');
        if (phone) {
          await toggle.focus();
          await toggle.press('Enter');
        } else {
          await p.setViewportSize({width: 390, height: 920});
        }
        const closed = await observe(true);
        assert.equal(closed.hash, selected.hash);
        await p.emulateMedia({reducedMotion: 'no-preference'});
        await note.waitFor({state: 'hidden'});
        await p.emulateMedia({reducedMotion: 'reduce'});
        await note.waitFor({state: 'visible'});
        assert.deepEqual(await observe(true), closed);
        if (phone) await toggle.press('Enter');
        else await p.setViewportSize({width, height: 920});
        assert.deepEqual(await observe(false), selected);
        assert.deepEqual(errors, []);
        proof.push({ width, src, initial, selected, closed });
        await p.close();
      }
    }
  } finally {
    await b.close();
  }
  if (process.env.COMPACT_PROOF) fs.writeFileSync(process.env.COMPACT_PROOF, JSON.stringify(proof, null, 2));
  console.log('PASS motion instructions, date, URL, keyboard, viewport and preference changes', proof.length);
})().catch(e => { console.error(e); process.exitCode = 1; });

