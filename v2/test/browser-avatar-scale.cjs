// node v2/test/browser-avatar-scale.cjs http://127.0.0.1:18956/
// Chromium verifies real Phaser frame dimensions, physics, anchors and breathing.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,path.resolve(__dirname,'../../test')]}));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(new URL('?dev&reset',process.argv[2]||'http://127.0.0.1:18956/').href);
  await p.waitForFunction(()=>window.__booted&&!window.__assetErrors.length);
  await p.evaluate(()=>{
   const ready=Game.onWorldReady;
   window.feet=w=>{
    const h=w.hero,b=h.body;
    return [h.displayWidth,h.displayHeight,b.width,b.height,h.x-b.x,h.y-b.y].map(v=>Math.round(v*1000)/1000);
   };
   Game.onWorldReady=function(w){window.spawnFeet=feet(w);return ready.call(this,w)};
  });
  await p.fill('#nick','听风');await p.tap('#enter');await p.tap('[data-look-id=f_long]');
  await p.tap('#lookConfirm');await p.tap('#tripSkip');
  await p.evaluate(()=>Game.coachDone());
  const expected=[48,48,14,8,7,8];
  assert.deepEqual(await p.evaluate(()=>window.spawnFeet),expected,'first frame');
  const y=await p.evaluate(()=>{
   const w=__world,y=w.hero.y;
   const onMove=()=>{
    if(w.hero.y>=y)return;
    window.firstStep=feet(w);w.events.off('postupdate',onMove);
   };
   w.events.on('postupdate',onMove);
   return y;
  });
  await p.keyboard.down('ArrowUp');
  await p.waitForFunction(y=>__world.hero.y<y-17&&__world.hero.anims.currentAnim.key==='walk-up',y);
  assert.deepEqual(await p.evaluate(()=>window.firstStep),expected,'first moving frame');
  assert.deepEqual(await p.evaluate(()=>feet(__world)),expected,'walking');
  await p.keyboard.up('ArrowUp');
  await p.waitForFunction(()=>__world.hero.anims.currentAnim.key==='idle-up');
  assert.deepEqual(await p.evaluate(()=>feet(__world)),expected,'idle');
  const dimensions=await p.evaluate(()=>__world.textures.get('hero_src').getSourceImage().width/6);
  assert.equal(await p.evaluate(()=>__world.hero.frame.realWidth),dimensions,'walk frame');
  await p.evaluate(()=>Store.set('visited',Object.keys(MAPS)));
  for(const [map,id,w,h] of [['outer','zhiliao',21,43],['east','master',26,46],['dao','daozhang',19,46]]){
   await p.evaluate(id=>Game.travel(id),map);
   await p.waitForFunction(([map,id])=>__world.mapId===map&&!!__world.npcs[id]&&__world.scene.isActive(),[map,id]);
   assert.deepEqual(await p.evaluate(()=>window.spawnFeet),expected,map);
   const [width,height,pad]=await p.evaluate(id=>{
    const n=__world.npcs[id],m=__world.marks.find(m=>m.s.npc===id);
    return [n.displayWidth,n.displayHeight,n.y-n.displayHeight-m.bang.y];
   },id);
   assert.equal(width,w,id);assert.ok(height>=h-.01&&height<=h*1.03+.01,id);
   assert.ok(pad>=10,'marker too low for '+id);
  }
  for(const id of ['fishing','taiji','rain','zen','jingshi','trail']){
   await p.evaluate(id=>Game.startMinigame(id),id);
   await p.waitForFunction(id=>Game.mg===id&&Game.game.scene.isActive(Game.MG[id]),id);
   if(id==='zen'||id==='jingshi'){
    assert.deepEqual(await p.evaluate(()=>{const s=Game.game.scene.getScene(Game.MG[Game.mg]);return [s.stand.displayWidth,s.stand.displayHeight]}),[48,48]);
    await p.tap('#mgBtnRow [data-id=sit]');
    await p.waitForFunction(()=>Game.game.scene.getScene(Game.MG[Game.mg]).sit.visible);
   }
   const [width,height,originY,teacher,frames]=await p.evaluate(()=>{
    const s=Game.game.scene.getScene(Game.MG[Game.mg]),h=s.sit||s.hero;
    const cols=sp=>sp.texture.getSourceImage().width/sp.frame.realWidth;
    return [h.displayWidth,h.displayHeight,h.originY,s.dao?.displayHeight,s.dao?[cols(h),cols(s.dao)]:[cols(h)]];
   });
   if(id==='zen'||id==='jingshi'||id==='rain'){
    assert.deepEqual(frames,[2],id);
    assert.ok(width>=31&&width<35&&height>=38&&height<46,id+' breathing');
    assert.equal(originY,1);
   }else if(id==='taiji')assert.deepEqual([width,height,originY,teacher,frames],[56,56,54/56,56,[5,5]]);
   else assert.deepEqual([width,height,originY,frames],[48,48,45/48,[6]],id);
   await p.tap('#mgExit');await p.waitForFunction(()=>!Game.mg&&Game.game.scene.isActive('World'));
  }
  // Simulate an isolated Trail entry with neither RobeTex nor the source preloaded.
  await p.evaluate(()=>{
   const t=Game.game.textures;
   t.renameTexture('hero','saved-hero');t.renameTexture('hero_src','saved-hero-src');
   Game.startMinigame('trail');
  });
  await p.waitForFunction(()=>Game.game.scene.isActive('Trail')&&Game.game.scene.getScene('Trail').hero?.texture?.key==='trail_hero');
  assert.deepEqual(await p.evaluate(()=>{
   const h=Game.game.scene.getScene('Trail').hero;
   h.anims.play('trail-walk-up');
   return [h.texture.key,h.frame.realWidth,h.displayWidth,h.displayHeight,h.originY];
  }),['trail_hero',dimensions,48,48,45/48],'Trail fallback');
  assert.deepEqual(errors,[]);
  console.log('PASS avatar scale, '+dimensions+'px source frame, world feet, NPCs, fishing, exercise, sitting and trail');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
