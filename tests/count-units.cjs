const { chromium } = require("playwright");
const assert = require("node:assert/strict");

async function checkPage(page, href, id, singular, plural, theme) {
  const base = process.env.SITE_URL;
  const count = page.locator("#" + id);
  const status = count.locator("..");
  const expectCount = async (expected) => {
    await page.waitForFunction(([id, n]) => {
      const displayed = Number(document.getElementById(id)?.textContent);
      return n === null ? displayed > 1 : displayed === n;
    }, [id, expected]);
    const label = (await count.innerText()) + " " + (expected === 1 ? singular : plural);
    assert.equal((await status.innerText()).trim().replace(/\s+/g, " "), label);
    assert.equal(await status.ariaSnapshot(), "- status: " + label);
    assert(await status.isVisible());
    assert((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1);
  };
  const open = async team => {
    await page.goto(new URL(href + team, base).href, { waitUntil: "domcontentloaded" });
    await page.reload({ waitUntil: "domcontentloaded" });
  };
  await open("Bulls");
  await expectCount(1);
  assert.equal(await page.locator('.themeswitch [aria-pressed="true"]').getAttribute("data-theme"), theme);
  const find = page.locator(id === "rowcount" ? "#f-show" : "#opp-find");
  await find.evaluate(el => {
    for (const d of document.querySelectorAll("details")) if (d.contains(el)) d.open = true;
  });
  if (id === "rowcount") {
    await find.locator('[data-v="bad"]').press("Enter");
    await expectCount(0);
    await find.locator('[data-v="all"]').press("Enter");
  } else {
    await find.fill("zzzz");
    await expectCount(0);
    await find.fill("");
  }
  await expectCount(1);
  await open("France");
  await expectCount(null);
}

(async () => {
  assert(process.env.SITE_URL);
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    for (const width of [390, 1440, 320]) {
      for (const theme of ["terminal", "light"]) {
        const page = await browser.newPage({
          viewport: { width, height: 870 }, isMobile: width < 700, hasTouch: width < 700
        });
        const errors = [];
        page.on("pageerror", e => errors.push(e.message));
        await page.route(/cloudflareinsights|formspree/, r => r.abort());
        await page.goto(new URL("scoring.html", process.env.SITE_URL).href);
        await page.locator('.themeswitch [data-theme="' + theme + '"]').evaluate(el => el.click());
        await checkPage(page, "scoring.html#target=1992&team=", "rowcount", "match", "matches", theme);
        await checkPage(page, "head-to-head.html#a=", "oppcount", "opponent", "opponents", theme);
        assert.deepEqual(errors, []);
        console.log("PASS visible and accessible counts", width, theme, "1, 0, 1 and many on both pages");
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
