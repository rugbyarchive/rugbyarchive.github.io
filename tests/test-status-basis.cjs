const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try {
  for(const width of [390,1440]) for(const theme of ['terminal','light']) {
   const p=await b.newPage({viewport:{width,height:900}});
   await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
   await p.goto(process.env.SITE_URL+'index.html');
   await p.waitForFunction(()=>window.__ARCHIVE);
   if(width>700) {
    await p.locator('#tablebody .st-test').first().waitFor();
    const titles=await p.locator('#tablebody .st-test,#tablebody .st-nontest').evaluateAll(es=>es.map(e=>e.title));
    assert(titles.length && titles.every(t=>t.includes('Classification basis: an explicit Test-status entry')));
   }
   const samples=await p.evaluate(()=>{
    const f=Object.fromEntries(RUGBY_DATA.fields.map((v,i)=>[v,i]));
    return [1,0].map(v=>RUGBY_DATA.rows.find(r=>r[f.full_intl]===v)[f.match_id]);
   });
   for(const mid of samples) {
    await p.evaluate(mid=>{location.hash='match='+mid},mid);
    const details=width<700?p.locator('dialog.mobile-match[open]'):p.locator('#tablebody .drawer');
    await details.getByText(/Classification basis: an explicit Test-status entry/).waitFor();
    assert.match(await details.innerText(),/does not claim fresh confirmation against a union record/);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(width<700) await p.locator('.mobile-match-head button').click();
   }
   const cases=await p.evaluate(()=>{
    const f=Object.fromEntries(RUGBY_DATA.fields.map((v,i)=>[v,i]));
    const mid=RUGBY_DATA.rows[0][f.match_id],out={};
    const before=JSON.stringify(RUGBY_DATA.rows);
    for(const origin of ['recorded','derived','unestablished']){
     RUGBY_DATA.test_status_basis.exceptions[mid]=origin;
     out[origin]=__ARCHIVE.matchDetail(0).html;
    }
    delete RUGBY_DATA.test_status_basis.exceptions[mid];
    out.unchanged=JSON.stringify(RUGBY_DATA.rows)===before;
    return out;
   });
   assert.match(cases.derived,/inferred from the sides/);
   assert.match(cases.derived,/no explicit Test-status entry is recorded/);
   assert.match(cases.unestablished,/role is unclassified/);
   assert(cases.unchanged);
   await p.close();
  }
  console.log('PASS Test-status basis: recorded Test/non-Test details, confirmation caveat, synthetic derived/unknown cases without flag changes;390/1440 both themes');
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
