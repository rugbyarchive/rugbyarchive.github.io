const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

async function exercise(browser, width, theme) {
  const phone = width < 700;
  const page = await browser.newPage({
    viewport: { width, height: phone ? 720 : 900 }, isMobile: phone, hasTouch: phone,
    locale: 'en-US', reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/cloudflareinsights|formspree/, r => r.abort());
  const base = process.env.SITE_URL + 'rankings.html';
  const ready = async source => {
    await page.waitForFunction(s => window.__TM?.state().source === s && !document.getElementById('app').hidden, source);
    await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
  };
  const snap = () => page.evaluate(() => ({
    source: window.__TM.state().source,
    day: document.querySelector('#datebox').value,
    find: document.querySelector('#f-find').value,
    count: window.__TM.view().length,
    sort: window.__TM.state().sort,
    direction: window.__TM.state().dir,
    unit: window.__TM.state().unit,
    hash: location.hash, copy: new URL(window.RUGBY_RANKING_URL()).hash,
    overflow: document.documentElement.scrollWidth > innerWidth + 1,
  }));
  const world = page.locator('#f-source [data-v=world]');
  const action = page.getByRole('button', {name:'Clear team search', exact:true});
  const empty = page.locator('#empty');
  const press = async target => {
    if (phone) await target.tap();
    else { await target.focus(); await page.keyboard.press('Enter'); }
  };
  try {
    await page.goto(base + '#source=archive&date=2024-04-20&dormant=show&find=Taiwan');
    await ready('archive');
    const before = await snap();
    assert.equal(before.count, 1);
    await press(world);
    await ready('world');
    const none = await snap();
    assert.equal(none.find, 'Taiwan');
    assert.equal(none.count, 0);
    await action.waitFor();
    assert.match(await empty.innerText(), /Taiwan/);
    assert.match(await empty.innerText(), /World Rugby/);
    await action.scrollIntoViewIfNeeded();
    await press(action);
    const clear = await snap();
    assert.equal(clear.find, '');
    assert(!new URLSearchParams(clear.hash.slice(1)).has('find'));
    for (const key of ['source','unit','day','sort','direction']) assert.equal(clear[key], none[key]);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'tablewrap');
    assert(clear.count > 90);
    assert(!await empty.isVisible());
    await page.goBack();
    await ready('archive');
    const restored = await snap();
    assert.deepEqual(restored, before);
    await page.goto(base + none.copy);
    await ready('world');
    assert.deepEqual(await snap(), none);
    await page.goto(base + '#source=archive&date=2024-04-20&find=Taiwan');
    await ready('archive');
    await page.locator('#show-idle-teams').waitFor();
    assert(!await action.isVisible());
    await press(page.locator('#show-idle-teams'));
    assert.equal((await snap()).count, 1);
    const token = '<b>literal</b>' + 'W'.repeat(106);
    await page.goto(base + '#source=archive&date=2024-04-20&unit=week&sort=team&dir=-1&find=' + encodeURIComponent(token));
    await ready('archive');
    await action.waitFor();
    assert.equal(await empty.locator('b').count(), 0);
    assert((await empty.innerText()).includes('<b>literal</b>'));
    const long = await snap();
    assert.equal(long.find, token);
    await press(action);
    const all = await snap();
    assert.equal(all.find,'');
    assert(all.count > 90);
    assert.equal(all.sort,'team');
    assert.equal(all.direction,-1);
    assert.equal(all.unit,'week');
    for (const state of [before,none,clear,restored,long,all]) {
      assert.equal(state.hash,state.copy);
      assert.equal(state.overflow,false);
    }
    assert.deepEqual(errors,[]);
    return {width,theme,before,none,clear,restored,long,all};
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  const results = [];
  try {
    for (const width of [320,390,1440]) for (const theme of ['terminal','light']) {
      results.push(await exercise(browser,width,theme));
    }
    if (process.env.TEAM_SEARCH_PROOF) fs.writeFileSync(process.env.TEAM_SEARCH_PROOF, JSON.stringify(results,null,2));
    console.log('Rankings team search recovery passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
