const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const cases = [
  ['WAL-NOEN-1882-01-14-001', /Goals only.*North of England won by one goal to a try.*Marshall.*172 and 252.*conversion is unconfirmed/],
  ['ENG-SCO-1882-03-04-001', /Result marker.*Scotland won on two unconverted tries/],
  ['SCO-WAL-1883-01-08-001', /Goals.*Scotland converted three tries/],
  ['SCO-IRE-1885-03-07-001', /Scoring unit under review/]
];
(async () => {
  const b = await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const width of [1440,390,320]) {
      const p = await b.newPage({viewport:{width,height:880}});
      const errors = [];
      p.on('pageerror', e=>errors.push(e.message));
      await p.route(/cloudflareinsights|formspree/,r=>r.abort());
      await p.goto(process.env.SITE_URL+'index.html');
      await p.waitForFunction(()=>!!window.__ARCHIVE);
      const check = await p.evaluate(()=>{
        const totals = {cases:0,known:0,open:0};
        for (const [i,row] of window.RUGBY_DATA.rows.entries()) {
          if(row[0]>='1891-01-01') continue;
          const wrap = document.createElement('div');
          wrap.innerHTML = window.__ARCHIVE.matchDetail(i).html;
          const note = wrap.querySelector('.early-score-note');
          const section = note.closest('section');
          if (section.querySelector('tr th:last-child').textContent !== 'Score' || section.querySelector('.ok,.bad,.restate')) throw Error('Unexpected check on '+i);
          if (/under review|Result disputed/.test(note.textContent)) totals.open++; else totals.known++;
          totals.cases++;
        }
        return totals;
      });
      assert.deepEqual(check,{cases:70,known:10,open:60});
      if(width===1440) {
        for (const year of [1882,2024]) {
          const n = await p.evaluate(y=>window.__ARCHIVE.setFilters({yearFrom:y,yearTo:y}).count,year);
          const pending = p.waitForEvent('download');
          await p.locator('#export').click();
          const csv = fs.readFileSync(await (await pending).path(),'utf8');
          assert.equal(csv.includes('Early scores,'),year===1882);
          assert.equal(csv.split(/\r?\n/).filter(x=>x.startsWith(year+'-')).length,n);
          assert.equal(csv.includes('Unconfirmed conversion,'),year===1882);
          if(year===1882) assert.match(csv,/Unconfirmed conversion,.*WAL-NOEN-1882-01-14-001.*North of England won by one goal to a try.*conversion is unconfirmed/);
        }
      }
      for (const [id,message] of cases) {
        await p.goto(process.env.SITE_URL+'index.html?era='+id+'#match='+id);
        const note = p.locator((width>700?'.drawer':'.mobile-match')+' .early-score-note').first();
        await note.waitFor({state:'visible',timeout:12000});
        assert.match(await note.innerText(),message);
        assert(await note.evaluate(n=>{
          const scores = n.parentElement.querySelector('.dscroll');
          return scores.scrollWidth<=scores.clientWidth+1 &&
            n.scrollWidth<=n.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth+1;
        }));
      }
      assert.deepEqual(errors,[]);
      console.log('PASS',width,'early archive',check);
      await p.close();
    }
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
