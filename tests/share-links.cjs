const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  const base =
    process.env.SITE_URL ||
    pathToFileURL(path.resolve(__dirname, '..')).href + '/';
  async function page(file, hash = '', mobile = false) {
    const p = await browser.newPage({
      viewport: { width: mobile ? 390 : 1440, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    p.errors = [];
    p.on('pageerror', (e) => p.errors.push(e.message));
    await p.goto(base + file + '.html' + hash);
    await p.waitForTimeout(150);
    return p;
  }
  async function hash(p, value) {
    await p.evaluate((v) => {
      location.hash = v;
    }, value);
    await p.waitForTimeout(100);
  }
  const p = await page('index', '#team=France');
  const france = await p.evaluate(() => __ARCHIVE.stats().played);
  assert(france > 0 && france < 11283);
  for (const bad of [
    'team=%E0%A4',
    'team=Narnia',
    'opp=Narnia',
    'country=Narnia',
    'city=Narnia',
    'venue=Narnia',
    'comp=Narnia',
    'yearFrom=abc',
    'yearFrom=2025&yearTo=2020',
    'dateFrom=2020-02-30',
    'sort=bogus',
    'dir=0',
    'dows=7',
    'rankSource=bogus',
    'marginMin=-1',
    'oppRankMin=0',
    'side=bogus',
    'team=France&team=Narnia',
  ]) {
    await hash(p, bad);
    assert.equal(await p.evaluate(() => __ARCHIVE.state().team), 'France', bad);
    assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), france, bad);
    assert(await p.locator('#link-notice').isVisible(), bad);
    assert(!p.url().includes('NaN'));
    assert.deepEqual(p.errors, []);
  }
  for (const mixed of [
    'country=Estonia&city=Helsinki',
    'city=Helsinki&venue=Ruutisavu%20Areena',
    'country=Finland&venue=Estonian%20National%20Cricket%20and%20Rugby%20Field',
  ]) {
    await hash(p, mixed);
    assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), france);
    assert.match(await p.locator('#link-notice').innerText(), /locations/);
  }
  for (const bad of ['country=France&venue=Stade%20Yverdon', 'city=Toulouse&venue=Stade%20Yverdon', 'city=Yverdon&venue=Ruutisavu%20Areena']) {
    await hash(p, bad);
    assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), france);
    assert.match(await p.locator('#link-notice').innerText(), /locations/);
  }
  await hash(p, 'venue=Stade%20Yverdon&opp=Georgia');
  const swiss = await p.evaluate(() => __ARCHIVE.state());
  assert.equal(swiss.venue, 'Stade Municipal');
  assert.equal(swiss.city, 'Yverdon-les-Bains');
  assert.equal(swiss.country, 'Switzerland');
  assert.equal(swiss.opp, 'Georgia');
  assert.match(await p.locator('#link-notice').innerText(), /both names/);
  await hash(p, 'city=Yverdon');
  assert.equal(await p.evaluate(() => __ARCHIVE.state().city), 'Yverdon-les-Bains');
  assert.equal(await p.evaluate(() => __ARCHIVE.state().venue), '');
  await hash(p, 'team=France');
  assert.equal(await p.locator('#link-notice').isVisible(), false);
  const oldAwards = 'comp=2023%20Rugby%20Europe%20International%20Championship';
  await hash(p, oldAwards);
  assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), 4);
  assert.equal(await p.locator('#f-comp').inputValue(), 'Conference 1 awards (April 2023)');
  assert.match(await p.locator('#link-notice').innerText(), /awarded without play/);
  await hash(p, oldAwards + '&team=Luxembourg');
  assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), 2);
  await hash(p, 'comp=2023%20Rugby%20Europe%20Championship');
  assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), 20);
  assert.equal(await p.locator('#link-notice').isVisible(), false);
  assert.equal(await p.locator('#f-comp [data-saved-awards]').count(), 0);
  await hash(p, 'team=France');
  const oldFinals = 'comp=2026%20Rugby%20Europe%20International%20Championship';
  await hash(p, oldFinals + '&dateTo=2026-03-14');
  assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), france);
  assert.match(await p.locator('#link-notice').innerText(), /exclude finals day/);
  await hash(p, oldFinals + '&team=Portugal');
  const finals = await p.evaluate(() => __ARCHIVE.state());
  assert.equal(finals.comp, '2026 Rugby Europe Championship');
  assert.equal(finals.team, 'Portugal');
  assert.equal(finals.dateFrom, '2026-03-15');
  assert.equal(finals.dateTo, '2026-03-15');
  assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), 1);
  assert.match(await p.locator('#link-notice').innerText(), /earlier rounds/);
  await hash(p, 'comp=2026%20Rugby%20Europe%20Championship');
  assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), 20);
  assert.equal(await p.locator('#link-notice').isVisible(), false);
  await hash(p, 'team=France');
  for (const bad of ['country=France&city=Valmeira', 'city=Toulouse&venue=Valmiera%20Dali%C5%86u%20Stadions', 'city=Valmeira&venue=Stade%20Yverdon']) {
    await hash(p, bad);
    assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), france);
    assert.match(await p.locator('#link-notice').innerText(), /locations/);
  }
  await hash(p, 'city=Valmeira&venue=Valmiera%20Dali%C5%86u%20Stadions&opp=Norway');
  const valmiera = await p.evaluate(() => __ARCHIVE.state());
  assert.equal(valmiera.city, 'Valmiera');
  assert.equal(valmiera.venue, 'Jana Dalina Stadions');
  assert.equal(valmiera.opp, 'Norway');
  assert.match(await p.locator('#link-notice').innerText(), /both spellings/);
  await hash(p, 'city=Valmeira');
  assert.equal(await p.evaluate(() => __ARCHIVE.state().city), 'Valmiera');
  assert.equal(await p.evaluate(() => __ARCHIVE.state().venue), '');
  await hash(p, 'team=France');
  assert.equal(await p.locator('#link-notice').isVisible(), false);
  for (const bad of ['country=France&venue=Hakunila%20Sports%20Park', 'city=Helsinki&venue=Hakunila%20Sports%20Park']) {
    await hash(p, bad);
    assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), france);
    assert.match(await p.locator('#link-notice').innerText(), /locations/);
  }
  await hash(p, 'venue=Hakunila%20Sports%20Park&city=Vantaa&opp=Latvia');
  const vantaa = await p.evaluate(() => __ARCHIVE.state());
  assert.equal(vantaa.city, 'Vantaa');
  assert.equal(vantaa.venue, 'Ruutisavu Areena');
  assert.equal(vantaa.opp, 'Latvia');
  assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), 1);
  assert.match(await p.locator('#link-notice').innerText(), /both names/);
  await hash(p, 'venue=Hakunila%20Sports%20Park');
  const parkMatches = await p.evaluate(() => __ARCHIVE.stats().played);
  assert(parkMatches >= 5);
  assert.equal(await p.evaluate(() => location.hash), '#venue=Ruutisavu%20Areena');
  await hash(p, 'team=France');
  await hash(p, 'venue=Ruutisavu%20Areena');
  assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), parkMatches);
  assert.equal(await p.locator('#link-notice').isVisible(), false);
  await hash(p, 'team=France');
  for (const [oldName, newName, opponent, city, minimum, explanation] of [
    ['Kai Tak Sports Park', 'Kai Tak Stadium', 'Japan XV', 'Hong Kong', 1, /main stadium/],
    ['Incheon Namdong Asiad Rugby Field', 'Namdong Asiad Rugby Stadium', 'UAE', 'Incheon', 6, /Namdong/],
    ['Incheon Munhak Stadium', 'Namdong Asiad Rugby Stadium', 'UAE', 'Incheon', 6, /Namdong/],
    ['Sepp-Doll- Stadion', 'Sepp-Doll-Stadion', 'Slovenia', 'Krems an der Donau', 3, /spacing/],
    ['Atatürk Olympic Stadium', 'Atatürk Olympic Stadium (athletics field)', 'Ukraine', 'Istanbul', 2, /athletics field/],
  ]) {
    const previous = 'venue=' + encodeURIComponent(oldName);
    for (const conflict of ['country=France', 'city=Vantaa']) {
      await hash(p, previous + '&' + conflict);
      assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), france);
      assert.match(await p.locator('#link-notice').innerText(), /locations/);
    }
    await hash(p, previous + '&city=' + encodeURIComponent(city) + '&opp=' + opponent);
    const chosen = await p.evaluate(() => __ARCHIVE.state());
    assert.equal(chosen.venue, newName);
    assert.equal(chosen.city, city);
    assert.equal(chosen.opp, opponent);
    assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), 1);
    assert.match(await p.locator('#link-notice').innerText(), explanation);
    await hash(p, previous);
    const total = await p.evaluate(() => __ARCHIVE.stats().played);
    assert(total >= minimum);
    assert.equal(await p.evaluate(() => new URLSearchParams(location.hash.slice(1)).get('venue')), newName);
    await hash(p, 'team=France');
    await hash(p, 'venue=' + encodeURIComponent(newName));
    assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), total);
    assert.equal(await p.locator('#link-notice').isVisible(), false);
    await hash(p, 'team=France');
  }
  await hash(p, 'country=Korea&venue=Incheon%20Munhak%20Stadium');
  assert.equal(await p.evaluate(() => __ARCHIVE.state().country), 'South Korea');
  assert.equal(await p.evaluate(() => __ARCHIVE.state().venue), 'Namdong Asiad Rugby Stadium');
  assert.match(await p.locator('#link-notice').innerText(), /South Korea/);
  const atNamdong = await p.evaluate(() => __ARCHIVE.stats().played);
  await hash(p, 'country=South%20Korea&venue=Namdong%20Asiad%20Rugby%20Stadium');
  assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), atNamdong);
  await hash(p, 'team=France');
  for (const mobile of [false, true]) {
    const est = await page('index', '#venue=Kalevi%20Keskstaadion', mobile);
    try {
      await est.waitForFunction(() => window.__ARCHIVE?.state().venue === 'Kalevi Keskstaadion');
      assert.equal(await est.evaluate(() => __ARCHIVE.stats().played), 1);
      assert.equal(await est.locator('#link-notice').isVisible(), false);
      await hash(est, 'city=Tallinn&opp=Turkey');
      assert.equal(await est.evaluate(() => __ARCHIVE.state().city), 'Tallinn');
      assert.equal(await est.evaluate(() => __ARCHIVE.stats().played), 1);
      await hash(est, 'team=France');
      for (const query of ['opp=Norway', 'yearFrom=2026', 'dateFrom=2026-05-02&dateTo=2026-05-02']) {
        await hash(est, 'venue=Kalevi%20Keskstaadion&' + query);
        assert.equal(await est.evaluate(() => __ARCHIVE.state().team), 'France');
        assert.equal(await est.locator('#link-notice a').getAttribute('href'), '#match=EST-NOR-2026-05-02-001');
      }
      await hash(est, 'city=Tallinn&opp=Finland');
      assert.match(await est.locator('#link-notice a').getAttribute('href'), /city=Tiskre/);
      await hash(est, 'venue=Kalevi%20Keskstaadion&yearTo=2020');
      assert.equal(await est.evaluate(() => __ARCHIVE.stats().played), 1);
      assert.equal(await est.locator('#link-notice').isVisible(), false);
      assert.deepEqual(est.errors, []);
    } finally { await est.close(); }
  }
  await hash(p, 'country=Estonia&city=Tiskre&venue=Estonian%20National%20Cricket%20and%20Rugby%20Field');
  assert.equal(await p.evaluate(() => __ARCHIVE.state().city), 'Tiskre');
  assert.equal(await p.locator('#link-notice').isVisible(), false);
  await hash(p, 'team=France');
  await p.evaluate(() => window.scrollTo(0, 1200));
  await hash(p, 'city=Tallinn&opp=Finland');
  await p.waitForFunction(() => {
    const box = document.querySelector('#link-notice a')?.getBoundingClientRect();
    return box && box.top >= 0 && box.bottom <= innerHeight;
  });
  assert.equal(await p.evaluate(() => __ARCHIVE.state().team), 'France');
  const corrected = await p.locator('#link-notice a').getAttribute('href');
  assert.match(corrected, /city=Tiskre/);
  assert.match(corrected, /opp=Finland/);
  await hash(p, corrected.slice(1));
  assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), 2);
  assert.equal(await p.evaluate(() => __ARCHIVE.state().opp), 'Finland');
  await hash(p, 'city=Tallinn&country=France');
  assert.equal(await p.locator('#link-notice a').count(), 0);
  assert.equal(await p.evaluate(() => __ARCHIVE.stats().played), 2);
  await hash(p, 'team=Soviet%20Union');
  assert.equal(await p.evaluate(() => __ARCHIVE.state().team), 'Russia');
  await hash(p, '');
  assert.equal(await p.evaluate(() => __ARCHIVE.state().team), '');
  assert(!p.url().includes('#'));
  await p.close();
  for (const [file, key, selector] of [
    ['index', 'team', '#f-team'],
    ['head-to-head', 'a', '#f-a'],
    ['scoring', 'team', '#f-team'],
  ]) {
    for (const v of ['Narnia', '%E0%A4']) {
      const q = await page(file, '#' + key + '=' + v);
      assert(await q.locator('#link-notice').isVisible());
      assert.equal(await q.locator(selector).inputValue(), '');
      assert.deepEqual(q.errors, []);
      await q.close();
    }
    const q = await page(file, '#' + key + '=France');
    await hash(q, key + '=Narnia');
    assert.equal(await q.locator(selector).inputValue(), 'France');
    await hash(q, key + '=Soviet%20Union');
    assert.equal(await q.locator(selector).inputValue(), 'Russia');
    assert.deepEqual(q.errors, []);
    await q.close();
  }
  const h = await page('head-to-head', '#a=France&b=New%20Zealand');
  const played = await h.evaluate(() => __H2H.stats().played);
  for (const value of [
    'a=Narnia',
    'era=NaN',
    'meetFrom=2020-02-30',
    'meetFrom=2022-01-01&meetTo=2020-01-01',
  ]) {
    await hash(h, value);
    assert.equal(await h.evaluate(() => __H2H.stats().played), played);
    assert.equal(await h.locator('#f-b').inputValue(), 'New Zealand');
  }
  await hash(h, new URLSearchParams({a:'South Africa', b:'New Zealand'}).toString());
  assert.equal(await h.locator('#f-a').inputValue(), 'South Africa');
  assert.equal(await h.locator('#f-b').inputValue(), 'New Zealand');
  assert.equal(await h.locator('#link-notice').isVisible(), false);
  // A literal plus is not a space. Invalid values must leave both teams alone.
  for (const value of ['a=France&b=New%2BZealand','a=France&b=New%2520Zealand']) {
    await hash(h, value);
    assert(await h.locator('#link-notice').isVisible());
    assert.equal(await h.locator('#f-a').inputValue(), 'South Africa');
    assert.equal(await h.locator('#f-b').inputValue(), 'New Zealand');
  }
  assert.equal(await h.evaluate(()=>window.RUGBY_LINK.parse('#find=A%2BB+C',{find:v=>v}).find),'A+B C');
  await h.close();
  const sc = await page('scoring', '#team=France');
  for (const value of ['target=99999', 'show=invalid', 'team=%E0%A4']) {
    await hash(sc, value);
    assert.equal(await sc.locator('#f-team').inputValue(), 'France');
    assert(await sc.locator('#link-notice').isVisible());
  }
  assert.deepEqual(sc.errors, []);
  await hash(sc,'team=South+Africa');
  assert.equal(await sc.locator('#f-team').inputValue(),'South Africa');
  await sc.close();
  const m = await page('index', '#team=France', true);
  await hash(m, 'team=New+Zealand&opp=South+Africa&comp=2024+The+Rugby+Championship');
  assert.equal(await m.evaluate(() => __ARCHIVE.stats().played),2);
  assert.equal(await m.evaluate(() => __ARCHIVE.state().team),'New Zealand');
  await hash(m, 'team=France');
  // Emulate older implementations without URLSearchParams.size.
  await m.evaluate(() => {
    delete URLSearchParams.prototype.size;
  });
  const id = await m.evaluate(() => {
    const d = RUGBY_DATA,
      f = Object.fromEntries(d.fields.map((n, i) => [n, i])),
      t = d.lookups.teams.indexOf('France'),
      r = d.rows.find((r) => r[f.home] === t || r[f.away] === t);
    return r[f.match_id];
  });
  await hash(m, 'team=France&match=' + id);
  assert(await m.locator('.mobile-match').isVisible());
  await m.locator('.mobile-match-head button').click();
  assert(m.url().includes('team=France'));
  assert(!m.url().includes('match='));
  assert.equal(await m.locator('#f-team').inputValue(), 'France');
  const legacy = { window: {} };
  require('node:vm').runInNewContext(
    require('node:fs').readFileSync(
      path.resolve(__dirname, '../data/legacy-match-links.js'),
      'utf8',
    ),
    legacy,
  );
  const alias = Object.keys(legacy.window.RUGBY_MATCH_ID_ALIASES).find(
    (k) => legacy.window.RUGBY_MATCH_ID_ALIASES[k] === id,
  );
  if (alias) {
    await hash(m, 'match=' + encodeURIComponent(alias));
    await m.locator('.mobile-match').waitFor({ state: 'visible' });
    assert(await m.locator('.mobile-match').isVisible());
    await m.locator('.mobile-match-head button').click();
  }
  await hash(m, 'match=missing-record');
  await m.locator('.fchip.warn').waitFor({ state: 'visible' });
  assert(await m.locator('.fchip.warn').isVisible());
  assert.deepEqual(m.errors, []);
  await m.close();
  for (const file of ['index', 'head-to-head', 'scoring', 'rankings']) {
    const q = await browser.newPage();
    await q.route(/cloudflareinsights/, (r) => r.abort());
    await q.route('**/data/*', (r) => r.abort());
    await q.goto(base + file + '.html');
    const alert = q.locator('#release-error');
    assert(await alert.isVisible(), file);
    assert.equal(await q.locator('#dataerror').isVisible(), false, file);
    assert.equal(await q.locator('#release-error:visible, #dataerror:visible').count(), 1);
    assert(!(await alert.innerText()).includes('Update Archive'));
    await q.unroute('**/data/*');
    await Promise.all([
      q.waitForEvent('load'),
      alert.getByRole('button', {name:'Refresh page'}).click(),
    ]);
    assert(!(await q.locator('#dataerror').isVisible()));
    assert(!(await alert.isVisible()));
    assert(await q.locator('#app').isVisible(), file);
    await q.close();
  }
  const r = await page('report');
  assert(
    await r
      .getByRole('link', { name: 'Find a match in the archive' })
      .isVisible(),
  );
  await r.close();
  // The trophy and the tournament both include Auckland. Only the trophy
  // selection should restrict results to the two Bledisloe Tests.
  for (const mobile of [false, true]) {
    const cup = await page('index', '#comp=2025%20Bledisloe%20Cup', mobile);
    assert.equal(await cup.locator('#f-comp').inputValue(), '2025 Bledisloe Cup');
    assert.equal(await cup.evaluate(() => __ARCHIVE.stats().played), 2);
    await hash(cup, 'comp=2025%20The%20Rugby%20Championship');
    assert.equal(await cup.evaluate(() => __ARCHIVE.stats().played), 12);
    await hash(cup, 'comp=2025%20Bledisloe%20Cup&yearFrom=2024&yearTo=2024');
    assert.equal(await cup.evaluate(() => __ARCHIVE.stats().played), 0);
    await hash(cup, 'comp=2025%20Bledisloe%20Cup&team=Australia&side=home');
    const chip = cup.locator('#chipset [data-chip]').first();
    await chip.press('Enter');
    await cup.waitForFunction(() => {
      const el = document.querySelector('#chipset [data-chip]');
      if (!el || el !== document.activeElement) return false;
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
    assert.equal(await cup.evaluate(() => __ARCHIVE.stats().played), 2);
    await chip.press('Space');
    await cup.waitForFunction(() => {
      const el = document.querySelector('.tablewrap');
      if (el !== document.activeElement) return false;
      const r = el.getBoundingClientRect();
      return r.top + 80 <= innerHeight && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 12));
    });
    assert.equal(new URL(cup.url()).hash, '');
    assert.deepEqual(cup.errors, []);
    await cup.close();
  }
  // Reach the saved selection through normal keyboard traversal after a reload.
  const landscape = await page('index', '#comp=2025%20Bledisloe%20Cup', true);
  await landscape.setViewportSize({ width: 844, height: 390 });
  await landscape.reload();
  await landscape.waitForFunction(() => window.__ARCHIVE?.stats().played === 2);
  await landscape.evaluate(() => document.fonts.ready);
  const checkRing = async (selector) => {
    const button = landscape.locator(selector);
    assert(await button.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const outside = Math.max(0, parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset));
      const mid = rect.left + rect.width / 2;
      return el === document.activeElement && el.matches(':focus-visible') &&
        rect.top >= outside && rect.bottom + outside <= innerHeight &&
        [rect.top + 2, rect.bottom - 2].every(y => el.contains(document.elementFromPoint(mid, y)));
    }), 'Focus ring clipped on ' + selector);
  };
  const filter = '#chipset [data-chip]';
  for (let i = 0; i < 60; i++) {
    await landscape.keyboard.press('Tab');
    if (await landscape.evaluate(s => document.activeElement.matches(s), filter)) break;
  }
  await checkRing(filter);
  await landscape.keyboard.press('Tab');
  await checkRing('#chipclear');
  await landscape.keyboard.press('Shift+Tab');
  await checkRing(filter);
  assert.deepEqual(landscape.errors, []);
  await landscape.close();
  const missing = await page('404');
  assert(
    await missing
      .getByRole('link', { name: 'Find a match', exact: true })
      .isVisible(),
  );
  await missing.close();
  await browser.close();
  console.log(
    'PASS audit: malformed and unknown links, atomic state, aliases, numeric/date/enumeration bounds, initial and hashchange paths, mobile filter preservation, failed-data retry, report/404 recovery.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
