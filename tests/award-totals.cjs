const {chromium} = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const {fork} = require('node:child_process');

(async () => {
  let server, browser;
  const proof = [];
  try {
    let base = process.env.SITE_URL;
    if (!base) {
      server = fork(path.join(__dirname,'server.cjs'));
      base = await new Promise(resolve=>server.once('message',resolve));
    }
    browser = await chromium.launch({channel:'msedge',headless:true});
    for (const width of [320,390,1440]) for (const theme of ['light','terminal']) {
      const phone = width<701;
      const page = await browser.newPage({viewport:{width,height:940},isMobile:phone,hasTouch:phone});
      page.setDefaultTimeout(20000);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route(/cloudflareinsights|formspree/,r=>r.abort());
      await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
      await page.goto(new URL('head-to-head.html#a=Luxembourg',base).href);
      await page.waitForFunction(()=>!!window.__H2H);
      async function savePicture(name,selector){
        if (!process.env.AWARD_TOTALS_PROOF) return;
        const file = process.env.AWARD_TOTALS_PROOF;
        await page.locator(selector).scrollIntoViewIfNeeded();
        await page.screenshot({path:path.join(path.dirname(file),path.basename(file,'.json')+'-'+width+'-'+theme+'-'+name+'.png')});
      }
      async function download(){
        const button=page.locator('#export');
        await button.evaluate(e=>{for(let t=e.parentElement;t;t=t.parentElement)if(t.tagName==='DETAILS')t.open=true;});
        const [dl]=await Promise.all([page.waitForEvent('download'),button.click()]);
        return fs.readFileSync(await dl.path(),'utf8').split(/\r?\n/);
      }
      const all=await page.evaluate(()=>__H2H.opponents());
      const totals=await page.locator('#comparison-awards').innerText();
      assert.match(totals,/results awarded without play/);
      assert((await page.locator('#opphead').innerText()).toLowerCase().includes('total'));
      await page.evaluate(()=>__H2H.set({find:'Latvia'}));
      const opponent=page.locator(phone?'#oppbody .mobile-opponent':'#oppbody .trow').first();
      assert((await opponent.textContent()).includes('awarded without play'));
      await savePicture('opponents','#opphead');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.evaluate(()=>__H2H.set({find:'Belgium'}));
      assert(await page.locator('#comparison-awards').isHidden());
      const csv=await download();
      assert(csv.some(t=>t.startsWith('Opponent,Results recorded,Won,')));
      assert(csv.some(t=>t.includes('LUX-LVA-2026-04-18-001')));
      assert.equal(csv.filter(t=>t.startsWith('Awarded without play,')).length,parseInt(totals.match(/\d+/)[0]));
      assert.deepEqual(await page.evaluate(()=>__H2H.opponents()),all);
      const date='2026-04-18';
      await page.evaluate(d=>__H2H.set({a:'Luxembourg',b:'Latvia',find:'',mode:'compare',testsOnly:true,aFrom:d,aTo:d,bFrom:d,bTo:d}),date);
      const expected=['Results recorded,1,1','Matches played,0,0','Awards included,1,1','Wins,1,0','Losses,0,1'];
      const status=await page.locator('#era-status').textContent();
      assert.equal(status.split('1 awarded without play.').length,3);
      assert((await page.locator('#comparison-awards').innerText()).includes('1 result awarded'));
      const start=await page.locator('#era-comparison table').innerText();
      assert(start.includes('Results recorded')&&start.includes('Awards included'));
      await savePicture('compare','#era-comparison table thead tr:first-child');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      const era=await download();
      for(const line of expected) assert(era.includes(line),line);
      assert.equal(era.filter(t=>t.startsWith('Awarded without play,')).length,1);
      assert(era.some(t=>t.startsWith('Biggest win,')&&t.includes('Awarded')));
      const combinations=await page.evaluate(()=>{
        const d=RUGBY_DATA,idx=k=>d.fields.indexOf(k),list=[];
        for(const r of d.rows) {
          const t=d.lookups.match_type[r[idx('match_type')]]||'';
          if(!/Awarded\/(Forfeit|Walkover)/.test(t))continue;
          const day=r[idx('date')];
          const a=d.lookups.teams[r[idx('home')]],b=d.lookups.teams[r[idx('away')]];
          __H2H.set({a,b,mode:'compare',aFrom:day,aTo:day,bFrom:day,bTo:day,testsOnly:false});
          const rows=Array.from(document.querySelectorAll('#era-comparison tr'),r=>Array.from(r.cells,c=>c.innerText.trim()));
          list.push({id:r[idx('match_id')],rows:rows.slice(1,4)});
        }
        return list;
      });
      for(const pair of combinations){
        const [total,played,awards]=pair.rows;
        assert.equal(awards[0],'Awards included');
        for(const j of [1,2]){
          assert(+awards[j]>=1,pair.id);
          assert.equal(+total[j],+played[j]+ +awards[j],pair.id);
        }
      }
      await page.evaluate(()=>__H2H.set({a:'Hong Kong',b:'Japan',mode:'compare',aFrom:'2015-05-23',aTo:'2015-05-23',bFrom:'2015-05-23',bTo:'2015-05-23',testsOnly:false}));
      const ordinary=await download();
      assert(ordinary.includes('Matches played,1,1')&&!ordinary.some(t=>t.startsWith('Awards included,')));
      assert(await page.locator('#comparison-awards').isHidden());
      assert.deepEqual(errors,[]);
      proof.push({width,theme,totals,status,pairs:combinations.length,errors});
      console.log('PASS',width,theme,combinations.length,'awards');
      await page.close();
    }
    if (process.env.AWARD_TOTALS_PROOF) fs.writeFileSync(process.env.AWARD_TOTALS_PROOF,JSON.stringify(proof,null,2));
  } finally {
    if (browser) await browser.close();
    if (server) server.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
