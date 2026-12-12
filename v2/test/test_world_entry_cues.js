// Exercise real map geometry and WorldScene.create; these checks do not prove browser pixels.
const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const WorldPath=require('../js/path.js');
const read=n=>fs.readFileSync(path.join(__dirname,'../js',n+'.js'),'utf8');
function context(){
 const c={window:{},Phaser:{Scene:class{},BlendModes:{ADD:1},Core:{Events:{BLUR:'blur',HIDDEN:'hidden'}}},WorldPath};
 vm.createContext(c);vm.runInContext(read('maps'),c);Object.assign(c,c.window);
 vm.runInContext(read('world')+'\nglobalThis.World=WorldScene;',c);return c;
}
test('every cross-map doorway has a cue on a reachable approach within automatic entry range',()=>{
 const c=context();assert.equal(typeof c.portalEntryCue,'function','shared portal cue is missing');
 for(const [id,m] of Object.entries(c.MAPS))for(const h of m.hotspots.filter(h=>h.to)){
  assert.ok(h.entryCue,`${id}/${h.id} needs an authored cue to avoid a new path search during scene creation`);
  const nav={...m,blocks:[...m.blocks,...(m.npcs||[]).map(n=>[n.x-7,n.y-6.5,14,7])]},p=c.portalEntryCue(nav,m.spawn,h);
  assert.ok(p,`${id}/${h.id} cue is missing`);assert.ok(WorldPath.isFree(nav,p.x,p.y),`${id}/${h.id} cue is blocked`);
  const d=Math.hypot(Math.max(h.x-p.x,0,p.x-h.x-h.w),Math.max(h.y-p.y,0,p.y-h.y-h.h));
  assert.ok(d<=8,`${id}/${h.id} cue is outside automatic entry radius: ${d}`);
  assert.ok(WorldPath.find(nav,m.spawn,p).reached,`${id}/${h.id} cue is unreachable`);
 }
});
test('portal labels identify travel destinations and explain automatic entry without becoming an activity',()=>{
 const c=context();assert.equal(typeof c.portalCueLabel,'function','shared portal label is missing');
 assert.equal(typeof c.portalUsesHoverCue,'function','home gate must opt out of the hover cue');
 assert.equal(c.portalUsesHoverCue('foot',{id:'home'}),false);
 assert.equal(c.portalUsesHoverCue('foot',{id:'up_left'}),true);
 assert.equal(c.portalUsesHoverCue('home',{id:'out'}),true);
 for(const m of Object.values(c.MAPS))for(const h of m.hotspots.filter(h=>h.to)){
  assert.match(c.portalCueLabel(h,false,false),/^(前往|返回)/);
  assert.match(c.portalCueLabel(h,true,false),/靠近进入/);
  assert.match(c.portalCueLabel(h,true,true),/离开门口后再靠近/);
 }
 assert.match(c.portalCueLabel(c.MAPS.foot.hotspots.find(h=>h.id==='home'),false,false),/我的家园/);
});
test('home entry status states cumulative login days, threshold and remaining days',()=>{
 const c=context(),a=c.HomeAccess;assert.equal(typeof a.entryHint,'function','home entry status is missing');
 for(const [id,required] of [['hut',3],['field',7]]){
  assert.match(a.entryHint(id,1),new RegExp(`累计登录 ${required} 天`));
  assert.match(a.entryHint(id,1),new RegExp(`还差 ${required-1} 天`));
  assert.match(a.entryHint(id,required-1),/还差 1 天/);
  assert.match(a.entryHint(id,required),/已解锁/);
  assert.doesNotMatch(a.entryHint(id,required),/还差/);
  assert.equal(a.canEnter(id,required-1),false);assert.equal(a.canEnter(id,required),true);
 }
});

