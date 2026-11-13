// 生产专用派生回归；单浏览器串行，测试存档隔离，失败即停。
// 纸签签等印章：三尺寸；两处签同一天同昵称一致；只有吉/小吉/大吉；无「不论吉凶」；底栏「纸签寄语，仅供放松」
// node run_slip_stamp.js [baseURL]
const path=require('path');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const baseURL=new URL(process.argv[2]||'https://yunqi-shanzhong-v2.vercel.app/');
if(baseURL.href!=='https://yunqi-shanzhong-v2.vercel.app/')throw new Error('仅允许指定 v2 生产 HTTPS 根地址');
const BASE=baseURL.href;
const PRE=(process.env.PREFIX||'live-slip-')+Date.now()+'-';
const OUT=path.join(__dirname,'../../shots')+path.sep;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fs=require('fs');
fs.mkdirSync(OUT,{recursive:true});
const REPORT=path.join(OUT,PRE+'slip-stamp-report.json');
console.log('REPORT',REPORT);
const RANKS=['吉','小吉','大吉'];

let activeBrowser=null,activePage=null,activeContext=null,activeName='';
const report={base:BASE,at:new Date().toISOString(),fixture:'沿用原回归的日期参数和visited/教程前置；通过受控Slips.draw/Dao.showQian调用检查两处签等与册子，面板控件使用真实鼠标/触摸且不使用force。保留原Chromium自动播放放宽参数，不用此脚本证明首点击音频限制；不验证自然登录天数增长或完整地图到达路径。'};
(async()=>{
 const b=activeBrowser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 const vps=[
  ['desktop',{width:1280,height:800},false],
  ['short375x667',{width:375,height:667},true],
  ['landscape1024',{width:1024,height:572},false],
 ];
 for(const [name,vp,mob] of vps){
  activeName=name;
  const ctx=activeContext=await b.newContext({viewport:vp,deviceScaleFactor:mob?2:1,isMobile:mob,hasTouch:mob});
  const pg=activePage=await ctx.newPage();ctx.setDefaultTimeout(20000);
  const errs=[];pg.on('console',m=>{if(m.type()==='error')errs.push(`${m.text()} [${m.location().url||'unknown'}]`)});pg.on('pageerror',e=>errs.push(String(e)));
  const R=report[name]={errs};
  const shot=async n=>{const p=OUT+PRE+n+'-'+name+'.png';await pg.screenshot({path:p,fullPage:false});return p};
  const click=async sel=>{const l=pg.locator(sel).first();await l.waitFor({state:'visible',timeout:8000});if(mob)await l.tap();else await l.click()};
  const login=async(nick,q)=>{
   const url=new URL(q,BASE);if(!url.searchParams.has('days'))throw new Error('测试URL必须含days参数');
   await pg.goto(url.href,{waitUntil:'domcontentloaded'});
   await pg.waitForFunction(()=>window.__booted,null,{timeout:20000});
   const ns=await pg.evaluate(()=>Store.NS);if(ns!=='yq2t_')throw new Error('拒绝操作正式存档：'+ns);
   const productionKeys=await pg.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_')));if(productionKeys.length)throw new Error('测试浏览器存在正式存档键');
   await pg.fill('#nick',nick);await click('#enter');
   if(await pg.locator('#lookPicker').isVisible()){
    if(await pg.locator('#lookSkip').isVisible())await click('#lookSkip');
    else{await click('[data-look-id="m_short"]');await click('#lookConfirm')}
   }
   await pg.waitForFunction(()=>window.__world&&window.__world.hero,null,{timeout:20000});
   if(await pg.locator('#tripSkip').isVisible())await click('#tripSkip');
   await pg.evaluate(()=>{
    const c=document.getElementById('coach');if(c&&!c.classList.contains('hidden')){const b=document.getElementById('coachOk');if(b)b.click()}
    Store.set('coach_done',1);Store.set('dao_guide',1);
    Store.set('visited',['dao','foot','outer','court','east']);
   });
   await sleep(300);
  };
  const inspect=async(which)=>{
   return pg.evaluate(w=>{
    const id=w==='slip'?'slip':'qian';
    const root=document.getElementById(id);
    const stamp=document.getElementById(w==='slip'?'slipStamp':'qianStamp');
    const note=document.getElementById(w==='slip'?'slipNote':'qianNote');
    const body=document.body.innerText;
    const rank=stamp?stamp.innerText.replace(/\s+/g,''):'';
    return{
     open:root&&!root.classList.contains('hidden'),
     rank,cls:stamp&&stamp.className,note:note&&note.innerText,
     text:(document.getElementById(w==='slip'?'slipText':'qianText')||{}).innerText,
     hasJixiong:body.includes('不论吉凶')||body.includes('末吉')||body.includes('凶'),
     hasRelax:(note&&note.innerText||'').includes('纸签寄语，仅供放松'),
     allowed:['吉','小吉','大吉'].includes(rank)
    };
   },which);
  };

  // 主图：昵称「云栖」2026-11-12 → 大吉
  await login('云栖','?dev&reset&days=1&date=2026-11-12&hour=10');
  const computed=await pg.evaluate(()=>({a:Slips.rankOf('2026-11-12','云栖'),b:Slips.rankOf('2026-11-12','云栖'),c:Slips.rankOf('2026-11-13','云栖')}));
  R.computed=computed;
  await pg.evaluate(()=>Slips.draw());
  await sleep(500);
  R.slip=await inspect('slip');
  R.shots={slip:await shot('slip-stamp')};
  // 再求同一天
  await pg.evaluate(()=>$('slip').classList.add('hidden'));
  await pg.evaluate(()=>Slips.draw());
  await sleep(300);
  R.slipAgain=await inspect('slip');
  await pg.evaluate(()=>$('slip').classList.add('hidden'));
  // 道观今日一句，应同一签等
  await pg.evaluate(()=>Dao.showQian());
  await sleep(500);
  R.qian=await inspect('qian');
  R.shots.qian=await shot('slip-stamp-qian');
  await pg.evaluate(()=>$('qian').classList.add('hidden'));
  // 签文册
  await click('#btnBag');
  await pg.locator('.tabs button[data-tab="slip"]').click();
  await sleep(350);
  R.book=await pg.evaluate(()=>{
   const list=document.getElementById('slipList');
   const sub=document.getElementById('slipSub');
   const stamps=[...list.querySelectorAll('.stamp-mini')].map(s=>s.innerText.replace(/\s+/g,''));
   return{sub:sub&&sub.innerText,list:list&&list.innerText,stamps,hasJixiong:(list.innerText+sub.innerText).includes('不论吉凶')};
  });
  R.shots.book=await shot('slip-stamp-book');
  await pg.locator('#bag .x').click();

  // 另外两等：山中客=小吉，阿明=吉（同日），确认三等都只从允许集合出，且两处一致
  const others={};
  for(const [nick,expect] of [['山中客','小吉'],['阿明','吉']]){
   await login(nick,'?dev&reset&days=1&date=2026-11-12&hour=10');
   await pg.evaluate(()=>Slips.draw());
   await sleep(350);
   const s=await inspect('slip');
   await pg.evaluate(()=>{$('slip').classList.add('hidden');Dao.showQian()});
   await sleep(300);
   const q=await inspect('qian');
   others[nick]={expect,slip:s.rank,qian:q.rank,same:s.rank===q.rank,ok:s.rank===expect&&q.rank===expect&&s.allowed&&q.allowed&&s.hasRelax&&q.hasRelax&&!s.hasJixiong};
   if(nick==='山中客') R.shots.xiaojii=await shot('slip-stamp-xiaojii');
   if(nick==='阿明') R.shots.ji=await shot('slip-stamp-ji');
   await pg.evaluate(()=>$('qian').classList.add('hidden'));
  }
  R.others=others;
  R.errs=errs.slice();
  R.ok=!!(R.slip.allowed&&R.slip.rank==='大吉'&&R.slip.hasRelax&&!R.slip.hasJixiong
   &&R.slipAgain.rank===R.slip.rank
   &&R.qian.rank===R.slip.rank&&R.qian.hasRelax&&!R.qian.hasJixiong
   &&R.book.stamps.includes('大吉')&&!R.book.hasJixiong
   &&R.computed.a===R.computed.b&&R.computed.a==='大吉'
   &&others['山中客'].ok&&others['阿明'].ok
   &&errs.length===0);
  const productionKeys=await pg.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_')));if(productionKeys.length)throw new Error('测试创建了正式存档键');
  if(!R.ok)throw new Error('当前尺寸签等回归失败');
  await ctx.close();activeContext=null;activePage=null;
 }
 report.ok=vps.every(([k])=>report[k]&&report[k].ok);
 fs.writeFileSync(REPORT,JSON.stringify(report,null,2));
 console.log(JSON.stringify({ok:report.ok,desktop:report.desktop&&{ok:report.desktop.ok,slip:report.desktop.slip,qian:report.desktop.qian,book:report.desktop.book,others:report.desktop.others,computed:report.desktop.computed,errs:report.desktop.errs}},null,2));
 await b.close();
 process.exit(report.ok?0:1);
})().catch(async e=>{report.ok=false;report.error=String(e&&e.stack||e);if(activePage){const p=OUT+PRE+activeName+'-failure.png';await activePage.screenshot({path:p}).catch(()=>{});report.failureScreenshot=p}fs.writeFileSync(REPORT,JSON.stringify(report,null,2));if(activeContext)await activeContext.close().catch(()=>{});if(activeBrowser)await activeBrowser.close().catch(()=>{});console.error(e);process.exitCode=2;});
