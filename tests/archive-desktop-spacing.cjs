const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
for(const width of [800,1440])for(const theme of ['terminal','light']){
 const p=await b.newPage({viewport:{width,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.SITE_URL+'index.html');await p.waitForFunction(()=>window.__ARCHIVE);await p.evaluate(t=>document.documentElement.dataset.theme=t,theme);
 assert.equal(await p.evaluate(()=>document.querySelector('#tablebody .trow.fx').getBoundingClientRect().height),34);
 const longest=await p.evaluate(()=>{const f=RUGBY_DATA.fields,teams=RUGBY_DATA.lookups.teams,used=new Set(RUGBY_DATA.rows.flatMap(r=>[r[f.indexOf('home')],r[f.indexOf('away')]]));return [...used].map(i=>teams[i]).reduce((a,b)=>a.length>=b.length?a:b,'')});
 for(const mode of ['spacing','enlarged']){
  const style=await p.addStyleTag({content:(mode==='enlarged'?'#tablebody .trow.fx,#tablebody .trow.fx>div,#tablebody .trow.fx .nm{font-size:24px!important}':'')+'#tablebody .trow.fx *{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}'});
  await p.waitForFunction(()=>document.documentElement.classList.contains('archive-enlarged-table'));
  for(const scenario of [{team:'',opp:''},{team:'British & Irish Lions',opp:''},{team:'',opp:longest}]){
   const team=scenario.team||scenario.opp;
   await p.evaluate(s=>__ARCHIVE.setFilters({...s,teamI:RUGBY_DATA.lookups.teams.indexOf(s.team),oppI:RUGBY_DATA.lookups.teams.indexOf(s.opp)}),scenario);
   await p.locator('#colbtn').click();
   for(const c of ['rank','comp','venue','crowd'])await p.locator('#colpanel input[data-col="'+c+'"]').check();
   await p.locator('#colbtn').click();
   await p.waitForFunction(()=>document.querySelector('#tablebody .c-venue')&&document.querySelector('#tablebody .trow.fx').children.length===document.querySelector('#tablehead').children.length);
   for(const fraction of [0,.5,1]){
    await p.locator('#tablewrap').evaluate((e,f)=>{e.scrollTop=(e.scrollHeight-e.clientHeight)*f;e.scrollLeft=0},fraction);
    await p.waitForFunction(last=>{const rows=[...document.querySelectorAll('#tablebody .trow.fx')],box=document.querySelector('#tablewrap').getBoundingClientRect();return rows.length&&Math.abs(rows[0].firstElementChild.getBoundingClientRect().left-document.querySelector('#tablehead').firstElementChild.getBoundingClientRect().left)<1&&rows.some(r=>{const q=r.getBoundingClientRect();return q.bottom>box.top&&q.top<box.bottom})&&(!last||Math.abs(document.querySelector('#tablespacer').getBoundingClientRect().bottom-rows.at(-1).getBoundingClientRect().bottom)<2)},fraction===1);
    const m=await p.evaluate(()=>{const rows=[...document.querySelectorAll('#tablebody .trow.fx')],head=[...document.querySelector('#tablehead').children];return{
     clipped:rows.flatMap(r=>[...r.querySelectorAll(':scope > div,.nm,.st')].filter(c=>c.scrollWidth>c.clientWidth+1||c.scrollHeight>c.clientHeight+1||c.getBoundingClientRect().bottom>r.getBoundingClientRect().bottom+1).map(c=>({class:c.className,text:c.textContent}))),
     aligned:rows.every(r=>[...r.children].every((c,i)=>Math.abs(c.getBoundingClientRect().left-head[i].getBoundingClientRect().left)<1)),
     gaps:rows.slice(1).map((r,i)=>r.getBoundingClientRect().top-rows[i].getBoundingClientRect().bottom),overflow:document.documentElement.scrollWidth>innerWidth+1};});
    assert.deepEqual(m.clipped,[],JSON.stringify({width,theme,mode,team,fraction,...m}));assert(m.aligned,JSON.stringify({width,theme,mode,team,fraction,...m}));assert(m.gaps.every(x=>Math.abs(x)<1));assert(!m.overflow);
    if(process.env.AUDIT_SCREENSHOT&&width===1440&&theme==='terminal'&&mode==='enlarged'&&!team&&fraction===0){await p.locator('#tablewrap').scrollIntoViewIfNeeded();await p.screenshot({path:process.env.AUDIT_SCREENSHOT});}
   }
   await p.locator('#tablewrap').focus();await p.keyboard.press('ArrowRight');await p.waitForFunction(()=>document.querySelector('#tablewrap').scrollLeft>0);
   // Native arrow scrolling animates. Do not reset the scroll position midway
   // through that animation and then click a header which is still moving.
   await p.locator('#tablewrap').evaluate(e=>new Promise(resolve=>{let previous=e.scrollLeft,stable=0;function frame(){let current=e.scrollLeft;stable=current===previous?stable+1:0;previous=current;if(stable>=4)resolve();else requestAnimationFrame(frame)}requestAnimationFrame(frame)}));
   await p.locator('#tablewrap').evaluate(e=>e.scrollLeft=e.scrollWidth);
   await p.waitForFunction(()=>{let h=document.querySelector('#tablehead .c-crowd'),r=document.querySelector('#tablebody .c-crowd');return Math.abs(h.getBoundingClientRect().left-r.getBoundingClientRect().left)<1});
   assert(await p.locator('#tablebody .c-crowd').first().evaluate(e=>e.getBoundingClientRect().right<=document.querySelector('#tablewrap').getBoundingClientRect().right+1));
   await p.locator('#tablewrap').evaluate(e=>{e.scrollLeft=0;e.scrollTop=0});
   await p.waitForFunction(()=>{const h=document.querySelector('#tablehead .c-date').getBoundingClientRect(),r=document.querySelector('#tablebody .c-date').getBoundingClientRect();return Math.abs(h.left-r.left)<1&&h.left>=document.querySelector('#tablewrap').getBoundingClientRect().left-1});
   try {await p.locator('#tablehead [data-key="date"]').click({timeout:5000});} catch(e) {
    console.log('SORT_DIAGNOSTIC',await p.evaluate(()=>['.matchtable','#tablehead','#tablewrap','#tablehead [data-key="date"]'].map(sel=>{const e=document.querySelector(sel),r=e.getBoundingClientRect();return {sel,left:r.left,right:r.right,top:r.top,scrollLeft:e.scrollLeft,transform:e.style.transform}})));throw e;
   }
   await p.waitForFunction(()=>document.querySelector('#tablebody .trow.fx'));
   await p.locator('#tablebody .expbtn').first().scrollIntoViewIfNeeded();
   await p.waitForFunction(()=>{const h=document.querySelector('#tablehead').firstElementChild,r=document.querySelector('#tablebody .trow.fx').firstElementChild;return Math.abs(h.getBoundingClientRect().left-r.getBoundingClientRect().left)<1});
   await p.locator('#tablebody .expbtn').first().click();
   try{await p.locator('#tablebody .drawer').first().waitFor({timeout:5000});}catch(e){console.log('DETAIL_DIAGNOSTIC',await p.evaluate(()=>({buttons:[...document.querySelectorAll('#tablebody .expbtn')].slice(0,3).map(e=>({id:e.id,open:e.getAttribute('aria-expanded')})),drawers:[...document.querySelectorAll('#tablebody .drawer')].map(e=>({html:e.outerHTML.slice(0,150),width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})),scrollTop:document.querySelector('#tablewrap').scrollTop})));throw e;}
   await p.locator('#tablebody .expbtn[aria-expanded="true"]').first().click();
   await p.waitForFunction(()=>!document.querySelector('#tablebody .drawer'));
  }
  await style.evaluate(e=>e.remove());
  await p.waitForFunction(()=>!document.documentElement.classList.contains('archive-enlarged-table')&&document.querySelector('#tablebody .trow.fx')?.getBoundingClientRect().height===34);
 }
 assert.deepEqual(errors,[]);await p.close();
}
console.log('PASS archive desktop spacing: complete names/status/ranks and optional cells, shared headers, keyboard horizontal scroll, first/middle/end, fixture/team views, sorting and normal restoration;800/1440 both themes');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
