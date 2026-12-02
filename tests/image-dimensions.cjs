const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
  const root = path.resolve(__dirname, '..');
  const pages = fs
    .readdirSync(root)
    .filter(
      (n) =>
        n.endsWith('.html') &&
        fs
          .readFileSync(path.join(root, n), 'utf8')
          .includes('class="site-brand"'),
    );
  for (const dir of ['team', 'rivalry'])
    for (const n of fs.readdirSync(path.join(root, dir)))
      if (n.endsWith('.html')) pages.push(dir + '/' + n);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      for (const name of pages) {
        await page.goto(process.env.SITE_URL + name);
        const images = await page
          .locator('.site-brand img')
          .evaluateAll(async (imgs) => {
            await Promise.all(imgs.map((img) => img.decode()));
            return imgs.map((img) => ({
              src: img.getAttribute('src'),
              width: Number(img.getAttribute('width')),
              height: Number(img.getAttribute('height')),
              naturalWidth: img.naturalWidth,
              naturalHeight: img.naturalHeight,
              renderedWidth: img.getBoundingClientRect().width,
            }));
          });
        assert.equal(images.length, 2, name);
        for (const img of images) {
          assert.equal(img.width, img.naturalWidth, name + ': ' + img.src);
          assert.equal(img.height, img.naturalHeight, name + ': ' + img.src);
          assert.ok(img.renderedWidth > 0 && img.renderedWidth < width);
        }
      }
      await page.close();
    }
    console.log('PASS image dimensions: all branded pages, phone and desktop');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
