// Check rendered award labels using actual archive entries, including the negative controls.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function check(browser, width, theme) {
  const phone = width <= 700;
  const page = await browser.newPage({
    viewport: {width, height: 860}, isMobile: phone, hasTouch: phone
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/cloudflareinsights|formspree/, r => r.abort());
  await page.addInitScript(t => localStorage.setItem('rugby-theme', t), theme);
  await page.goto(new URL('index.html', process.env.SITE_URL).href);
  await page.waitForFunction(() => !!window.__ARCHIVE);
  assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
  const rows = await page.evaluate(() => {
    const d = window.RUGBY_DATA, f = name => d.fields.indexOf(name);
    return d.rows.map((r,i) => ({
      id: r[f('match_id')], type: d.lookups.match_type[r[f('match_type')]],
      date: r[f('date')], i
    })).filter(x => /Awarded\/(Forfeit|Walkover)/.test(x.type) ||
      ['HKG-JPN-2015-05-23-001','JPN-NZXV-2023-07-15-001','IRE-SCO-1885-02-21-001'].includes(x.id));
  });
  const added = ['ISR-MLT-2023-04-29-001','MDA-HUN-2023-04-29-001',
    'CZE-LUX-2023-04-22-001','LUX-MDA-2023-04-14-001'];
  for (const id of added) assert(rows.some(x => x.id === id && x.type.includes('Awarded/Forfeit')));
  assert(rows.some(x => x.id === 'JPN-NZXV-2023-07-15-001'));
  for (const x of rows) {
    const award = /Awarded\/(Forfeit|Walkover)/.test(x.type);
    await page.evaluate(v => {
      __ARCHIVE.reset();
      __ARCHIVE.setFilters({dateFrom:v.date, dateTo:v.date});
    }, x);
    const btn = page.locator('#exp-'+x.id);
    await btn.waitFor({state:'attached'});
    const row = page.locator('.fx[data-i="'+x.i+'"]');
    const marker = row.locator(phone ? '.award-date' : '.award-chip');
    assert.equal(await marker.isVisible(), award, x.id);
    assert.equal((await btn.getAttribute('aria-label')).includes('Awarded without play'), award);
    if (award) {
      const fits = await marker.evaluate(el => {
        const r=el.getBoundingClientRect(), box=el.parentElement.getBoundingClientRect();
        return r.left>=box.left-1 && r.right<=box.right+1 && r.bottom<=box.bottom+1;
      });
      assert(fits, x.id+' clipped marker at '+width);
      if (!phone) assert(await row.locator('.c-status').evaluate(el=>el.scrollWidth<=el.clientWidth+1), x.id+' clipped chips');
      const html = await page.evaluate(i=>__ARCHIVE.matchDetail(i).html,x.i);
      assert(html.includes('Awarded without play') && html.includes('no scoring events') && html.includes('no match played'));
      assert(!html.includes('at kickoff') && !html.includes('Scheduled kick-off'));
    } else {
      assert(!await page.evaluate(i=>__ARCHIVE.matchDetail(i).html.includes('Awarded without play'), x.i));
    }
  }
  for (const team of ['Czechia','Luxembourg']) {
    await page.evaluate(team=>{
      __ARCHIVE.reset();
      __ARCHIVE.setFilters({team,dateFrom:'2023-04-22',dateTo:'2023-04-22'});
    },team);
    const btn=page.locator('#exp-CZE-LUX-2023-04-22-001');
    if (phone) await btn.tap();
    else { await btn.focus(); await page.keyboard.press('Enter'); }
    const view = page.locator(phone ? '.mobile-match[open]' : '.drawer').first();
    await view.getByText('Awarded without play',{exact:true}).first().waitFor({state:'visible'});
    await view.locator('.match-evidence').filter({hasText:'Havířov'}).waitFor({state:'visible'});
    const text = await view.innerText();
    assert(text.includes('Prague') && text.includes('Markéta') && text.includes('no scoring events'));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if (phone) await view.getByRole('button',{name:'Back to matches'}).tap();
    else await btn.click();
    await view.waitFor({state:'hidden'});
  }
  assert.deepEqual(errors,[]);
  console.log('PASS award presentation', width,theme,rows.length,'records, both team perspectives');
  await page.close();
}

(async () => {
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const width of [390,1440,320,800]) {
      for (const theme of ['terminal','light']) await check(browser,width,theme);
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
