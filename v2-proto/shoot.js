const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const root=__dirname;
const srv=http.createServer((q,r)=>{let p=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';
 fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':p.endsWith('.js')?'text/javascript':'image/png'});r.end(d)})}).listen(18931);
(async()=>{
 const b=await chromium.launch();const out='/workspace/healing-temple/shots/';
 for(const [name,vp,mob] of [['mobile',{width:390,height:844},true],['desktop',{width:1280,height:800},false]]){
  const pg=await b.newPage({viewport:vp,deviceScaleFactor:mob?3:1,isMobile:mob,hasTouch:mob});
  const errs=[];pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});pg.on('pageerror',e=>errs.push(String(e)));
  await pg.goto('http://localhost:18931/'+(process.env.Q||''));await pg.waitForFunction(()=>window.__game&&window.__game.hero);
  if(mob)await pg.locator('#start').tap();else await pg.locator('#start').click();await pg.waitForTimeout(300);
  const before=await pg.evaluate(()=>({x:__game.hero.x,y:__game.hero.y}));
  // keyboard: walk up toward door then left
  await pg.keyboard.down('ArrowUp');await pg.waitForTimeout(1300);await pg.keyboard.up('ArrowUp');
  const afterUp=await pg.evaluate(()=>({x:__game.hero.x,y:__game.hero.y,anim:__game.hero.anims.currentAnim.key}));
  await pg.keyboard.down('ArrowLeft');await pg.waitForTimeout(250);
  const midLeft=await pg.evaluate(()=>({x:__game.hero.x,anim:__game.hero.anims.currentAnim.key,frame:__game.hero.frame.name}));
  await pg.screenshot({path:out+`v2-${name}-walk.png`});
  await pg.keyboard.up('ArrowLeft');
  // collision: push into building
  await pg.evaluate(()=>{__game.hero.setPosition(240,140)});
  await pg.keyboard.down('ArrowUp');await pg.waitForTimeout(1500);await pg.keyboard.up('ArrowUp');
  const door=await pg.evaluate(()=>({y:__game.hero.y,hint:__game.hint.visible}));
  await pg.waitForTimeout(400);
  await pg.screenshot({path:out+`v2-${name}-door.png`});
  // tap to move
  const box=await pg.locator('canvas').boundingBox();
  await pg.evaluate(()=>{__game.hero.setPosition(240,236)});
  const tx=box.x+box.width*(380/480),ty=box.y+box.height*(150/270);
  if(mob) await pg.touchscreen.tap(tx,ty); else await pg.mouse.click(tx,ty);
  await pg.waitForTimeout(2200);
  const tap=await pg.evaluate(()=>({x:__game.hero.x,y:__game.hero.y}));
  await pg.screenshot({path:out+`v2-${name}.png`});
  console.log(name,JSON.stringify({canvas:box,before,afterUp,midLeft,door,tap,errs}));
  await pg.close();
 }
 await b.close();srv.close();
})();
