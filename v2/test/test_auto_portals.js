// 门口靠近即进入：运行真实 WorldScene update/trigger，不启动浏览器。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function harness(x=100,y=150,defer=false){
 const timers=[],restarts=[],acts=[],fades=[],pending=[];let blocked=false;
 const Game={started:true,_navVersion:1,_coachT:0,ui:{blocked:()=>blocked,setAct:s=>acts.push(s),toast(){}},cancelTaskGuide(){},assetsReady:()=>!defer,cancelAssetWait(){const p=pending.at(-1);if(p)p.options.cancel()},waitForAssets(files,valid,ready,options){if(defer)pending.push({files,valid,ready,options});else ready()}};
 const c={Phaser:{Scene:class{},Input:{Keyboard:{JustDown:key=>!!key.pressed}}},Game,Dialog:{open:false},Mini:{tick(){}},Sfx:{door(){},step(){}},Math,window:{},document:{getElementById(){return {classList:{contains:()=>true}}}},mapAssets:id=>[{key:'map_'+id}]};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/world.js'),'utf8')+'\nglobalThis.World=WorldScene',c);
 const w=new c.World();w.mapId='test';w.M={};w.hots=[{id:'door',x:80,y:80,w:40,h:20,to:'next',spawn:{x:20,y:30}}];
 w.hero={x,y,setVelocity(vx,vy){this.vx=vx;this.vy=vy},anims:{play(){}},setDepth(){}};
 w.keys=Object.fromEntries('LEFT RIGHT UP DOWN A D W S SPACE E ENTER'.split(' ').map(k=>[k,{}]));
 w.shadow={setPosition(){return this},setDepth(){}};w.updateSigns=()=>{};w.moved=60;w.face='up';w.stepT=0;
 w.cameras={main:{fadeOut:()=>fades.push('out'),fadeIn:()=>fades.push('in')}};
 w.time={delayedCall(ms,fn){const t={fn,remove(){this.removed=true}};timers.push(t);return t}};
 w.scene={restart:d=>restarts.push(d),isActive:()=>true};c.window.__world=w;
 return {w,Game,timers,restarts,acts,fades,pending,setBlocked:v=>blocked=v};
}
test('寻路时长帧不应误判卡住，后续连续无进展仍可检测',()=>{
 const h=harness(100,150);let failures=0;h.w.dust=()=>{};
 const target=h.w.target={x:250,y:150,path:[],reached:true,onFailure(){failures++}};
 h.w.update(0,16);h.w.update(1500,1500);assert.equal(h.w.target,target,'一帧卡顿不能当作持续受阻');assert.equal(failures,0);
 for(let t=1516;t<=2600;t+=16)h.w.update(t,16);
 assert.equal(h.w.target,null,'连续无进展仍要退出导航');assert.equal(failures,1);
});
test('持续低帧率且确实受阻仍会结束路线',()=>{
 const h=harness(100,150);let failures=0;h.w.dust=()=>{};
 h.w.target={x:250,y:150,path:[],reached:true,onFailure(){failures++}};
 h.w.update(0,16);for(let t=400;t<=2400;t+=400)h.w.update(t,400);
 assert.equal(h.w.target,null);assert.equal(failures,1);
});
test('徒步靠近门口即切图，不依赖互动按钮，并只开始一次过渡',()=>{
 const h=harness();h.w.update(0,16);h.w.hero.y=107;h.w.update(16,16);
 assert.equal(h.timers.length,1,'靠近门口应自动开始切图');
 assert.equal(h.acts.some(s=>s&&s.to),false,'入口不要求按互动按钮');
 h.w.update(32,16);assert.equal(h.timers.length,1);h.timers[0].fn();
 assert.equal(h.restarts[0].map,'next');assert.equal(h.w.hero.vx,0);assert.equal(h.w.hero.vy,0);
});
test('宽热点的远处不会自动切图，面板打开时也不切图',()=>{
 const h=harness();h.w.update(0,16);assert.equal(h.timers.length,0);
 h.setBlocked(true);h.w.hero.y=107;h.w.update(16,16);assert.equal(h.timers.length,0);
 h.setBlocked(false);h.w.update(32,16);assert.equal(h.timers.length,1);
});
test('落在返回门附近的出生点不会来回跳图，离开后可再次进入',()=>{
 const h=harness(100,105);h.w.preparePortalEntries();h.w.update(0,16);assert.equal(h.timers.length,0);
 h.w.hero.y=117;h.w.update(16,16);h.w.hero.y=107;h.w.update(32,16);assert.equal(h.timers.length,0,'仍未离开18像素缓冲区');
 h.w.hero.y=130;h.w.update(48,16);h.w.hero.y=107;h.w.update(64,16);assert.equal(h.timers.length,1);
});
test('寻路尚未完成时保留原来的到达回调与令牌',()=>{
 const h=harness();h.w.update(0,16);h.w.hero.y=107;
 const target=h.w.target={x:100,y:70,path:[],reached:true,guideToken:9};h.w.update(16,16);
 assert.equal(h.timers.length,0);assert.equal(h.w.target,target);
});
test('普通点地路线穿过山脚右门时立即进入，而不继续走到门后',()=>{
 const mapsContext={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/maps.js'),'utf8'),mapsContext);
 const map=mapsContext.window.MAPS.foot,Path=require('../js/path.js'),h=harness(96,400);
 const route=Path.find(map,{x:96,y:400},{x:414,y:100});assert.equal(route.reached,true);
 h.w.mapId='foot';h.w.hots=map.hotspots;h.w.dust=()=>{};h.w.preparePortalEntries();
 h.w.target={x:414,y:100,path:[],reached:true};
 for(let i=0;i<route.points.length&&!h.timers.length;i++){
  const p=route.points[i];h.w.hero.x=p.x;h.w.hero.y=p.y;h.w.update(i*16,16);
 }
 assert.equal(h.timers.length,1,'普通点地路径经过入口也应自动进入');
 assert.equal(h.w.target,null);assert.ok(h.w.hero.y>100,'到点地终点之前就应触发切图');
 h.timers[0].fn();assert.equal(h.restarts[0].map,'dao');
});
test('切图等待期间失效的导航版本不会重启地图',()=>{
 const h=harness();h.w.update(0,16);h.w.hero.y=107;h.w.update(16,16);assert.equal(h.timers.length,1);
 h.Game._navVersion++;h.timers[0].fn();assert.equal(h.restarts.length,0);assert.deepEqual(h.fades,['out','in']);
});
test('地图资源准备期间保留原画面，准备完成后才开始淡出',()=>{
 const h=harness(100,150,true);h.w.update(0,16);h.w.hero.y=107;h.w.update(16,16);
 assert.equal(h.pending.length,1);assert.equal(h.timers.length,0);assert.deepEqual(h.fades,[]);
 assert.equal(h.pending[0].valid(),true);h.pending[0].ready();assert.deepEqual(h.fades,['out']);assert.equal(h.timers.length,1);
 h.timers[0].fn();assert.equal(h.restarts[0].map,'next');
});
test('等待地图时人物移动或面板打开使旧入口意图失效',()=>{
 const h=harness(100,150,true);h.w.update(0,16);h.w.hero.y=107;h.w.update(16,16);
 h.w.hero.y=115;assert.equal(h.pending[0].valid(),false);assert.equal(h.timers.length,0);
 h.w.hero.y=107;h.setBlocked(true);assert.equal(h.pending[0].valid(),false);
 h.pending[0].options.fail();assert.equal(h.w._routeTransition,null);assert.equal(h.restarts.length,0);
});
test('自动门等待以物理坐标判断移动，忽略同帧精灵坐标同步',()=>{
 const h=harness(100,150,true);h.w.hero.body={position:{x:90,y:140}};h.w.update(0,16);
 h.w.hero.y=107;h.w.hero.body.position.y=97;h.w.update(16,16);
 assert.equal(h.pending.length,1);assert.equal(h.pending[0].valid(),true);
 h.w.hero.y=110;assert.equal(h.pending[0].valid(),true,'仅精灵坐标同步不应取消等待');
 h.w.hero.body.position.y+=3;assert.equal(h.pending[0].valid(),false,'物理位置移动应取消旧意图');
});
test('等待自动门资源时按住原方向会停在门口并在就绪后切图',()=>{
 const h=harness(100,150,true);h.w.update(0,16);h.w.hero.y=107;h.w.keys.UP.isDown=true;h.w.update(16,16);
 assert.equal(h.pending.length,1);h.w.update(32,16);h.w.update(48,16);
 assert.equal(h.w.hero.vx,0);assert.equal(h.w.hero.vy,0);assert.equal(h.pending[0].valid(),true);assert.deepEqual(h.fades,[]);
 h.pending[0].ready();h.timers[0].fn();assert.equal(h.restarts[0].map,'next');
});
test('等待自动门时摇杆改变方向取消意图并恢复行走',()=>{
 const h=harness(100,150,true);h.w.update(0,16);h.w.hero.y=107;h.w.joy={on:true,vx:0,vy:-1};h.w.update(16,16);
 assert.equal(h.pending.length,1);h.w.joy={on:true,vx:1,vy:0};h.w.update(32,16);
 assert.equal(h.w._routeTransition,null);assert.ok(h.w.hero.vx>0);assert.equal(h.restarts.length,0);assert.deepEqual(h.fades,[]);
});
test('同一帧键盘触发活动等待不会重新赋予已算出的移动速度',()=>{
 const h=harness();h.w.hot={id:'pond'};h.w.keys.RIGHT.isDown=true;h.w.keys.SPACE.pressed=true;
 h.Game.ui.act=()=>{h.Game._assetWait={world:h.w}};
 h.w.update(0,16);assert.equal(h.w.hero.vx,0);assert.equal(h.w.hero.vy,0);
 h.Game._assetWait=null;h.w.keys.SPACE.pressed=false;h.w.update(16,16);assert.ok(h.w.hero.vx>0,'等待取消后新移动可继续');
});
test('活动等待时已按住的摇杆转向会取消等待并恢复行走',()=>{
 const h=harness();let cancelled=0;h.w.joy={on:true,vx:0,vy:-1};h.Game._assetWait={world:h.w,joy:{vx:0,vy:-1}};
 h.Game.cancelAssetWait=()=>{cancelled++;h.Game._assetWait=null};h.w.update(0,16);assert.equal(h.w.hero.vx,0);assert.equal(h.w.hero.vy,0);assert.equal(cancelled,0);
 h.w.joy.vx=1;h.w.joy.vy=0;h.w.update(16,16);assert.equal(cancelled,1);assert.ok(h.w.hero.vx>0,'转向后应能立即行走');
});
test('活动等待前摇杆居中，拖离中心即取消并移动',()=>{
 const h=harness();let cancelled=0;h.w.joy={on:true,vx:0,vy:0};h.Game._assetWait={world:h.w,joy:{vx:0,vy:0}};
 h.Game.cancelAssetWait=()=>{cancelled++;h.Game._assetWait=null};h.w.update(0,16);assert.equal(cancelled,0);assert.equal(h.w.hero.vx,0);
 h.w.joy.vx=1;h.w.update(16,16);assert.equal(cancelled,1);assert.ok(h.w.hero.vx>0);
});
test('全景资源等待期间暂停路线及防卡计时，取消后继续原路线',()=>{
 const h=harness(),messages=[];h.Game.ui.toast=s=>messages.push(s);
 const target=h.w.target={x:250,y:150,path:[],reached:true};
 h.w._navProgress={x:100,y:150,at:0};h.Game._assetWait={world:h.w};
 h.w.update(1200,16);h.w.update(2400,16);
 assert.equal(h.w.target,target);assert.equal(h.w._navProgress,null);assert.equal(h.w.hero.vx,0);assert.deepEqual(messages,[]);
 h.Game._assetWait=null;h.w.update(2416,16);assert.equal(h.w.target,target);assert.ok(h.w.hero.vx>0);assert.deepEqual(messages,[]);
});
test('门口等待前指针已按住但摇杆尚未启动，拖离中心会取消',()=>{
 const h=harness(100,150,true);h.w.update(0,16);h.w.hero.y=107;h.w.joy={on:false};h.w.update(16,16);
 assert.equal(h.pending.length,1);assert.equal(h.w._routeTransition.joy.vx,0);h.w.joy={on:true,vx:1,vy:0};h.w.update(32,16);
 assert.equal(h.w._routeTransition,null);assert.ok(h.w.hero.vx>0);assert.equal(h.restarts.length,0);
});
