const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:900}});let release;const gate=new Promise(r=>release=r);
  await p.route('**/assets/mobile.js*',async r=>{await gate;await r.continue()});
  await p.goto(process.env.SITE_URL+'about.html',{waitUntil:'commit'});
  await p.locator('.topbar').waitFor();await p.waitForTimeout(500);
  const before=await p.locator('.topbar').boundingBox();release();await p.waitForLoadState('domcontentloaded');await p.waitForTimeout(200);
  const after=await p.locator('.topbar').boundingBox();console.log(JSON.stringify({width,before:before.height,after:after.height}));
  assert(Math.abs(before.height-after.height)<=1,'Navigation moved after mobile script arrived');await p.close();
 }
 for(const js of [false,true])for(const width of [320,390,1440]){
  const p=await b.newPage({javaScriptEnabled:js,viewport:{width,height:900}});await p.goto(process.env.SITE_URL+'about.html');
  if(width<701){const menu=p.locator('.static-menu');assert(await menu.isVisible());assert.equal(await menu.getAttribute('open'),null);await menu.locator('summary').focus();await p.keyboard.press('Enter');
   const link=menu.locator('a[href="rankings.html"]');assert(await link.isVisible());assert.equal(await menu.locator('[aria-current=page]').count(),1);await link.focus();
   if(js){await p.setViewportSize({width:1440,height:900});await p.waitForFunction(()=>document.activeElement?.matches('.mainnav a[href="rankings.html"]'));await p.setViewportSize({width:width,height:900});await p.waitForFunction(()=>document.activeElement?.matches('.mobile-nav a[href="rankings.html"]'));}
  }else{assert(await p.locator('.mainnav').isVisible());assert(!(await p.locator('.static-menu').isVisible()));}
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.close();
 }
 const all=await b.newPage({javaScriptEnabled:false,viewport:{width:390,height:900}});
 for(const name of ['index.html','rankings.html','head-to-head.html','scoring.html','about.html','report.html','discover.html','team/fiji.html','team/japan.html','team/south-africa.html','rivalry/japan-fiji.html','rivalry/france-new-zealand.html','rivalry/australia-south-africa.html']){
  await all.goto(process.env.SITE_URL+name);assert.equal(await all.locator('.static-menu').count(),1,name);await all.locator('.static-menu summary').click();
  const links=selector=>all.locator(selector+' a').evaluateAll(es=>es.map(e=>({href:e.href,label:e.textContent.trim(),current:e.getAttribute('aria-current')})));
  assert.deepEqual(await links('.mobile-nav'),await links('.mainnav'),name);assert(await all.locator('.mobile-nav').isVisible());assert(!(await all.locator('.mainnav').isVisible()));
 }
 await all.close();
 console.log('PASS static navigation: stable delayed-script header; native phone menu without JavaScript; thirteen pages retain all links; keyboard/current page, resize focus and unchanged desktop navigation');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
