// Render a static HTML brand card, using the existing unmodified brand artwork.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const root=path.resolve(__dirname,'..');
 const data=n=>'data:image/webp;base64,'+fs.readFileSync(path.join(root,'assets',n)).toString('base64');
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  const p=await b.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
  await p.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#0c1118;color:#e6eef5;font-family:Arial,sans-serif;border-top:12px solid #65c6ff;padding:76px 88px}
  .brand{display:flex;align-items:center;gap:18px;height:230px}.ball{width:180px;height:135px;object-fit:contain}.logo{width:600px;height:237px;object-fit:contain}
  h1{font-size:43px;line-height:1.3;margin:20px 0 12px;font-weight:700}p{font-size:27px;line-height:1.4;color:#adc1d2;margin:0}.url{margin-top:35px;color:#65c6ff;font-size:25px}
  </style></head><body><div class="brand"><img class="ball" src="${data('heritage-rugby-ball-rounded-display.webp')}" alt=""><img class="logo" src="${data('nucks-rugby-archive-display.webp')}" alt="Nuck's Rugby Archive"></div><h1>Rugby history, match by match.</h1><p>Explore recorded results since 1871.</p><p class="url">rugbyarchive.github.io</p></body></html>`);
  await p.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
  await p.screenshot({path:path.join(root,'assets/share-card.png'),omitBackground:false});
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
