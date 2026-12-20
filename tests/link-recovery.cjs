const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.SITE_URL;
assert(base);
const id = 'ENG-NZL-2019-10-26-001';
const oldId = 'AUS-RSA-2021-09-12-001';
const games = base + 'index.html?test=links';
const errors = [];

async function prepare(browser, width) {
  const mobile = width <= 700;
  const page = await browser.newPage({viewport:{width,height:820},isMobile:mobile,hasTouch:mobile});
  page.setDefaultTimeout(20000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(theme=>localStorage.setItem('rugby-theme',theme),
    width===390||width===1440?'light':'terminal');
  await page.route(/cloudflareinsights|formspree/,r=>r.abort());
  return page;
}

async function individualFilters(browser,width,match,remove,compatible) {
  const p = await prepare(browser,width);
  const mobile = width<=700;
  const canonical = match===oldId?'AUS-RSA-2021-09-11-001':id;
  const activate = el=>mobile?el.tap():el.press('Enter');
  const chips = p.locator('#chipset [data-chip]');
  const clear = p.getByRole('link',{name:'Show match without filters'});
  const show = p.getByRole('button',{name:'Show linked match'});
  const panel = p.locator(mobile?'dialog.mobile-match[open]':'#tablebody .drawer:visible').first();
  const hash = '#team=France&yearFrom=1750&yearTo=1751&match='+match;
  await p.goto(games+hash,{waitUntil:'domcontentloaded'});
  await clear.waitFor();
  assert.equal(await chips.count(),2);
  await activate(chips.filter({hasText:remove}));
  assert.equal(await chips.count(),1);
  assert.equal(await clear.getAttribute('href'),'#match='+canonical);
  assert.equal(await panel.count(),0);
  await activate(chips.first());
  await show.waitFor();
  assert((await show.boundingBox()).height>=44);
  assert.equal(await chips.count(),0);
  assert.equal(await panel.count(),0);
  if(mobile) {
    await p.setViewportSize({width:1080,height:580});
    await p.waitForFunction(()=>!window.__MOBILE_MATCH_OPEN);
    await p.setViewportSize({width,height:820});
    await p.waitForFunction(()=>!!window.__MOBILE_MATCH_OPEN);
    assert.equal(await panel.count(),0);
  } else assert(await show.evaluate(el=>el===document.activeElement));
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await activate(show);
  await panel.waitFor();
  assert((await panel.locator('.copylink').first().getAttribute('data-link')).endsWith('#match='+canonical));
  assert.equal(await p.locator('#chipbar').isVisible(),false);
  if(mobile)await p.keyboard.press('Escape');else await p.keyboard.press('Enter');
  await panel.waitFor({state:'hidden'});
  await p.waitForFunction(key=>document.activeElement.id==='exp-'+key,canonical);
  assert.equal(new URL(p.url()).hash,'');
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!window.__ARCHIVE);
  assert.equal(await panel.count(),0);
  await p.goto(games+'#team='+compatible+'&yearFrom=1750&yearTo=1751&match='+match);
  await clear.waitFor();
  await activate(chips.filter({hasText:'1750'}));
  await activate(show);
  await panel.waitFor();
  assert.equal(await p.locator('#f-team').inputValue(),compatible);
  assert.equal(await chips.count(),1);
  if(mobile)await p.getByRole('button',{name:'Back to matches'}).tap();else await p.keyboard.press('Enter');
  await panel.waitFor({state:'hidden'});
  assert.equal(new URLSearchParams(new URL(p.url()).hash.slice(1)).get('team'),compatible);
  assert(!p.url().includes('match='));
  await p.goto(games+hash);
  await clear.waitFor();
  await activate(chips.first());
  await activate(p.locator('#chipclear'));
  assert.equal(await panel.count(),0);
  assert.equal(await p.locator('.fchip.warn').count(),0);
  assert.equal(new URL(p.url()).hash,'');
  await p.close();
  console.log('PASS filters',width,match,remove);
}

// Delay the real script until the required point in the interaction.
async function pause(p,regex) {
  let start,release;
  const started = new Promise(resolve=>{start=resolve;});
  const ready = new Promise(resolve=>{release=resolve;});
  await p.route(regex,async r=>{start(true);await ready;await r.continue();});
  return {started,release};
}
async function superseded(browser) {
  const p = await prepare(browser,390);
  const gate = await pause(p,/legacy-match-links\.js/);
  try {
    await p.goto(games+'#team=France&match='+oldId,{waitUntil:'domcontentloaded'});
    assert(await Promise.race([gate.started,p.waitForTimeout(8000).then(()=>false)]));
    await p.evaluate(k=>{location.hash='match='+k;},id);
    const link = p.locator('dialog.mobile-match[open] .copylink').first();
    await link.waitFor();
    gate.release();
    await p.waitForFunction(()=>!!window.RUGBY_MATCH_ID_ALIASES);
    assert((await link.getAttribute('data-link')).endsWith('#match='+id));
    assert.equal(await p.locator('.fchip.warn').count(),0);
  } finally {gate.release();await p.close();}
  console.log('PASS superseded older link');
}

