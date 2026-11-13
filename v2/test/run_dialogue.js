// 对话真实点击和键盘验收：串行覆盖三个尺寸；场景从 Dialog.start 建立前置。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots');
const prefix='dialogue-'+Date.now()+'-',reportPath=path.join(out,prefix+'report.json');fs.mkdirSync(out,{recursive:true});
console.log('REPORT',reportPath);
(async()=>{
 const browser=await chromium.launch(),report={ok:false,cases:{}};let page,context,name;
 try{
  for(const [n,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
   name=n;const mobile=width<500;context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});page=await context.newPage();
   const result=report.cases[n]={ok:false,errors:[]};
   page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text())});page.on('pageerror',e=>result.errors.push(String(e)));
   const click=async selector=>{const e=page.locator(selector).first();if(mobile)await e.tap();else await e.click()};
   const shot=async label=>{const file=path.join(out,prefix+n+'-'+label+'.png');await page.screenshot({path:file});return file};
   await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);
   await page.fill('#nick','山中客');await click('#enter');if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
   await page.waitForFunction(()=>window.__world&&window.__world.hero);if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
   await page.evaluate(()=>Dialog.start('zhiliao'));await page.waitForFunction(()=>Dialog.open&&Dialog.typing);
   const rect=await page.locator('#dlg').boundingBox(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
   if(mobile){await page.touchscreen.tap(x,y);await page.touchscreen.tap(x,y)}else await page.mouse.dblclick(x,y,{delay:0});
   result.afterDouble=await page.evaluate(()=>({open:Dialog.open,index:Dialog.i,typing:Dialog.typing,text:document.getElementById('dlgText').textContent,line:Dialog.lines[0]}));
   assert.equal(result.afterDouble.open,true);assert.equal(result.afterDouble.index,0,'连点不应跳句');assert.equal(result.afterDouble.typing,false);assert.equal(result.afterDouble.text,result.afterDouble.line);
   result.doubleShot=await shot('double');
   await page.waitForTimeout(350);await click('#dlg');await page.waitForFunction(()=>Dialog.i===1&&Dialog.typing);
   await click('#btnExit');assert(await page.locator('#exitConfirm').isVisible());
   await page.keyboard.press('e');await page.waitForTimeout(100);
   result.modal=await page.evaluate(()=>({open:Dialog.open,index:Dialog.i,typing:Dialog.typing}));
   assert.equal(result.modal.open,true);assert.equal(result.modal.index,1);assert.equal(result.modal.typing,true,'确认面板打开时按键不应补全文字');
   result.modalShot=await shot('modal');await click('#exitCancel');await click('#dlg');
   assert.equal(await page.evaluate(()=>Dialog.typing),false,'取消离开后对话可继续');
   await page.waitForTimeout(350);await click('#dlg');assert.equal(await page.evaluate(()=>Dialog.open),false,'最后一句可正常关闭');
   assert.deepEqual(result.errors,[]);result.ok=true;await context.close();context=null;page=null;
  }
  report.ok=true;
 }catch(e){report.error=String(e&&e.stack||e);if(page){report.failureShot=path.join(out,prefix+name+'-failure.png');await page.screenshot({path:report.failureShot}).catch(()=>{})}process.exitCode=1}
 finally{fs.writeFileSync(reportPath,JSON.stringify(report,null,2));if(context)await context.close();await browser.close();console.log(JSON.stringify(report))}
})().catch(e=>{console.error(e);process.exitCode=1});
