const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));const BASE='https://yunqi-shanzhong-v2.vercel.app/';
(async()=>{const b=await chromium.launch();const out={};
 let pg=await (await b.newContext({viewport:{width:375,height:667},deviceScaleFactor:2})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(''+e));
 await pg.goto(BASE+'?dev&reset&hour=21&date=2026-11-12');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','测');await pg.click('#enter');await pg.waitForFunction(()=>window.__world&&__world.hero);await sleep(3500);
 await pg.evaluate(()=>Game.startMinigame('star'));await pg.waitForFunction(()=>window.__star&&__star.S);await pg.evaluate(()=>{Dao.light('角');__star.draw()});await sleep(400);
 for(let i=0;i<2;i++){const p=await pg.evaluate(()=>{const s=__star,c=s.cameras.main,pt=s.S[s.nextXiu()].pts[s.k||0];return{x:(pt[0]-c.worldView.x)*c.zoom,y:(pt[1]-c.worldView.y)*c.zoom}});await pg.mouse.click(p.x,p.y);await sleep(300)}
 out.star=await pg.evaluate(()=>{const s=__star,c=s.cameras.main,pk=document.getElementById('mgPick').getBoundingClientRect();return{k:s.k,terraceBottom:Math.round((320-c.worldView.y)*c.zoom),pickTop:Math.round(pk.top)}});
 await sleep(3000);await pg.screenshot({path:'/workspace/healing-temple/shots/v2m4c-live-star-375x667.png'});await pg.evaluate(()=>Game.endMinigame());await sleep(500);
 await pg.evaluate(()=>Game.startMinigame('muyu'));await sleep(2500);
 const r=await pg.evaluate(()=>{const s=__muyu,c=s.cameras.main,m=s.muyu;return{x:(m.x-m.displayWidth/2-c.worldView.x)*c.zoom,y:(m.y-m.displayHeight-c.worldView.y)*c.zoom,w:m.displayWidth*c.zoom,h:m.displayHeight*c.zoom}});
 await pg.screenshot({path:'/workspace/healing-temple/shots/v2m4c-live-muyu-close.png',clip:{x:Math.max(0,r.x-24),y:Math.max(0,r.y-24),width:r.w+48,height:r.h+48}});
 out.muyuTex=await pg.evaluate(()=>__muyu.muyu.texture.getSourceImage().src.split('/').slice(-1)[0]);out.errs=errs;
 console.log(JSON.stringify(out));await b.close()})();
