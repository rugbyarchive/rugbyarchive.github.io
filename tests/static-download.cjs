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
      assert.match(await section.innerText(), /Free with credit for research and media.*commercial bulk redistribution.*World Rugby rankings/);
      assert.match(await section.innerText(), /not every source note/);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      const downloading = p.waitForEvent('download');
      await section.locator('a[download][href="data/archive.csv"]').click();
      const download = await downloading;
      assert.equal(download.suggestedFilename(), 'archive.csv');
      assert.equal(await download.failure(), null);
      const notes = section.locator('a[download][href="data/match-notes.csv"]');
      assert.match(await notes.getAttribute('aria-describedby'), /notes-scope/);
      assert.match(await section.innerText(), /match_id/);
      const pending = p.waitForEvent('download');
      await notes.click();
      const file = await pending;
      assert.equal(file.suggestedFilename(), 'match-notes.csv');
      assert.equal(await file.failure(), null);
      const body = require('node:fs').readFileSync(await file.path(), 'utf8');
      assert(body.startsWith('\ufeffmatch_id,date,review,kickoff_local,attendance_note,match_notes,match_url'));
      assert(body.includes('https://rugbyarchive.github.io/index.html#match='));
      assert.match(await section.locator('#download-context').innerText(), /Before 1891/);
      assert.match(await section.locator('#notes-scope').innerText(), /early scoring explanations/);
      assert.match(body, /^WAL-NOEN-1882-01-14-001,.*North of England won by one goal to a try/m);
      assert.match(body, /^ENG-SCO-1882-03-04-001,.*Result marker.*Scotland won/m);
      assert.match(body, /^SCO-IRE-1885-03-07-001,.*Scoring unit under review/m);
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
