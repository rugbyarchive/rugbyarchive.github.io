const { chromium } = require('playwright');
const { fork } = require('node:child_process');
const assert = require('node:assert/strict');
(async () => {
  let server, b;
  try {
    let url = process.env.SITE_URL;
    if (!url) {
      server = fork(require('node:path').join(__dirname, 'server.cjs'));
      url = await new Promise((r) => server.once('message', r));
    }
    b = await chromium.launch({ channel: 'msedge', headless: true });
    const p = await b.newPage();
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    for (const [file, hook, ids] of [
      ['rankings', '__TM', ['rowcount']],
      ['head-to-head', '__H2H', ['meetcount', 'oppcount']],
      ['scoring', '__SC', ['rowcount']],
    ]) {
      await p.goto(url + file + '.html');
      await p.waitForFunction((h) => window[h], hook);
      for (const id of ids) {
        const live = p.locator('#' + id).locator('..');
        assert.equal(
          await live.getAttribute('role'),
          'status',
          file + ': count role',
        );
        assert.equal(await live.getAttribute('aria-atomic'), 'true');
      }
      assert.equal(await p.locator('#dataerror').getAttribute('role'), 'alert');
      const count = await p.evaluate((file) => {
        if (file === 'rankings') return __TM.set({ find: 'France' });
        if (file === 'head-to-head')
          return __H2H.set({ a: 'France', b: 'New Zealand' });
        return __SC.set({ team: 'France' });
      }, file);
      const output = p.locator(
        file === 'head-to-head' ? '#meetcount' : '#rowcount',
      );
      assert.equal(Number((await output.innerText()).replace(/,/g, '')), count);
    }
    await p.goto(url + 'index.html#team=France');
    await p.waitForFunction(() => window.__ARCHIVE);
    const x = await p.evaluate(() => {
      const d = RUGBY_DATA,
        f = Object.fromEntries(d.fields.map((k, i) => [k, i]));
      const i = d.rows.findIndex(
        (r) => d.lookups.teams[r[f.home]] === 'France',
      );
      return { id: d.rows[i][f.match_id], html: __ARCHIVE.matchDetail(i).html };
    });
    const href = await p.evaluate((x) => {
      const t = document.createElement('div');
      t.innerHTML = x.html;
      return t.querySelector('.copylink').dataset.link;
    }, x);
    assert.equal(new URL(href, url).hash, '#match=' + x.id);
    assert.equal(new URL(href, url).search, '');
    await p.goto(new URL(href, url).href);
    await p.waitForFunction(
      () => window.__ARCHIVE && __ARCHIVE.linkedRow() >= 0,
    );
    assert.equal(await p.evaluate(() => __ARCHIVE.state().team), '');
    console.log(
      'PASS result status and clean match sharing: three tools expose atomic count regions; data errors alert; a filtered match copy opens the same match without inherited filters',
    );
  } finally {
    if (b) await b.close();
    if (server) server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
