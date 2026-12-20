// Keyboard regression for the column picker and responsive results controls.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 const result=[],errors=[];
 const assert=require('node:assert/strict');
 assert(process.env.SITE_URL);
 try{
  for(const theme of ['terminal','light']){
   const p=await b.newPage({viewport:{width:1024,height:900}});
   p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
   await p.goto(new URL('index.html', process.env.SITE_URL).href);
   await p.waitForFunction(()=>window.__ARCHIVE?.state()&&document.querySelector('#tablebody .expbtn'));
   const read=async (action)=>{
    await p.evaluate(async()=>{for(let i=0;i<3;i++)await new Promise(requestAnimationFrame)});
    if(action==='at breakpoint'){
     await p.waitForFunction(()=>document.activeElement.id==='match-controls' && document.getElementById('colpanel').hidden,undefined,{timeout:1500});
    }
    const s=await p.evaluate(()=>{
      const a=document.activeElement,w=document.querySelector('#colbtn'),z=document.querySelector('#colpanel'),r=a.getBoundingClientRect(),t=z.getBoundingClientRect();
      return {width:innerWidth,active:a.id||a.dataset.col||a.tagName,visible:r.width>0&&r.height>0,hit:a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),button:!!w.getClientRects().length,expanded:w.getAttribute('aria-expanded'),hidden:z.hidden,rendered:!!z.getClientRects().length,edge:Math.max(0,-t.left,t.right-innerWidth),bottom:t.bottom,focused:a.matches(':focus-visible'),overflow:document.documentElement.scrollWidth>innerWidth};
    });
    result.push({theme,action,...s});return s;
   };
   const press=async(k,x)=>{await p.keyboard.press(k);return read(x||k)};
   const btn=p.locator('#colbtn');
   for(const width of [1024,820,701]){
    await p.setViewportSize({width,height:900});await p.evaluate(async()=>{for(let i=0;i<3;i++)await new Promise(requestAnimationFrame)});
    if(await btn.isVisible()){
     await btn.focus();if((await btn.getAttribute('aria-expanded'))!=='true')await press('Enter','open');
     for(let j=0;j<5;j++)await press('Tab','panel tab '+(j+1));
     await press('Escape','escape after last option');
     await btn.focus();if(await btn.getAttribute('aria-expanded')!=='true')await press('Enter','reopen');
     await press('Tab','first');await press('Space','toggle');await press('Escape','escape inside');
     await btn.focus();await press('Enter','start resize');await press('Tab','focus before resize');
     await p.setViewportSize({width:700,height:900});await read('at breakpoint');await p.setViewportSize({width:390,height:844});await read('phone');
     await p.setViewportSize({width,height:900});await read('back to desktop');
     if(await btn.getAttribute('aria-expanded')==='true')await btn.click();
    }else await read('button absent');
   }
   await p.setViewportSize({width:1024,height:900});
   await btn.waitFor({state:'visible'});
   await btn.focus();await press('Enter','unrelated open');
   await p.locator('#tablewrap').focus();await read('outside');
   await p.setViewportSize({width:700,height:900});await read('outside resize');
   await p.setViewportSize({width:1024,height:900});await btn.waitFor({state:'visible'});
   await btn.focus();await press('Enter','backwards open');
   await press('Tab','option');
   await press('Shift+Tab','back on button');await press('Shift+Tab','leave backwards');
   await p.close();
  }
 }finally{
  if(process.env.COLUMNS_LOG)fs.writeFileSync(process.env.COLUMNS_LOG,JSON.stringify({version:b.version(),result,errors},null,2));
  await b.close();
 }
 assert.deepEqual(errors,[]);
 for(const action of ['toggle','escape inside','panel tab 5','at breakpoint','phone','back to desktop']){
   const rows=result.filter(x=>x.action===action);assert.equal(rows.length,6);
   for(const x of rows){
     assert(x.visible&&x.focused&&x.hit&&!x.overflow,JSON.stringify(x));
     if(action==='toggle')assert(x.active==='rank'&&x.rendered&&x.expanded==='true');
     else assert(!x.rendered&&x.hidden&&x.expanded==='false',JSON.stringify(x));
     if(action==='panel tab 5')assert.equal(x.active,'expandall');
     if(action==='escape inside')assert.equal(x.active,'colbtn');
     if(action==='at breakpoint'||action==='phone')assert.equal(x.active,'match-controls');
     if(action==='back to desktop')assert.notEqual(x.active,'BODY');
   }
 }
 for(const x of result){
   if(x.action==='leave backwards')assert(x.active!=='BODY'&&x.hidden&&x.expanded==='false'&&x.visible,JSON.stringify(x));
   if(x.action==='outside resize')assert(x.active==='tablewrap'&&x.hidden&&x.expanded==='false'&&x.visible,JSON.stringify(x));
   if(x.action==='back on button')assert(x.active==='colbtn'&&x.rendered&&x.expanded==='true',JSON.stringify(x));
 }
 assert(!result.some(x=>x.edge>1||x.overflow));
 console.log('PASS optional columns focus on Tab, Escape and resize. Both themes.');
})().catch(e=>{console.error(e);process.exitCode=1});
