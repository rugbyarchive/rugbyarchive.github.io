const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
 const pages=['index.html#team=France','rankings.html','head-to-head.html#a=France&b=New%20Zealand','scoring.html','about.html','report.html','discover.html','team/fiji.html','team/japan.html','team/south-africa.html','rivalry/japan-fiji.html','rivalry/france-new-zealand.html','rivalry/australia-south-africa.html'];
 for(const width of [320,390,1440])for(const theme of ['terminal','light']){
  const p=await b.newPage({viewport:{width,height:900}});await p.addInitScript(theme=>localStorage.setItem('rugby-theme',theme),theme);
  for(const name of pages){await p.goto(process.env.SITE_URL+name);const toggle=p.locator(`#themeswitch [data-theme="${theme}"]`);if(await toggle.count())await toggle.click({force:true});
   if(name.startsWith('index'))await p.waitForFunction(()=>window.__ARCHIVE);
   if(name.startsWith('head-to-head'))await p.locator('.trow,.mobile-meeting').first().waitFor();
   if(name.startsWith('scoring'))await p.locator('.trow').first().waitFor();
   if(name.startsWith('rankings'))await p.locator('.trow').first().waitFor();
   const small=await p.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&!e.closest('.vh,.sr-only,script,style')).flatMap(e=>{
    const s=getComputedStyle(e),r=e.getBoundingClientRect();if(!r.width||!r.height||s.visibility==='hidden'||s.display==='none'||!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return [];
    return parseFloat(s.fontSize)<12?[{tag:e.tagName,class:typeof e.className==='string'?e.className:'svg',size:s.fontSize,text:e.textContent.trim().slice(0,55)}]:[];
   }));
   assert.deepEqual(small,[],JSON.stringify({width,theme,name,small}));
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${name} page overflow at ${width}`);
  }
  await p.close();
 }
 console.log('PASS minimum text: thirteen pages at320/390/1440 in both themes; sampled rendered text at least12 CSS pixels; no page-wide overflow');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
