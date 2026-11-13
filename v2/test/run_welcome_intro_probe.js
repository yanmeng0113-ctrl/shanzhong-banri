// 欢迎及地点介绍跨场景诊断：每例新建非持久化上下文；串行执行。
// 游戏内登录、选角和关闭引导使用真实指针；世界重启/进入琴亭是明确测试前置。
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {chromium} = require(require.resolve('playwright', {paths: [path.join(__dirname, '../../test')]}));
const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
assert(((base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname)) ||
  (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app')) &&
  base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '仅允许本机或显式许可的 v2 生产站根地址');
const views = {desktop:[1280,800], mobile390:[390,844], mobile375:[375,667], wide1024:[1024,572]};
const view = process.env.VIEW || 'desktop'; assert(views[view], '未知 VIEW');
const [width,height] = views[view], mobile = width < 500;
const out = path.join(__dirname, '../../shots'); fs.mkdirSync(out,{recursive:true});
const prefix = `welcome-intro-${Date.now()}-${view}-`, file = path.join(out,prefix+'report.json');
const report = {base:base.href,view,viewport:{width,height},ok:false,cases:[],errors:[],
  fixture:'每项全新非持久化 Chromium context，?dev 隔离存档；通过真实鼠标或模拟触摸登录、选角、关闭引导；重启世界至未访问青崖小观及直接调用 Game.startMinigame("qin") 是场景前置。仅延迟投递案例预置隔离存档 dao_guide=1，已显示与覆盖案例真实点跳过道观引导。覆盖提示案例以调用 Game.ui.toast 注入虚构通知作为明确前置。为记录延迟介绍的安排时刻，透明包装 Game.onWorldReady 并原样调用原函数，不更改计时器或产品事件。',
  limitation:'不代表从山脚自然走到琴亭；模拟触摸非真实手机；截图与跨进程调度可能影响定时，未观察到开始条件时标记无结论。观测包装本身存在开销。无 dev 情况与真实玩家存档由独立安全测试覆盖。'};
console.log('REPORT',file);

(async()=>{
 let browser,context,page;
 try {
  browser=await chromium.launch();
  for(const kind of ['welcome','intro-pending','intro-visible','intro-replaced']) {
   const item={kind,ok:false,errors:[],screenshots:{}};report.cases.push(item);
   try {
    context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
    page=await context.newPage();page.setDefaultTimeout(12000);
    page.on('console',m=>{if(m.type()==='error')item.errors.push(m.text())});page.on('pageerror',e=>item.errors.push(String(e)));
    const click=async s=>{const e=page.locator(s).first();if(mobile)await e.tap();else await e.click()};
    const shot=async label=>{const p=path.join(out,prefix+kind+'-'+label+'.png');await page.screenshot({path:p});item.screenshots[label]=p};
    const url=new URL(base);url.search='?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(url.href);await page.waitForFunction(()=>window.__booted);
    await page.fill('#nick','山中客');await click('#enter');
    if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
    await page.waitForFunction(()=>window.__world&&__world.hero&&Game.started);
    if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');
    if(await page.locator('#coachOk').isVisible())await click('#coachOk');
    assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[],'不得创建正式存档');
    await page.evaluate(()=>{
      const rec=window.__welcomeProbe={frames:[],events:[],active:true};
      const snap=()=>{const el=document.getElementById('toast'),w=window.__world,s=Game.ui._toastScope;
       return{t:performance.now(),map:w&&w.mapId,worldActive:!!(w&&w.scene&&w.scene.isActive()),game:Game.mg,
        text:el.textContent,on:el.classList.contains('on'),opacity:Number(getComputedStyle(el).opacity),version:Game.ui._toastVersion||0,
        scope:s?(s===Game._welcomeToastScope?'welcome':w&&s===w._introToastScope?'intro':'other'):'none'};};
      rec.snapshot=snap;document.addEventListener('click',e=>{if(rec.active&&e.target&&e.target.id==='daoSkip')rec.events.push({t:performance.now(),target:e.target.id,trusted:e.isTrusted})},true);
      const frame=()=>{if(!rec.active)return;rec.frames.push(snap());requestAnimationFrame(frame)};requestAnimationFrame(frame);
    });
    if(kind==='welcome'){
      item.transition=await page.evaluate(()=>{const before=__welcomeProbe.snapshot();if(!before.on||!before.text.includes('欢迎'))return{before,started:false};const startAt=performance.now();Game.startMinigame('qin');return{before,startAt,started:true}});
      item.before=item.transition.before;
      if(!item.transition.started)throw new Error('INCONCLUSIVE: 欢迎提示在真实登录及关闭引导后已消失或被覆盖');
    }else{
      // 先让首次欢迎和原地图介绍自然结束，不更改计时器或存档。
      await page.waitForTimeout(5800);
      if(kind==='intro-pending'){
        item.guideFixture=await page.evaluate(()=>({saved:Store.set('dao_guide',1),value:Store.get('dao_guide',0),ns:Store.NS,formal:localStorage.getItem('yq2_dao_guide')}));
        assert(item.guideFixture.saved&&item.guideFixture.value===1&&item.guideFixture.ns==='yq2t_'&&item.guideFixture.formal===null,'仅在隔离存档中预置道观引导完成');
      }
      item.beforeRestart=await page.evaluate(()=>({t:performance.now(),visited:Store.get('visited',[]),version:Game.ui._toastVersion||0}));
      assert(!item.beforeRestart.visited.includes('dao'),'青崖小观必须是本隔离存档中未到访地图');
      await page.evaluate(()=>{const original=Game.onWorldReady;Game.onWorldReady=function(...args){
        const rec=window.__welcomeProbe;rec.worldReadyBefore=performance.now();
        const result=original.apply(this,args);rec.worldReadyAfter=performance.now();rec.readyMap=args[0]&&args[0].mapId;return result};
        Game.game.scene.getScene('World').scene.restart({map:'dao',spawn:{x:238,y:800,face:'up'}})});
      await page.waitForFunction(()=>window.__welcomeProbe&&__welcomeProbe.readyMap==='dao'&&window.__world&&__world.mapId==='dao'&&__world.hero&&__world._introToastScope&&__world.scene.isActive());
      item.worldReady=await page.evaluate(()=>({before:__welcomeProbe.worldReadyBefore,after:__welcomeProbe.worldReadyAfter,map:__welcomeProbe.readyMap}));
      if(kind!=='intro-pending'){
        // 非待投递案例由真实指针关闭道观首次引导，不预置存档。
        if(!await page.locator('#daoSkip').isVisible())throw new Error('INCONCLUSIVE: 未观察到道观首次引导');
        await click('#daoSkip');
        item.guideClose=await page.evaluate(()=>({events:__welcomeProbe.events,blocked:Game.ui.blocked(),t:performance.now()}));
        if(!item.guideClose.events.some(e=>e.trusted&&e.target==='daoSkip'))throw new Error('INCONCLUSIVE: 未观察到可信的跳过引导点击');
        if(item.guideClose.blocked)throw new Error('INCONCLUSIVE: 关闭引导后仍有其他界面阻挡');
        if(item.guideClose.t-item.worldReady.before>=1400)throw new Error('INCONCLUSIVE: 关闭引导已接近 1600ms，不能判定地点介绍的行为');
      }
      if(kind==='intro-pending'){
        // 校验和开始在同一页面任务中执行，避免跨进程调度使实际进入落到延迟投递之后。
        item.transition=await page.evaluate(expectedVersion=>{const before=__welcomeProbe.snapshot(),startAt=performance.now();
          const reason=Game.ui.blocked()?'有界面阻挡':before.on&&before.text.includes('青崖小观：')?'介绍已出现':
            startAt-__welcomeProbe.worldReadyBefore>=1400?'已接近 1600ms':before.version!==expectedVersion?'出现新提示':'';
          if(reason)return{before,startAt,started:false,reason};Game.startMinigame('qin');return{before,startAt,started:true};},item.beforeRestart.version);
        item.before=item.transition.before;if(!item.transition.started)throw new Error('INCONCLUSIVE: '+item.transition.reason);
      }else{
        try{await page.waitForFunction(()=>{const t=document.getElementById('toast');return t.classList.contains('on')&&t.textContent.includes('青崖小观：')&&Game.ui._toastScope===__world._introToastScope},null,{timeout:8000})}
        catch(e){throw new Error('INCONCLUSIVE: 未观察到青崖小观首次介绍，可能有其他提示或界面阻挡；'+String(e))}
        if(kind==='intro-replaced'){
          // 仅本例注入虚构的新通知；与进入小游戏连续执行，避免自然过期造成误判。
          item.transition=await page.evaluate(()=>{const before=__welcomeProbe.snapshot();if(!before.on||!before.text.includes('青崖小观：'))return{before,started:false};
            Game.ui.toast('测试：重要通知',6000);const replacement=__welcomeProbe.snapshot(),startAt=performance.now();Game.startMinigame('qin');return{before,replacement,startAt,started:true}});
          item.replacement=item.transition.replacement;
        }else item.transition=await page.evaluate(()=>{const before=__welcomeProbe.snapshot();if(!before.on||!before.text.includes('青崖小观：'))return{before,started:false};const startAt=performance.now();Game.startMinigame('qin');return{before,startAt,started:true}});
        item.before=item.transition.before;if(!item.transition.started)throw new Error('INCONCLUSIVE: 已观察介绍在实际进入前已消失或被覆盖');
      }
    }
    await page.waitForFunction(()=>Game.mg==='qin'&&Game.game.scene.isActive('Qin'));
    // 等待原地点介绍可能的 1.6 秒延迟投递；期间只观察。
    await page.waitForTimeout(kind==='intro-pending'?2100:150);
    item.after=await page.evaluate(()=>__welcomeProbe.snapshot());await shot('after');
    item.capture=await page.evaluate(()=>{const r=__welcomeProbe;r.active=false;return r.frames});
    if(kind==='intro-pending'){
      const inQin=item.capture.filter(f=>f.game==='qin');
      assert(inQin.length,'未观察到琴亭帧');
      assert(!inQin.some(f=>f.on&&f.text.includes('青崖小观：')),'进入琴亭后不应投递原世界介绍');
      item.observedMs=inQin[inQin.length-1].t-inQin[0].t;
      if(item.observedMs<1700)throw new Error('INCONCLUSIVE: 琴亭观察时间不足');
      if(inQin.some(f=>f.version!==item.before.version))throw new Error('INCONCLUSIVE: 观察期间出现新提示，不能排除它抑制了原介绍');
    }else if(kind==='intro-replaced'){
      assert(item.replacement.on&&item.replacement.text==='测试：重要通知','通知前置必须实际显示');
      assert(item.after.on&&item.after.text==='测试：重要通知','不能误清后来的重要提示');
    }else{
      const prior=kind==='welcome'?'欢迎':'青崖小观：';
      if(item.after.text.includes(prior))assert(!item.after.on&&item.after.opacity===0,'进入琴亭后旧提示不得可见或继续淡出');
    }
    assert.deepEqual(item.errors,[],'console/pageerror 必须为零');item.ok=true;
   }catch(e){item.error=String(e.stack||e);item.inconclusive=/INCONCLUSIVE:/.test(String(e));process.exitCode=1;
    if(page){item.last=await page.evaluate(()=>window.__welcomeProbe&&__welcomeProbe.snapshot()).catch(()=>null);
     item.capture=await page.evaluate(()=>{const r=window.__welcomeProbe;if(!r)return null;r.active=false;return r.frames}).catch(()=>null);
     const f=path.join(out,prefix+kind+'-failure.png');await page.screenshot({path:f}).catch(()=>{});item.screenshots.failure=f;}
   }finally{if(context)await context.close();context=null;page=null}
  }
  report.ok=report.cases.every(c=>c.ok);
 }catch(e){report.error=String(e.stack||e);process.exitCode=1}
 finally{if(context)await context.close();if(browser)await browser.close();fs.writeFileSync(file,JSON.stringify(report,null,2));
  console.log(JSON.stringify({ok:report.ok,cases:report.cases.map(c=>({kind:c.kind,ok:c.ok,inconclusive:!!c.inconclusive,error:c.error})),report:file},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
