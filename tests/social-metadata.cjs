const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.SITE_URL,origin='https://rugbyarchive.github.io/';
 const pages=['index.html','rankings.html','head-to-head.html','scoring.html','about.html','report.html','discover.html','team/fiji.html','team/japan.html','team/south-africa.html','rivalry/japan-fiji.html','rivalry/france-new-zealand.html','rivalry/australia-south-africa.html'];
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  const p=await b.newPage({javaScriptEnabled:false});const titles=new Set();
  for(const name of pages){
   await p.goto(base+name);const meta=async(k)=>{const l=p.locator(`meta[property="${k}"],meta[name="${k}"]`);assert.equal(await l.count(),1,`${name}: ${k}`);return l.getAttribute('content')};
   const title=await p.title();titles.add(title);
   assert.equal(await meta('og:title'),title);assert.equal(await meta('twitter:title'),title);
   assert.equal(await meta('og:description'),await meta('description'));assert.equal(await meta('twitter:description'),await meta('description'));
   assert.equal(await meta('og:url'),origin+(name==='index.html'?'':name));
   assert.equal(await meta('og:image'),origin+'assets/share-card.png');assert.equal(await meta('twitter:image'),await meta('og:image'));
   assert.equal(await meta('og:image:width'),'1200');assert.equal(await meta('og:image:height'),'630');assert.equal(await meta('og:image:type'),'image/png');
   assert.equal(await meta('twitter:card'),'summary_large_image');assert.equal(await meta('twitter:image:alt'),await meta('og:image:alt'));
   if(name==='index.html')assert(!(await meta('description')).includes('Every match'));
  }
  assert.equal(titles.size,pages.length,'Page titles are distinct');
  const response=await p.request.get(base+'assets/share-card.png');assert(response.ok());assert(response.headers()['content-type'].includes('image/png'));
  const bytes=await response.body();assert.equal(bytes.readUInt32BE(16),1200);assert.equal(bytes.readUInt32BE(20),630);
  // Check decoded pixels, not only the PNG header: the entire image must be opaque.
  const q=await b.newPage();await q.goto(base+'about.html');
  const info=await q.evaluate(async()=>{const img=new Image();img.src='assets/share-card.png';await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const x=c.getContext('2d');x.drawImage(img,0,0);const d=x.getImageData(0,0,c.width,c.height).data;let transparent=0;for(let i=3;i<d.length;i+=4)if(d[i]!==255)transparent++;return {transparent,width:img.width,height:img.height}});
  assert.deepEqual(info,{transparent:0,width:1200,height:630});
  console.log('PASS social metadata: thirteen static page cards, canonical URLs, accurate descriptions and opaque 1200x630 PNG; network-specific previews not certified');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
