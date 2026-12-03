const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const p = await b.newPage();
  await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
  const base = process.env.SITE_URL;
  for (const file of [
    'index',
    'rankings',
    'head-to-head',
    'scoring',
    'about',
    'report',
    'discover',
    '404',
    'team/fiji',
    'team/japan',
    'team/south-africa',
    'rivalry/japan-fiji',
    'rivalry/france-new-zealand',
    'rivalry/australia-south-africa',
  ]) {
    await p.goto(base + file + '.html');
    const title = await p.title();
    assert(
      title.startsWith("Nuck's Rugby Archive — "),
      file + ': consistent brand and title order',
    );
    const og = p.locator('meta[property="og:title"]');
    if (await og.count())
      assert.equal(
        await og.getAttribute('content'),
        title,
        file + ': share title agrees',
      );
  }
  for (const width of [390, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    await p.goto(base + 'index.html#team=France&yearFrom=1891&yearTo=1891');
    await p.waitForFunction(() => !!window.__ARCHIVE);
    assert.equal(
      (
        await p
          .locator('#chipset .fchip')
          .filter({ hasText: '1891' })
          .innerText()
      )
        .replace('×', '')
        .trim(),
      '1891',
    );
    assert(
      !(await p.locator('#an-title').innerText()).includes('France France'),
    );
    await p.goto(base + 'index.html#yearFrom=1891&yearTo=1892');
    await p.waitForFunction(() => !!window.__ARCHIVE);
    assert(
      (
        await p
          .locator('#chipset .fchip')
          .filter({ hasText: '1891' })
          .innerText()
      ).includes('1891–1892'),
    );
    await p.goto(base + 'scoring.html');
    await p.waitForFunction(() => !!window.__SC);
    const options = await p.locator('#f-target option').allTextContents();
    assert(
      options.some((x) => /^1891(?:\s|$)/.test(x)),
      'Single-year scoring era remains selectable',
    );
    assert(!options.some((x) => x.includes('1891–1891')));
    assert(!(await p.locator('#eratable').innerText()).includes('1891–1891'));
    await p.goto(base + 'head-to-head.html#a=England&b=Wales');
    await p.waitForFunction(() => !!window.__H2H);
    await p.locator('[data-period="scoring"]').click();
    const eras = await p.locator('#split-era').innerText();
    assert(eras.includes('1891'));
    assert(!eras.includes('1891–1891'));
  }
  await b.close();
  console.log(
    'PASS display consistency: fourteen page/share titles, singleton and multi-year filter labels, scoring-era labels in both tools, and non-duplicated France heading at phone/desktop widths.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
