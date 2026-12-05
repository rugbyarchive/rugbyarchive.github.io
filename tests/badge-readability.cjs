const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [390,1440])for(const theme of ['terminal','light']){
   const page=await browser.newPage({viewport:{width,height:900}});
   await page.goto(process.env.SITE_URL+'index.html#team=France');
   await page.waitForFunction(()=>window.__ARCHIVE);
   await page.locator(`#themeswitch [data-theme="${theme}"]`).click({force:true});
   const samples=await page.locator('.st,.tag,.res,.formstrip i,.fchip,.chipbar-label').evaluateAll(els=>els.filter(e=>e.getBoundingClientRect().width&&e.textContent.trim()).map(e=>({text:e.textContent.trim(),class:e.className,size:parseFloat(getComputedStyle(e).fontSize),font:getComputedStyle(e).fontFamily})));
   assert(samples.length>0);console.log(JSON.stringify({width,theme,samples:samples.slice(0,12)}));
   for(const s of samples){assert(s.size>=12,JSON.stringify(s));assert(!/pixelify/i.test(s.font),JSON.stringify(s))}
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow');
   if(width===1440){
    await page.locator('.trow .c-status').first().waitFor();
    for(const dense of [false,true]){
     const status=await page.evaluate(dense=>{
      document.documentElement.classList.toggle('dense',dense);
      const cell=document.querySelector('.trow .c-status');
      // Exercise the longest actual status combination without changing application data.
      const prior=cell.innerHTML;
      cell.innerHTML='<span class="st st-nontest">Not a Test</span><span class="st st-norank">No rating change</span><span class="st st-neutral">Neutral</span>';
      const box=cell.getBoundingClientRect(),badges=[...cell.children].map(e=>{const b=e.getBoundingClientRect();return {text:e.textContent,size:parseFloat(getComputedStyle(e).fontSize),fits:b.left>=box.left&&b.right<=box.right&&b.top>=box.top&&b.bottom<=box.bottom}});
      cell.innerHTML=prior;return badges;
     },dense);
     for(const s of status){assert(s.size>=12,JSON.stringify(s));assert(s.fits,JSON.stringify({dense,...s}))}
    }
   }
   await page.close();
  }
  const rivalry=await browser.newPage({viewport:{width:1440,height:900}});
  await rivalry.goto(process.env.SITE_URL+'head-to-head.html#a=France&b=New%20Zealand');
  await rivalry.locator('.res').first().waitFor();
  const results=await rivalry.locator('.res,.tag').evaluateAll(els=>els.filter(e=>e.getBoundingClientRect().width).map(e=>({text:e.textContent,size:parseFloat(getComputedStyle(e).fontSize)})));
  assert(results.length>0);for(const s of results)assert(s.size>=12,JSON.stringify(s));await rivalry.close();
  console.log('PASS badge readability: status, result, form and active-filter labels at least12px in standard type, phone/desktop and both themes');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
