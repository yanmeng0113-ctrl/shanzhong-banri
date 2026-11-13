// 山中记滚动诊断：真实滚轮与 Chromium 模拟触摸；不写游戏状态。
// 单进程串行；VIEW=mobile390 / mobile375 / wide844 / desktop。
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));
const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
assert((base.protocol === 'http:' && ['localhost','127.0.0.1'].includes(base.hostname)) ||
  (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app'));
assert(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password);
const views = { mobile390:[390,844], mobile375:[375,667], wide844:[844,390], desktop:[1280,800] };
const view = process.env.VIEW || 'mobile390'; assert(views[view], '未知 VIEW');
const longContent = process.env.LONG_CONTENT === '1';
const [width,height] = views[view], mobile = view !== 'desktop';
const out = path.join(__dirname, '../../shots'); fs.mkdirSync(out, {recursive:true});
const prefix = `bag-scroll-${Date.now()}-${view}-${longContent ? 'long-' : ''}`, reportFile = path.join(out, prefix + 'report.json');
const report = { base:base.href, view, viewport:{width,height}, ok:false, cases:[], errors:[],
  fixture:'新隔离浏览器存档，真实点击打开山中记和标签；仅观察滚动与布局，不改游戏数据。',
  limitation:'移动尺寸的触摸为 Chromium 触摸模拟，不是 iPhone 或其他真实设备；未模拟刘海安全区。',
  longContent, longContentFixture: longContent ? '每页点击后仅在测试浏览器的 DOM 末尾临时追加 8 个现有布局结构的克隆行用于滚动压力测试；标注为测试行，不修改或写入存档，不代表自然游戏数据。' : null };
console.log('REPORT', reportFile);
(async () => {
 let browser,context,page,cdp;
 try {
  browser = await chromium.launch(); context = await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  page = await context.newPage(); page.setDefaultTimeout(12000);
  page.on('console', m => {if(m.type() === 'error') report.errors.push(m.text())}); page.on('pageerror', e => report.errors.push(String(e)));
  const click = async s => mobile ? page.locator(s).first().tap() : page.locator(s).first().click();
  const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
  await page.goto(url.href); await page.waitForFunction(() => window.__booted);
  await page.fill('#nick','山中客'); await click('#enter');
  if(await page.locator('#lookPicker').isVisible()) {await click('[data-look-id="m_short"]');await click('#lookConfirm')}
  await page.waitForFunction(() => window.__world && __world.hero);
  if(await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
  if(await page.locator('#coachOk').isVisible()) await click('#coachOk');
  assert.equal(await page.evaluate(() => Store.NS),'yq2t_');
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))), []);
  await click('#btnBag'); await page.waitForSelector('#bag:not(.hidden)');
  if(mobile) cdp=await context.newCDPSession(page);
  const snap = async selector => page.evaluate(selector => {
    const bag=document.getElementById('bag'),item=document.querySelector(selector),foot=document.getElementById('disclaimer'),style=getComputedStyle(bag);
    const rect = e => {const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height}};
    const b=rect(bag),last=rect(item),d=rect(foot);
    return {scrollTop:bag.scrollTop,scrollHeight:bag.scrollHeight,clientHeight:bag.clientHeight,
      overflowY:style.overflowY,touchAction:style.touchAction,bag:b,last,footer:d,lastText:item.textContent,
      lastFullyVisible:last.top>=b.top && last.bottom<=b.bottom-1 && last.bottom<=d.top,
      centerTarget:(()=>{const e=document.elementFromPoint(b.left+b.width/2,Math.min(b.bottom-30,b.top+b.height*.7)); return e && {tag:e.tagName,id:e.id,className:typeof e.className==='string'?e.className:''}})()};
  },selector);
  for(const spec of [{id:'dao',last:'#daoBox .gr:last-child'},{id:'robe',last:'#robeList .sw:last-child'}]){
    const c={id:spec.id,screenshots:{}}; report.cases.push(c);
    // Clicking tab can itself scroll to the tab; let browser settle.
    await click(`.tabs button[data-tab="${spec.id}"]`);
    await page.waitForSelector(spec.last); await page.waitForTimeout(250);
    if (longContent) {
      c.pressureFixture = '临时克隆 8 行以增加内容高度；不修改存档，不代表真实赠礼或袍色';
      await page.evaluate(({id,last}) => {
        const original = document.querySelector(last);
        if (!original) throw new Error('缺少压力测试克隆源');
        const parent = original.parentElement;
        for (let i=1;i<=8;i++) {
          const clone=original.cloneNode(true); clone.dataset.scrollTestOnly='true';
          const name=clone.querySelector(id==='dao' ? 'b' : '.nm');
          if (name) name.textContent='滚动测试行 '+i;
          clone.removeAttribute('tabindex'); clone.removeAttribute('role');
          parent.appendChild(clone);
        }
      },spec);
    }
    const shot=async name=>{const f=path.join(out,`${prefix}${spec.id}-${name}.png`);await page.screenshot({path:f});c.screenshots[name]=f};
    const box=await page.locator('#bag').boundingBox();
    const x=box.x+box.width*.5, y=Math.min(box.y+box.height*.70,box.y+box.height-35);
    await page.mouse.move(x,y); for(let i=0;i<5;i++){await page.mouse.wheel(0,-800);await page.waitForTimeout(80)}
    c.initial=await snap(spec.last); await shot('initial');
    for(let i=0;i<5;i++){await page.mouse.wheel(0,800);await page.waitForTimeout(120)}
    c.wheel=await snap(spec.last); await shot('wheel');
    c.availableScroll=Math.max(0,c.initial.scrollHeight-c.initial.clientHeight);
    c.requiresScroll=c.availableScroll>5;
    c.wheelMoved=c.wheel.scrollTop>c.initial.scrollTop+5;
    // 真实滚轮回顶部，然后模拟手指向上滑动，不直接写 scrollTop。
    for(let i=0;i<5;i++){await page.mouse.wheel(0,-800);await page.waitForTimeout(80)}
    c.beforeTouch=await snap(spec.last);
    if(mobile){
      for(let sw=0;sw<4;sw++){
        const b=await page.locator('#bag').boundingBox(),tx=b.x+b.width*.55,start=Math.min(b.y+b.height*.8,b.y+b.height-30),end=Math.max(b.y+b.height*.30,b.y+90);
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:tx,y:start}]});
        for(let j=1;j<=8;j++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:tx,y:start+(end-start)*j/8}]}); await page.waitForTimeout(20)}
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await page.waitForTimeout(300);
      }
      c.touch=await snap(spec.last);c.touchMoved=c.touch.scrollTop>c.beforeTouch.scrollTop+5;await shot('touch');
    }
    // 内容完全可见时无需强求滚动；只有存在可观滚动范围才检查真实输入使其移动。
    c.ok=c.wheel.lastFullyVisible && (!c.requiresScroll || c.wheelMoved) &&
      (!mobile || (c.touch.lastFullyVisible && (!c.requiresScroll || c.touchMoved)));
  }
  assert.deepEqual(report.errors,[],'console/pageerror 应为零');
  report.ok=report.cases.every(c=>c.ok);if(!report.ok)process.exitCode=1;
 } catch(e) { report.error=String(e.stack||e);process.exitCode=1; if(page){const f=path.join(out,prefix+'failure.png');await page.screenshot({path:f}).catch(()=>{});report.failure=f} }
 finally {fs.writeFileSync(reportFile,JSON.stringify(report,null,2));if(cdp)await cdp.detach().catch(()=>{});if(context)await context.close();if(browser)await browser.close();console.log(JSON.stringify({ok:report.ok,error:report.error,cases:report.cases.map(c=>({id:c.id,ok:c.ok,requiresScroll:c.requiresScroll,availableScroll:c.availableScroll,wheelMoved:c.wheelMoved,wheelVisible:c.wheel&&c.wheel.lastFullyVisible,touchMoved:c.touchMoved,touchVisible:c.touch&&c.touch.lastFullyVisible})),report:reportFile},null,2))}
})();
