// 东院银杏遮挡观察。仅出生点作场景前置；行走由可信鼠标或模拟触摸完成。
// 每次只启动一个浏览器：VIEW=desktop、mobile390、mobile375 或 wide1024。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'http://127.0.0.1:18943/');
const local=base.protocol==='http:'&&['127.0.0.1','localhost'].includes(base.hostname);
const production=process.env.ALLOW_PRODUCTION==='1'&&base.origin==='https://yunqi-shanzhong-v2.vercel.app';
assert((local||production)&&base.pathname==='/'&&!base.search&&!base.hash&&!base.username&&!base.password,'仅允许本机或显式允许的 v2 生产站根地址');
const views={desktop:[1280,800],mobile390:[390,844],mobile375:[375,667],wide1024:[1024,572]};
const name=process.env.VIEW||'desktop';assert(views[name],'未知 VIEW');
const [width,height]=views[name],mobile=width<500,out=path.join(__dirname,'../../shots');fs.mkdirSync(out,{recursive:true});
const prefix=`tree-visibility-${Date.now()}-${name}-`,reportFile=path.join(out,prefix+'report.json');
const report={base:base.href,viewport:{name,width,height},ok:false,visualReviewRequired:true,errors:[],cases:[],
 fixture:'独立测试存档，登录后仅将世界重启至东院指定出生点；每段之后用真实鼠标或模拟触摸点击画布移动，不代表从山脚自然到达。',
 limitation:'报告只覆盖选取的路线和脚点。PNG 像素覆盖估算只统计人物与银杏前景透明像素及深度，未包含所有其他遮挡、相机缩放或视觉可辨性；必须人工核对真实场景截图。模拟触摸不是实体手机；不修改角色深度或生成强制置顶场景。'};
