// 门口靠近即进入：运行真实 WorldScene update/trigger，不启动浏览器。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function harness(x=100,y=150){
 const timers=[],restarts=[],acts=[],fades=[];let blocked=false;
 const Game={started:true,_navVersion:1,_coachT:0,ui:{blocked:()=>blocked,setAct:s=>acts.push(s),toast(){}},cancelTaskGuide(){}};
 const c={Phaser:{Scene:class{},Input:{Keyboard:{JustDown:()=>false}}},Game,Dialog:{open:false},Mini:{tick(){}},Sfx:{door(){},step(){}},Math};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/world.js'),'utf8')+'\nglobalThis.World=WorldScene',c);
 const w=new c.World();w.mapId='test';w.M={};w.hots=[{id:'door',x:80,y:80,w:40,h:20,to:'next',spawn:{x:20,y:30}}];
 w.hero={x,y,setVelocity(vx,vy){this.vx=vx;this.vy=vy},anims:{play(){}},setDepth(){}};
 w.keys=Object.fromEntries('LEFT RIGHT UP DOWN A D W S SPACE E ENTER'.split(' ').map(k=>[k,{}]));
 w.shadow={setPosition(){return this},setDepth(){}};w.updateSigns=()=>{};w.moved=60;w.face='up';w.stepT=0;
 w.cameras={main:{fadeOut:()=>fades.push('out'),fadeIn:()=>fades.push('in')}};
 w.time={delayedCall(ms,fn){const t={fn,remove(){this.removed=true}};timers.push(t);return t}};
 w.scene={restart:d=>restarts.push(d)};
 return {w,Game,timers,restarts,acts,fades,setBlocked:v=>blocked=v};
}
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
