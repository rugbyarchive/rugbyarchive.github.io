// Run from tests/ in a built site, or set SITE_URL to the URL of a test deployment.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fork} = require('node:child_process');
const {chromium} = require('playwright');

(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  const errors = [], observations = [];
  let server, base = process.env.SITE_URL;
  try {
    if (!base) {
      server = fork(path.join(__dirname, 'server.cjs'));
      base = await new Promise(resolve => server.once('message',resolve));
    }
    for (const [width,theme] of [[320,'light'],[320,'terminal'],[355,'terminal'],[356,'light'],[390,'light'],[430,'terminal'],[1440,'terminal']]) {
      const p = await browser.newPage({viewport:{width,height:880},isMobile:width<700,hasTouch:width<700});
      p.on('pageerror', e => errors.push(e.message));
      await p.route(/cloudflareinsights|formspree/, r => r.abort());
      await p.addInitScript(t => { if (location.protocol.startsWith('http')) localStorage.setItem('rugby-theme',t); }, theme);
      const day = '2026-07-04';
      const query = new URLSearchParams({mode:'compare',a:'Fiji',b:'Wales',aFrom:day,aTo:day,bFrom:day,bTo:day});
      await p.goto(new URL('head-to-head.html#'+query,base).href);
      await p.locator('table.era-table').waitFor();
      await p.evaluate(() => document.fonts.ready);
      const result = await p.locator('table.era-table').evaluate(table => {
        const split = [];
        for (const label of table.querySelectorAll('tbody th')) {
          const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
          for (let node=walker.nextNode();node;node=walker.nextNode()) {
            for (const word of node.data.matchAll(/[A-Za-z]+/g)) {
              const range = new Range();
              range.setStart(node,word.index);
              range.setEnd(node,word.index+word[0].length);
              if(new Set(Array.from(range.getClientRects(), r=>r.top)).size>1) split.push(label.innerText);
            }
          }
        }
        return {
          theme:document.documentElement.dataset.theme,
          split,
          headings:Array.from(table.querySelectorAll('thead th'),c=>c.textContent),
          labels:table.innerText,
          rates:Array.from(table.querySelectorAll('tbody th'),h=>h.textContent).filter(x=>x.includes('percentage')).length,
          overflow:document.documentElement.scrollWidth-innerWidth,
          tableOverflow:table.parentNode.scrollWidth-table.parentNode.clientWidth,
          links:Array.from(table.querySelectorAll('a.ghostbtn'),a=>a.getAttribute('href'))
        };
      });
      assert.equal(result.theme, theme);
      assert.equal(result.overflow, 0);
      assert.equal(result.tableOverflow, 0);
      assert.equal(result.rates, 11);
      assert.deepEqual(result.split, []);
      assert.deepEqual(result.headings,['Measure','Fiji · 4 Jul 2026','Wales · 4 Jul 2026']);
      assert.equal(result.links.length,2);
      assert(!result.labels.includes('4 Jul 2026 to 4 Jul 2026'));
      assert.equal((result.labels.match(/1 match · 4 Jul 2026/g)||[]).length,3);
      const spoken = await p.locator('table.era-table td[aria-label]').evaluateAll(cells=>cells.map(c=>c.getAttribute('aria-label')));
      assert.equal(spoken.filter(t=>t.includes('1 match · 4 Jul 2026')).length,3);
      assert(!spoken.some(t=>t.includes('4 Jul 2026 to 4 Jul 2026')));
      const [dl] = await Promise.all([p.waitForEvent('download'),p.locator('#export').click()]);
      const csv = fs.readFileSync(await dl.path(),'utf8');
      assert(csv.includes('Fiji · 2026-07-04 to 2026-07-04,Wales · 2026-07-04 to 2026-07-04'));
      assert.equal((csv.match(/1 match · 2026-07-04 to 2026-07-04/g)||[]).length,3);
      for (const body of [result.labels,csv]) {
        assert.doesNotMatch(body,/\b1 (?:losses|wins|matches ranked)\b/);
        for(const term of ['1 win','1 loss','1/1 won','1/1 ranked']) assert(body.includes(term),term);
      }
      observations.push({width,...result});
      console.log(width,theme,'PASS comparison dimensions, word boundaries, one-day dates, counts and CSV');
      await p.close();
    }
    assert.deepEqual(errors,[]);
  } finally {
    if (process.env.READABILITY_LOG) fs.writeFileSync(process.env.READABILITY_LOG,JSON.stringify({version:browser.version(),errors,observations},null,2));
    await browser.close();
    if (server) server.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
