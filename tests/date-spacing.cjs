const { chromium } = require('playwright');
const { fork } = require('node:child_process');
(async () => {
  const server = fork(require('node:path').join(__dirname, 'server.cjs'));
  const url =
    process.env.SITE_URL ||
    (await new Promise((r) => server.once('message', r)));
  const b = await chromium.launch({ channel: 'msedge' });
  try {
    for (const width of [1440, 390, 320]) {
      const p = await b.newPage({ viewport: { width, height: 900 } });
      for (const file of [
        'scoring.html',
        'head-to-head.html#a=France&b=New%20Zealand',
      ]) {
        await p.goto(url + file);
        await p.locator('.trow .date,.mobile-meeting .date').first().waitFor();
        await p.addStyleTag({
          content:
            '* {letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important} p{margin-bottom:2em!important}',
        });
        // Text overrides schedule a virtual-list repaint. Wait for a visible
        // sample and capture it atomically rather than reading the empty frame.
        const sample = await p.waitForFunction(() => {
          const result = Array.from(document.querySelectorAll('.trow .date,.mobile-meeting .date'))
              .filter((e) => e.getBoundingClientRect().width)
              .map((e) => ({
                text: e.textContent,
                clipped: e.scrollWidth > e.clientWidth,
                width: e.clientWidth,
                scroll: e.scrollWidth,
              }));
          return result.length ? result : false;
        });
        const result = await sample.jsonValue();
        require('node:assert/strict')(result.length > 0);
        require('node:assert/strict').equal(
          result.filter((e) => e.clipped).length,
          0,
          JSON.stringify({ width, file, result }),
        );
      }
      await p.close();
    }
    console.log(
      'PASS date spacing: complete dates remain visible with accessibility text spacing at1440/390/320 on scoring and rivalry pages',
    );
  } finally {
    await b.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
