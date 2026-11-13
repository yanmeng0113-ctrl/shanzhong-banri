// Esc 叠层回归：新隔离存档，通过真实界面和键盘执行；不调用游戏处理函数。
// 单次只启动一个浏览器：VIEW=desktop|mobile390|mobile375|wide1024 node v2/test/run_dismiss_exit_look.js [本机站点根地址]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'http://127.0.0.1:18943/');
assert(base.protocol==='http:'&&['127.0.0.1','localhost'].includes(base.hostname)&&base.pathname==='/'&&!base.search&&!base.hash&&!base.username&&!base.password,'只允许本机 HTTP 站点根地址');
const views={desktop:[1280,800],mobile390:[390,844],mobile375:[375,667],wide1024:[1024,572]};
const view=process.env.VIEW||'desktop';assert(views[view],'未知 VIEW');
const [width,height]=views[view],mobile=width<500,out=path.join(__dirname,'../../shots');fs.mkdirSync(out,{recursive:true});
const prefix=`dismiss-exit-look-${Date.now()}-${view}-`,reportFile=path.join(out,prefix+'report.json');
const report={ok:false,base:base.href,viewport:{view,width,height},stages:{},screenshots:{},checks:{},errors:[],failedRequests:[],
 fixture:'全新非持久化浏览器上下文；dev/reset/date/hour/days 参数仅用于测试存档隔离。通过真实鼠标或模拟触摸和 Playwright 键盘操作，不调用游戏处理函数或设置游戏状态。',
 limitations:'移动视口为 Chromium 模拟触摸，Esc 为自动化键盘事件，不代表手机真机或自然玩家体验。截图仅证明所测状态。'};
console.log('REPORT',reportFile);
(async()=>{
 let browser,context,page;
 try{
  browser=await chromium.launch();context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});page=await context.newPage();page.setDefaultTimeout(12000);
  page.on('console',m=>{if(m.type()==='error')report.errors.push({text:m.text(),location:m.location()})});page.on('pageerror',e=>report.errors.push({text:String(e)}));
  page.on('requestfailed',r=>report.failedRequests.push({url:r.url(),error:r.failure()?.errorText||'unknown'}));
  const click=async s=>{const el=page.locator(s).first();if(mobile)await el.tap();else await el.click()};
  const state=()=>page.evaluate(()=>{const shown=id=>!document.getElementById(id).classList.contains('hidden');return {started:!!window.Game&&Game.started,login:shown('login'),lookPicker:shown('lookPicker'),bag:shown('bag'),exitConfirm:shown('exitConfirm'),map:shown('map'),trip:shown('trip'),coach:shown('coach'),focus:document.activeElement&&document.activeElement.id}});
  const capture=async label=>{report.stages[label]=await state();const file=path.join(out,prefix+label+'.png');await page.screenshot({path:file});report.screenshots[label]=file};
  const esc=async()=>{await page.keyboard.press('Escape');await page.waitForTimeout(120)};
  const u=new URL(base);u.search='?dev&reset&days=1&date=2026-11-13&hour=10';await page.goto(u.href);await page.waitForFunction(()=>window.__booted);
  assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[],'不得写入正式存档');
  await page.evaluate(()=>{window.__dismissProbeEvents=[];document.addEventListener('keydown',e=>{if(e.key==='Escape')window.__dismissProbeEvents.push({type:'keydown',key:e.key,trusted:e.isTrusted,prevented:e.defaultPrevented,at:performance.now()})});document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(b)window.__dismissProbeEvents.push({type:'click',id:b.id||null,trusted:e.isTrusted,at:performance.now()})},true)});
  await esc();await capture('login-escape');report.checks.loginProtected=report.stages['login-escape'].login&&!report.stages['login-escape'].started;
  await page.fill('#nick','山中客');await click('#enter');await page.locator('#lookPicker').waitFor({state:'visible'});
  await esc();await capture('initial-look-escape');report.checks.initialLookProtected=report.stages['initial-look-escape'].lookPicker&&!report.stages['initial-look-escape'].started;
  await click('[data-look-id="m_short"]');await click('#lookConfirm');await page.waitForFunction(()=>window.__world&&__world.hero&&Game.started);
  if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
  await click('#btnBag');await page.locator('#bag').waitFor({state:'visible'});await click('#bag .tabs [data-tab="robe"]');await click('#lookOpen');
  await page.locator('#lookExit').waitFor({state:'visible'});await click('#lookExit');await page.locator('#exitConfirm').waitFor({state:'visible'});await capture('look-exit-before');
  await esc();await capture('look-exit-after');let s=report.stages['look-exit-after'];report.checks.lookExitTopOnly=s.started&&!s.exitConfirm&&s.lookPicker&&s.bag;
  // 修复前可见离开确认仍在；用真实取消按钮继续采集其余独立状态，并保留失败记录。
  if(s.exitConfirm)await click('#exitCancel');await page.locator('#exitConfirm').waitFor({state:'hidden'});
  await esc();await capture('look-alone-escape');s=report.stages['look-alone-escape'];report.checks.lookRemains=s.started&&s.lookPicker&&s.bag&&!s.exitConfirm;
  await click('#lookCancel');await page.locator('#lookPicker').waitFor({state:'hidden'});
  await click('#overlayExit');await page.locator('#exitConfirm').waitFor({state:'visible'});await esc();await capture('bag-exit-escape');s=report.stages['bag-exit-escape'];report.checks.layerExitOnly=s.started&&!s.exitConfirm&&s.bag;
  await esc();await capture('bag-next-escape');s=report.stages['bag-next-escape'];report.checks.layerNextBag=s.started&&!s.exitConfirm&&!s.bag;
  await click('#btnExit');await page.locator('#exitConfirm').waitFor({state:'visible'});await esc();await capture('ordinary-exit-escape');s=report.stages['ordinary-exit-escape'];report.checks.ordinaryExit=s.started&&!s.exitConfirm&&!s.bag&&!s.lookPicker;
  report.events=await page.evaluate(()=>window.__dismissProbeEvents);report.checks.trustedKeyboard=report.events.filter(e=>e.type==='keydown'&&e.key==='Escape'&&e.trusted).length>=6;
  report.checks.trustedInputs=['enter','lookOpen','lookExit'].every(id=>report.events.some(e=>e.type==='click'&&e.id===id&&e.trusted));
  report.checks.console=report.errors.length===0;report.checks.storage=await page.evaluate(()=>Object.keys(localStorage).every(k=>!k.startsWith('yq2_')));
  report.ok=Object.values(report.checks).every(Boolean);if(!report.ok){report.error='一个或多个 Esc 叠层状态未通过，详见 checks 和截图';process.exitCode=1}
 }catch(e){report.error=String(e.stack||e);process.exitCode=1;if(page){try{const f=path.join(out,prefix+'failure.png');await page.screenshot({path:f});report.screenshots.failure=f}catch(_){}report.events=await page.evaluate(()=>window.__dismissProbeEvents||[]).catch(()=>[])}}
 finally{fs.writeFileSync(reportFile,JSON.stringify(report,null,2));if(context)await context.close();if(browser)await browser.close();console.log(JSON.stringify({ok:report.ok,checks:report.checks,error:report.error,report:reportFile},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
