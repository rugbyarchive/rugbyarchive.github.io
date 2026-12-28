const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  const base = process.env.SITE_URL;
  for (const name of [
    'index.html',
    'rankings.html',
    'scoring.html',
    'head-to-head.html',
  ]) {
    const nojs = await browser.newContext({ javaScriptEnabled: false });
    const n = await nojs.newPage();
    await n.goto(base + name);
    assert(await n.locator('.no-script-message').isVisible(), name);
    assert(
      !(await n.locator('#loading').isVisible()),
      name + ' spinner with JS disabled',
    );
    assert(
      await n.locator('.no-script-message a[href="discover.html"]').isVisible(),
    );
    await nojs.close();
    const p = await browser.newPage();
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    await p.goto(
      base +
        name +
        (name === 'head-to-head.html' ? '#a=France&b=New%20Zealand' : ''),
    );
    await p.waitForFunction(
      () =>
        document.querySelector('#app') &&
        !document.querySelector('#app').hidden,
    );
    const hash = new URL(p.url()).hash;
    await p.locator('.skip-link').first().focus();
    await p.keyboard.press('Enter');
    assert.equal(
      await p.evaluate(() => document.activeElement.id),
      name === 'head-to-head.html' ? 'meetwrap' : 'tablewrap',
      name,
    );
    assert.equal(
      new URL(p.url()).hash,
      hash,
      'Skip must not rewrite tool state',
    );
    assert(!(await p.locator('#perf').isVisible()));
    if (name === 'scoring.html') {
      await p.locator('.eraref').focus();
      assert.equal(
        await p.evaluate(() => document.activeElement.className),
        'eraref',
      );
    }
    await p.close();
  }
  // Actual hung request, with browser clock advanced to exercise the timeout.
  for (const name of [
    'index.html',
    'rankings.html',
    'scoring.html',
    'head-to-head.html',
  ]) {
    const p = await browser.newPage();
    await p.clock.install();
    await p.route(/\/data\//, () => new Promise(() => {}));
    await p.goto(base + name, { waitUntil: 'commit' });
    await p.locator('#loading').waitFor();
    await p.clock.fastForward(16000);
    assert(
      await p.locator('#dataerror').isVisible(),
      name + ' must show recoverable error',
    );
    assert(
      !(await p.locator('#loading').isVisible()),
      name + ' stalled spinner',
    );
    assert(await p.locator('[data-retry]').isVisible());
    await p.close();
  }
  // A timeout is not an integrity failure. Let the real, delayed response
  // arrive and ensure the original link and keyboard focus still work.
  for (const route of [
    'index.html#team=France',
    'rankings.html#source=archive&date=2015-10-03&unit=day',
    'scoring.html#team=France',
    'head-to-head.html#a=France&b=New%20Zealand',
  ]) {
    const p = await browser.newPage({ viewport: { width: 390, height: 920 } });
    await p.clock.install();
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    let resume;
    const hold = new Promise((resolve) => { resume = resolve; });
    const file = /[/]data[/](archive-data-web|rankings-core)[.]js/;
    await p.route(file, async (req) => {
      await hold;
      await req.continue();
    });
    const requested = p.waitForRequest(file);
    await p.goto(base + route, { waitUntil: 'commit' });
    await requested;
    await p.locator('#loading').waitFor();
    await p.clock.fastForward(16000);
    const retry = p.locator('#dataerror [data-retry]');
    await retry.waitFor();
    await retry.focus();
    assert(!(await p.locator('#app').isVisible()));
    resume();
    await p.waitForLoadState('load');
    await p.locator('#app').waitFor();
    assert(!(await p.locator('#dataerror').isVisible()), route);
    assert(!(await p.locator('#release-error').isVisible()), route);
    assert.equal(await p.evaluate(() => document.activeElement.id), 'app');
    const actual = new URLSearchParams(new URL(p.url()).hash.slice(1));
    for (const [key, value] of new URLSearchParams(route.split('#')[1])) {
      assert.equal(actual.get(key), value, key);
    }
    await p.close();
  }
  await browser.close();
  console.log(
    'PASS loading and bypass: four tools explain no-JS, recover hung data, offer focusable results/controls without changing URLs, hide debug timings.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
