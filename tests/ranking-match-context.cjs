const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=process.env.SITE_URL||'https://rugbyarchive.github.io/';
const results=[];
const cases=[
 ['archive','2025-02-16',['Spain','Georgia',32,62],1,2,''],
 ['world','2026-08-29',['Argentina XV','Paraguay',58,11],2,4,''],
 ['archive','2026-06-13',['South Korea','Sri Lanka',20,0],2,2,'Awarded without play'],
 ['archive','1899-01-07',['Wales','England',26,3],1,1,'Date uncertain']
];
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:880},isMobile:width===390,hasTouch:width===390});
   p.setDefaultTimeout(16000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t}}));
   for(const [source,date,key,i,n,flag] of cases){
    const params=new URLSearchParams({source,date,unit:'match',after:JSON.stringify(key)});
    await p.goto('about:blank');await p.goto(root+'rankings.html#'+params);
    const ready=()=>p.waitForFunction(s=>window.__TM?.state().source===s&&document.querySelector('#copy-view-link'),source);
    await ready();
    if(!await p.locator('#previous').isVisible())await p.locator('#time-travel-toggle').click();
    const snap=async()=>p.evaluate(()=>{
     document.querySelector('#copy-view-link').click();
     const f=document.getElementById('step-status');
     return {status:f.textContent,hash:location.hash,copy:new URL(window.copied).hash,overflow:document.documentElement.scrollWidth>innerWidth+1||f.scrollWidth>f.clientWidth+1,role:f.getAttribute('role')};
    });
    const state=await snap();
    const file=async()=>{
     const dl=p.waitForEvent('download');await p.locator('#export').evaluate(b=>b.click());
     const text=fs.readFileSync(await(await dl).path(),'utf8');
     return text.split(/\r?\n/).find(x=>/^"?Step"?,/.test(x));
    };
    const line=await file();
    const expected=key[0]+' '+key[2]+'–'+key[3]+' '+key[1];
    const record={width,source,date,expected,...state,line,flag};results.push(record);
    assert.equal(state.hash,state.copy);assert.equal(state.role,'status');assert(!state.overflow);
    assert(state.status.startsWith('After match '+i+' of '+n+' '),state.status);
    assert(line.includes(state.status),line);
    assert(state.status.includes(expected),state.status);
    assert(state.status.includes(flag));assert(line.includes(expected));assert(line.includes(flag));
    if(date==='2025-02-16'){
     for(const v of ['show','hide']){
      await p.locator('#f-dormant button[data-v='+v+']').evaluate(btn=>btn.click());
      const changed=await snap();
      assert.equal(changed.status,state.status);assert.equal(changed.copy,changed.hash);
      assert.equal(new URLSearchParams(changed.copy.slice(1)).get('dormant')||'hide',v);
      assert((await file()).includes(expected));
     }
     await p.locator('#next').click();assert((await snap()).status.includes('Germany 19–39 Belgium'));await p.locator('#previous').click();
    }
    if(source==='world'){
     await p.locator('#next').click();assert((await snap()).status.includes('Brazil 35–62 The Classics New Zealand'));await p.locator('#previous').click();
    }
    assert.deepEqual(await snap(),state);
    await p.reload();await ready();assert.deepEqual(await snap(),state);assert.equal(await file(),line);
    console.log('PASS',width,date,source,expected);
   }
   assert.deepEqual(errors,[]);await p.close();
  }
 }finally{if(process.env.MATCH_PROOF)fs.writeFileSync(process.env.MATCH_PROOF,JSON.stringify(results,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
