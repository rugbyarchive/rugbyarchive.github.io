const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  let markup = '';
  const server = require('node:http').createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.end(markup);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const host = 'http://127.0.0.1:' + server.address().port + '/';
  for (const width of [390, 1440]) {
    const c = await b.newContext({ viewport: { width, height: 900 } });
    let posts = 0;
    await c.route(/formspree/, (r) => {
      posts++;
      return r.abort();
    });
    await c.route(/cloudflareinsights/, (r) => r.abort());
    for (const query of ['?general=1', '?match=WAL-AUS-2021-11-20-001']) {
      const url = process.env.SITE_URL + 'report.html' + query;
      const p = await c.newPage();
      await p.goto(url);
      await p.locator('#report-form').waitFor({ state: 'visible' });
      await p.close();
      for (const sandbox of [
        '',
        'sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"',
      ]) {
        markup =
          '<!doctype html><title>External host</title><iframe ' +
          sandbox +
          ' src="' +
          url +
          '"></iframe>';
        const p = await c.newPage();
        await p.goto(host);
        const frame = p.frameLocator('iframe');
        await frame.locator('#report-open-direct').waitFor();
        assert.equal(await frame.locator('#report-form').count(), 0);
        const link = frame.locator('#report-open-direct');
        assert.equal(await link.getAttribute('href'), url);
        assert.equal(await link.getAttribute('target'), '_blank');
        assert((await link.getAttribute('rel')).includes('noopener'));
        const opened = c.waitForEvent('page');
        await link.click();
        const direct = await opened;
        await direct.waitForLoadState();
        await direct.locator('#report-form').waitFor({ state: 'visible' });
        assert(await direct.evaluate(() => self === top));
        await direct.close();
        await p.close();
      }
    }
    assert.equal(posts, 0);
    await c.close();
  }
  await b.close();
  server.close();
  console.log(
    'PASS report framing: direct match/general forms work; cross-origin and sandboxed embeds offer a safe direct link without form controls or submissions at phone/desktop widths.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
