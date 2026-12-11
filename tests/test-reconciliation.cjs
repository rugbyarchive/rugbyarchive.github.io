const {chromium}=require('playwright'),assert=require('node:assert/strict');
const added='NZL-PIS-2004-07-10-001',old='ARG-NZL-2021-09-11-001',alias='ARG-NZL-2021-09-12-001';
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 for(const width of [390,1440])for(const theme of ['terminal','light']){
  const p=await browser.newPage({viewport:{width,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
  await p.goto(process.env.SITE_URL+'index.html#match='+added);const drawer=p.locator('.drawer:visible').first();await drawer.getByText('Match ID: '+added+'.',{exact:true}).waitFor();
  assert.match(await drawer.innerText(),/Pacific Islanders/);assert.match(await drawer.innerText(),/22,000/);assert.match(await drawer.innerText(),/numeric attendance stays blank/);
  const row=await p.evaluate(id=>{const d=RUGBY_DATA,f=Object.fromEntries(d.fields.map((x,i)=>[x,i]));const i=d.rows.findIndex(r=>r[f.match_id]===id),r=d.rows[i];return {date:r[f.date],h:r[f.home_score],a:r[f.away_score],test:r[f.full_intl],rated:r[f.eligible],attendance:r[f.attendance],ledger:d.breakdowns[i]};},added);
  assert.deepEqual(row,{date:'2004-07-10',h:41,a:26,test:1,rated:0,attendance:null,ledger:[6,4,1,0,0,0,4,3,0,0,0,0]});
  for(const id of [old,alias]){
   await p.goto(process.env.SITE_URL+'index.html#match='+id);const d=p.locator('.drawer:visible').first();await d.getByText('Match ID: '+old+'.',{exact:true}).waitFor();assert.match(await d.innerText(),/Date corrected from 11 to 12 September 2021/);assert.match(await d.innerText(),/17:05/);assert.match(await d.innerText(),/shared-session gate/);
   assert.equal(await d.locator('.copylink').getAttribute('data-link'),'/index.html#match='+old);
   const records=await p.evaluate(({old,alias})=>{const d=RUGBY_DATA,f=Object.fromEntries(d.fields.map((x,i)=>[x,i]));return d.rows.filter(r=>[old,alias].includes(r[f.match_id])).map(r=>[r[f.date],r[f.home_score],r[f.away_score],r[f.attendance]]);},{old,alias});assert.deepEqual(records,[['2021-09-12',0,39,null]]);
  }
  await p.goto(process.env.SITE_URL+'report.html?match='+alias);await p.locator('#report-form:visible').waitFor();assert.equal(await p.locator('#report-id').inputValue(),old);assert.match(await p.locator('#report-fixture').inputValue(),/^2021-09-12 .*Argentina 0.39 New Zealand$/);
  await p.goto(process.env.SITE_URL+'about.html#test-count-reconciliation');const panel=p.locator('#test-count-reconciliation');await panel.waitFor();await panel.scrollIntoViewIfNeeded();assert.match(await panel.innerText(),/28 October 2023/);const vals=await panel.locator('tbody td').allTextContents();assert.deepEqual(vals,['637','634','3']);await panel.locator('summary').click();assert.equal(await panel.locator('li').count(),3);assert.match(await panel.innerText(),/6 July 1929/);await panel.getByRole('region').focus();assert(await panel.getByRole('region').evaluate(e=>e===document.activeElement));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
  if(process.env.AUDIT_SCREENSHOTS)await p.screenshot({path:process.env.AUDIT_SCREENSHOTS+'/reconciliation-'+width+'-'+theme+'.png'});
  await p.close();
 }
 console.log('PASS NZ Test reconciliation:637/634 and three dated missing fixtures; new41-26 Test excluded from country ratings;2021 date/ledger/kickoff and stable links; attendance limitations;390/1440 both themes; no report submissions.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