function createHarness(c){
 const rendered=[],acts=[];
 function object(x=0,y=0,key){
  const o={x,y,key,width:26,height:46,displayWidth:26,displayHeight:46,originX:.5,originY:1,texture:{key},body:{setSize(){return this},setOffset(){return this},reset(x,y){o.x=x;o.y=y}},anims:{play(){}}};
  const proxy=new Proxy(o,{get(t,k){if(k in t)return t[k];return(...args)=>{if(k==='setOrigin'){t.originX=args[0];t.originY=args[1]??args[0]}if(k==='setText')t.text=args[0];if(k==='setDepth')t.depth=args[0];return proxy}}});return proxy;
 }
 const add=new Proxy({text(x,y,text){const o=object(x,y);o.text=text;rendered.push(o);return o},image:object},{get(t,k){return t[k]||((...a)=>object(...a))}});
 Object.assign(c,{Store:{P:new Set()},Robe:{days:1,RobeTex:class{}},Dialog:{NPC:{master:{tex:'npc_master'},amo:{tex:'cat_sit',cat:true},daozhang:{tex:'npc_daozhang'},zhiliao:{tex:'npc_monk'}}},Tasks:{hit(){}},Sfx:{ambient(){},music(){}},Dao:{plots:()=>[{}, {}, {}],plotStage:()=> 'empty'},Field:{canEnter:()=>false},Game:{ui:{setAct:h=>acts.push(h),setPlace(){},clearToast(){}},onWorldReady(){}},document:{createElement(){throw Error('no canvas in Node')}}});
 const w=new c.World();Object.assign(w,{add,make:{graphics:()=>object()},physics:{world:{setBounds(){}},add:{staticGroup:()=>({add(){}}),existing(){},sprite:object,collider(){}}},anims:{exists:()=>true},tweens:{add(){}},time:{delayedCall(){},addEvent(){}},events:new EventEmitter(),cameras:{main:{setBounds(){},startFollow(){},setRoundPixels(){},setZoom(){},fadeIn(){}}},scale:{width:390,height:844,on(){},off(){}},input:{keyboard:{addKeys:()=>({})},on(){}},textures:{get(){throw Error('no canvas in Node')}}});
 w.game={events:new EventEmitter()};
 return{w,rendered,acts};
}
test('scene restart clears old selected hotspot and recreates doorway cues for the destination',()=>{
 const c=context(),{w,acts}=createHarness(c);
 for(const id of ['outer','court','east','dao','foot','home','outer']){
  w.hot={id:'stale'};w._selectedHot={id:'stale'};w.init({map:id});w.create();
  assert.equal(w.hot,null,`${id} retained old hotspot`);assert.equal(w._selectedHot,null,`${id} retained old selection`);
  assert.equal(acts.at(-1),null);assert.equal(w.portalMarks.length,c.MAPS[id].hotspots.filter(h=>h.to&&c.portalUsesHoverCue(id,h)).length);
  assert.ok(w.signs.every(t=>!('portal' in t)||w.hots.includes(t.portal)),'sign refers to old map');
  assert.equal(w.game.events.listenerCount('blur'),1);
  assert.equal(w.game.events.listenerCount('hidden'),1);
  assert.equal(w.events.listenerCount('sleep'),1);
  w.joy={id:3,on:true};
  let stopped=false;
  w.hero.setVelocity=(x,y)=>{assert.deepEqual([x,y],[0,0]);stopped=true};
  c.Game.ui.joyHide=()=>{};
  w.events.emit('sleep');
  assert.equal(w.joy,null);
  assert.equal(stopped,true);
  w.events.emit('shutdown');
  assert.equal(w.events.listenerCount('sleep'),0);
  assert.equal(w.game.events.listenerCount('blur'),0);
  assert.equal(w.game.events.listenerCount('hidden'),0);
 }
});
test('existing gate depth uses the foot baseline and does not change the walkable doorway',()=>{
 const c=context(),{w}=createHarness(c);w.init({map:'dao'});w.create();
 assert.equal(w.daoGateOccluder.depth,738,'front layer must sort at the measured pillar base');
 assert.equal(w.daoGateOccluder.originX,0);assert.equal(w.daoGateOccluder.originY,0);
 for(const y of [800,744,735,710,690,670,640])assert.ok(WorldPath.isFree(w.navMap,238,y),`gate corridor blocked at ${y}`);
 assert.ok(744>w.daoGateOccluder.depth,'southern actor must draw in front');
 assert.ok(690<w.daoGateOccluder.depth,'northern actor must draw behind');
 assert.equal(WorldPath.isFree(c.MAPS.outer,240,180),false,'closed gate roof must remain inaccessible');
});
test('master marker retains the actual foot anchor and allows the existing breathing scale',()=>{
 const png=fs.readFileSync(path.join(__dirname,'../assets/spr/master.png'));
 assert.equal(png.readUInt32BE(16),78);assert.equal(png.readUInt32BE(20),138);
 const c=context(),{w}=createHarness(c);w.init({map:'east'});w.create();
 const n=w.npcs.master,b=w.marks.find(m=>m.s.npc==='master').bang;
 assert.equal(n.originX,.5);assert.equal(n.originY,1);assert.equal(n.y,352);
 assert.equal(b.y,294);assert.equal(n.y-46,306);assert.equal(n.y-46*1.03,304.62);
 // Browser must judge the glyph's painted bounds; Node confirms no guessed sprite scale or top anchor.
});

test('home keeps the countdown only at entrances still locked',()=>{
 for(const [days,remaining] of [[1,[2,6]],[3,[4]],[7,[]]]){
  const c=context(),{w}=createHarness(c);
  c.Robe.days=days;w.init({map:'home'});w.create();
  const signs=Array.from(w.signs).filter(t=>!('portal' in t));
  assert.equal(signs.length,remaining.length);
  signs.forEach((t,i)=>assert.ok(t.text.includes('还差 '+remaining[i]+' 天')));
 }
});
