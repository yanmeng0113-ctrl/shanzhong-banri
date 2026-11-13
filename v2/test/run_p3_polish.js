// P3：三尺寸检查山门／小院标识、扫帚与入口、山中记文案。
// 场景出生点仅作视觉与互动的测试前置，不作为完整步行路线证明。
const path = require('path');
const fs = require('fs');
const assert = require('assert/strict');
const {chromium} = require(require.resolve('playwright', {paths: [path.join(__dirname, '../../test')]}));
const base = process.argv[2] || 'http://127.0.0.1:18942/';
const output = path.join(__dirname, '../../shots');
const prefix = 'p3-polish-' + Date.now() + '-';
const reportPath = path.join(output, prefix + 'report.json');
fs.mkdirSync(output, {recursive: true});
console.log('REPORT', reportPath);

(async () => {
 const browser = await chromium.launch();
 const report = {ok: false, cases: {}};
 let context, page, name;
 try {
  for (const [label, width, height] of [['desktop', 1280, 800], ['mobile390', 390, 844], ['mobile375', 375, 667]]) {
   name = label;
   const mobile = width < 500;
   context = await browser.newContext({viewport: {width, height}, isMobile: mobile, hasTouch: mobile});
   page = await context.newPage();
   const errors = [];
   page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
   page.on('pageerror', err => errors.push(String(err)));
   const click = async selector => mobile ? page.locator(selector).first().tap() : page.locator(selector).first().click();
   const screenshot = async stage => page.screenshot({path: path.join(output, prefix + label + '-' + stage + '.png')});
   const scene = async (map, spawn) => {
    await page.evaluate(({map, spawn}) => Game.game.scene.getScene('World').scene.restart({map, spawn}), {map, spawn});
    await page.waitForFunction(id => window.__world && __world.mapId === id && __world.hero, map);
    await page.waitForTimeout(600);
   };
   const sceneTexts = () => page.evaluate(() => __world.children.list.filter(item => typeof item.text === 'string' && item.visible).map(item => ({text: item.text, x: item.x, y: item.y})));
   await page.goto(base + '?dev&reset&days=1&date=2026-11-12&hour=10');
   await page.waitForFunction(() => window.__booted);
   await page.fill('#nick', '山中客');
   await click('#enter');
   if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
   await page.waitForFunction(() => window.__world && __world.hero);
   if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
   if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
   // 等开场提示自然消失后检查牌匾，避免把被暂时遮住的截图当作可读证据。
   await page.waitForFunction(() => document.getElementById('hint').classList.contains('hidden') && !document.getElementById('toast').classList.contains('on'), null, {timeout: 18000});
   // 本专项隔离测试牌匾与扫帚；将两处标记为已到访，避免切图后重复出现首次区域提示。
   await page.evaluate(() => {const v = Store.get('visited', []); for (const id of ['outer', 'court']) if (!v.includes(id)) v.push(id); Store.set('visited', v);});

   assert.equal(await page.locator('#btnBag').innerText(), '山中记');
   assert.equal(await page.locator('#btnBag').getAttribute('aria-label'), '山中记');
   await click('#btnBag');
   assert.match(await page.locator('#bag').innerText(), /山中记/);
   await click('#lookOpen');
   assert.match(await page.locator('#lookPicker').innerText(), /山中记/);
   await click('#lookCancel');
   await click('#bag .x');

   await scene('outer', {x: 190, y: 260, face: 'up'});
   const outerTexts = await sceneTexts();
   assert(outerTexts.some(t => t.text.includes('云栖小院') && t.x > 170 && t.x < 310 && t.y < 170), '山门匾额应清楚标出虚构地点');
   assert.equal(await page.locator('#hint').isVisible(), false);
   assert.equal(await page.locator('#toast').evaluate(el => el.classList.contains('on')), false);
   await screenshot('outer');

   // 真正走动让镜头跟随，观察出口路牌接近屏幕顶部时是否被 HUD / 互动键遮住。
   const signPosition = () => page.evaluate(() => {
    const sign = __world.signs.find(item => item.text.includes('云栖小院'));
    if (!sign || !sign.visible) return null;
    const b = sign.getBounds(), cam = __world.cameras.main, r = document.querySelector('#game canvas').getBoundingClientRect();
    const box = {left: r.left + (b.left-cam.worldView.x)*cam.zoom, right: r.left + (b.right-cam.worldView.x)*cam.zoom,
     top: r.top + (b.top-cam.worldView.y)*cam.zoom, bottom: r.top + (b.bottom-cam.worldView.y)*cam.zoom};
    const controls = ['#who', '#hud .btns', '#act', '#hint'].map(selector => {
     const el = document.querySelector(selector), style = getComputedStyle(el), rect = el.getBoundingClientRect();
     return {selector, visible: style.display !== 'none' && style.visibility !== 'hidden' && +style.opacity > 0 && rect.width > 0 && rect.height > 0,
      left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom};
    });
    const anchorTop = r.top + (sign.signAnchor.y - sign.originY * sign.displayHeight - cam.worldView.y) * cam.zoom;
    return {box, controls, anchorTop};
   });
   let nearTop = null;
   await page.keyboard.down('ArrowDown');
   try {
    for (let i = 0; i < 60; i++) {
     await page.waitForTimeout(100);
     const current = await signPosition();
     if (current && current.anchorTop <= 42 && current.box.bottom > 0) { nearTop = current; break; }
    }
   } finally { await page.keyboard.up('ArrowDown'); }
   assert(nearTop, '角色实际走动后应能观察到接近顶部的山门路牌');
   await screenshot('outer-sign-top');
   const overlap = nearTop.controls.filter(c => c.visible && c.left < nearTop.box.right && c.right > nearTop.box.left && c.top < nearTop.box.bottom && c.bottom > nearTop.box.top);
   assert.deepEqual(overlap, [], '顶部路牌不应被 HUD 或互动按钮遮挡：' + JSON.stringify({sign:nearTop.box, overlap}));

   await scene('court', {x: 300, y: 320, face: 'up'});
   const courtTexts = await sceneTexts();
   assert(courtTexts.some(t => t.text.includes('云栖小院') && t.y < 260), '小院殿前匾额应可读');
   assert(courtTexts.some(t => t.text.includes('求签') && t.y > 270 && t.y < 390), '香炉旁应有清晰的求签指示');
   await screenshot('court-labels');
   const eastSign = await page.evaluate(() => {
    const sign = __world.signs.find(s => s.text.includes('东院'));
    if (!sign) return null;
    const b = sign.getBounds(), cam = __world.cameras.main, r = document.querySelector('#game canvas').getBoundingClientRect();
    return {visible: sign.visible, left: r.left + (b.left - cam.worldView.x) * cam.zoom,
     right: r.left + (b.right - cam.worldView.x) * cam.zoom,
     top: r.top + (b.top - cam.worldView.y) * cam.zoom,
     bottom: r.top + (b.bottom - cam.worldView.y) * cam.zoom,
     canvas: {left: r.left, right: r.right, top: r.top, bottom: r.bottom}};
   });
   assert(eastSign, '小院应有东院路牌');
   const intersects = eastSign.right > eastSign.canvas.left && eastSign.left < eastSign.canvas.right && eastSign.bottom > eastSign.canvas.top && eastSign.top < eastSign.canvas.bottom;
   if (mobile) assert(intersects && eastSign.visible, '移动端该位置应看到东院路牌：' + JSON.stringify(eastSign));
   if (intersects && eastSign.visible) assert(eastSign.left >= eastSign.canvas.left && eastSign.right <= eastSign.canvas.right && eastSign.top >= eastSign.canvas.top && eastSign.bottom <= eastSign.canvas.bottom,
    '视野边缘的东院路牌应完整显示：' + JSON.stringify(eastSign));

   await scene('court', {x: 110, y: 510, face: 'up'});
   const broom = await page.evaluate(() => {
    const item = __world.children.list.find(obj => obj.texture && obj.texture.key === 'spr_broom');
    return item && {x: item.x, y: item.y, originY: item.originY};
   });
   assert(broom && broom.x >= 45 && broom.x <= 100 && broom.y >= 460 && broom.y <= 510, '扫帚应在银杏树根附近');
   assert.equal(broom.originY, 1, '扫帚支点应在底部');
   await screenshot('broom');
   const point = await page.evaluate(({x, y}) => {
    const cam = __world.cameras.main, r = document.querySelector('#game canvas').getBoundingClientRect();
    return {x: r.left + (x - cam.worldView.x) * cam.zoom, y: r.top + (y - cam.worldView.y) * cam.zoom};
   }, broom);
   if (mobile) await page.touchscreen.tap(point.x, point.y); else await page.mouse.click(point.x, point.y);
   await page.waitForFunction(() => __world.hot && __world.hot.id === 'sweep', null, {timeout: 15000});
   // 互动按钮有呼吸动画；确认中心未被遮挡后发真实指针，避免等待动画静止。
   const actPoint = await page.evaluate(() => {
    const el = document.getElementById('act'), r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y);
    return {x, y, visible: r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden', hit: hit === el || el.contains(hit)};
   });
   assert(actPoint.visible && actPoint.hit, '扫叶按钮应可见且未被遮挡');
   if (mobile) await page.touchscreen.tap(actPoint.x, actPoint.y); else await page.mouse.click(actPoint.x, actPoint.y);
   await page.waitForFunction(() => Game.mg === 'sweep', null, {timeout: 10000});
   assert.deepEqual(errors, []);
   report.cases[label] = {ok: true, errors, broom};
   await context.close(); context = null;
  }
  report.ok = true;
 } catch (error) {
  report.error = String(error && error.stack || error);
  if (page) await page.screenshot({path: path.join(output, prefix + name + '-failure.png')}).catch(() => {});
  process.exitCode = 1;
 } finally {
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  if (context) await context.close();
  await browser.close();
 }
})().catch(err => { console.error(err); process.exitCode = 1; });
