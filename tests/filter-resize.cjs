const {chromium}=require("playwright");
const assert=require("node:assert/strict"),fs=require("fs");
(async()=>{
  const b=await chromium.launch({channel:'msedge',headless:true});
  const rows=[],errors=[];
  try{
    for(const theme of ['terminal','light']){
      const p=await b.newPage({viewport:{width:1024,height:950}});
      p.on('pageerror',e=>errors.push(e.message));
      await p.route(/cloudflareinsights|formspree/,r=>r.abort());
      await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
      await p.goto(new URL('index.html',process.env.SITE_URL).href);
      await p.waitForFunction(()=>window.__ARCHIVE?.state()&&document.querySelector('#tablebody .expbtn'));
      const field=p.locator('#f-team'),toggle=p.locator('#filtertoggle');
      const key=k=>p.keyboard.press(k);
      const check=async(width,selector)=>{
        await p.setViewportSize({width,height:950});
        await p.waitForFunction(sel=>document.activeElement.matches(sel),selector,{timeout:2500});
        await p.evaluate(async()=>{for(let j=0;j<4;j++)await new Promise(requestAnimationFrame)});
        const x=await p.evaluate(sel=>{
          const a=document.activeElement,t=document.querySelector('#filtertoggle'),r=a.getBoundingClientRect();
          return {ok:a.matches(sel),active:a.id||a.tagName,shown:r.width>0&&r.height>0&&r.top<innerHeight&&r.bottom>0,
            open:!!document.querySelector('dialog.mobile-filters[open]'),expanded:t.getAttribute('aria-expanded'),
            overflow:document.documentElement.scrollWidth-innerWidth,team:document.querySelector('#f-team').value};
        },selector);
        rows.push({theme,width,selector,...x});
        assert(x.ok&&x.shown&&!x.open&&x.team==='France'&&x.expanded==='false'&&x.overflow<=1,JSON.stringify(x));
      };
      await field.selectOption({value:'France'});await field.focus();
      await check(860,'#filtertoggle');await check(861,'#filters summary');
      await field.focus();await check(390,'#filtertoggle');
      await key('Enter');await p.locator('dialog.mobile-filters[open]').waitFor();
      await check(1024,'#filters summary');
      await field.focus();await check(700,'#filtertoggle');
      await key('Enter');await field.focus();await check(1024,'#f-team');
      await check(820,'#filtertoggle');await key('Enter');await field.focus();
      await check(700,'#filtertoggle');await key('Enter');await field.focus();await check(701,'#filtertoggle');
      await check(390,'#filtertoggle');await key('Enter');await key('Escape');await check(390,'#filtertoggle');
      await check(1440,'#filters summary');
      await p.close();
    }
    assert.deepEqual(errors,[]);assert.equal(rows.length,24);console.log("PASS 24 filter focus and selection checks in both themes");
  }finally{
    if(process.env.FILTER_RESIZE_LOG)fs.writeFileSync(process.env.FILTER_RESIZE_LOG,JSON.stringify({version:b.version(),rows,errors},null,2));
    await b.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
