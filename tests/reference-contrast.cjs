/* Check the separate earlier-reference panel after expanding it. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const rgb = s => s.match(/[\d.]+/g).map(Number);
function luminance(value) {
  const parts = rgb(value);
  if (parts.length===4) assert.equal(parts.pop(),1,'Measure an opaque background');
  assert.equal(parts.length,3);
  const [r,g,b] = parts.map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
  return 0.2126*r + 0.7152*g + 0.0722*b;
}
(async () => {
  const b = await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const width of [390,1440]) {
      const page = await b.newPage({ viewport:{width,height:844},hasTouch:width===390 });
      await page.route(/cloudflareinsights|formspree/,r=>r.abort());
      await page.goto(process.env.SITE_URL+'index.html#match=FRA-AUS-2023-08-27-001');
      const panel=page.locator('[data-reference-panel]:visible').first();
      const button=panel.locator('button');
      await button.click();
      const links=panel.locator('a:visible');
      await links.first().waitFor({timeout:9000});
      assert.equal(await links.count(),11);
      for (const theme of ['terminal','light']) {
        await page.locator('.themeswitch [data-theme="'+theme+'"]').evaluate(n=>n.click());
        await page.waitForTimeout(220);
        await button.focus();
        await page.keyboard.press('Tab');
        assert(await links.first().evaluate(el=>el===document.activeElement && el.matches(':focus-visible')));
        const values=await links.evaluateAll(items=>items.map(el=>{
          const c=getComputedStyle(el);
          for(let parent=el;parent;parent=parent.parentElement) {
            const bg=getComputedStyle(parent).backgroundColor;
            if(bg!=='rgba(0, 0, 0, 0)') return [c.color,bg,c.textDecorationLine];
          }
          throw Error('No opaque background found');
        }));
        const ratios=values.map(([fg,bg,line])=>{
          assert(line.includes('underline'));
          const a=luminance(fg),b=luminance(bg);
          return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
        });
        const ratio=Math.min(...ratios);
        console.log('Recorded references',width,theme,ratios.length,'links',ratio.toFixed(2));
        assert(ratio>=4.5,'Recorded link contrast in '+theme+' '+width+' was '+ratio);
      }
      await page.close();
    }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

