// node v2/test/browser-map-dialog.cjs [http://127.0.0.1:18940/]
// 仅操作新上下文中的隔离测试档。可用 CHROMIUM_PATH 指定系统浏览器。
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(require.resolve('playwright', {paths: [__dirname, path.resolve(__dirname, '../../test')]}));

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage({viewport:{width:667,height:375}, isMobile:true, hasTouch:true});
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    const focus = id => page.waitForFunction(id => document.activeElement.id === id, id);
    const base = process.argv[2] || 'http://127.0.0.1:18940/';
    await page.goto(new URL('?dev&reset', base).href);
    await page.fill('#nick', '山中客');
    await page.tap('#enter');
    await page.tap('[data-look-id=m_short]');
    await page.tap('#lookConfirm');
    await page.tap('#tripSkip');
    await page.evaluate(() => {
      Game.coachDone();
      const draw = Mini.draw;
      let draws = 0;
      try {
        Mini.draw = () => {draws++};
        Mini.tick(Mini.t + 100);
      } finally {Mini.draw = draw}
      if (!Mini.cv.clientWidth && draws) throw Error('隐藏小地图仍在重绘');
      Game.startMinigame('rain');
    });
    await page.tap('#mgMap');
    await page.waitForSelector('#map');
    assert.equal(await page.evaluate(() => Game._mapPausedMg), 'rain');
    assert.equal(await page.evaluate(() => document.activeElement.matches('[data-close="map"]')), true);
    await page.keyboard.press('Shift+Tab');
    await focus('mapDirectoryToggle');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.matches('[data-close="map"]')), true);
    for (const [width,height] of [[667,375],[844,390],[375,667],[390,844],[1280,800]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(() => { document.querySelector('#map').scrollTop = 0 });
      assert.ok(await page.evaluate(() => {
        const b = document.querySelector('#mapDirectoryToggle'), r = b.getBoundingClientRect();
        return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2) === b;
      }), '地图目录不可点击 '+width+'×'+height);
      await page.tap('#mapDirectoryToggle');
      await page.waitForSelector('#mapBody .mpGo');
      await page.tap('#mapDirectoryToggle');
    }
    await page.tap('#mapExit');
    await focus('exitCancel');
    await page.tap('#exitCancel');
    await focus('mapExit');
    assert.equal(await page.evaluate(() => Game._mapOpen && !Game.game.scene.isActive('Rain')), true);
    await page.keyboard.press('Escape');
    await focus('mgMap');
    await page.waitForFunction(() => Game.game.scene.isActive('Rain'));
    await page.tap('#mgMap');
    await page.tap('#mapExit');
    await page.tap('#exitAccept');
    await page.waitForSelector('#login');
    assert.equal(await page.evaluate(() => !Game.started && !Game.mg && !Game._mapPausedMg), true);
    assert.deepEqual(errors, []);
    console.log('OK: 地图横竖屏、焦点、静坐暂停与恢复、离开确认、隐藏小地图');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode = 1});