console.log('REPORT',reportFile);
(async()=>{let browser,context,page;
 try{
  browser=await chromium.launch();context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});page=await context.newPage();page.setDefaultTimeout(15000);
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});page.on('pageerror',e=>report.errors.push(String(e)));
  const click=async selector=>{const el=page.locator(selector).first();if(mobile)await el.tap();else await el.click()};
  const url=new URL(base);url.search='?dev&reset&days=1&date=2026-11-13&hour=10';await page.goto(url.href);await page.waitForFunction(()=>window.__booted);
  await page.fill('#nick','山中客');await click('#enter');if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
  await page.waitForFunction(()=>window.__world&&__world.hero);if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
  assert.equal(await page.evaluate(()=>Store.NS),'yq2t_','必须使用隔离测试存档');assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[],'不得写入正式存档');
  const fixture=async(spawn,label)=>{await page.evaluate(spawn=>{window.__treePreviousHero=window.__world&&window.__world.hero;Game.game.scene.getScene('World').scene.restart({map:'east',spawn})},spawn);
   await page.waitForFunction(()=>window.__world&&__world.mapId==='east'&&__world.hero&&__world.hero!==window.__treePreviousHero&&__world.ginkgoOccluder&&__world.doorOccluder);await page.waitForTimeout(700);
   report.cases.push({label,fixture:{map:'east',spawn},steps:[]});return report.cases.at(-1)};
  const state=()=>page.evaluate(()=>{const w=__world,h=w.hero;return {time:performance.now(),map:w.mapId,x:h.x,y:h.y,heroDepth:h.depth,treeDepth:w.ginkgoOccluder.depth,doorDepth:w.doorOccluder.depth,target:!!w.target,hot:w.hot&&w.hot.id,uiBlocked:Game.ui.blocked()}});
  const shot=async(item,label)=>{const f=path.join(out,`${prefix}${item.label}-${label}.png`);await page.screenshot({path:f});return f};
  await page.evaluate(()=>{window.__treeProbe={events:[],samples:[],active:true};const p=window.__treeProbe;
   document.addEventListener('pointerdown',e=>{if(p.active)p.events.push({time:performance.now(),trusted:e.isTrusted,pointerType:e.pointerType,target:e.target&&e.target.tagName})},true);
   const poll=()=>{if(!p.active)return;const w=window.__world;if(w&&w.hero&&w.mapId==='east')p.samples.push({time:performance.now(),x:w.hero.x,y:w.hero.y,heroDepth:w.hero.depth,treeDepth:w.ginkgoOccluder&&w.ginkgoOccluder.depth,doorDepth:w.doorOccluder&&w.doorOccluder.depth,target:!!w.target});setTimeout(poll,100)};poll();});
  // 只读图片像素估算人物与树前景的重叠，不更改纹理、深度、动画或真实画面。
  const geometry=()=>page.evaluate(()=>{const w=__world,h=w.hero,f=h.frame,tree=w.ginkgoOccluder.texture.getSourceImage();
   const ac=document.createElement('canvas');ac.width=f.cutWidth;ac.height=f.cutHeight;const a=ac.getContext('2d');a.drawImage(f.source.image,f.cutX,f.cutY,f.cutWidth,f.cutHeight,0,0,f.cutWidth,f.cutHeight);const ap=a.getImageData(0,0,ac.width,ac.height).data;
   const tc=document.createElement('canvas');tc.width=tree.width;tc.height=tree.height;const t=tc.getContext('2d');t.drawImage(tree,0,0);const tp=t.getImageData(0,0,tc.width,tc.height).data;
   const left=h.x-h.displayOriginX,top=h.y-h.displayOriginY;let actorPixels=0,overlapPixels=0,estimatedHidden=0;
   for(let y=0;y<ac.height;y++)for(let x=0;x<ac.width;x++){const aa=ap[(y*ac.width+x)*4+3];if(aa<=32)continue;actorPixels++;const wx=Math.floor(left+x),wy=Math.floor(top+y);if(wx<0||wy<0||wx>=tc.width||wy>=tc.height)continue;const ta=tp[(wy*tc.width+wx)*4+3];if(ta>32){overlapPixels++;if(h.depth<w.ginkgoOccluder.depth)estimatedHidden+=ta/255}}
   return {actorPixels,overlapPixels,estimatedHiddenPixels:Math.round(estimatedHidden*100)/100,estimate:'只按未缩放纹理 alpha、脚点和深度估算；不代表最终屏幕可见性',actorReference:ac.toDataURL('image/png')};});
  const sample=async(item,label)=>{const s={label,state:await state(),screenshot:await shot(item,label)};s.geometry=await geometry();
   // 单独输出原始人物帧供识别，仅是精灵参考，绝不是产品场景或置顶渲染。
   const ref=path.join(out,`${prefix}${item.label}-${label}-actor-reference.png`);fs.writeFileSync(ref,Buffer.from(s.geometry.actorReference.split(',')[1],'base64'));delete s.geometry.actorReference;s.actorReference=ref;item.steps.push(s);return s};
  const walk=async(item,label,x,y)=>{const before=await state(),point=await page.evaluate(([x,y])=>{const w=__world,c=w.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();const px=r.left+(x-c.worldView.x)*c.zoom*r.width/c.width,py=r.top+(y-c.worldView.y)*c.zoom*r.height/c.height;const e=document.elementFromPoint(px,py);return{x:px,y:py,hit:e&&e.tagName,canvas:e===document.querySelector('#game canvas')}},[x,y]);
   assert(point.x>=0&&point.x<width&&point.y>=0&&point.y<height&&point.canvas,label+' 的真实点击点必须在未被界面遮挡的画布内');const eventsBefore=await page.evaluate(()=>__treeProbe.events.length);
   if(mobile)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
   await page.waitForFunction(({x,y,before})=>__world.mapId==='east'&&!__world.target&&Math.hypot(__world.hero.x-x,__world.hero.y-y)<14&&Math.hypot(__world.hero.x-before.x,__world.hero.y-before.y)>8,{x,y,before},{timeout:25000});
   const events=await page.evaluate(n=>__treeProbe.events.slice(n),eventsBefore);assert(events.some(e=>e.trusted&&e.target==='CANVAS'),'须观察到可信画布指针按下');
   const s=await sample(item,label);s.request={world:{x,y},screen:point,start:before,events};return s};
  let c=await fixture({x:340,y:530,face:'left'},'tree-front');await sample(c,'before');await walk(c,'after',300,522);
  c=await fixture({x:245,y:440,face:'right'},'tree-canopy');await sample(c,'before');await walk(c,'under-canopy',280,460);await walk(c,'leave-canopy',400,465);
  c=await fixture({x:62,y:522,face:'up'},'moon-gate-behind');await sample(c,'before');await walk(c,'after',44,410);
  c=await fixture({x:44,y:560,face:'up'},'moon-gate-front');await sample(c,'before');await walk(c,'after',44,530);
  report.trace=await page.evaluate(()=>{const p=__treeProbe;p.active=false;return{events:p.events,samples:p.samples}});assert.deepEqual(report.errors,[],'console/pageerror 必须为零');report.ok=true;
 }catch(e){report.error=String(e.stack||e);process.exitCode=1;if(page){report.lastState=await page.evaluate(()=>window.__world&&{map:__world.mapId,x:__world.hero&&__world.hero.x,y:__world.hero&&__world.hero.y,target:!!__world.target}).catch(()=>null);const f=path.join(out,prefix+'failure.png');await page.screenshot({path:f}).catch(()=>{});report.failureScreenshot=f}}
 finally{if(page&& !report.trace)report.trace=await page.evaluate(()=>{const p=window.__treeProbe;if(!p)return null;p.active=false;return{events:p.events,samples:p.samples}}).catch(()=>null);if(context)await context.close();if(browser)await browser.close();fs.writeFileSync(reportFile,JSON.stringify(report,null,2));console.log(JSON.stringify({ok:report.ok,visualReviewRequired:report.visualReviewRequired,error:report.error,report:reportFile},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
