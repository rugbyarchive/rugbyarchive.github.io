// Denial must leave a usable URL in the match, including on touch screens.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.SITE_URL,id='NZL-IRE-2026-07-18-001';
const target=new URL('index.html#match='+id,base).href;
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true}),proof=[];
 try {
  for (const width of [390,1440,320]) for (const theme of ['terminal','light']) {
   const phone=width<700;
   const page=await browser.newPage({viewport:{width,height:820},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12500);
   await page.route(/cloudflareinsights|formspree/,r=>r.abort());
   await page.addInitScript(t=>{
    if(location.protocol==='about:')return;
    localStorage.setItem('rugby-theme',t);
    window.copyMode='denied';
    const api={writeText:async url=>{
     if(window.copyMode==='denied')throw new Error('Permission denied');
     if(window.copyMode==='slow')return new Promise((_,reject)=>{window.failCopy=()=>reject(new Error('Denied'));});
     window.written=url;
    }};
    Object.defineProperty(navigator,'clipboard',{get:()=>window.copyMode==='missing'?undefined:api});
    document.execCommand=()=>false;
   },theme);
   await page.goto(new URL('index.html#team=New%20Zealand&match='+id,base).href);
   const group=page.locator('.drawer:visible .match-copy').first(), button=group.locator('button');
   const status=group.getByRole('status'),field=group.getByRole('textbox',{name:'Link to this match'});
   await button.waitFor();
   const run=async mode=>{
    await page.evaluate(m=>{window.copyMode=m;},mode);
    if(phone)await button.tap();else await button.press('Enter');
   };
   const check=async()=>{
    await field.waitFor();
    const answer=await field.evaluate(e=>({active:e===document.activeElement,selected:e.value.slice(e.selectionStart,e.selectionEnd),readonly:e.readOnly,fit:document.documentElement.scrollWidth<=innerWidth+1&&e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1}));
    assert.deepEqual(answer,{active:true,selected:target,readonly:true,fit:true});
    assert.equal(await status.innerText(),'Automatic copy unavailable. Copy the link below.');
    assert.equal(await button.innerText(),'Copy a link to this match');
   };
   await run('denied');await check();
   if(process.env.MATCH_COPY_PROOF)await page.screenshot({path:process.env.MATCH_COPY_PROOF.replace('.json','-'+width+'-'+theme+'.png')});
   await run('success');await page.waitForFunction(()=>window.written);
   assert.equal(await page.evaluate(()=>window.written),target);
   assert.equal(await status.innerText(),'Link copied.');
   assert(!await field.isVisible());
   await run('missing');await check();
   await run('slow');
   const report=page.locator('.drawer:visible .report-link').first();
   await report.focus();
   await page.evaluate(()=>window.failCopy());
   await page.waitForFunction(()=>document.activeElement?.matches('.report-link'));
   assert.equal(await field.inputValue(),target);
   assert.deepEqual(errors,[]);
   proof.push({width,theme,id,denied:true,missing:true,success:true,delayed:true,errors});
   console.log('PASS match copy',width,theme);
   await page.close();
  }
  if(process.env.MATCH_COPY_PROOF)fs.writeFileSync(process.env.MATCH_COPY_PROOF,JSON.stringify(proof,null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
