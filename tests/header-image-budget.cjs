const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
(async()=>{
 const assets=['nucks-rugby-archive-display.webp','heritage-rugby-ball-rounded-display.webp'];
 const local=assets.map(n=>fs.readFileSync(path.join(__dirname,'../assets',n)));
 assert(local.reduce((n,b)=>n+b.length,0)<60000,'Header images exceeded the reviewed combined budget');
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{for(const width of [390,1440])for(const theme of ['terminal','light']){
  const p=await b.newPage({viewport:{width,height:900}});await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
  const responses=[];p.on('response',r=>{if(assets.some(n=>new URL(r.url()).pathname.endsWith('/'+n)))responses.push(r)});
  await p.goto(process.env.SITE_URL+'index.html');
  const shapes=await p.locator('.site-brand img').evaluateAll(async imgs=>{await Promise.all(imgs.map(i=>i.decode()));return imgs.map(i=>({w:i.naturalWidth,h:i.naturalHeight,alt:i.alt}))});
  assert.deepEqual(shapes.map(s=>[s.w,s.h]),[[192,144],[600,237]]);
  assert(shapes.every(s=>s.alt!==undefined));assert.equal(responses.length,2);
  for(const r of responses){const i=assets.indexOf(new URL(r.url()).pathname.split('/').pop());assert.equal(crypto.createHash('sha256').update(await r.body()).digest('hex'),crypto.createHash('sha256').update(local[i]).digest('hex'));}
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.close();
 }console.log('PASS header image budget: combined payload below60KB; served bytes match reviewed assets; unchanged dimensions and no overflow at390/1440 in both themes');}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
