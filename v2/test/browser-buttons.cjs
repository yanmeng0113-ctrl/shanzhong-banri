// Chromium touch & keyboard checks. Run against the built site or the source tree.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(18000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const url=new URL('?dev&reset',process.argv[2]||'http://127.0.0.1:18956/').href;
  const boot=async p=>{
   await p.goto(url);
   await p.waitForFunction(()=>window.__booted&&!document.querySelector('#enter').disabled);
  };
  await boot(page);
  const cdp=await page.context().newCDPSession(page);
  const button=page.locator('#suggestNick');
  const pressed=el=>el.evaluate(b=>b.hasAttribute('data-press'));
  const idle=()=>page.waitForFunction(()=>!document.querySelector('[data-press]'),null,{timeout:1500});
  const box=await button.boundingBox(),pt={x:box.x+box.width/2,y:box.y+box.height/2};
  const touch=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'?[pt]:[]});
  await button.evaluate(b=>{window.pressClicks=0;b.addEventListener('click',()=>window.pressClicks++)});
  const clicks=()=>page.evaluate(()=>window.pressClicks);
  const shadow=el=>el.evaluate(b=>getComputedStyle(b).boxShadow);
  const normal=await shadow(button);
  await touch('touchStart');
  assert(await pressed(button));assert.notEqual(await shadow(button),normal);
  assert.deepEqual(await button.boundingBox(),box,'press must preserve target bounds');
  await touch('touchCancel');
  assert(!await pressed(button));assert.equal(await clicks(),0);
  await touch('touchStart');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:pt.x-94,y:pt.y}]});
  await idle();assert(!await pressed(button),'sliding off cancels feedback before lifting');
  // 滑出后在边界外停稳再松手，避免 Chromium 将这次操作判为惯性甩动。
  await page.waitForTimeout(150);
  await touch('touchEnd');assert.equal(await clicks(),0);
  await touch('touchStart');await touch('touchEnd');await idle();
  // click 是 touchend 之后由浏览器派发的独立事件，可能晚于视觉反馈结束。
  await page.waitForFunction(()=>window.pressClicks>0,null,{timeout:2000});
  assert.equal(await clicks(),1);
  await button.focus();await page.keyboard.down('Space');
  assert(await pressed(button));assert(await button.evaluate(b=>b.matches(':focus-visible')&&getComputedStyle(b).outlineStyle!=='none'));
  await page.keyboard.up('Space');await idle();assert.equal(await clicks(),2);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await button.evaluate(b=>getComputedStyle(b).transitionDuration),'0s');
  await touch('touchStart');assert(await pressed(button));await touch('touchCancel');
  // Hold two different controls, then disable or remove them without an up event.
  assert.deepEqual(await page.evaluate(async()=>{
   const [a,b]=['button','div'].map(tag=>document.createElement(tag));
   b.setAttribute('role','button');document.body.append(a,b);
   const press=(el,id)=>el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:id}));
   const state=()=>[a,b].map(el=>el.hasAttribute('data-press'));
   press(a,11);press(b,12);const both=state();
   a.disabled=true;await Promise.resolve();const one=state();
   b.remove();await Promise.resolve();const none=state();
   a.remove();return [both,one,none];
  }),[[true,true],[false,true],[false,false]]);
  await page.fill('#nick','春晓');await page.tap('#enter');
  const confirm=page.locator('#lookConfirm');
  assert(await confirm.isDisabled());
  await confirm.dispatchEvent('pointerdown',{button:0,pointerId:13});assert(!await pressed(confirm));
  await page.tap('[data-look-id=m_short]');
  assert.equal(await page.getAttribute('[data-look-id=m_short]','aria-pressed'),'true');
  await confirm.tap();await page.tap('#tripSkip');
  await page.waitForFunction(()=>window.__world?.hero);
  await page.evaluate(()=>Game.coachDone());
  const mute=page.locator('#btnMute');
  const initial=await mute.getAttribute('aria-label');
  await mute.focus();await page.keyboard.down('Enter');await page.keyboard.down('Enter');
  assert(await pressed(mute));assert.notEqual(await mute.getAttribute('aria-label'),initial);
  await page.keyboard.up('Enter');await idle();
  await mute.tap();assert.equal(await mute.getAttribute('aria-label'),initial);
  await page.tap('#btnBag');
  await page.tap('[data-tab="save"]');await page.tap('[data-close="bag"]');await idle();
  // 另测快速甩动，检查它既不触发静音，也不留下按住效果。
  const rect=await mute.boundingBox();
  const center={x:rect.x+rect.width/2,y:rect.y+rect.height/2};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[center]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:center.x-120,y:center.y}]});
  await touch('touchEnd');await idle();
  assert.equal(await mute.getAttribute('aria-label'),initial);
  assert.deepEqual(errors,[]);
  await page.close();
  const desktop=await browser.newPage({viewport:{width:1200,height:780}});
  desktop.on('pageerror',e=>errors.push(e.message));await boot(desktop);
  const nick=desktop.locator('#suggestNick');
  await nick.hover();await desktop.mouse.down();
  await desktop.waitForTimeout(540);assert(await pressed(nick),'must stay pressed during a long hold');
  await desktop.mouse.move(3,3);assert(!await pressed(nick));await desktop.mouse.up();
  assert.equal(await desktop.inputValue('#nick'),'');
  assert.deepEqual(errors,[]);
  console.log('PASS button feedback: tap, cancel, keyboard focus, reduced motion, concurrent controls, removal, disabled, avatar, bag, mouse leave');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
