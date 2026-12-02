const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const pages = [
    'about.html',
    'report.html',
    'discover.html',
    'team/fiji.html',
    'team/japan.html',
    'team/south-africa.html',
    'rivalry/japan-fiji.html',
    'rivalry/france-new-zealand.html',
    'rivalry/australia-south-africa.html',
  ];
  try {
    for (const javaScriptEnabled of [true, false]) {
      for (const width of [390, 1440]) {
        const p = await browser.newPage({
          javaScriptEnabled,
          viewport: { width, height: 900 },
        });
        for (const name of pages) {
          await p.goto(process.env.SITE_URL + name);
          await p.keyboard.press('Tab');
          assert.equal(await p.locator('a.skip-link:focus').count(), 1, name);
          assert.equal(
            await p.locator('a.skip-link').innerText(),
            'Skip to content',
          );
          await p.keyboard.press('Enter');
          assert.equal(await p.locator('main:focus').count(), 1, name);
          assert.equal(
            new URL(p.url()).pathname,
            new URL(process.env.SITE_URL + name).pathname,
            'Must stay on the same page even with base href',
          );
          assert.equal(new URL(p.url()).hash, '#main-content');
          if (
            await p
              .locator(
                'main a:visible, main input:visible, main textarea:visible, main select:visible, main [tabindex="0"]:visible',
              )
              .count()
          ) {
            await p.keyboard.press('Tab');
            assert.equal(
              await p.locator('main :focus').count(),
              1,
              'Next focus must be inside content: ' + name,
            );
          }
        }
        await p.close();
      }
    }
    console.log(
      'PASS static skip links: first keyboard stop bypasses header on nine pages; same-page focus and next control, with/without JavaScript at phone/desktop widths',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
