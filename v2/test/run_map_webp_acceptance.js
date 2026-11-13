// Browser acceptance: run serially only when scheduled by the coordinator.
// node v2/test/run_map_webp_acceptance.js [baseURL]
const path = require('path');
const fs = require('fs');
const assert = require('assert/strict');
const {chromium} = require(require.resolve('playwright', {paths: [path.join(__dirname, '../../test')]}));
const base = (process.argv[2] || 'http://127.0.0.1:18943/').replace(/\/$/, '');
const out = path.join(__dirname, '../../shots');
const prefix = (process.env.PREFIX || 'webp-acceptance-') + Date.now() + '-';
const reportPath = path.join(out, prefix + 'report.json');
const mapIds = ['foot', 'outer', 'court', 'east', 'dao'];
const sizes = [['desktop', 1280, 800], ['mobile390', 390, 844], ['mobile375', 375, 667]];
fs.mkdirSync(out, {recursive: true});
const report = {base, at: new Date().toISOString(), ok: false, cases: {}};
const writeReport = () => fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log('REPORT', reportPath);

async function open(browser, viewport, mobile) {
  const context = await browser.newContext({viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1});
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const evidence = {consoleErrors: [], pageErrors: [], requests: [], shots: []};
  page.on('console', m => {if (m.type() === 'error') evidence.consoleErrors.push({text: m.text(), url: m.location().url});});
  page.on('pageerror', e => evidence.pageErrors.push(String(e)));
  page.on('request', r => {const u = new URL(r.url());if (u.pathname.includes('/assets/')) evidence.requests.push(u.pathname);});
  return {context, page, evidence};
}
async function screenshot(page, evidence, name) {
  const file = path.join(out, prefix + name + '.png');
  await page.screenshot({path: file});evidence.shots.push(file);
}
async function waitBoot(page) {
  await page.goto(base + '/?dev&reset&days=1&date=2026-11-12&hour=10', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window.__booted, null, {timeout: 30000});
}
async function enter(page, mobile) {
  const click = async selector => {const target = page.locator(selector).first();if (mobile) await target.tap();else await target.click();};
  await page.fill('#nick', '山中客');await click('#enter');
  if (await page.locator('#lookPicker').isVisible()) {await click('[data-look-id="m_short"]');await click('#lookConfirm');}
  await page.waitForFunction(() => window.__world && window.__world.hero, null, {timeout: 20000});
  if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
  if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
  return click;
}
async function faultCase(browser, name, mode) {
  const {context, page, evidence} = await open(browser, {width: 375, height: 667}, true);
  report.cases[name] = evidence;
  try {
    const expectedWebps = mode === 'bothFail' ? ['foot'] : mapIds;
    await page.route('**/assets/map_*', async route => {
      const url = new URL(route.request().url());
      const file = url.pathname.split('/').pop();
      if (expectedWebps.some(id => file === `map_${id}.webp`)) {
        if (mode === 'corrupt') return route.fulfill({status:200, contentType:'image/webp', body:'invalid image content'});
        return route.abort('failed');
      }
      if (mode === 'bothFail' && file === 'map_foot.png') return route.abort('failed');
      return route.continue();
    });
    if (mode === 'otherFail') await page.route('**/assets/hero_sheet.png', route => route.abort('failed'));
    await waitBoot(page);
    if (mode === 'network' || mode === 'corrupt') {
      assert.deepEqual(await page.evaluate(() => window.__assetErrors), []);
      for (const id of mapIds) {
        assert(evidence.requests.some(p => p.endsWith(`/map_${id}.webp`)), `${id} WebP was requested`);
        assert(evidence.requests.some(p => p.endsWith(`/map_${id}.png`)), `${id} PNG fallback was requested`);
        assert(await page.evaluate(key => Game.game.textures.exists(key), `map_${id}`), `${id} texture exists`);
      }
      await enter(page, true);
      assert.equal(await page.evaluate(() => window.__world.mapId), 'foot');
    } else {
      const failed = mode === 'bothFail' ? 'map_foot' : 'hero_src';
      assert((await page.evaluate(() => window.__assetErrors)).includes(failed), `${failed} remains fatal`);
      if (mode === 'bothFail') assert(evidence.requests.some(p => p.endsWith('/map_foot.png')), 'PNG retry was requested');
      await page.fill('#nick', '山中客');await page.locator('#enter').tap();
      assert.match(await page.locator('#nickErr').innerText(), /未能载入/);
      assert.equal(await page.locator('#lookPicker').isVisible(), false);
      assert.equal(await page.evaluate(() => !!window.__world), false);
    }
    assert.deepEqual(evidence.pageErrors, [], 'no uncaught JavaScript exceptions');
    // Network errors for deliberately aborted requests are recorded, not treated as a clean console.
    await screenshot(page, evidence, name);
    evidence.ok = true;
  } finally {await context.close();writeReport();}
}
async function visualCase(browser, name, width, height) {
  const mobile = width < 500;
  const {context, page, evidence} = await open(browser, {width, height}, mobile);
  report.cases[name] = evidence;
  try {
    await waitBoot(page);
    assert.deepEqual(await page.evaluate(() => window.__assetErrors), []);
    const click = await enter(page, mobile);
    // Test setup unlocks direct travel; the actual map and travel controls are clicked/tapped.
    await page.evaluate(() => {Store.set('visited', ['foot','outer','court','east','dao']);Store.set('dao_guide', 1);});
    for (const id of mapIds) {
      const state = await page.evaluate(key => {
        const tex = Game.game.textures.get(key), source = tex && tex.getSourceImage();
        return {exists: Game.game.textures.exists(key), width: source && source.width, height: source && source.height};
      }, 'map_' + id);
      assert(state.exists && state.width > 0 && state.height > 0, `${id} map texture is present`);
    }
    await screenshot(page, evidence, `${name}-foot`);
    for (const id of ['outer', 'court', 'east', 'dao']) {
      await click('#btnMap');
      if (id === 'outer') await screenshot(page, evidence, `${name}-panorama`);
      const travel = page.locator(`.mpGo[data-go="${id}"]`);
      await travel.scrollIntoViewIfNeeded();
      if (mobile) await travel.tap();else await travel.click();
      await page.waitForFunction(expected => window.__world && window.__world.mapId === expected && window.__world.hero, id, {timeout: 20000});
      await screenshot(page, evidence, `${name}-${id}`);
    }
    assert.deepEqual(evidence.pageErrors, [], 'no uncaught JavaScript exceptions');
    assert.deepEqual(evidence.consoleErrors, [], 'healthy run must have zero console errors');
    evidence.ok = true;
  } finally {await context.close();writeReport();}
}
(async () => {
  const browser = await chromium.launch();
  try {
    for (const [name, mode] of [['webp-network','network'], ['webp-corrupt','corrupt'], ['both-formats-fail','bothFail'], ['other-asset-fail','otherFail']]) await faultCase(browser, name, mode);
    for (const [name, width, height] of sizes) await visualCase(browser, name, width, height);
    report.ok = true;
  } finally {await browser.close();writeReport();}
})().catch(error => {report.error = String(error && error.stack || error);writeReport();console.error(error);process.exitCode = 1;});
