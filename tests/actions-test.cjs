// Headless regression test.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 const result=[],errors=[],versions=[];
 try{
  for(const theme of ['terminal','light']){
   const p=await b.newPage({viewport:{width:1024,height:900}});
   p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
   await p.goto(new URL('index.html',process.env.SITE_URL).href);
   await p.waitForFunction(()=>window.__ARCHIVE?.state()&&document.querySelector('#tablebody .expbtn'));
   versions.push(await p.evaluate(()=>Array.from(document.scripts,x=>x.src).filter(x=>/(app|mobile)[.]js/.test(x))));
   const snap=async(target,action)=>{
    await p.evaluate(async()=>{for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)});
    const s=await p.evaluate(id=>{
     const a=document.activeElement,t=document.querySelector(id),d=t.closest('details');
     const r=a.getBoundingClientRect();
     return {width:innerWidth,active:a.id||(a.matches('.export-help')?'export-help':a.tagName),focusVisible:a.matches(':focus-visible'),onScreen:r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight,shown:!!t.getClientRects().length,group:d?.querySelector('summary')?.textContent,open:d?.open};
    },target);
    result.push({theme,target,action,...s});
    return s;
   };
   for(const id of ['#expandall','#export','.export-help']){
    for(const width of [1024,701]){
     await p.setViewportSize({width,height:900});
     await p.waitForFunction(()=>!document.querySelector('#expandall').closest('details'));
     await p.locator('#colbtn').focus();
     await p.keyboard.press('Tab');
     if(id!=='#expandall')await p.keyboard.press('Tab');if(id==='.export-help')await p.keyboard.press('Tab');
     const at=await snap(id,'before phone');
     if(at.active!==id.slice(1))continue;
     await p.setViewportSize({width:700,height:900});
     await p.waitForFunction(()=>!!document.querySelector('#expandall').closest('details'));
     await p.waitForTimeout(450); await snap(id,'to phone');
     const sum=p.locator('.results .mobile-group summary').filter({hasText:'More actions'});
     if(!(await p.locator(id).isVisible())){await sum.focus();await p.keyboard.press('Enter')}
     await sum.focus();await p.keyboard.press('Tab');if(id!=='#expandall')await p.keyboard.press('Tab');if(id==='.export-help')await p.keyboard.press('Tab');
     const cur=await snap(id,'before desktop');
     if(cur.active!==id.slice(1))continue;
     await p.setViewportSize({width,height:900});
     await p.waitForFunction(()=>!document.querySelector('#expandall').closest('details'));
     await p.waitForTimeout(450);await snap(id,'to desktop');
    }
   }
   await p.close();
  }
 }finally{
  if(process.env.ACTIONS_LOG)fs.writeFileSync(process.env.ACTIONS_LOG,JSON.stringify({version:b.version(),versions,result,errors},null,2));
  await b.close();
 }
 assert.deepEqual(errors,[]);
 assert.equal(result.length,48);
 for(const x of result)assert(x.active===x.target.slice(1)&&x.focusVisible&&x.onScreen&&x.shown&&(!x.group||x.open),JSON.stringify(x));
 for(const action of ['before phone','to phone','before desktop','to desktop']){
  const rows=result.filter(x=>x.action===action);assert.equal(rows.length,12);
 }
 console.log('PASS Expand all, Export and help retain focus across 24 changes of layout');
})().catch(e=>{console.error(e);process.exitCode=1});
