const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const cases = [
  ['AUS-NZL-1929-07-06-001', 'Result and ground', 'Sydney Cricket Ground', '9–8', 'df7d2055-0de1-42b4-85b2-1bbf329d04ba'],
  ['SCO-FRA-1984-03-17-001', 'Ground', 'Murrayfield', '21–12', '766e3aad-06b7-473e-8ba5-2343b0e9e551'],
  ['SCO-IRE-1997-03-01-001', 'Ground', 'Murrayfield', '38–10', 'fc387e5a-b3f8-434f-8fa6-cbfe67ff50cd'],
  ['ENG-FRA-1991-10-19-001', 'Home side', 'France first', '19–10', '73bea859-6d86-442e-b0fa-742505b43b5c'],
  ['ENG-SCO-1991-10-26-001', 'Home side', 'Scotland first', '9–6', '7db10f64-83d6-4934-9abc-0a24717900f7'],
  ["MAS-RSA-1981-09-19-001", "Possible duplicate", "Racine", "46–12", "dd55db3d-223a-4759-9764-0a7dab232491", "MIDWE-RSA-1981-09-19-001", "https://www.washingtonpost.com/archive/politics/1981/09/20/springboks-elude-foes-play-1st-match-in-us/ffa1b7e4-367b-45ca-8840-907c670d84d3/"],
  ["MIDWE-RSA-1981-09-19-001", "Possible duplicate", "Racine", "46–12", "dd55db3d-223a-4759-9764-0a7dab232491", "MAS-RSA-1981-09-19-001", "https://www.washingtonpost.com/archive/politics/1981/09/20/springboks-elude-foes-play-1st-match-in-us/ffa1b7e4-367b-45ca-8840-907c670d84d3/"],
  ["EAS-RSA-1981-09-22-001", "Possible duplicate", "Albany", "41–0", "9d84d943-35e9-436f-814d-0c6f73b57405", "EASTER-RSA-1981-09-22-001", "https://www.washingtonpost.com/archive/politics/1981/09/23/springboks-beat-us-all-star-team-as-anti-apartheid-protesters-march/a306ad3e-2de2-4d86-8c36-d65d366f888d/"],
  ["EASTER-RSA-1981-09-22-001", "Possible duplicate", "Albany", "41–0", "9d84d943-35e9-436f-814d-0c6f73b57405", "EAS-RSA-1981-09-22-001", "https://www.washingtonpost.com/archive/politics/1981/09/23/springboks-beat-us-all-star-team-as-anti-apartheid-protesters-march/a306ad3e-2de2-4d86-8c36-d65d366f888d/"],
];
(async () => {
  const base = process.env.SITE_URL;
  const browser = await chromium.launch({channel:'msedge',headless:true});
  const errors=[];
  try {
    for (const width of [1440,390,320]) {
      const page = await browser.newPage({viewport:{width,height:890},isMobile:width<700,hasTouch:width<700});
      page.on('pageerror',e=>errors.push(e.message));
      await page.route(/cloudflareinsights|formspree/,r=>r.abort());
      for (const [id,kind,venue,score,key,peer,report] of cases) {
        await page.goto(base+'index.html#match='+id);
        const root = page.locator(width<700?'dialog.mobile-match[open]':'.drawer').first();
        const review = root.locator('.match-review');
        await review.waitFor({state:'visible',timeout:14000});
        assert.equal(await review.locator('h4').textContent(),kind+' under review');
        const note=await review.innerText();
        assert(note.includes(venue)&&note.includes(score),id+' '+note);
        assert(await review.evaluate(n=>n.parentElement.firstElementChild===n));
        assert.deepEqual(await review.locator('a').evaluateAll(links=>links.map(x=>x.href)),[
          ...(peer ? [base+'index.html#match='+peer] : []),
          'https://www.world.rugby/beta/en/match/'+key,
          'https://api.wr-rims-prod.pulselive.com/rugby/v3/match/'+key,
          ...(report ? [report] : [])
        ]);
        assert(await review.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1));
        const appearance=await review.locator('a').first().evaluate(a=>{
          const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((total,n,i)=>{
            const c=Number(n)/255;
            return total+[0.2126,0.7152,0.0722][i]*(c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);
          },0);
          let p=a;
          while(p&&getComputedStyle(p).backgroundColor.endsWith(', 0)'))p=p.parentElement;
          const [lo,hi]=[luminance(getComputedStyle(a).color),luminance(getComputedStyle(p).backgroundColor)].sort((x,y)=>x-y);
          return {contrast:(hi+0.05)/(lo+0.05),height:a.getBoundingClientRect().height};
        });
        assert(appearance.contrast>=4.5 && appearance.height>=(width<700?44:24),JSON.stringify(appearance));
        if(peer){
          assert(note.includes('Neither affects the rankings.'));
          assert(note.includes('Compare with '));
        }
        if(width>700){
          const trigger=page.locator('#exp-'+id);
          assert((await trigger.getAttribute('aria-label')).includes(kind+' under review'));
          const date=trigger.locator('xpath=ancestor::*[@role="row"][1]').locator('.c-date');
          assert.equal(await date.locator('.review-flag').innerText(),'!');
          assert(await date.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        }
      }
      await page.goto(base+'index.html#match=CRI-PER-2024-07-28-001');
      await page.locator((width<700?'dialog.mobile-match[open]':'.drawer')+' .match-evidence').first().waitFor();
      assert.equal(await page.locator('.match-review').count(),0);
      console.log('PASS',width,'nine reviews and unaffected control');
      await page.close();
    }
    const p=await browser.newPage({viewport:{width:1440,height:900}});
    await p.route(/cloudflareinsights|formspree/,r=>r.abort());
    await p.goto(base+'index.html');
    await p.waitForFunction(()=>!!window.__ARCHIVE);
    for (const filter of [{},{team:'South Africa',yearFrom:1981,yearTo:1981},{team:'England',yearFrom:1991,yearTo:1991},{team:'Costa Rica',yearFrom:2024,yearTo:2024}]) {
      if(filter.team)await p.evaluate(f=>window.__ARCHIVE.setFilters(f),filter);
      const ready=p.waitForEvent('download');
      await p.locator('#export').click();
      const csv=fs.readFileSync(await (await ready).path(),'utf8');
      const lines=csv.split(/\r?\n/);
      const row=lines.find(x=>x.includes('Records under review'))||'';
      const table=lines.slice(lines.findIndex(x=>x.includes('Match ID')&&x.includes('Home Score'))+1);
      for(const [mid]of cases)assert.equal(row.includes(mid),table.some(v=>v.includes(mid)),mid);
      assert.equal(cases.filter(([mid])=>row.includes(mid)).length,filter.team==='South Africa'?4:filter.team==='England'?2:filter.team?0:9);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS export notices match the selected records');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

