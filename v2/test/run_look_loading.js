// 慢网速下，角色资源就绪前不能打开使用这些资源的选角界面。
const path = require('path');
const assert = require('assert/strict');
const {chromium} = require(require.resolve('playwright', {paths: [path.join(__dirname, '../../test')]}));
const base = process.argv[2] || 'http://127.0.0.1:18940/';

(async () => {
  const browser = await chromium.launch();
  let release;
  const blocked = new Promise(resolve => { release = resolve; });
  try {
    const page = await browser.newPage({viewport: {width: 375, height: 667}});
    let requested;
    const firstRequest = new Promise(resolve => { requested = resolve; });
    await page.route('**/assets/looks/**', async route => {
      requested();
      await blocked;
      await route.continue();
    });
    await page.goto(base + '?dev&reset&days=1', {waitUntil: 'domcontentloaded'});
    await firstRequest;
    assert.equal(await page.evaluate(() => !!window.__booted), false, '角色素材仍在加载');
    await page.fill('#nick', '山中客');
    await page.click('#enter');
    assert.equal(await page.locator('#lookPicker').isVisible(), false, '素材未就绪不能打开选角');
    release();
    await page.waitForFunction(() => window.__booted, null, {timeout: 15000});
    await page.click('#enter');
    assert.equal(await page.locator('#lookPicker').isVisible(), true, '加载完成后可以正常选角');
    console.log('slow-loading look entry: PASS');
  } finally {
    release();
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
