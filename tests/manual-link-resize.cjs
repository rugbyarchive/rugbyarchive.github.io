const {chromium}=require('playwright'),assert=require('node:assert/strict');

(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true});
try{
 const base=process.env.SITE_URL;
 for(const w of [1280,701,844])for(const close of [false,true]){
  const p=await b.newPage({viewport:{width:w,height:850},isMobile:w===844,hasTouch:w===844});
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
   go();await p.waitForFunction(()=>!!window.RUGBY_MATCH_ID_ALIASES);await p.locator('#chipset [data-pending-match]').waitFor();
   const after=await observe();
   assert.equal(before.active,after.active);
   assert.deepEqual(before.shown,after.shown);
   for(const width of [w===701?700:390,w]){
    await p.setViewportSize({width,height:width===w?850:780});
    await p.waitForFunction(({close,width})=>{
      const a=document.activeElement, r=a.getBoundingClientRect();
      if(!!document.querySelector('dialog.mobile-match[open]')!==(!close && width<=700))return false;
      if(close ? a.id!=='exp-KAZ-IND-2026-12-12-001' : !a.dataset.link?.endsWith('KAZ-IND-2026-12-12-001'))return false;
      return innerWidth===width && r.width>0 && r.top>=-1 && r.bottom<=innerHeight+1 && a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    },{close,width},{timeout:5000});
    const check=await observe();
    assert.deepEqual(check.shown,before.shown);
    assert.equal(check.hash,before.hash);
    assert(check.notice.includes('Show linked match'));
   }
   assert.deepEqual(errors,[]);
   console.log('PASS pending match resize',w,close?'closed':'open');
  }finally{go();await p.close()}
 }
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
