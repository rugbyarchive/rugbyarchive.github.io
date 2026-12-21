const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.SITE_URL;
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true});
try{

 for(const w of [1280,390])for(const close of [false,true]){
  const p=await b.newPage({viewport:{width:w,height:850},isMobile:w<700,hasTouch:w<700});
  p.setDefaultTimeout(24000);
  const errors=[]; p.on('pageerror',e=>errors.push(e.message));
  let go,start;
  const ready=new Promise(resolve=>start=resolve),pause=new Promise(resolve=>go=resolve);
  await p.route(/cloudflareinsights|formspree/,r=>r.abort());
  await p.route(/legacy-match-links\.js/,async r=>{start(true);await pause;await r.continue()});
  try{
   await p.goto(base+'index.html#match=AUS-RSA-2021-09-12-001',{waitUntil:'domcontentloaded'});
   if(!await Promise.race([ready,p.waitForTimeout(20000).then(()=>false)]))throw new Error('no lookup');
   const btn=p.locator('#exp-KAZ-IND-2026-12-12-001');
   await btn.press('Enter');
   const panel=p.locator('.drawer:visible .copylink');
   await panel.first().waitFor();
   if(close){
    if(w<700)await p.keyboard.press('Escape');else await btn.press('Enter');
    await panel.first().waitFor({state:'hidden'});
   }else await panel.first().focus();
   const observe=()=>p.evaluate(()=>({hash:location.hash,active:document.activeElement.id||document.activeElement.className,shown:Array.from(document.querySelectorAll('.drawer .copylink')).filter(k=>k.getClientRects().length).map(x=>x.dataset.link),notice:document.querySelector('#chipset .fchip.warn')?.textContent}));
   const before=await observe();
   go();
   const notice=p.locator('#chipset [role="status"][data-pending-match="AUS-RSA-2021-09-11-001"]');
   await notice.waitFor({state:'visible'});
   const after=await observe();
   assert.equal(after.hash,before.hash);
   assert.deepEqual(after.shown,before.shown);
   assert.equal(after.active,before.active);
   if(!close && w<700)await p.keyboard.press('Escape');
   await notice.getByRole('button',{name:'Show linked match'}).press('Enter');
   await p.locator('.drawer:visible .copylink[data-link$="AUS-RSA-2021-09-11-001"]').first().waitFor();
   assert.equal(await notice.count(),0);
   assert.deepEqual(errors,[]);
   console.log('PASS manual match',w,close?'closed':'open');
  }finally{go();await p.close()}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
