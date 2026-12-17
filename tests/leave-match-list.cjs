const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:900}});await p.route(/cloudflareinsights|formspree/,r=>r.abort());
 await p.goto(process.env.SITE_URL+'index.html');await p.waitForFunction(()=>window.__ARCHIVE);
 assert((await p.locator('#match-keyboard-help').innerText()).includes('Escape'));
 assert.equal(await p.locator('#tablewrap').getAttribute('aria-describedby'),'match-keyboard-help');
 await p.locator('.skip-link').first().focus();await p.keyboard.press('Enter');
 // Delay the scroll event to reproduce key repeat outpacing a frame.
 await p.evaluate(()=>{
   window.__visited = [];
   window.__holdScroll = e => { if(e.target.id==='tablewrap')e.stopImmediatePropagation(); };
   document.addEventListener('scroll',window.__holdScroll,true);
   document.addEventListener('focusin',e=>{
     const id=e.target.id;
     if(window.__visited.at(-1)!==id)window.__visited.push(id);
   });
 });
 for(let i=0;i<(width===1440?120:10);i++)await p.keyboard.press('Tab');
 const visits=await p.evaluate(()=>{
   document.removeEventListener('scroll',window.__holdScroll,true);
   return window.__visited;
 });
 assert(visits.every(id=>id.startsWith('exp-')),'Unexpected departure from matches '+visits.slice(-6));
 assert.equal(new Set(visits).size,width===1440?120:10);
 await p.keyboard.press('Shift+Tab');
 assert.equal(await p.evaluate(()=>document.activeElement.id),visits.at(-2));
 await p.keyboard.press('Tab');
 assert(await p.evaluate(()=>!!document.activeElement.closest('#tablewrap')));
 const before=p.url();const count=await p.locator('#rowcount').innerText();
 await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>document.activeElement.id),'match-controls');
 assert.equal(p.url(),before);assert.equal(await p.locator('#rowcount').innerText(),count);
 // Enter a match again; the shortcut is reversible and leaves details alone.
 await p.locator('.skip-link').first().focus();await p.keyboard.press('Enter');await p.keyboard.press('Tab');
 const button=p.locator('#tablewrap button:focus');await button.press('Enter');
 if(width===1440){
  const id=await button.getAttribute('id');assert.equal(await button.getAttribute('aria-expanded'),'true');
  await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>document.activeElement.id),'match-controls');
  assert.equal(await p.locator('#'+id).getAttribute('aria-expanded'),'true');
 }else{
  assert(await p.locator('dialog.mobile-match[open]').isVisible());await p.keyboard.press('Escape');assert.equal(await p.locator('dialog.mobile-match[open]').count(),0);
 }
 await p.close();
}console.log('PASS leave match list: Escape returns from120desktop/10phone tab stops without changing filters or details; re-entry works and native phone dialog Escape remains intact');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
