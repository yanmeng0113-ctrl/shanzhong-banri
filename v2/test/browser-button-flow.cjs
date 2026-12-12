// 在独立测试档中检查触控、键盘与活动面板的焦点交接。
// node v2/test/browser-button-flow.cjs http://127.0.0.1:18940/
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(require.resolve('playwright', {paths:[__dirname,path.resolve(__dirname,'../../test')]}));

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const focused = selector => page.waitForSelector(selector+':focus', {timeout:4000});
    const holdEnter = async () => {
      for(let i=0;i<4;i++) await page.keyboard.down('Enter');
      await page.keyboard.up('Enter');
    };
    const base = process.argv[2] || 'http://127.0.0.1:18940/';
    await page.goto(new URL('?dev&reset&days=7',base).href);
    await page.fill('#nick','山中客');
    await page.tap('#enter:enabled');
    await page.tap('[data-look-id=m_short]');
    await page.tap('#lookConfirm');
    await page.tap('#tripSkip');

    await page.tap('#btnBag');
    await focused('#bag [data-tab=robe][aria-pressed=true]');
    await page.tap('#bag [data-tab=save]');
    assert.equal(await page.getAttribute('#bag [data-tab=robe]','aria-pressed'),'false');
    await page.tap('#bag [data-tab=robe]');
    const robe = page.locator('#bag .sw:not(.cur):not(.lock)').first();
    const id = await robe.getAttribute('data-id');
    await robe.focus();
    await page.keyboard.press('Space');
    await focused('#bag .sw.cur[data-id="'+id+'"][aria-pressed=true]');
    await page.focus('#overlayExit');
    await page.keyboard.press('Tab');
    await focused('[data-close=bag]');
    await page.keyboard.press('Shift+Tab');
    await focused('#overlayExit');
    await page.keyboard.press('Enter');
    await focused('#exitCancel');
    await page.keyboard.press('Escape');
    await focused('#overlayExit');
    await page.evaluate(() => Game.coach(true));
    await page.keyboard.press('Escape');
    await focused('#btnBag');

    await page.tap('#btnMap');
    await page.waitForSelector('#mapZoomOut:disabled');
    for(let i=0;i<7;i++) await page.tap('#mapZoomIn');
    assert.ok(await page.isDisabled('#mapZoomIn'));
    await page.tap('#mapReset');
    assert.ok(await page.isDisabled('#mapZoomOut'));
    assert.ok(await page.isEnabled('#mapZoomIn'));
    await page.keyboard.press('Escape');
    await focused('#btnMap');

    await page.evaluate(() => Game.startMinigame('rain'));
    await page.tap('#mgBtnRow [data-id=m5]');
    assert.equal(await page.getAttribute('#mgBtnRow [data-id=m5]','aria-pressed'),'true');
    await page.focus('#mgBtnRow [data-id=start]');
    await holdEnter();
    await focused('#mgBtnRow [data-id=rise]');
    await page.keyboard.press('Enter');
    await focused('#resClose');
    for(const id of ['overlayMute','overlayExit','resClose']){
      await page.keyboard.press('Tab');
      await focused('#'+id);
    }
    assert.ok(await page.evaluate(() => document.getElementById('mg').inert && __rain.state==='done'));
    await page.keyboard.press('Enter');
    await focused('#btnMap');
    assert.ok(await page.evaluate(() => !Game.mg));

    await page.evaluate(() => Game.startMinigame('qin'));
    await page.fill('.prayer-form input','家人');
    const candle = '.prayer-actions > button:first-of-type';
    const paper = '.prayer-sheet-control';
    const ledger = '.prayer-ledger summary';
    const counts = () => page.evaluate(() => Prayer.list().map(p => [p.candles,p.papers]));
    await holdEnter();
    await focused(candle);
    assert.deepEqual(await counts(),[[0,0]]);
    await page.tap(ledger);
    await page.waitForSelector(candle+':disabled');
    await page.tap(ledger);
    await page.focus(candle+':enabled');
    await holdEnter();
    await focused(paper);
    assert.deepEqual(await counts(),[[1,0]]);
    await page.tap(ledger);
    await page.waitForSelector(paper+':disabled');
    await page.tap(ledger);
    await page.tap(paper+':enabled');
    assert.deepEqual(await counts(),[[1,1]]);
    assert.deepEqual(errors,[]);
    console.log('OK: 山中记换袍与焦点、退出与提示、地图缩放边界、听雨结算隔离、祈愿记录与长按');
  } finally {
    await browser.close();
  }
})().catch(e => {console.error(e); process.exitCode=1});
