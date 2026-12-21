const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true});
const base=process.env.SITE_URL;
try{
 assert(base);
 for(const w of [1280,390,701,320]){
  const mobile=w<=700;
  const p=await b.newPage({viewport:{width:w,height:850},isMobile:mobile,hasTouch:mobile});
  p.setDefaultTimeout(18000);
  const errors=[]; p.on('pageerror',e=>errors.push(e.message));
  let go,start;
  const ready=new Promise(resolve=>start=resolve),pause=new Promise(resolve=>go=resolve);
  await p.route(/cloudflareinsights|formspree/,r=>r.abort());
  await p.route(/legacy-match-links\.js/,async r=>{start(true);await pause;await r.continue()});
  try{
   await p.goto(base+'index.html#match=AUS-RSA-2021-09-12-001',{waitUntil:'domcontentloaded'});
   if(!await Promise.race([ready,p.waitForTimeout(16000).then(()=>false)]))throw new Error('no lookup');
   const toggle=p.locator('#filtertoggle');
   if(await toggle.isVisible())await toggle.click();
   const picker=p.locator('#f-team');
   if(!await picker.isVisible())await p.locator('#filters .filter-group > summary').first().click();
   await picker.focus();
   const observe=()=>p.evaluate(()=>({hash:location.hash,active:document.activeElement.id||document.activeElement.className,open:document.body.classList.contains('filters-open'),dialogs:document.querySelectorAll('dialog[open]').length,details:[...document.querySelectorAll('.drawer .copylink')].filter(k=>k.getClientRects().length).map(x=>x.dataset.link),notice:document.querySelector('#chipset .fchip.warn')?.textContent,width:document.documentElement.clientWidth}));
   const before=await observe();
   go();await p.waitForFunction(()=>!!window.RUGBY_MATCH_ID_ALIASES);
   await p.locator('#chipset [data-pending-match] button').waitFor({state:'attached'});
   const after=await observe();
   assert.equal(before.active,'f-team');
   assert.deepEqual({...after,notice:undefined},before);
   assert.equal(after.dialogs,mobile?1:0);
   assert.equal(after.details.length,0);
   assert(after.notice.includes('Show linked match'));
   if(mobile)await p.keyboard.press('Escape');else if(await toggle.isVisible())await toggle.click();
   const show=p.locator('#chipset [data-pending-match] button');
   if(mobile)await show.tap();else await show.press('Enter');
   await p.locator(mobile?'dialog.mobile-match[open]':'#tablebody .drawer:visible').first().waitFor();
   assert.equal(await show.count(),0);
   assert.deepEqual(errors,[]);
   console.log('PASS lookup during filter focus',w);
  }finally{go();await p.close();}
 }
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});