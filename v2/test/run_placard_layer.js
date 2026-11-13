// 香炉旁标识与人物重叠时的人物遮挡；出生点仅用于隔离该视觉站位。
const path = require('path'), fs = require('fs'), assert = require('assert/strict');
const {chromium} = require(require.resolve('playwright', {paths: [path.join(__dirname, '../../test')]}));
const base = process.argv[2] || 'http://127.0.0.1:18942/';
const out = path.join(__dirname, '../../shots'), prefix = 'placard-layer-' + Date.now() + '-';
fs.mkdirSync(out, {recursive: true});
const reportPath = path.join(out, prefix + 'report.json');
console.log('REPORT', reportPath);
(async () => {
 const browser = await chromium.launch(), report = {ok: false, cases: {}};
 let context;
 try {
  for (const [name, width, height] of [['desktop', 1280, 800], ['mobile390', 390, 844], ['mobile375', 375, 667]]) {
   const mobile = width < 500;
   context = await browser.newContext({viewport: {width, height}, isMobile: mobile, hasTouch: mobile});
   const page = await context.newPage(), errors = [];
   page.on('console', m => {if (m.type() === 'error') errors.push(m.text());});
   page.on('pageerror', e => errors.push(String(e)));
   const click = async selector => mobile ? page.locator(selector).first().tap() : page.locator(selector).first().click();
   await page.goto(base + '?dev&reset&days=1&date=2026-11-12&hour=10');
   await page.waitForFunction(() => window.__booted);
   await page.fill('#nick', '山中客'); await click('#enter');
   if (await page.locator('#lookPicker').isVisible()) {await click('[data-look-id="m_short"]'); await click('#lookConfirm');}
   await page.waitForFunction(() => window.__world && __world.hero);
   if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
   if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
   await page.evaluate(() => Game.game.scene.getScene('World').scene.restart({map:'court',spawn:{x:289,y:322,face:'down'}}));
   await page.waitForFunction(() => __world && __world.mapId === 'court' && __world.hero);
   await page.waitForTimeout(600);
   const state = await page.evaluate(() => {
    const hero = __world.hero, label = __world.children.list.find(item => item.text === '求签');
    if (!label) return null;
    const a = hero.getBounds(), b = label.getBounds();
    return {hero: {x:hero.x,y:hero.y,depth:hero.depth}, label: {x:label.x,y:label.y,depth:label.depth},
     overlap:a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top};
   });
   await page.screenshot({path:path.join(out,prefix+name+'.png')});
   report.cases[name] = {state, errors};
   assert(state && state.overlap, '测试必须让角色与标识实际重叠');
   assert(state.hero.depth > state.label.depth, '靠近求签标识的角色应绘制在标识前面：' + JSON.stringify(state));
   assert.deepEqual(errors, []);
   report.cases[name].ok = true;
   await context.close(); context = null;
  }
  report.ok = true;
 } catch (error) { report.error = String(error && error.stack || error); process.exitCode = 1; }
 finally {fs.writeFileSync(reportPath, JSON.stringify(report, null, 2)); if (context) await context.close(); await browser.close();}
})().catch(err => {console.error(err); process.exitCode = 1;});
