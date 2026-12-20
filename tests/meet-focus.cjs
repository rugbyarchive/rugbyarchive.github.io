const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { fork } = require('node:child_process');
const assert = require('node:assert/strict');
const snapshot = (page) => page.evaluate(() => {
  const a = document.activeElement, r = a.getBoundingClientRect();
  return {focus:a.id||a.tagName, label: a.tagName==='BODY'?'':(a.getAttribute('aria-label')||a.textContent||'').slice(0,42),
   visible:a.tagName!=='BODY'&&r.bottom>0&&r.top<innerHeight&&r.width>0&&r.height>0,
   first:document.querySelector('#f-a').value, count:document.querySelector('#meetcount').textContent, y:scrollY};
});
(async () => {
  let server, browser, url = process.env.SITE_URL;
  const shortcuts = [], cards = [], walk = [], errors = [];
  try {
    if (!url) {
      server = fork(path.join(__dirname, 'server.cjs'));
      url = await new Promise(resolve => server.once('message', resolve));
    }
    browser = await chromium.launch({channel:'msedge',headless:true});
    for (const theme of ['terminal','light']) {
      const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
      page.on('pageerror',e => errors.push(e.message));
      await page.route(/cloudflareinsights|formspree/,r => r.abort());
      await page.addInitScript(t => localStorage.setItem('rugby-theme',t),theme);
     await page.goto(new URL('head-to-head.html#a=France&b=New%20Zealand',url).href);
     const settle=()=>page.evaluate(async()=>{for(let i=0;i<6;i++)await new Promise(requestAnimationFrame)});
     const size=async width=>{await page.setViewportSize({width,height:844});await settle()};
     await page.locator('.mobile-jumps button').waitFor({state:'visible'});
     await page.waitForFunction(()=>document.querySelector('#meetcount').textContent.trim()==='68');
     const original=page.url();
     for(const width of [320,390,700])for(const key of ['go','back'])for(const step of width===700?['Enter','resize']:['Enter']) {
       await size(width);
       const loc=key==='go'?page.locator('.mobile-jumps button'):page.getByRole('button',{name:'Back to comparison',exact:true});
       await loc.focus();
       const before=await snapshot(page);
       if(step==='resize')await size(701);else await page.keyboard.press('Enter');
       await settle();
       const after=await snapshot(page);
       await page.keyboard.press('Tab'); await settle();
       const tab=await snapshot(page);
       const target=key==='go'?'meetwrap':'f-a';
       const pass=after.focus===target&&after.visible&&after.count==='68'&&after.first===before.first&&page.url()===original;
       shortcuts.push({theme,width,key,step,before,after,tab,target,pass});
     }
     // A small scroll or redraw must keep the actual link attached.
     // Recycled cards hand focus to the keyboard-scrollable results region.
     await size(390);
     await page.evaluate(()=>document.addEventListener('focusin',e=>{
       if(e.target.matches('.mobile-meeting a'))window.testFocusedLink=e.target;
     }));
     const wrap=page.locator('#meetwrap');
     const capture=async (step,expected)=>{
       await settle();
       const state=await page.evaluate(()=>{
          const w=document.querySelector('#meetwrap'),a=document.activeElement,r=a.getBoundingClientRect(),z=w.getBoundingClientRect();
          return {docFocus:document.hasFocus(),id:a.id,tag:a.tagName,href:a.getAttribute('href'),count:document.querySelector('#meetcount').textContent,
            y:w.scrollTop,same:a===window.testFocusedLink,links:w.querySelectorAll('a').length,overlap:r.bottom>z.top&&r.top<z.bottom,
            n:new Set(Array.from(w.querySelectorAll('a'),a=>a.href)).size};
       });
       let pass=expected==='wrap'?state.id==='meetwrap':state.href===expected&&state.same&&state.docFocus;
       cards.push({theme,step,expected,...state,pass});
       assert.equal(state.count,'68');assert.equal(page.url(),original);assert.equal(state.n,state.links);
     };
     for(const width of [320,390,700]) {
       await size(width);
       await wrap.focus();
       await wrap.evaluate(w=>w.scrollTop=0);await settle();
       const links=page.locator('#meetbody .mobile-meeting a');
         await wrap.evaluate(w=>w.scrollTop=208);await settle();
       const href=await links.first().getAttribute('href');
       await page.keyboard.press('Tab');
       await capture(width+' tab after scroll',href);
       await wrap.evaluate(w=>w.scrollTop=0);await settle();
       await links.first().focus();
       await wrap.evaluate(w=>w.scrollTop+=10);await settle();
       await capture(width+' scroll same card',href);
       await links.first().focus();await settle();
       await wrap.evaluate(w=>w.scrollTop=w.scrollHeight);await settle();
       await capture(width+' scroll card away','wrap');
       await wrap.evaluate(w=>w.scrollTop=0);await settle();
       await links.first().focus();await settle();await size(701);
       await capture(width+' remove cards','wrap');
     }
     // Walk every meeting in both directions and confirm the exact order on return.
     await size(390);
     await wrap.evaluate(w=>w.scrollTop=0);
     await settle();
     await page.locator('.mobile-jumps button').press('Enter');
     await settle();
     assert.equal(await page.evaluate(()=>document.activeElement.id),'meetwrap');
     const step=async i=>{
        await page.keyboard.press(i<68?'Tab':'Shift+Tab');
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        const state=await page.evaluate(()=>{
           const w=document.querySelector('#meetwrap'),a=document.activeElement,r=a.getBoundingClientRect(),z=w.getBoundingClientRect();
           return {id:a.id,tag:a.tagName,href:a.getAttribute('href'),y:w.scrollTop,
            visible:r.bottom>z.top&&r.top<z.bottom&&r.top<innerHeight&&r.bottom>0,
            inList:w.contains(a),match:a.closest('[data-match-id]')?.dataset.matchId};
        });
        const pass=i===135?state.id==='meetwrap':state.inList&&state.visible&&state.tag==='A'&&state.href==='index.html#match='+state.match;
        walk.push({theme,i,...state,pass});
        return pass;
     };
     for(let i=0;i<136;i++) if(!await step(i))break;
     const here=walk.filter(x=>x.theme===theme);
     const order=here.slice(0,68).map(r=>r.match);
     assert.equal(new Set(order).size,68);
     assert.deepEqual(here.slice(68,135).map(r=>r.match),order.slice(0,-1).reverse());
     assert.equal(page.url(),original);
     // Exercise a singular count, an empty result and a cleared filter.
     const start = page.locator('#meetFrom');
     const shortcut = page.locator('.mobile-jumps button');
     for (const [from, n] of [['2026-07-04', 1], ['2026-07-05', 0], ['', 68]]) {
       await start.fill(from);
       await start.press('Tab');
       await settle();
       assert.equal(await shortcut.textContent(), 'View ' + n + (n === 1 ? ' meeting' : ' meetings'));
       assert.equal(await page.locator('#meetempty').isVisible(), n === 0);
       await shortcut.press('Enter');
       await settle();
       assert.equal(await page.evaluate(()=>document.activeElement.id), 'meetwrap');
     }
     await page.close();
   }
   assert.deepEqual(errors,[]);
   for (const [group,n] of [[shortcuts,16],[cards,24],[walk,272]]) {
     assert.equal(group.length,n);
     assert.deepEqual(group.filter(x=>!x.pass),[]);
   }
   console.log('PASS meetings keyboard focus, 16 shortcut checks, 24 list checks and 272 traversal stops');
 } finally {
   if (process.env.MEET_LOG) fs.writeFileSync(process.env.MEET_LOG,JSON.stringify({version:browser?.version(),shortcuts,cards,walk,errors},null,2));
   if (browser) await browser.close();
   if (server) server.kill();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
