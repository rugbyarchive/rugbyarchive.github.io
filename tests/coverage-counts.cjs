const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const start = process.env.SITE_URL;
(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const width of [1440,390,320]) {
      const page = await browser.newPage({viewport:{width,height:900}});
      await page.route(/cloudflareinsights|formspree/,r=>r.abort());
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(start+'index.html');
      await page.waitForFunction(()=>window.__ARCHIVE);
      const check = async (mode) => {
        const result = await page.evaluate(mode => {
          const api=window.__ARCHIVE,d=window.RUGBY_DATA;
          const col=name=>d.fields.indexOf(name);
          const f=col('date'),a=col('attendance');
          let rows=d.rows;
          if(mode==='team'){
            api.setFilters({team:'France'});
            const code=d.lookups.teams.indexOf('France');
            rows=rows.filter(r=>r[col('home')]===code || r[col('away')]===code);
          }
          if(mode==='season'){
            api.reset();api.setFilters({yearFrom:2024,yearTo:2024});
            rows=rows.filter(r=>r[f].slice(0,4)==='2024');
          }
          if(mode==='zero'){
            api.reset();
            const day=rows.find(r=>r[a]===0)[f];
            api.setFilters({dateFrom:day,dateTo:day});
            rows=rows.filter(r=>r[f]===day);
          }
          if(mode==='empty'){
            api.setFilters({marginMin:9999});rows=[];
          }
          if(mode==='reset')api.reset();
          const keys=['stadium','competition','attendance'];
          const fmt=n=>n.toLocaleString('en-GB');
          const expected=keys.map(k=>{
            const count=rows.filter(r=>Number.isInteger(r[col(k)])).length;
            return rows.length ? fmt(count)+' of '+fmt(rows.length)+' match':'No matches in this selection.';
          });
          return {
            expected,actual:keys.map(k=>document.getElementById(k+'-availability').textContent),
            recordedZero:rows.some(r=>r[a]===0),
            count:rows.length,shown:document.getElementById('rowcount').textContent
          };
        },mode);
        if(mode==='zero')assert(result.recordedZero);
        assert.equal(Number(result.shown.replaceAll(',','')),result.count,mode);
        result.actual.forEach((s,i)=>assert(s.includes(result.expected[i]),JSON.stringify({mode,result})));
        return result;
      };
      const first=await check('all');
      for(const mode of ['team','season','zero','empty'])await check(mode);
      assert.deepEqual(await check('reset'),first);
      if(width<701)await page.locator('#filtertoggle').click();
      await page.locator('#expand-filter-groups').click();
      for(const id of ['stadium','competition'])assert(await page.locator('#'+id+'-availability').isVisible());
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.goto(start+'about.html#data-checks');
      await page.waitForFunction(()=>window.RUGBY_PAGE_META);
      assert(await page.evaluate(()=>{
        const meta=window.RUGBY_PAGE_META.meta;
        const keys=['match_review_flags','matches_with_flags','other_review_flags','to_check','rows_left_out'];
        return meta.match_review_flags+meta.other_review_flags===meta.to_check &&
          meta.matches_with_flags<=meta.match_review_flags &&
          meta.matches_with_flags<=meta.matches &&
          keys.every(k=>Number(document.querySelector('[data-stat="'+k+'"]').textContent.replaceAll(',',''))===meta[k]);
      }));
      assert.deepEqual(errors,[]);
      console.log('PASS',width,first.actual.join(' '),'Team, year, zero, no results, reset and release checks.');
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

