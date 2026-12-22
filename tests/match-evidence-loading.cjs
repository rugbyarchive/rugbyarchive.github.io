const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const sandbox={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../data/match-evidence.js'),'utf8'),sandbox);const entries=sandbox.window.RUGBY_MATCH_EVIDENCE;vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../data/archive-data.js'),'utf8'),sandbox);
const core=sandbox.window.RUGBY_DATA;
const id=Object.keys(entries).find(k=>core.scheduled_kickoffs[k]?.[1] &&
  core.crowd_labels[k]?.[1] && entries[k].sources?.length);
assert(id);
(async()=>{
  const b=await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const width of [390,1440]) {
      const p=await b.newPage({viewport:{width,height:900}});
      let requests=0, resume, started;
      const wait=new Promise(r=>resume=r), loading=new Promise(r=>started=r);
      await p.route('**/data/match-evidence.js*',async r=>{
        requests++;
        if(requests<=2) return r.abort();
        started(); await wait; await r.continue();
      });
      await p.goto(process.env.SITE_URL+'index.html');
      await p.waitForFunction(()=>window.__ARCHIVE);
      assert.equal(requests,0);
      await p.evaluate(id=>location.hash='match='+id,id);
      const retry=p.locator('[data-evidence-retry]:visible').first();
      await retry.waitFor();
      assert.equal(requests,1);
      async function checkContext(){
        const fields=await p.locator('.drawer:visible').first().locator('dt').evaluateAll(items=>
          Object.fromEntries(items.map(el=>[el.textContent.trim(),el.nextElementSibling.textContent.trim()])));
        assert.equal(fields['Scheduled kick-off'],entries[id].kickoff_local+' (local) · '+entries[id].kickoff_qualifier);
        assert.equal(fields.Attendance,entries[id].attendance_text);
      }
      await checkContext();
      assert.equal(await p.locator('#release-error').count(),0);
      await retry.press('Enter');
      await p.waitForFunction(()=>document.querySelector('[data-evidence-retry]') && !document.querySelector('#release-error'));
      await retry.waitFor();
      assert.equal(requests,2);
      await checkContext();
      assert.equal(await p.evaluate(()=>document.activeElement===document.body),false);
      await retry.press('Enter');
      await Promise.race([loading,p.waitForTimeout(4000)]);
      assert.equal(requests,3);
      const copy=p.locator('.drawer:visible .copylink').first();
      await copy.scrollIntoViewIfNeeded(); await copy.focus(); resume();
      await p.waitForFunction(()=>!!window.RUGBY_MATCH_EVIDENCE);
      await p.locator('.match-evidence:visible a').first().waitFor();
      assert((await p.locator('.drawer:visible').first().innerText()).includes(entries[id].kickoff_local));
      await checkContext();
      assert(await copy.evaluate(el=>el===document.activeElement));
      await p.waitForFunction(()=> {
        const el=document.activeElement, r=el.getBoundingClientRect();
        return el.matches('.copylink') && r.top>=-1 && r.bottom<=innerHeight+1;
      });
      assert.equal(await p.locator('#release-error').count(),0);
      const second=Object.keys(entries).find(k=>k!==id);
      await p.evaluate(id=>location.hash='match='+id,second);
      await p.waitForTimeout(100);
      assert.equal(requests,3);
      await p.close();
    }
    console.log('PASS match evidence loading: lazy fetch, two failures, inline retry, stable copy focus, sourced kickoff, links and reuse on phone and desktop');
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
