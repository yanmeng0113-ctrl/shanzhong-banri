// node v2/test/browser-prayer-ledger.cjs http://127.0.0.1:18956/
// 只通过触控开合记录。断言前不得对首行调用会触发自动滚动的 Playwright 操作。
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium,devices} = require(require.resolve('playwright',{paths:[__dirname,path.resolve(__dirname,'../../test')]}));

async function check(browser,url,profile) {
  const ctx = await browser.newContext({...devices[profile],locale:'zh-CN'});
  try {
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(url);
    await page.fill('#nick','听松');
    await page.tap('#enter:enabled');
    await page.tap('[data-look-id=m_band]');
    await page.tap('#lookConfirm');
    await page.tap('#tripSkip');
    await page.waitForFunction(()=>window.__world?.hero);
    await page.evaluate(()=>Game.startMinigame('qin'));
    await page.fill('.prayer-form input','家人');
    await page.tap('.prayer-form button');
    await page.tap('.prayer-actions > button:first-of-type:enabled');
    const summary = '.prayer-ledger summary';
    const sheet = '.prayer-sheet-control';
    await page.waitForSelector(sheet+':enabled');
    const counts = ()=>page.evaluate(()=>Prayer.list().map(p=>[p.candles,p.papers]));
    assert.deepEqual(await counts(),[[1,0]]);
    for (let i=0;i<2;i++) {
      await page.tap(summary);
      await page.waitForSelector(sheet+':disabled');
      await page.waitForSelector('.prayer-ledger li');
      const state = await page.evaluate(()=>{
        const panel = document.querySelector('.prayer-panel');
        const first = panel.querySelector('.prayer-ledger li');
        const r = first.getBoundingClientRect();
        const top = panel.getBoundingClientRect().top+panel.clientTop;
        return {
          fits:r.top>=top-0.5 && r.bottom<=top+panel.clientHeight+0.5,
          hit:first.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),
          scroll:panel.scrollTop,overflow:panel.scrollHeight-panel.clientHeight
        };
      });
      assert.ok(state.fits && state.hit,profile+' 首条记录被遮挡 '+JSON.stringify(state));
      if (state.overflow===0) assert.equal(state.scroll,0);
      await page.tap(summary);
      await page.waitForSelector(sheet+':enabled');
      assert.deepEqual(await counts(),[[1,0]]);
      console.log('PASS',profile,i+1,state);
    }
    assert.deepEqual(errors,[]);
  } finally { await ctx.close(); }
}

(async()=>{
  const url = new URL('?dev&reset',process.argv[2]||'http://127.0.0.1:18956/').href;
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try {
    for (const name of ['iPhone SE','iPhone 14','Pixel 5','Pixel 7']) await check(browser,url,name);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
