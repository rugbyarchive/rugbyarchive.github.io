const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  const p = await b.newPage();
  await p.route(/cloudflareinsights/, (r) => r.abort());
  let requests = [],
    sendCount = 0,
    success = false,
    payload = '';
  p.on('request', (r) => requests.push(r.url()));
  await p.route('https://formspree.io/**', (r) => {
    sendCount++;
    payload = r.request().postData();
    return r.fulfill({
      status: success ? 200 : 500,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: success ? '{"ok":true}' : '{}',
    });
  });
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 900 });
    await p.goto(process.env.SITE_URL + 'about.html');
    assert.equal(
      await p.locator('nav.mainnav a[href="discover.html"]').count(),
      1,
    );
    const feedback = p.locator('#feedback').getByRole('link', {
      name: 'Send general feedback',
      exact: true,
    });
    assert.equal(await feedback.getAttribute('href'), 'report.html?general=1');
    await feedback.click();
    await p.locator('#report-form').waitFor();
    assert.equal(
      await p.locator('#report-heading').textContent(),
      'Send general feedback',
    );
    assert.equal(await p.locator('#report-match').isVisible(), false);
    assert(
      !requests.some(
        (x) => x.includes('report-shards') || x.includes('archive-data'),
      ),
    );
    assert.equal(sendCount, 0);
    await p.locator('#report-send').click();
    assert.equal(sendCount, 0);
    await p.selectOption('#report-category', 'Using the site');
    await p.fill(
      '#report-message',
      'Audit test feedback — not sent externally',
    );
    await p.locator('#report-send').click();
    await p.waitForFunction(() =>
      document
        .getElementById('report-status')
        .textContent.includes('could not be sent'),
    );
    assert.equal(
      await p.locator('#report-message').inputValue(),
      'Audit test feedback — not sent externally',
    );
    success = true;
    await p.locator('#report-send').click();
    await p.waitForFunction(() =>
      document
        .getElementById('report-status')
        .textContent.includes('feedback has been submitted'),
    );
    assert(payload.includes('General site feedback'));
    assert(!payload.includes('null'));
    assert.equal(await p.locator('#report-send').isDisabled(), true);
    sendCount = 0;
    success = false;
    requests = [];
  }
  await p.goto(process.env.SITE_URL + 'discover.html');
  assert.equal(
    await p.locator('nav.mainnav a[href="discover.html"]').count(),
    1,
  );
  assert.equal(
    await p.locator('main a[href^="team/"], main a[href^="rivalry/"]').count(),
    23,
  );
  await b.close();
  console.log(
    'PASS discovery/feedback: Explore navigation and 23 summaries; general feedback needs no fixture payload, validates required fields, retains text on failure and acknowledges mocked success at desktop/phone widths; no real submission.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
