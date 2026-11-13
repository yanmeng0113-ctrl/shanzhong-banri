// 键盘焦点与 localStorage 写入失败的可用性检查。
const path = require('path');
const assert = require('assert/strict');
const {chromium} = require(require.resolve('playwright', {paths: [path.join(__dirname, '../../test')]}));
const base = process.argv[2] || 'http://127.0.0.1:18940/';

(async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({viewport: {width: 375, height: 667}});
    await context.addInitScript(() => {
      Storage.prototype.setItem = function () { throw new DOMException('denied', 'QuotaExceededError'); };
    });
    const page = await context.newPage();
    await page.goto(base + '?dev&days=1&date=2026-11-12&hour=10');
    await page.waitForFunction(() => window.__booted);
    await page.fill('#nick', '山中客');
    await page.click('#enter');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.lookId), 'm_short', '打开选择器后应聚焦第一个选项');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.skin), 'deep', '反向 Tab 应留在选择器内');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.lookId), 'm_short', 'Tab 应留在选择器内');
    await page.locator('[data-look-id="m_short"]').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.lookId), 'm_short', '更换形象后应保留焦点');
    await page.locator('[data-skin="medium"]').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.skin), 'medium', '更换肤色后应保留焦点');
    await page.click('#lookConfirm');
    await page.waitForFunction(() => window.__world && window.__world.hero, null, {timeout: 5000});
    assert.equal(await page.locator('#lookPicker').isVisible(), false, '存储失败时仍能进入');
    assert.equal(await page.evaluate(() => Look.current().id), 'm_short');
    console.log('look resilience: PASS');
    await context.close();
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
