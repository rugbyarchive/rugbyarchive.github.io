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
    await p.goto(url + 'head-to-head.html');
    await p.waitForFunction(() => window.__H2H);
    for (const [a, b] of [
      ['France', 'New Zealand'],
      ['New Zealand', 'France'],
      ['Portugal', 'Spain'],
    ]) {
      await p.evaluate(([a, b]) => __H2H.set({ a, b }), [a, b]);
      const d = await p.evaluate(() => ({
        lead: Math.abs(__H2H.stats().lead),
        ticks: [
          ...document.querySelectorAll('#chart text.axis[text-anchor="end"]'),
        ].map((e) => Number(e.textContent)),
      }));
      assert(Math.max(...d.ticks) >= d.lead, JSON.stringify({ a, b, ...d }));
      assert(Math.min(...d.ticks) <= -d.lead);
      console.log('PASS axis', a, b, JSON.stringify(d));
    }
  } finally {
    if (b) await b.close();
    if (server) server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
