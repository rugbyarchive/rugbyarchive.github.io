const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
for(const width of [320,390,1440])for(const theme of ['terminal','light']){
 const p=await b.newPage({viewport:{width,height:900}});await p.goto(process.env.SITE_URL+'index.html#team=France');await p.waitForFunction(()=>window.__ARCHIVE);await p.locator('#themeswitch [data-theme="'+theme+'"]').click();if(width<701)await p.locator('#filtertoggle').click();
 const groups=p.locator('[data-filter-group]');assert.equal(await groups.count(),5);assert.equal(await p.locator('[data-filter-group="who"] .filter-group-count').innerText(),'(1 active)');
 assert.equal(await p.locator('[data-filter-group][open]').count(),1);
 await p.locator('#expand-filter-groups').click();
 const url=p.url(),before=await groups.evaluateAll(gs=>gs.reduce((n,g)=>n+g.getBoundingClientRect().height,0));
 await p.locator('#collapse-filter-groups').click();assert.equal(await p.locator('[data-filter-group][open]').count(),0);assert.equal(p.url(),url);assert(await p.locator('#collapse-filter-groups').evaluate(e=>e===document.activeElement));
 const after=await groups.evaluateAll(gs=>gs.reduce((n,g)=>n+g.getBoundingClientRect().height,0));assert(after<before/2,'Collapsed controls should materially shorten panel');
 const summary=p.locator('[data-filter-group="result"] > summary');await summary.focus();await p.keyboard.press('Enter');assert(await p.locator('#f-neutral').isVisible());await p.locator('#f-neutral').selectOption('1');await p.waitForFunction(()=>document.querySelector('[data-filter-group="result"] .filter-group-count').textContent==='(1 active)');
 const selected=p.url();await summary.focus();await p.keyboard.press('Space');assert.equal(await p.locator('[data-filter-group="result"]').evaluate(e=>e.open),false);assert.equal(p.url(),selected);assert((await summary.innerText()).includes('1 active'));
 await p.locator('#expand-filter-groups').click();assert.equal(await p.locator('[data-filter-group][open]').count(),5);assert.equal(await p.locator('#f-neutral').inputValue(),'1');assert.equal(p.url(),selected);
 await p.reload();await p.waitForFunction(()=>window.__ARCHIVE);if(width<701)await p.locator('#filtertoggle').click();assert.equal(await p.locator('#f-neutral').inputValue(),'1');assert((await p.locator('[data-filter-group="result"] > summary').innerText()).includes('1 active'));
 assert.equal(await p.locator('[data-filter-group][open]').count(),5);
 await p.locator('#reset').click();await p.waitForFunction(()=>Array.from(document.querySelectorAll('.filter-group-count')).every(e=>!e.textContent));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.close();
}console.log('PASS filter groups: native keyboard disclosures, bulk controls, active counts, selection/link preservation and reset at320/390/1440 in both themes');}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
