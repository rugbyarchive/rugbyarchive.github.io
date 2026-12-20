const {chromium}=require('playwright'),fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const url=process.env.SITE_URL;assert(url);
 const root=process.env.PROBE_DIR;
 const out=[],errors=[],b=await chromium.launch({channel:'msedge',headless:true});
 try{
 for(const patched of root?[false,true]:[false]){
 for(const theme of ['light','terminal']){
 const page=await b.newPage({viewport:{width:320,height:900},isMobile:true,hasTouch:true});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(/cloudflareinsights|formspree/,r=>r.abort());
 if(patched)await page.route(/\/assets\/styles\.css(\?.*)?$/,r=>r.fulfill({body:fs.readFileSync(p.join(root,'styles.css')),contentType:'text/css'}));
 await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
 await page.goto(new URL('index.html',url).href);await page.waitForFunction(()=>window.__ARCHIVE?.state()&&document.querySelector('#tablebody .expbtn'));
 for(const w of [320,390,700]){
 await page.setViewportSize({width:w,height:900});
 for(const mode of ['normal','spacing','large','both']){
 const css=(mode==='spacing'||mode==='both'?'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}':'')+(mode==='large'||mode==='both'?'body,body *{font-size:max(24px,1rem)!important}':'');
 const override=await page.addStyleTag({content:css+' *{animation:none!important;transition:none!important}'});
 await page.evaluate(()=>{window.scrollTo(0,0);document.querySelector('#tablewrap').scrollTop=0});await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(340);
 const btn=page.locator('#tablebody .expbtn').first();
 await btn.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest'}));await page.waitForTimeout(170);
 const data=await btn.evaluate(e=>{
 const r=e.getBoundingClientRect(),c=e.parentElement.getBoundingClientRect(),v=document.querySelector('#tablewrap').getBoundingClientRect();
 const right=Math.min(innerWidth,r.right,v.right),left=Math.max(r.left,0,v.left),mid=Math.round(r.top+r.height/2),hits=[];
 for(let x=Math.ceil(left);x<Math.floor(right);x++)if(document.elementFromPoint(x,mid)?.closest('button')===e)hits.push(x);
 const tr=e.closest('.trow'),next=tr.nextElementSibling?.getBoundingClientRect();
 return {id:e.id,label:e.getAttribute('aria-label'),enlarged:document.documentElement.classList.contains('archive-enlarged-names'),overflow:document.documentElement.scrollWidth-innerWidth,
    width:r.width,height:r.height,column:c.width,out:Math.max(0,r.right-right),hits:hits.length,rowOverlap:next?Math.max(0,tr.getBoundingClientRect().bottom-next.top):0,
    x:Math.floor(right)-2,y:mid};
 });
 const row={patched,w,theme,mode,...data};out.push(row);
 const dialog=page.locator('dialog.mobile-match[open]');
 if(!data.hits){console.log('NO HIT',row);await override.evaluate(e=>e.remove());continue}
 await page.touchscreen.tap(data.x,data.y);await dialog.waitFor({timeout:3500});row.title=await dialog.locator('h2').innerText();
 await dialog.locator('button').first().tap();await dialog.waitFor({state:'hidden'});
 row.returnTouch=await page.evaluate(()=>document.activeElement.id);
 await page.keyboard.press('Enter');await dialog.waitFor({timeout:3500});
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 row.returnKey=await page.evaluate(()=>document.activeElement.id);
 if(root&&theme==='terminal'&&w===320&&mode==='both')await page.screenshot({path:p.join(root,patched?'fixed.png':'prior.png')});
 await override.evaluate(e=>e.remove());
 }
 }
 await page.close()
 }
 }
 }finally{
 const proof={out,errors,version:b.version()};
 if(root||process.env.TARGET_PROOF)fs.writeFileSync(root?p.join(root,'checks.json'):process.env.TARGET_PROOF,JSON.stringify(proof,null,2));
 await b.close()
 }
 const proposed=out.filter(r=>r.patched===!!root);
 console.log('total',out.length,'narrow targets',out.filter(x=>!x.patched&&x.hits<44).length,'candidate',proposed.filter(x=>x.hits<44).length,'errors',errors);
 assert.deepEqual(errors,[]);assert.equal(proposed.length,24);
 for(const q of proposed){assert(q.hits>=44&&q.out<=1&&q.height>=44&&!q.overflow&&q.returnKey===q.id&&q.returnTouch===q.id,JSON.stringify(q));}
})().catch(e=>{console.error(e);process.exitCode=1})
