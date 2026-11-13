// M4b 上线截图：shots/v2m4b-live-*（东院、山门外、木鱼特写、手机观星台、药圃、道长）
const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const BASE=process.argv[2]||'https://yunqi-shanzhong-v2.vercel.app/';const OUT='/workspace/healing-temple/shots/v2m4b-live-';
(async()=>{const b=await chromium.launch();const errs=[],R={};
 for(const [name,vp] of [['mobile',{width:390,height:844}],['desktop',{width:1280,height:800}]]){
 const pg=await (await b.newContext({viewport:vp,deviceScaleFactor:name==='mobile'?2:1})).newPage();
 pg.on('console',m=>{if(m.type()==='error')errs.push(name+': '+m.text())});pg.on('pageerror',e=>errs.push(name+' PE: '+e));
 const login=async q=>{await pg.goto(BASE+q);await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','测');await pg.click('#enter');await pg.waitForFunction(()=>window.__world&&__world.hero);await sleep(600)};
 const S=n=>pg.screenshot({path:OUT+n+'-'+name+'.png'});
 const go=async(m,x,y)=>{await pg.evaluate(m=>__world.scene.restart({map:m}),m);await pg.waitForFunction(m=>__world.mapId===m&&__world.hero,m);await sleep(500);if(x!=null){await pg.evaluate(([x,y])=>{__world.hero.setPosition(x,y);__world.cameras.main.centerOn(x,y)},[x,y])}await sleep(1400)};
 await login('?dev&reset&hour=10&date=2026-11-12');
 await go('east',300,470);await S('east');
 R[name+'_eastLeaves']=await pg.evaluate(()=>__world.children.list.filter(o=>o.texture&&/leaf/.test(o.texture.key)).map(o=>o.texture.key).filter((v,i,a)=>a.indexOf(v)===i));
 await go('outer',110,560);await S('outer');
 // 木鱼特写
 await pg.evaluate(()=>Game.startMinigame('muyu'));await sleep(1500);await S('muyu');
 const r=await pg.evaluate(()=>{const s=__muyu,c=s.cameras.main,m=s.muyu;return{x:(m.x-m.displayWidth/2-c.worldView.x)*c.zoom,y:(m.y-m.displayHeight-c.worldView.y)*c.zoom,w:m.displayWidth*c.zoom,h:m.displayHeight*c.zoom}});
 await pg.screenshot({path:OUT+'muyu-close-'+name+'.png',clip:{x:Math.max(0,r.x-24),y:Math.max(0,r.y-24),width:r.w+48,height:r.h+48}});
 await pg.evaluate(()=>Game.endMinigame());await sleep(500);
 // 药圃：三块地三种状态
 await pg.evaluate(()=>{Store.set('herb_starter',1);Dao.setPlots([{herb:'mint',date:'2026-11-10',water:true},{herb:'jyh',date:'2026-11-12',water:false},{herb:'ju',date:'2026-11-12',water:true}])});
 await go('dao');await pg.evaluate(()=>Game.startMinigame('herb'));await sleep(1600);await S('herb');await pg.evaluate(()=>Game.endMinigame());await sleep(500);
 await go('dao',110,470);await S('dao-plots');
 // 道长：地图上站立 + 晨练动作帧
 await go('dao',290,330);await S('daozhang-npc');
 const npc=await pg.evaluate(()=>{const c=__world.cameras.main;return{x:(302-c.worldView.x)*c.zoom,y:(296-c.worldView.y)*c.zoom,z:c.zoom}});
 await pg.screenshot({path:OUT+'daozhang-npc-close-'+name+'.png',clip:{x:Math.max(0,npc.x-40*npc.z),y:Math.max(0,npc.y-60*npc.z),width:80*npc.z,height:80*npc.z}});
 await pg.evaluate(()=>Game.startMinigame('taiji'));await sleep(1600);
 await S('daozhang-taiji');
 for(const f of [0,1,2,3,4]){const c=await pg.evaluate(f=>{const sc=__taiji,o=sc.dao;sc.time.paused=true;sc.tweens.pauseAll();o.setFrame(f);const cam=sc.cameras.main,bb=o.getBounds();return{x:(bb.x-cam.worldView.x)*cam.zoom,y:(bb.y-cam.worldView.y)*cam.zoom,w:bb.width*cam.zoom,h:bb.height*cam.zoom}},f);await sleep(200);
  await pg.screenshot({path:OUT+'daozhang-f'+f+'-'+name+'.png',clip:{x:Math.max(0,c.x),y:Math.max(0,c.y),width:c.w,height:c.h}})}
 await pg.evaluate(()=>Game.endMinigame());await sleep(400);
 // 观星台（夜里）
 await pg.goto(BASE+'?dev&hour=21&date=2026-11-12');await pg.waitForFunction(()=>window.__booted);
 if(await pg.isVisible('#enter')){await pg.fill('#nick','测');await pg.click('#enter')}await pg.waitForFunction(()=>window.__world&&__world.hero);await sleep(500);
 await pg.evaluate(()=>Game.startMinigame('star'));await pg.waitForFunction(()=>window.__star&&__star.S);await pg.evaluate(()=>{Dao.light('角');__star.draw()});await sleep(400);
 for(let i=0;i<2;i++){const p=await pg.evaluate(()=>{const s=__star,c=s.cameras.main,pt=s.S[s.nextXiu()].pts[s.k||0];return{x:(pt[0]-c.worldView.x)*c.zoom,y:(pt[1]-c.worldView.y)*c.zoom}});if(name==='mobile')await pg.mouse.click(p.x,p.y);else await pg.mouse.click(p.x,p.y);await sleep(300)}
 R[name+'_star']=await pg.evaluate(()=>({k:__star.k,sk:__star.sk,sky:__star.sky,rows:[...new Set(Object.values(__star.S).map(s=>Math.round(s.cy)))]}));
 await sleep(1500);await S('star');await pg.evaluate(()=>Game.endMinigame());
 }
 console.log(JSON.stringify({R,errs},null,1));await b.close()})();
