// 钓鱼咬钩后开地图：应按 Phaser 3.90 场景暂停语义冻结起竿倒计时，关图后继续剩余时长；不改 6 秒窗口。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

const RUNNING=5,PAUSED=6;

function makeClock(){
 const clock={paused:false,_active:[],_pending:[],
  delayedCall(ms,fn){const ev={delay:ms,elapsed:0,callback:fn,hasDispatched:false,
   remove(){this.hasDispatched=true;clock._pending=clock._pending.filter(x=>x!==this);clock._active=clock._active.filter(x=>x!==this)}};
   clock._pending.push(ev);return ev},
  preUpdate(){const pending=clock._pending.splice(0);for(const ev of pending)if(!ev.hasDispatched)clock._active.push(ev)},
  update(dt){if(clock.paused)return;for(const ev of clock._active){if(ev.hasDispatched)continue;ev.elapsed+=dt;if(ev.elapsed>=ev.delay){ev.hasDispatched=true;ev.callback()}}},
  remaining(){const ev=clock._active.find(e=>!e.hasDispatched)||clock._pending.find(e=>!e.hasDispatched);return ev?Math.max(0,ev.delay-ev.elapsed):0}
 };
 return clock;
}

function setup(){
 const clock=makeClock();
 let status=RUNNING,results=[],hits=[],stopped=[];
 const nodes=new Map();
 const element=id=>{if(id==='fishRule')return null;if(!nodes.has(id)){const classes=new Set(id==='map'?['hidden']:['hidden']);nodes.set(id,{textContent:'',innerHTML:'',value:'',style:{},classList:{add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v)}})}return nodes.get(id)};
 const sceneObj={};
 const sys={
  settings:{status,active:status===RUNNING},
  isActive:()=>sys.settings.status===RUNNING,
  pause(){sys.settings.status=PAUSED;sys.settings.active=false},
  resume(){sys.settings.status=RUNNING;sys.settings.active=true}
 };
 const c={
  window:{__world:{mapId:'court',M:{name:'云栖小院',ambient:'court',music:'court'},hero:{x:110,y:630,body:{position:{x:110,y:630}},setVelocity(){}},hots:[{id:'pond',x:110,y:630,w:40,h:40,label:'钓鱼'},{id:'bell',x:200,y:500,w:20,h:20,label:'撞钟'}],scene:{isActive:()=>true},cameras:{main:{fadeOut(){},fadeIn(){}}},time:{delayedCall(ms,fn){fn()}},navigateHot(s){c.window.__world._nav=s.id}},__booted:true},
  document:{getElementById:element,querySelectorAll:()=>[],querySelector:()=>null,createElement:()=>({style:{},appendChild(){},setAttribute(){}}),addEventListener(){},body:{appendChild(){}}},
  Phaser:{Scene:class{},Curves:{QuadraticBezier:class{}},Math:{Vector2:class{}}},
  MAPS:{court:{key:'map_court',name:'云栖小院',w:480,h:856},east:{key:'map_east',name:'东院',w:480,h:856}},
  FISH:[],Store:{get:(k,d)=>k==='visited'?['foot','outer','court']:d,set(){return true},read:()=>({ok:true,found:false})},
  Mini:{TASK:{fish:['court','pond']},setWorld(){},target:()=>null},MiniNextHop:()=>null,
  Robe:{cur:{},init(){},days:21},Dialog:{open:false},
  Sfx:{ui(){},door(){},ambient(){},music(){},unlock(){},suspend(){},bite(){},splash(){},miss(){},catchJingle(){}},
  Look:{current:()=>true},Tasks:{state(){},today:()=>'2026-11-20',dailyView:()=>({verified:true,tasks:[]}),activitySnapshot:()=>({}),hotspotDone:()=>false,hit(id,opt){hits.push({id,opt})},trackActivity(){}},
  Dao:{recoverPending(){}},Panorama:{open(){},draw(){}},HomeAccess:{remaining:()=>0,canEnter:()=>true},
  matchMedia:()=>({matches:false}),requestAnimationFrame(){},setTimeout:()=>0,clearTimeout(){},performance:{now:()=>0},console,Math
 };
 vm.createContext(c);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8').split('window.Game=Game;')[0]+'window.Game=Game;',c);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/fishing.js'),'utf8')+'\nthis.FishingScene=FishingScene;',c);
 const G=c.window.Game;
 const s=Object.create(c.FishingScene.prototype);
 Object.assign(s,{state:'wait',nibble:{remove(){}},bob:{x:40,y:620,visible:true,setVisible(){}},hero:{setFrame(){}},
  ripple(){},tweens:{add(){}},add:{text(){return{setOrigin(){return this},setDepth(){return this},destroy(){}}}},
  time:clock,bar:{style:{},remove(){}},prog:{style:{},remove(){}},reelLabel:{style:{},remove(){}},layoutReel(){},line:{clear(){}},
  scene:sys,cleanup:c.FishingScene.prototype.cleanup});
 // bind methods that use `this`
 s.bite=c.FishingScene.prototype.bite;
 s.hook=c.FishingScene.prototype.hook;
 s.miss=c.FishingScene.prototype.miss;
 s.reset=c.FishingScene.prototype.reset;
 G.started=true;G.mg='fishing';G.MG={fishing:'Fishing'};G._navVersion=0;G._mapOpen=false;
 G.ui.toast=()=>{};G.ui.clearToast=()=>{};G.ui.closeResult=()=>{};G.ui.mgClose=()=>{};G.ui.setAct=()=>{};
 G.ui.mgInfo=()=>{};G.ui.mgBtns=()=>{};G.ui.result=o=>results.push({...o});G.cancelTaskGuide=()=>{};
 G.renderMap=()=>{};G.clearAssetNotice=()=>{};
 let worldAwake=false;
 G.game={textures:{exists:()=>true},scene:{
  getScene:name=>name==='Fishing'?s:c.window.__world,
  isActive:name=>name==='World'?worldAwake:sys.settings.status===RUNNING,
  isSleeping:()=>!worldAwake,
  sleep(){worldAwake=false},
  wake(){worldAwake=true},
  run(){},
  stop(name){if(name==='Fishing'){s.cleanup();clock._active=[];clock._pending=[];stopped.push(name);sys.settings.status=8;sys.settings.active=false}},
  resume(name){if(name==='Fishing')sys.resume()},
  start(){},
  pause(){sys.pause()}
 }};
 function tick(ms){if(sys.settings.status===RUNNING){clock.preUpdate();clock.update(ms)}}
 return {G,s,clock,tick,results,hits,stopped,element};
}

