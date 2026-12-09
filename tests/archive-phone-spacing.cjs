const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
for(const width of [320,390])for(const theme of ['terminal','light']){
 const p=await b.newPage({viewport:{width,height:900}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.SITE_URL+'index.html');await p.waitForFunction(()=>window.__ARCHIVE);
 await p.evaluate(t=>document.documentElement.dataset.theme=t,theme);
 const style=await p.addStyleTag({content:'*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}p{margin-bottom:2em!important}'});
 for(const team of ['', 'British & Irish Lions', 'South Africa']){
  await p.evaluate(team=>__ARCHIVE.setFilters({team,teamI:RUGBY_DATA.lookups.teams.indexOf(team)}),team);
  await p.waitForTimeout(200);
  for(const f of [0,.5,1]){
   await p.locator('#tablewrap').evaluate((e,f)=>e.scrollTop=(e.scrollHeight-e.clientHeight)*f,f);
   await p.waitForFunction(last=>{const rows=[...document.querySelectorAll('#tablebody .trow.fx')],end=rows.at(-1),box=document.querySelector('#tablewrap').getBoundingClientRect();return !!end&&rows.some(r=>{const b=r.getBoundingClientRect();return b.bottom>box.top&&b.top<box.bottom})&&(!last||Math.abs(document.querySelector('#tablespacer').getBoundingClientRect().bottom-end.getBoundingClientRect().bottom)<2)},f===1);
   const m=await p.evaluate(()=>{const rows=[...document.querySelectorAll('#tablebody .trow.fx')];return{
    clipped:rows.flatMap(r=>[...r.querySelectorAll('.nm,.c-date,.c-sc,.c-res')].filter(c=>c.getBoundingClientRect().width&& (c.scrollWidth>c.clientWidth+1||c.scrollHeight>c.clientHeight+1||c.getBoundingClientRect().bottom>r.getBoundingClientRect().bottom+1)).map(c=>c.textContent)),
    gaps:rows.slice(1).map((r,i)=>r.getBoundingClientRect().top-rows[i].getBoundingClientRect().bottom),
    remaining:document.querySelector('#tablespacer').getBoundingClientRect().bottom-rows.at(-1).getBoundingClientRect().bottom,
    overflow:document.documentElement.scrollWidth>innerWidth+1};});
   assert.deepEqual(m.clipped,[],JSON.stringify({width,theme,team,f,...m}));assert(m.gaps.every(n=>Math.abs(n)<1));if(f===1)assert(Math.abs(m.remaining)<2,JSON.stringify({width,theme,team,f,...m}));assert(!m.overflow);
   if(process.env.AUDIT_SCREENSHOT && width===320 && theme==='terminal' && !team && f===0){await p.locator('#tablewrap').scrollIntoViewIfNeeded();await p.screenshot({path:process.env.AUDIT_SCREENSHOT});}
  }
 }
 await style.evaluate(e=>e.remove());
 await p.waitForFunction(()=>!document.documentElement.classList.contains('archive-enlarged-names')&&document.querySelector('#tablebody .trow.fx')?.getBoundingClientRect().height===52);
 assert.deepEqual(errors,[]);await p.close();
}
console.log('PASS archive phone spacing: full names, dates, scores and results; fixture/team views; first/middle/final extent; both themes320/390; normal geometry restored');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
