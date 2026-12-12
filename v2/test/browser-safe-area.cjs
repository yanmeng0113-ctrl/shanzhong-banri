// Run against the source or built game in an isolated Chromium context.
// Requires a Chromium version supporting Emulation.setSafeAreaInsetsOverride.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(require.resolve('playwright',{paths:[__dirname,path.resolve(__dirname,'../../test')]}));

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage({viewport:{width:375,height:667},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const session = await page.context().newCDPSession(page);
    async function rotate(width,height,top,bottom,side) {
      await page.setViewportSize({width,height});
      await session.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,bottom,left:side,right:side}});
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    }
    async function check(selector,side=0) {
      await page.locator(selector).first().waitFor({state:'visible'});
      const misses = await page.locator(selector).evaluateAll((buttons,side) => buttons.flatMap(el=>{
        const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        const hit=document.elementFromPoint(x,y);
        return r.left<side-1 || r.right>innerWidth-side+1 || !el.contains(hit) ? [el.id||el.innerText] : [];
      }),side);
      assert.deepEqual(misses,[],selector+' safe area and hit test');
    }
    await page.goto(new URL('?dev&reset',process.argv[2]||'http://127.0.0.1:18940/').href);
    await rotate(375,667,44,34,0);
    await page.fill('#nick','山中客');
    await page.tap('#enter');
    await page.tap('[data-look-id=m_short]');
    await rotate(667,300,0,21,44);
    await check('#lookChoices button,#lookSkins button,#lookConfirm',44);
    await page.tap('#lookConfirm');
    await check('#tripTasks button,#tripSkip',44);
    await rotate(375,667,44,34,0);
    await page.evaluate(()=>Game.coach(true));
    const gap=await page.evaluate(()=>document.getElementById('coachTxt').getBoundingClientRect().top-
      document.getElementById('tripSkip').getBoundingClientRect().bottom);
    assert.ok(gap>=0,'movement instructions must not cover the skip button');
    await page.tap('#tripSkip');
    await page.evaluate(()=>Game.coachDone());
    await page.tap('#btnMap');
    await page.tap('#mapDirectoryToggle');
    await rotate(568,320,0,0,0);
    await check('#mapSelection .mapActivities button:first-child');
    const obscured=await page.evaluate(()=>{
      const selected=document.getElementById('mapSelection');
      const first=selected.querySelector('.mapActivities button');
      return first.getBoundingClientRect().bottom-selected.getBoundingClientRect().bottom;
    });
    assert.ok(obscured<=1,'first activity must remain visible with the directory open');
    await page.tap('#mapClose');
    for (const id of ['herb','dan','trail']) {
      await page.evaluate(id=>Game.startMinigame(id),id);
      await page.waitForFunction(id=>Game.mg===id && document.getElementById('mg').dataset.activity===id,id);
      for(const [w,h,side] of [[667,300,44],[852,320,59],[844,390,47]]) {
        await rotate(w,h,0,21,side);
        await check('#mgBtnRow button',side);
        if(id!=='trail') await check('#mgPick button',side);
      }
      await page.tap('#mgExit');
      await page.waitForFunction(()=>Game.game.scene.isActive('World'));
      await rotate(375,667,44,34,0);
    }
    console.log('PASS mobile rotation, safe areas and touch targets');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
