const { spawnSync } = require('node:child_process');
const path = require('node:path');
const generated = spawnSync(
  'python',
  [path.join(__dirname, 'static-download.py')],
  { stdio: 'inherit' },
);
if (generated.status !== 0) process.exit(generated.status || 1);
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1440]) {
      const p = await b.newPage({
        viewport: { width, height: 900 },
        javaScriptEnabled: false,
      });
      for (const page of [
        'index.html',
        'about.html',
        'discover.html',
        'team/fiji.html',
        'rivalry/france-new-zealand.html',
      ]) {
        await p.goto(process.env.SITE_URL + page);
        const m = JSON.parse(await p.locator('#archive-dataset').textContent());
        assert.equal(m.distribution.encodingFormat, 'text/csv');
        assert.equal(
          m.distribution.contentUrl,
          'https://rugbyarchive.github.io/data/archive.csv',
        );
        assert.match(m.dateModified, /^\d{4}-\d{2}-\d{2}$/);
        assert(m.keywords.includes('rugby union'));
        assert(!m.license && !m.creator);
      }
      await p.goto(process.env.SITE_URL + 'about.html#download');
      const section = p.locator('#download');
      assert(await section.isVisible());
      assert.match(await section.innerText(), /no archive-wide reuse licence/);
      assert.match(await section.innerText(), /not every source note/);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      const downloading = p.waitForEvent('download');
      await section.locator('a[download]').click();
      const download = await downloading;
      assert.equal(download.suggestedFilename(), 'archive.csv');
      assert.equal(await download.failure(), null);
      await p.close();
    }
    console.log(
      'PASS static download: no-JavaScript CSV download, consistent Dataset metadata across generated pages, honest scope/reuse limits, phone/desktop layout',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
