// Exercise the real Super Filter download, including old-data compatibility.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

async function check(browser, width, theme) {
  const mobile = width < 700;
  const page = await browser.newPage({
    viewport: { width, height: 870 }, isMobile: mobile, hasTouch: mobile, acceptDownloads: true
  });
  const errors = [], extraRequests = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {
    if (/\/match-(evidence\.js|notes\.csv)/.test(r.url())) extraRequests.push(r.url());
  });
  await page.route(/cloudflareinsights|formspree/, r => r.abort());
  await page.addInitScript(t => localStorage.setItem('rugby-theme', t), theme);
  await page.goto(new URL('index.html', process.env.SITE_URL).href);
  await page.waitForFunction(() => !!window.__ARCHIVE);
  assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
  const button = page.locator('#export');
  async function download(tag, filter) {
    const count = await page.evaluate(f => {
      __ARCHIVE.reset();
      return __ARCHIVE.setFilters(f).count;
    }, filter);
    assert(count > 0);
    const summary = page.locator('details:not([open])').filter({ has: button }).locator('> summary').first();
    if (await summary.count()) await summary.click();
    const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
    const raw = fs.readFileSync(await file.path(), 'utf8');
    if (process.env.CROWD_CHECK_DIR) {
      const target = path.join(process.env.CROWD_CHECK_DIR, [width, theme, tag].join('-') + '.csv');
      await file.saveAs(target);
    }
    const [meta, body] = raw.split(/\r?\n\r?\n/);
    assert(body.startsWith('Date,Day,Home,'));
    assert.equal(body.trim().split(/\r?\n/).length, count + 1);
    assert((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1);
    return meta;
  }
  const one = (tag, team, opp, d) => download(tag, { team, opp, dateFrom: d, dateTo: d });
  const chile = () => ['Chile', 'Romania', '2025-07-05'];
  assert.match(await one('winnipeg-opener','Tonga','Portugal','2026-07-18'), /TON-PRT-2026-07-18-001 — More than 4,000/);
  assert.match(await one('winnipeg-main','Canada','Zimbabwe','2026-07-18'), /CAN-ZWE-2026-07-18-001 — 6,712/);
  assert.match(await one('range','Ukraine','Turkey','2026-09-26'), /UKR-TUR-2026-09-26-001 — 50–75/);
  await page.evaluate(() => { RUGBY_DATA.crowd_labels['TON-PRT-2026-07-18-001'][0] = 4000; });
  assert.doesNotMatch(await one('stale-lower-bound','Tonga','Portugal','2026-07-18'), /More than 4,000/);
  assert.match(await one('chile', ...chile()), /CHL-ROU-2025-07-05-001 — 20,000 \(estimate, reports differ\)/);
  assert.match(await one('england', 'England', 'France', '2023-03-11'), /ENG-FRA-2023-03-11-001 — 81,000 \(provisional; disputed\)/);
  assert.match(await one('zero', 'Zimbabwe', 'Zambia', '2021-06-05'), /0 \(provisional\)/);
  const peru = await one('named', 'Peru', 'Costa Rica', '2023-10-21');
  assert.match(peru, /Lima crowd estimate/);
  assert.doesNotMatch(peru, /Attendance note,/);
  assert.doesNotMatch(await one('missing', 'Samoa', 'Barbarians', '2023-08-18'), /Crowd figures,|Attendance note,/);
  // Qualifiers can be useful even when neither the crowd nor its note contains a number.
  const france = () => one('conflict','France','South Africa','2025-11-08');
  assert.match(await france(), /FRA-RSA-2025-11-08-001 — Conflicting estimates/);
  assert.match(await one('words','Serbia','Turkey','2021-10-23'), /SRB-TUR-2021-10-23-001 — Several hundred/);
  assert.match(await one('event','Brazil','The Classics New Zealand','2026-08-29'), /BRA-CLNZ-2026-08-29-001 — Event total only/);
  assert.match(await one('shared','Samoa','Chile','2025-09-20'), /SAM-CHL-2025-09-20-001 — Shared ticket, separate attendance unknown/);
  assert.doesNotMatch(await one('ordinary','Cyprus','Malta','2025-11-15'), /Crowd figures,|Attendance note,/);
  const named = await one('named-shared','Japan','Uruguay','2024-11-16');
  assert.match(named, /Chambéry crowd/);
  assert.doesNotMatch(named, /Attendance note,/);
  await page.evaluate(() => { RUGBY_DATA.crowd_labels['FRA-RSA-2025-11-08-001'][0] = 1; });
  assert.doesNotMatch(await france(), /Conflicting estimates/);
  const five = await download('five', { dateFrom:'2020-02-29', dateTo:'2021-06-09' });
  assert.equal((five.match(/-001 — /g) || []).length, 5);
  const six = await download('six', { dateFrom:'2020-02-29', dateTo:'2021-06-13' });
  assert.match(six, /6 additional attendance notes.*match-notes\.csv/);
  assert.doesNotMatch(six, /Attendance notes,/);
  const mixed = await download('mixed', { dateFrom:'2023-10-21', dateTo:'2023-10-21' });
  assert.match(mixed, /Lima crowd estimate/);
  assert.match(mixed, /FIN-LVA-2023-10-21-001/);
  assert.doesNotMatch(mixed, /PER-CRI-2023-10-21-001/);
  assert.match(await download('all', {}), /additional attendance notes.*match-notes\.csv/);
  // Changes are confined to the test page. A lookup with the wrong crowd must never override the CSV.
  await page.evaluate(() => { RUGBY_DATA.crowd_labels['CHL-ROU-2025-07-05-001'][0] = 19999; });
  assert.doesNotMatch(await one('stale', ...chile()), /Attendance note,/);
  await page.evaluate(() => { delete RUGBY_DATA.crowd_labels; });
  const legacy = await one('legacy', ...chile());
  assert.doesNotMatch(legacy, /Attendance note,/);
  assert.match(legacy, /Attendance may include estimates/);
  assert.deepEqual(errors, []);
  assert.deepEqual(extraRequests, []);
  await page.close();
  console.log('PASS crowd exports and blank attendance qualifiers', width, theme);
}

(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const width of [390,1440]) for (const theme of ['light','terminal']) await check(browser, width, theme);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
