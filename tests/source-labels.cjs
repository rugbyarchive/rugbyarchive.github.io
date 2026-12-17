/* Open the pages with source names and moved links. No third-party visits. */
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fixtures = [
  ['URY-ESP-2020-11-01-001', 'Spanish Rugby Federation match report', 'ferugby.es'],
  ['PRT-BRA-2020-11-28-001', 'Americas Rugby News match report', 'www.americasrugbynews.com'],
  ['FRA-FJI-2026-11-07-001', 'Six Nations Rugby match report', 'www.sixnationsrugby.com', 'nationschampionshiprugby.com'],
  ['TUN-CHE-2026-11-21-001', 'Descartes match report', 'descartes.tn', 'www.rugbypass.com'],
  ['FJI-ITA-2026-11-27-001', 'Allianz Stadium finals weekend schedule', 'allianzstadiumtwickenham.com', 'nationschampionshiprugby.com']
];
(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const width of [1440,390,320]) {
      const page = await browser.newPage({viewport:{width,height:860}});
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route(/cloudflareinsights|formspree/,r=>r.abort());
      for (const [id,label,host,moved] of fixtures) {
        await page.goto(process.env.SITE_URL+'index.html?labels='+id+'#match='+id);
        const root = page.locator(width>700 ? '.drawer' : '.mobile-match').filter({has:page.locator('[data-reference-panel="'+id+'"]')}).first();
        const panel = root.locator('.match-evidence');
        const link = panel.locator('a').filter({hasText:label});
        await link.waitFor({state:'visible',timeout:14000});
        assert.equal(new URL(await link.getAttribute('href')).hostname,host);
        assert.doesNotMatch(await panel.innerText(),/\b(URY1|PRT2 ARN|Fra Nc)\b/);
        if (moved) {
          const recorded = root.locator('[data-reference-panel="'+id+'"]');
          await recorded.locator('button').click();
          const status = /now redirects|no longer available/;
          await recorded.getByText(status).first().waitFor({state:'visible',timeout:12000});
          for (const box of [panel,recorded]) {
            assert.match(await box.innerText(),status);
            assert.equal(await box.locator('a').evaluateAll((links,host)=>links.filter(a=>new URL(a.href).hostname===host).length,moved),0);
            assert(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
          }
        }
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      }
      assert.deepEqual(errors,[]);
      console.log('PASS',width,fixtures.length,'source panels and three sets of changed destinations');
      await page.close();
    }
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
