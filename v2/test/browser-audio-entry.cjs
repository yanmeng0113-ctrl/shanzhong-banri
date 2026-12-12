// node v2/test/browser-audio-entry.cjs [http://127.0.0.1:18940/]
// 首次进入模拟音频设备不可用，退出再进时恢复。隔离测试档，不接触玩家记录。
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(require.resolve('playwright', {paths: [__dirname, path.resolve(__dirname, '../../test')]}));

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true});
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.addInitScript(() => {
      window.audioOpenAttempts = 0;
      window.AudioContext = class extends AudioContext {
        constructor(...args) {
          if (++window.audioOpenAttempts === 1) throw new DOMException('Device unavailable', 'NotSupportedError');
          super(...args);
        }
      };
    });
    const base = process.argv[2] || 'http://127.0.0.1:18940/';
    await page.goto(new URL('?dev&reset', base).href);
    await page.waitForFunction(() => window.__booted);
    assert.equal(await page.evaluate(() => window.audioOpenAttempts), 0);
    await page.evaluate(() => Store.set('mute', true));
    await page.fill('#nick', '山中客');
    await page.tap('#enter');
    await page.tap('[data-look-id=m_short]');
    await page.tap('#lookConfirm');
    await page.tap('#tripSkip');
    assert.equal(await page.evaluate(() => Game.started && !Sfx.ctx() && Sfx.muted), true);
    await page.tap('#btnMute');
    await page.waitForFunction(() => document.querySelector('#musicStatus').textContent.includes('背景音不可用'));
    await page.tap('#btnExit');
    await page.tap('#exitAccept');
    await page.tap('#enter');
    await page.waitForFunction(() => Game.started && Sfx.ctx()?.state === 'running');
    assert.equal(await page.evaluate(() => window.audioOpenAttempts), 2);
    assert.equal(await page.evaluate(() => Sfx.muted), false);
    assert.deepEqual(errors, []);
    console.log('OK: 进入前无音频上下文、设备不可用仍可进入、静音偏好、再次进入恢复');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode = 1});
