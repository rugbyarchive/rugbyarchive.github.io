const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
const base=process.env.SITE_URL,id='FJI-SCO-2026-07-18-001',url=base+'index.html#match='+id;
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true}),out=[];
try{for(const width of [1440,390]){
 const p=await b.newPage({viewport:{width,height:890},hasTouch:true,isMobile:width===390,reducedMotion:'reduce'}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(17000);
 await p.route(/formspree|cloudflareinsights/,r=>r.abort());
 let release,request;
 const wait=new Promise(resolve=>release=resolve),started=new Promise(resolve=>request=resolve);
 await p.route('**/data/match-evidence.js*',async route=>{request();await wait;await route.continue();});
 await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined}));
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await Promise.race([started,p.waitForTimeout(12000).then(()=>{throw Error('No evidence request')})]);
 const btn=p.locator('.drawer:visible .copylink').first();
 await btn.waitFor();await btn.press('Enter');
 const observe=async label=>{
   await p.waitForFunction(()=>document.activeElement.matches('.match-copy-url')&&document.activeElement.selectionEnd===document.activeElement.value.length);
   await p.waitForTimeout(450);
   const result=await p.evaluate(()=>{const a=document.activeElement,r=a.getBoundingClientRect(),f=document.querySelectorAll('.match-copy-url:not([hidden])');return {field:a.matches('.match-copy-url'),selected:a.value?.slice(a.selectionStart,a.selectionEnd),width:innerWidth,visible:r.bottom<=innerHeight+1&&r.top>=-1,dialog:!!document.querySelector('.mobile-match[open]'),inputs:f.length};});
   out.push({width,label,...result,errors});console.log(width,label,result.field,result.visible,result.selected===url,result.inputs);
 };
 await observe('blocked');
 release();await p.waitForFunction(()=>!!window.RUGBY_MATCH_EVIDENCE);
 await observe('evidence');
 await p.setViewportSize({width:width===390?1440:390,height:890});await observe('resized');
 await p.setViewportSize({width,height:890});await observe('restored');
 await p.close();
}}
finally{await b.close();}
if(process.env.COPY_LOADING_PROOF)fs.writeFileSync(process.env.COPY_LOADING_PROOF,JSON.stringify(out,null,2));
assert.equal(out.length,8);assert(out.every(t=>t.field&&t.visible&&t.selected===url&&t.inputs===1&&!t.errors.length));})().catch(e=>{console.error(e);process.exitCode=1;});
