// 新玩家选择与旧存档兼容。依次运行，截图与报告写入 shots/。
const path = require('path');
const fs = require('fs');
const assert = require('assert/strict');
const {chromium} = require(require.resolve('playwright', {paths: [path.join(__dirname, '../../test')]}));
const base = process.argv[2] || 'http://127.0.0.1:18940/';
const prefix = (process.env.PREFIX || 'look-') + Date.now() + '-';
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, {recursive: true});
const reportPath = path.join(out, prefix + 'report.json');
console.log('REPORT', reportPath);
const sizes = [['desktop', 1280, 800], ['mobile390', 390, 844], ['mobile375', 375, 667]];

async function run() {
  const browser = await chromium.launch();
  const report = {ok: false, cases: {}};
  try {
    for (const [name, width, height] of sizes) {
      const context = await browser.newContext({viewport: {width, height}, isMobile: width < 500, hasTouch: width < 500});
      const page = await context.newPage();
      const errors = [];
      const click = async selector => {
        const target = page.locator(selector).first();
        if (width < 500) await target.tap(); else await target.click();
      };
      const checkTexture = async (id, kind) => {
        const mismatches = await page.evaluate(([lookId, pose]) => {
          const scene = pose === 'walk' ? __world : pose === 'sit' ? __zen : __taiji;
          const rendered = pose === 'walk' ? scene.robe : pose === 'sit' ? scene.sitTex : scene.robe;
          const source = Game.game.textures.get('look_' + lookId + '_' + pose).getSourceImage();
          const canvas = document.createElement('canvas');canvas.width=rendered.w;canvas.height=rendered.h;
          const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0);
          // 使用所选肤色计算期望纹理；肤色算法自身由 test_look_skin.py 独立验证。
          const expectedImage=ctx.getImageData(0,0,rendered.w,rendered.h);
          Look.tintSkin(expectedImage,rendered.mask,Look.current().skin);
          const expected=expectedImage.data;
          const actual=rendered.tex.context.getImageData(0,0,rendered.w,rendered.h).data;
          let count=0;
          for(let i=0;i<actual.length;i+=4){
            if(rendered.mask[i+3])continue;
            if(actual[i]!==expected[i]||actual[i+1]!==expected[i+1]||actual[i+2]!==expected[i+2]||actual[i+3]!==expected[i+3])count++;
          }
          return count;
        }, [id, kind]);
        assert.equal(mismatches, 0, `${id} 的 ${kind} 场景应使用所选精灵表`);
      };
      page.on('console', message => {if (message.type() === 'error') errors.push(message.text());});
      page.on('pageerror', error => errors.push(String(error)));
      await page.goto(base + '?dev&days=1&date=2026-11-12&hour=10');
      await page.waitForFunction(() => window.__booted);
      await page.fill('#nick', '山中客');
      await click('#enter');
      assert.equal(await page.locator('#lookPicker').isVisible(), true, '新玩家应看到选角色界面');
      assert.equal(await page.locator('#lookConfirm').isDisabled(), true, '新玩家须主动选择');
      assert.equal(await page.locator('[data-look-gender="male"]').count() >= 2, true);
      assert.equal(await page.locator('[data-look-gender="female"]').count() >= 2, true);
      await page.screenshot({path: path.join(out, prefix + 'picker-' + name + '.png')});
      await click('[data-look-gender="female"]');
      await click('#lookConfirm');
      await page.waitForFunction(() => window.__world && window.__world.hero);
      const state = await page.evaluate(() => ({look: Store.get('look'), robe: Store.get('robe', 'cream')}));
      assert.equal(state.look.gender, 'female');
      assert.equal(state.robe, 'cream');
      await page.screenshot({path: path.join(out, prefix + 'world-' + name + '.png')});
      if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
      if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
      for (const [index, id] of ['m_short', 'm_band', 'f_buns', 'f_long'].entries()) {
        await click('#btnBag');
        await click('#lookOpen');
        await click(`[data-look-id="${id}"]`);
        await click(`[data-skin="${['light', 'medium', 'deep', 'light'][index]}"]`);
        await click('#lookConfirm');
        await click('#bag .x');
        assert.equal(await page.evaluate(() => Store.get('look').id), id);
        await checkTexture(id, 'walk');
        for (const [key, face] of [['ArrowDown', 'down'], ['ArrowLeft', 'left'], ['ArrowRight', 'right'], ['ArrowUp', 'up']]) {
          await page.keyboard.down(key);
          await page.waitForTimeout(100);
          await page.keyboard.up(key);
          assert.equal(await page.evaluate(() => __world.face), face);
        }
        await page.screenshot({path: path.join(out, prefix + id + '-walk-' + name + '.png')});

        await page.evaluate(() => Game.startMinigame('zen'));
        await page.waitForFunction(() => Game.game.scene.isActive('Zen') && window.__zen && __zen.man);
        await click('#mgBtnRow button[data-id="sit"]');
        await page.waitForFunction(() => __zen.sit.visible);
        await checkTexture(id, 'sit');
        await page.screenshot({path: path.join(out, prefix + id + '-sit-' + name + '.png')});
        await click('#mgExit');
        await page.waitForFunction(() => !Game.mg);

        await page.evaluate(() => Game.startMinigame('taiji'));
        await page.waitForFunction(() => Game.game.scene.isActive('Taiji') && window.__taiji && __taiji.state === 'ready');
        await click('#mgBtnRow button[data-id="go"]');
        await page.waitForFunction(() => __taiji.state === 'play' && __taiji.cur && !__taiji.cur.done);
        const direction = await page.evaluate(() => __taiji.cur.d);
        await click(`.taiji-pad button[data-d="${direction}"]`);
        try{await page.waitForFunction(() => __taiji.ok >= 1, null, {timeout: 5000})}
        catch(error){
          await page.screenshot({path:path.join(out,prefix+id+'-exercise-failed-'+name+'.png')});
          console.error('exercise state',await page.evaluate(()=>({state:__taiji.state,cur:__taiji.cur,ok:__taiji.ok,mg:Game.mg})));
          throw error;
        }
        await checkTexture(id, 'exercise');
        await page.screenshot({path: path.join(out, prefix + id + '-exercise-' + name + '.png')});
        await click('#mgExit');
        await page.waitForFunction(() => !Game.mg);
      }
      assert.deepEqual(errors, []);
      report.cases[name] = {newPlayer: true, state, errors};
      await context.close();
    }

    const old = await browser.newContext({viewport: {width: 375, height: 667}});
    await old.addInitScript(() => {
      localStorage.setItem('yq2t_nick', JSON.stringify('旧访客'));
      localStorage.setItem('yq2t_robe', JSON.stringify('greyblue'));
      localStorage.setItem('yq2t_fishbook', JSON.stringify({kept: {n: 1}}));
    });
    const page = await old.newPage();
    await page.goto(base + '?dev&days=3&date=2026-11-12&hour=10');
    await page.waitForFunction(() => window.__booted);
    await page.click('#enter');
    assert.equal(await page.locator('#lookSkip').isVisible(), true, '旧存档可跳过选择');
    await page.click('#lookSkip');
    await page.waitForFunction(() => window.__world && window.__world.hero);
    const state = await page.evaluate(() => ({look: Store.get('look'), robe: Store.get('robe'), fish: Store.get('fishbook')}));
    assert.equal(state.robe, 'greyblue');
    assert.equal(state.fish.kept.n, 1);
    assert.ok(state.look);
    if (await page.locator('#tripSkip').isVisible()) await page.click('#tripSkip');
    if (await page.locator('#coachOk').isVisible()) await page.click('#coachOk');
    await page.evaluate(() => {
      const tex=__world.robe.tex;
      window.__robeBefore=new Uint8ClampedArray(tex.context.getImageData(0,0,tex.width,tex.height).data);
    });
    await page.click('#btnBag');
    await page.click('#lookOpen');
    await page.click('[data-look-id="f_long"]');
    await page.click('[data-skin="deep"]');
    await page.click('#lookConfirm');
    const changed = await page.evaluate(() => {
      const robe=__world.robe, now=robe.tex.context.getImageData(0,0,robe.w,robe.h).data;
      let robeDifferences=0,otherDifferences=0;
      for(let i=0;i<now.length;i+=4){
        const differs=now[i]!==__robeBefore[i]||now[i+1]!==__robeBefore[i+1]||now[i+2]!==__robeBefore[i+2]||now[i+3]!==__robeBefore[i+3];
        if(differs){if(robe.mask[i+3])robeDifferences++;else otherDifferences++}
      }
      return {look:Store.get('look'),robe:Store.get('robe'),fish:Store.get('fishbook'),robeDifferences,otherDifferences};
    });
    assert.equal(changed.look.id, 'f_long');
    assert.equal(changed.look.skin, 'deep');
    assert.equal(changed.robe, 'greyblue');
    assert.equal(changed.fish.kept.n, 1);
    assert.equal(changed.robeDifferences, 0, '切换形象或肤色不能改变袍色区域');
    assert.ok(changed.otherDifferences > 0, '更换后画面应发生变化');
    await page.evaluate(() => {
      const tex=__world.robe.tex;
      window.__toneDeep=new Uint8ClampedArray(tex.context.getImageData(0,0,tex.width,tex.height).data);
    });
    await page.click('#lookOpen');
    await page.click('[data-skin="light"]');
    await page.click('#lookConfirm');
    const toneDifference = await page.evaluate(() => {
      const robe=__world.robe, now=robe.tex.context.getImageData(0,0,robe.w,robe.h).data;
      let skin=0,robePixels=0;
      for(let i=0;i<now.length;i+=4){
        if(now[i]!==__toneDeep[i]||now[i+1]!==__toneDeep[i+1]||now[i+2]!==__toneDeep[i+2]){
          if(robe.mask[i+3])robePixels++;else skin++;
        }
      }
      return {skin,robePixels};
    });
    assert.ok(toneDifference.skin > 0, '肤色选择应改变人物');
    assert.equal(toneDifference.robePixels, 0, '肤色选择不能改变袍色');
    await page.click('#lookOpen');
    await page.click('[data-skin="deep"]');
    await page.click('#lookConfirm');
    await page.waitForTimeout(1600);
    await page.evaluate(() => {
      const tex=__world.robe.tex;
      window.__beforeRobeChange=new Uint8ClampedArray(tex.context.getImageData(0,0,tex.width,tex.height).data);
    });
    await page.click('#robeList .sw[data-id="cream"]');
    await page.waitForTimeout(1600);
    const robeChange=await page.evaluate(() => {
      const robe=__world.robe, now=robe.tex.context.getImageData(0,0,robe.w,robe.h).data;
      let robePixels=0,otherPixels=0;
      for(let i=0;i<now.length;i+=4){
        if(now[i]!==__beforeRobeChange[i]||now[i+1]!==__beforeRobeChange[i+1]||now[i+2]!==__beforeRobeChange[i+2]){
          if(robe.mask[i+3])robePixels++;else otherPixels++;
        }
      }
      return {robePixels,otherPixels};
    });
    assert.ok(robeChange.robePixels > 0, '切换袍色应改变袍子');
    assert.equal(robeChange.otherPixels, 0, '切换袍色不能改变皮肤、头发或发饰');
    await page.click('#robeList .sw[data-id="greyblue"]');
    await page.waitForTimeout(1600);
    await page.reload();
    await page.waitForFunction(() => window.__booted);
    await page.click('#enter');
    await page.waitForFunction(() => window.__world && window.__world.hero);
    assert.equal(await page.locator('#lookPicker').isVisible(), false, '已选择的存档不应重复询问');
    assert.equal(await page.evaluate(() => Store.get('look').id), 'f_long');
    report.cases.oldSave = state;
    report.cases.oldSaveAfterChange = changed;
    report.cases.toneDifference = toneDifference;
    report.cases.robeChange = robeChange;
    await old.close();
    report.ok = true;
  } finally {
    await browser.close();
  }
  return report;
}

run().then(report => {
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}).catch(error => {
  fs.writeFileSync(reportPath, JSON.stringify({ok: false, error: String(error)}, null, 2));
  console.error(error);
  process.exitCode = 1;
});
