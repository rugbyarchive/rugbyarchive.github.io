const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
 for(const width of [320,360,390,1440]){const p=await b.newPage({viewport:{width,height:900}});await p.goto(process.env.SITE_URL+'head-to-head.html#a=France&b=New%20Zealand');await p.locator('.trow,.mobile-meeting').first().waitFor();
 const values=await p.locator('#chart text').evaluateAll(els=>els.map(e=>{const m=e.getScreenCTM(),r=e.getBoundingClientRect();return {text:e.textContent,size:parseFloat(getComputedStyle(e).fontSize)*Math.hypot(m.a,m.b),right:r.right}}));
 for(const v of values){assert(v.size>=12-0.01,JSON.stringify({width,...v}));assert(v.right<=width+1,JSON.stringify({width,...v}))}
 await p.goto(process.env.SITE_URL+'index.html#team=France');await p.locator('[data-result-view="charts"]').click();await p.locator('#chart-canvas svg').waitFor();
 const archive=await p.locator('#chart-canvas text').evaluateAll(els=>els.map(e=>{const m=e.getScreenCTM();return {text:e.textContent,size:parseFloat(getComputedStyle(e).fontSize)*Math.hypot(m.a,m.b)}}));
 for(const v of archive)assert(v.size>=12-0.01,JSON.stringify({page:'archive',width,...v}));
 await p.close();}
 console.log('PASS narrow chart text: at least12px after SVG scaling, labels within viewport at320/360/390/1440');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