test('咬钩后开地图，墙上时间经过不判失败，关图后剩余时长继续，满 6 秒未操作才失败',()=>{
 const {G,s,tick,results}=setup();
 s.bite();
 tick(2000);
 assert.equal(s.state,'bite');
 G.openMap();
 assert.equal(G._mapPausedMg,'fishing');
 tick(8000);
 assert.equal(s.state,'bite','开图期间倒计时应暂停，不得判失败');
 assert.equal(results.length,0);
 G.closeMap();
 assert.equal(G._mapPausedMg,null);
 tick(3999);
 assert.equal(s.state,'bite');
 assert.equal(results.length,0);
 tick(1);
 assert.equal(s.state,'idle');
 assert.equal(results.length,1);
 assert.equal(results[0].ok,false);
 assert.match(results[0].why||'',/没赶上起竿/);
});

test('多次开关地图不重复计时、不提前失败、也不发钓鱼奖励',()=>{
 const {G,s,tick,results,hits}=setup();
 s.bite();
 tick(1000);
 G.openMap();tick(2500);G.closeMap();
 tick(1000);
 G.openMap();tick(2500);G.closeMap();
 tick(3999);
 assert.equal(s.state,'bite','两次开图合计 5 秒墙时不应计入窗口');
 assert.equal(results.length,0);
 assert.equal(hits.length,0);
 tick(1);
 assert.equal(s.state,'idle');
 assert.equal(results.length,1);
 assert.equal(results[0].ok,false);
 assert.equal(hits.some(h=>h.id==='fish'),false,'失败不得记钓鱼任务奖励');
});

test('关图后仍可在剩余窗口内起竿，且旧计时器不会再判失败',()=>{
 const {G,s,tick,results}=setup();
 s.bite();
 tick(2500);
 G.openMap();tick(4000);G.closeMap();
 tick(1000);
 s.hook();
 assert.equal(s.state,'reel');
 tick(10000);
 assert.equal(s.state,'reel');
 assert.equal(results.length,0);
});

test('地图选新活动会清掉旧咬钩计时，迟到的时间不会再弹出失败卡',()=>{
 const {G,s,tick,results,stopped}=setup();
 s.bite();
 tick(1000);
 G.openMap();
 assert.equal(G._mapPausedMg,'fishing');
 G.goHot('court','bell');
 assert.deepEqual(stopped,['Fishing']);
 assert.equal(G.mg,null);
 assert.equal(G._mapPausedMg,null);
 tick(20000);
 assert.equal(results.length,0,'离开钓鱼后不得再因旧起竿窗口失败');
 assert.notEqual(s.state,'idle');
});