async function lateLookup(browser, width, charts) {
  const p = await prepare(browser, width);
  const mobile = width <= 700;
  const use = el => mobile ? el.tap() : el.click();
  const gate = await pause(p,/legacy-match-links\.js/);
  try {
    await p.goto(games+'#team=France&match='+oldId,{waitUntil:'domcontentloaded'});
    assert(await Promise.race([gate.started,p.waitForTimeout(8000).then(()=>false)]));
    await use(p.locator('#chipset [data-chip]').first());
    if (charts) {
      await use(p.locator('[data-result-view="charts"]'));
      await p.waitForFunction(()=>window.FilterCharts.chartState().mode==='charts');
    }
    const focused = await p.evaluateHandle(()=>document.activeElement);
    gate.release();
    const show = p.getByRole('button',{name:'Show linked match'});
    await show.waitFor();
    assert(await p.evaluate(el=>document.activeElement===el, focused));
    assert.equal(await p.evaluate(()=>window.FilterCharts.chartState().mode),charts?'charts':'matches');
    const panel = p.locator(mobile?'dialog.mobile-match[open]':'#tablebody .drawer:visible').first();
    assert.equal(await panel.count(),0);
    await use(show);
    await panel.waitFor();
    assert((await panel.locator('.copylink').first().getAttribute('data-link')).endsWith('#match=AUS-RSA-2021-09-11-001'));
  } finally {gate.release();await p.close();}
  console.log('PASS late lookup',width,charts);
}

async function redraw(browser, timing) {
  const p = await prepare(browser,1280);
  const gate = await pause(p,/\/data\/match-evidence\.js/);
  const fill = async()=>{
    gate.release();
    await p.waitForFunction(()=>!!window.RUGBY_MATCH_EVIDENCE);
    await p.waitForTimeout(400);
  };
  try {
    await p.goto(games+'#team=France&match='+id,{waitUntil:'domcontentloaded'});
    const action = p.locator('.fchip.warn a');
    await action.waitFor();
    await p.locator('[data-result-view="charts"]').click();
    await action.press('Enter');
    await p.locator('#tablebody .drawer:visible').first().waitFor();
    assert(await Promise.race([gate.started,p.waitForTimeout(8000).then(()=>false)]));
    if(timing==='before')await fill();
    await p.waitForFunction(k=>document.activeElement.id==='exp-'+k,id);
    await p.evaluate(()=>{
      window.heldButton=document.activeElement;
      window.calls=0;
      document.addEventListener('click',e=>{if(e.target.closest('[data-exp]'))window.calls++;},true);
    });
    await p.keyboard.down('Space');
    if(timing==='leave')await p.keyboard.press('Tab');
    if(['during','repeat','leave'].includes(timing)) {
      await fill();
      await p.waitForFunction(()=>!window.heldButton.isConnected);
    }
    if(timing==='leave')await p.keyboard.press('Shift+Tab');
    if(timing==='repeat')await p.keyboard.down('Space');
    if(timing!=='leave')assert(await p.evaluate(k=>document.activeElement.id==='exp-'+k,id));
    await p.keyboard.up('Space');
    if(timing==='after')await fill();
    await p.waitForTimeout(340);
    const close = timing!=='leave';
    assert.equal(await p.evaluate(()=>window.calls),close?1:0);
    assert.equal(await p.locator('#tablebody .drawer:visible').count(),close?0:1);
    assert.equal(new URL(p.url()).hash,close?'':'#match='+id);
    if(close)assert(await p.evaluate(k=>document.activeElement.id==='exp-'+k,id));
  } finally {gate.release();await p.close();}
  console.log('PASS keyboard',timing);
}
(async()=>{
  const b=await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const v of [[390,id,'France','England'],[1280,id,'1750','England'],[320,'1278','1750','England'],[1440,oldId,'France','Australia']])await individualFilters(b,...v);
    await superseded(b);
    for(const width of [1280,390])for(const charts of [false,true])await lateLookup(b,width,charts);
    for(const timing of ['before','during','after','repeat','leave'])await redraw(b,timing);
    assert.deepEqual(errors,[]);
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
