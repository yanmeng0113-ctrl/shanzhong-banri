// 丹房首日空库存诊断：场景由测试前置，逐个用真实鼠标或模拟触摸点击可见的配方卡。
// 单次一个浏览器：VIEW=desktop、mobile390、mobile375、wide844 或 wide1024。
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));
const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
assert((base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname)) ||
  (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app'), '仅允许本机或明确许可的 v2 生产站');
assert(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '请使用站点根地址');
const views = { desktop:[1280,800], mobile390:[390,844], mobile375:[375,667], wide844:[844,390], wide1024:[1024,572] };
const view = process.env.VIEW || 'mobile390'; assert(views[view], '未知 VIEW');
const [width,height] = views[view], mobile = view === 'mobile375' || view === 'mobile390';
const out = path.join(__dirname, '../../shots'); fs.mkdirSync(out, { recursive:true });
const prefix = `dan-text-probe-${Date.now()}-${view}-`, reportFile = path.join(out, prefix+'report.json');
const report = { base:base.href, view, viewport:{width,height}, ok:false, errors:[], cards:[], screenshots:{},
  fixture:'全新隔离测试存档，登录后通过 Game.startMinigame("dan") 直接进入丹房；未写入库存或修改规则。',
  limitation:'场景前置不代表自然行路或首日完整体验；未进入药圃，不会领取既有一次性草药篮。移动尺寸为 Chromium 模拟触摸，不是真机。用真实滚轮或模拟触摸滑动滚动容器；键盘从最后点击的按钮出发，不能证明完整键盘导航路径。',
  herbBasketNote:'源码 herb.js / farm.js 显示首次进入药圃时有一次性草药篮（四种各一）；本实验不测试领取或完整自然路径。' };
console.log('REPORT', reportFile);
(async () => {
  let browser,context,page;
  try {
    browser=await chromium.launch();
    context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
    page=await context.newPage(); page.setDefaultTimeout(12000);
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
    page.on('pageerror',e=>report.errors.push(String(e)));
    const click=async selector=>mobile ? page.locator(selector).first().tap() : page.locator(selector).first().click();
    const shot=async label=>{const file=path.join(out,prefix+label+'.png');await page.screenshot({path:file});report.screenshots[label]=file};
    const url=new URL(base);url.search='?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(url.href);await page.waitForFunction(()=>window.__booted);
    await page.fill('#nick','山中客');await click('#enter');
    if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
    await page.waitForFunction(()=>window.__world&&__world.hero);
    if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');
    if(await page.locator('#coachOk').isVisible())await click('#coachOk');
    assert.equal(await page.evaluate(()=>Store.NS),'yq2t_','必须使用隔离测试存档');
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[],'不得创建正式存档');
    report.beforeInventory=await page.evaluate(()=>Dao.readInventory());
    await page.evaluate(()=>Game.startMinigame('dan'));
    await page.waitForFunction(()=>window.__dan&&Game.mg==='dan'&&__dan.state==='pick'&&document.querySelectorAll('#mgPick .pk').length===5);
    await page.waitForTimeout(500);
    await page.evaluate(()=>{window.__danProbe=[];for(const type of ['pointerdown','pointerup','click','keydown'])document.addEventListener(type,e=>{window.__danProbe.push({type,trusted:e.isTrusted,key:e.key||null,pointerType:e.pointerType||null,target:{tag:e.target?.tagName,id:e.target?.id,className:typeof e.target?.className==='string'?e.target.className:''},card:e.target?.closest?.('.pk')?.dataset.k||null,t:performance.now()})},true)});
    const info=()=>page.evaluate(()=>({inventory:Dao.readInventory(),state:__dan.state,selected:__dan.sel,info:document.getElementById('mgInfo').innerText,toast:document.getElementById('toast').innerText,toastOn:document.getElementById('toast').classList.contains('on'),buttons:document.getElementById('mgBtnRow').innerText}));
    report.initial=await info();
    const keys=await page.locator('#mgPick .pk').evaluateAll(es=>es.map(e=>e.dataset.k));
    await shot('initial');
    const geometry=key=>page.evaluate(key=>{
        const e=[...document.querySelectorAll('#mgPick .pk')].find(x=>x.dataset.k===key),r=e.getBoundingClientRect(),box=document.getElementById('mgPick'),br=box.getBoundingClientRect(),footer=document.getElementById('disclaimer').getBoundingClientRect();
        const x=r.left+r.width/2,y=r.top+r.height/2,top=document.elementFromPoint(x,y);
        const rect=q=>({x:q.x,y:q.y,left:q.left,top:q.top,right:q.right,bottom:q.bottom,width:q.width,height:q.height});
        const clip={left:Math.max(0,br.left+box.clientLeft),top:Math.max(0,br.top+box.clientTop),right:Math.min(innerWidth,br.left+box.clientLeft+box.clientWidth),bottom:Math.min(innerHeight,br.top+box.clientTop+box.clientHeight)};
        return {textBounds:rect(e.querySelector('span').getBoundingClientRect()),smallBounds:rect(e.querySelector('small').getBoundingClientRect()),key,text:e.innerText,tag:e.tagName,classes:e.className,pointerEvents:getComputedStyle(e).pointerEvents,rect:rect(r),container:rect(br),clip,scrollTop:box.scrollTop,scrollHeight:box.scrollHeight,clientHeight:box.clientHeight,footer:rect(footer),center:{x,y,inViewport:x>=0&&y>=0&&x<innerWidth&&y<innerHeight},atCenter:top?{tag:top.tagName,id:top.id,className:typeof top.className==='string'?top.className:'',card:top.closest('.pk')?.dataset.k||null}:null};
      },key);
    const inside=c=>c.rect.left>=c.clip.left-1&&c.rect.top>=c.clip.top-1&&c.rect.right<=c.clip.right+1&&c.rect.bottom<=c.clip.bottom+1;
    let cdp;
    if(mobile)cdp=await context.newCDPSession(page);
    const scrollUser=async (g,dir)=>{
      const x=(g.clip.left+g.clip.right)/2,top=g.clip.top+Math.min(12,(g.clip.bottom-g.clip.top)/4),bottom=g.clip.bottom-Math.min(12,(g.clip.bottom-g.clip.top)/4);
      assert(bottom>top&&x>=0&&x<width,'滚动区域没有可用输入位置');
      if(!mobile){await page.mouse.move(x,(top+bottom)/2);await page.mouse.wheel(0,dir*160)}
      else {
        const from=dir>0?bottom:top,to=dir>0?top:bottom;
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x,y:from}]});
        for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x,y:from+(to-from)*i/8}]});await page.waitForTimeout(20)}
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }
      await page.waitForTimeout(450);
    };
    for(const key of keys){
      let card=await geometry(key);
      card.initialGeometry={rect:card.rect,container:card.container,clip:card.clip,scrollTop:card.scrollTop};
      const scrollAttempts=[];
      for(let i=0;i<8&&!inside(card);i++){
        const dir=card.rect.bottom>card.clip.bottom+1?1:card.rect.top<card.clip.top-1?-1:0;
        if(!dir)break;
        const before=card.scrollTop;await scrollUser(card,dir);const next=await geometry(key);
        scrollAttempts.push({direction:dir,before,after:next.scrollTop});
        const initial=card.initialGeometry;card=next;card.initialGeometry=initial;
        if(Math.abs(next.scrollTop-before)<1)break;
      }
      card.scrollAttempts=scrollAttempts;
      card.textFits=card.textBounds.top>=card.rect.top-1&&card.textBounds.bottom<=card.rect.bottom+1&&card.textBounds.left>=card.rect.left-1&&card.textBounds.right<=card.rect.right+1&&card.smallBounds.bottom<=card.rect.bottom+1&&card.smallBounds.right<=card.rect.right+1;
      card.fullyInsideViewport=card.rect.left>=0&&card.rect.top>=0&&card.rect.right<=width&&card.rect.bottom<=height;
      card.fullyInsideContainer=inside(card);
      card.overlapsFooter=card.rect.bottom>card.footer.top;
      card.before=await info();
      const start=await page.evaluate(()=>window.__danProbe.length);
      if(card.center.inViewport&&card.fullyInsideContainer){
        if(mobile)await page.touchscreen.tap(card.center.x,card.center.y);else await page.mouse.click(card.center.x,card.center.y);
        await page.waitForTimeout(200);
        card.clickSent=true;
      }else card.clickSent=false;
      card.after=await info();card.events=await page.evaluate(i=>window.__danProbe.slice(i),start);
      card.responseChanged=card.before.info!==card.after.info||card.before.selected!==card.after.selected||card.before.toast!==card.after.toast||card.before.toastOn!==card.after.toastOn;
      card.selectedAfter=card.after.selected===key;
      card.hasFeedback=card.after.info.includes('材料不足')&&card.after.info.includes(card.text.split(/\s/)[0]);
      card.trustedPointer=card.events.some(e=>e.type==='pointerdown'&&e.trusted&&e.card===key);
      report.cards.push(card);
      await shot('after-'+key);
    }
    if(cdp)await cdp.detach();
    // 由最后一次真实点击留下的焦点按 Shift+Tab，再以 Enter 选择前一方子。
    const activeBefore=await page.evaluate(()=>({tag:document.activeElement?.tagName,card:document.activeElement?.closest?.('.pk')?.dataset.k||null}));
    const keyboardStart=await page.evaluate(()=>window.__danProbe.length);
    await page.keyboard.press('Shift+Tab');
    const activeTab=await page.evaluate(()=>({tag:document.activeElement?.tagName,card:document.activeElement?.closest?.('.pk')?.dataset.k||null}));
    const keyboardBefore=await info();
    await page.keyboard.press('Enter');await page.waitForTimeout(200);
    const keyboardAfter=await info(),keyboardEvents=await page.evaluate(i=>window.__danProbe.slice(i),keyboardStart);
    report.keyboard={activeBefore,activeTab,before:keyboardBefore,after:keyboardAfter,events:keyboardEvents,
      ok:activeBefore.card===keys.at(-1)&&activeTab.tag==='BUTTON'&&activeTab.card===keys.at(-2)&&keyboardAfter.selected===activeTab.card&&keyboardAfter.info.includes('材料不足')&&keyboardEvents.some(e=>e.type==='keydown'&&e.key==='Enter'&&e.trusted&&e.card===activeTab.card)};
    await shot('keyboard');
    report.afterInventory=await page.evaluate(()=>Dao.readInventory());
    assert.deepEqual(report.afterInventory,report.beforeInventory,'点击未制作方子不应改变库存');
    assert.deepEqual(report.errors,[],'console/pageerror 应为零');
    report.ok=report.cards.length===5&&report.cards.every(c=>c.textFits&&c.fullyInsideContainer&&c.fullyInsideViewport&&!c.overlapsFooter&&c.clickSent&&c.trustedPointer&&c.selectedAfter&&c.hasFeedback)&&report.keyboard.ok;
    if(!report.ok){report.error='部分卡片不可完整查看、未收到真实输入或材料不足反馈，或键盘选择未通过；请查看各项明细';process.exitCode=1}
  }catch(e){report.error=String(e.stack||e);process.exitCode=1;if(page){const f=path.join(out,prefix+'failure.png');await page.screenshot({path:f}).catch(()=>{});report.screenshots.failure=f}}
  finally{fs.writeFileSync(reportFile,JSON.stringify(report,null,2));if(context)await context.close();if(browser)await browser.close();
    console.log(JSON.stringify({ok:report.ok,error:report.error,keyboard:report.keyboard?.ok,cards:report.cards.map(c=>({key:c.key,textFits:c.textFits,fullyInsideViewport:c.fullyInsideViewport,fullyInsideContainer:c.fullyInsideContainer,scrollAttempts:c.scrollAttempts,pointerEvents:c.pointerEvents,atCenter:c.atCenter,clickSent:c.clickSent,selectedAfter:c.selectedAfter,hasFeedback:c.hasFeedback,trustedPointer:c.trustedPointer})),report:reportFile},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
