// 山脚家园入口：保护原坐标、通行与场景跳转，并确认改用门楼前景而非叠字光圈。
// Node 断言不能代替浏览器/手机像素验收。
const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib');
const WorldPath=require('../js/path.js');
const read=n=>fs.readFileSync(path.join(__dirname,'../js',n+'.js'),'utf8');
const asset=n=>fs.readFileSync(path.join(__dirname,'../assets',n));

function context(){
 const c={window:{},Phaser:{Scene:class{},BlendModes:{ADD:1},Core:{Events:{BLUR:'blur',HIDDEN:'hidden'}}},WorldPath};
 vm.createContext(c);vm.runInContext(read('maps'),c);Object.assign(c,c.window);
 vm.runInContext(read('world')+'\nglobalThis.World=WorldScene;',c);return c;
}
function bootContext(){
 const source=read('main').split('\nconst $=')[0];
 const nodes={loadStatus:{textContent:''},loadProgress:{value:0,removeAttribute(){this.value=null}}};
 const images=[];
 class Scene{constructor(){this.load={imageLoadType:'XHR',on(){},off(){},image:(key,path)=>images.push({key,path}),spritesheet:(key,path)=>images.push({key,path})};this.scale={width:1280,height:800};this.add={text:()=>({setOrigin(){return this},setText(){}})};}}
 const MAPS=Object.fromEntries(['foot','outer','court','east','dao','home'].map(id=>[id,{key:'map_'+id}]));
 const c={Phaser:{Scene},MAPS,Dao:{loadDaily(){return Promise.resolve(true)}},AssetGate:{create(){return{}}},window:{},document:{getElementById:id=>nodes[id]},Look:{choices:[]},FISH:[],Game:{lastLocation(){return null},ui:{showLogin(){}}}};
 vm.createContext(c);vm.runInContext(source+'\nthis.BootScene=BootScene;this.mapAssets=mapAssets;',c);
 const scene=new c.BootScene();scene.preload();
 return{images,c};
}
function createHarness(c){
 const rendered=[];
 function object(x=0,y=0,key){
  const o={x,y,key,width:26,height:46,displayWidth:26,displayHeight:46,originX:.5,originY:1,texture:{key},body:{setSize(){return this},setOffset(){return this},reset(x,y){o.x=x;o.y=y}},anims:{play(){}}};
  const proxy=new Proxy(o,{get(t,k){if(k in t)return t[k];return(...args)=>{if(k==='setOrigin'){t.originX=args[0];t.originY=args[1]??args[0]}if(k==='setText')t.text=args[0];if(k==='setDepth')t.depth=args[0];return proxy}}});return proxy;
 }
 const add=new Proxy({text(x,y,text){const o=object(x,y);o.text=text;rendered.push(o);return o},image:object},{get(t,k){return t[k]||((...a)=>object(...a))}});
 Object.assign(c,{Store:{P:new Set()},Robe:{days:1,RobeTex:class{}},Dialog:{NPC:{master:{tex:'npc_master'},amo:{tex:'cat_sit',cat:true},daozhang:{tex:'npc_daozhang'},zhiliao:{tex:'npc_monk'}}},Tasks:{hit(){}},Sfx:{ambient(){},music(){},door(){}},Dao:{plots:()=>[{},{},{}],plotStage:()=>'empty'},Field:{canEnter:()=>false},Game:{ui:{setAct(){},setPlace(){},clearToast(){},blocked(){return false}},onWorldReady(){},started:true,_navVersion:1,assetsReady(){return true},waitForAssets(){}},document:{createElement(){throw Error('no canvas in Node')},getElementById:()=>({classList:{contains:()=>true}})}});
 const w=new c.World();Object.assign(w,{add,make:{graphics:()=>object()},physics:{world:{setBounds(){}},add:{staticGroup:()=>({add(){}}),existing(){},sprite:object,collider(){}}},anims:{exists:()=>true},tweens:{add(){}},time:{delayedCall(_ms,fn){fn&&fn();return{}},addEvent(){}},events:new EventEmitter(),cameras:{main:{setBounds(){},startFollow(){},setRoundPixels(){},setZoom(){},fadeIn(){},fadeOut(){}}},scale:{width:390,height:844,on(){},off(){}},input:{keyboard:{addKeys:()=>({})},on(){}},textures:{get(){throw Error('no canvas in Node')}},scene:{isActive:()=>true,restart(){}}});
 w.game={events:new EventEmitter()};
 return{w,rendered};
}
function pngRGBA(buf){
 assert.equal(buf.toString('ascii',1,4),'PNG');
 const w=buf.readUInt32BE(16),h=buf.readUInt32BE(20);
 assert.equal(buf[24],8,'8-bit');assert.equal(buf[25],6,'RGBA');
 const chunks=[];let off=8;
 while(off<buf.length){
  const len=buf.readUInt32BE(off),typ=buf.toString('ascii',off+4,off+8);
  if(typ==='IDAT')chunks.push(buf.subarray(off+8,off+8+len));
  off+=12+len;if(typ==='IEND')break;
 }
 const raw=zlib.inflateSync(Buffer.concat(chunks)),stride=w*4,rows=[];
 let i=0;
 for(let y=0;y<h;y++){
  const filter=raw[i++],line=Buffer.from(raw.subarray(i,i+stride));i+=stride;
  if(filter===1){for(let x=0;x<stride;x++)line[x]=(line[x]+(x>=4?line[x-4]:0))&255}
  else if(filter===2){if(y)for(let x=0;x<stride;x++)line[x]=(line[x]+rows[y-1][x])&255}
  else if(filter===3){for(let x=0;x<stride;x++){const a=x>=4?line[x-4]:0,b=y?rows[y-1][x]:0;line[x]=(line[x]+((a+b)>>1))&255}}
  else if(filter===4){for(let x=0;x<stride;x++){const a=x>=4?line[x-4]:0,b=y?rows[y-1][x]:0,c=x>=4&&y?rows[y-1][x-4]:0;const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);line[x]=(line[x]+(pa<=pb&&pa<=pc?a:pb<=pc?b:c))&255}}
  else if(filter!==0)throw new Error('unsupported PNG filter '+filter);
  rows.push(line);
 }
 return{w,h,alpha:(x,y)=>rows[y][x*4+3]};
}

const HOME={id:'home',x:304,y:690,w:40,h:28,entryCue:{x:300,y:716},label:'去我的家园',to:'home',spawn:{x:240,y:750,face:'up'}};
const FOOT_BLOCKS=[[0,0,480,62],[0,62,58,300],[58,62,22,50],[118,62,280,78],[175,140,138,165],[195,322,80,48],[440,62,40,215],[345,280,135,126],[198,432,28,26],[28,556,60,30],[418,530,42,28],[362,612,76,46],[350,724,46,36],[0,740,36,70]];

test('foot home portal coordinates, collision and unlock days stay frozen',()=>{
 const c=context(),foot=c.MAPS.foot,hot=foot.hotspots.find(h=>h.id==='home');
 assert.equal(JSON.stringify(hot),JSON.stringify(HOME));
 assert.equal(JSON.stringify(foot.blocks),JSON.stringify(FOOT_BLOCKS));
 assert.equal(c.MAPS.home.name,'我的家园');
 assert.equal(c.HomeAccess.canEnter('hut',2),false);
 assert.equal(c.HomeAccess.canEnter('hut',3),true);
 assert.equal(c.HomeAccess.canEnter('field',6),false);
 assert.equal(c.HomeAccess.canEnter('field',7),true);
 assert.ok(WorldPath.isFree(foot,HOME.entryCue.x,HOME.entryCue.y),'entry cue must stay walkable');
 assert.ok(WorldPath.isFree(foot,324,700),'doorway center must stay walkable');
 assert.ok(WorldPath.find(foot,foot.spawn,HOME.entryCue).reached,'approach from the foot spawn must remain possible');
});

test('boot loads the painted gate and path with the foot map, not a code-drawn sign',()=>{
 const {images,c}=bootContext();
 const keys=images.map(i=>i.key);
 assert.ok(keys.includes('map_foot'));
 assert.ok(images.some(i=>i.key==='foot_home_path'&&i.path==='assets/foot_home_path.png'));
 assert.ok(images.some(i=>i.key==='foot_home_gate_front'&&i.path==='assets/foot_home_gate_front.png'));
 const extras=c.mapAssets('foot').slice(1).map(f=>f.key);
 assert.equal(JSON.stringify(extras),JSON.stringify(['foot_home_path','foot_home_gate_front']));
 assert.ok(!c.mapAssets('court').some(f=>String(f.key).startsWith('foot_home')),'other maps must not load the foot gate');
 const src=read('world');
 assert.match(src,/foot_home_gate_front/);
 assert.match(src,/setDepth\(712\)/);
 assert.doesNotMatch(src,/我的家园/);
 assert.doesNotMatch(src,/前往我的家园/);
 assert.match(src,/'家园'/);
});

test('painted doorway stays open at the original hotspot and does not cover the entry cue',()=>{
 const front=pngRGBA(asset('foot_home_gate_front.png')),path=pngRGBA(asset('foot_home_path.png'));
 assert.equal(front.w,480);assert.equal(front.h,856);
 assert.equal(path.w,480);assert.equal(path.h,856);
 assert.ok(front.alpha(324,698)<16,'hotspot center must be a transparent doorway');
 assert.ok(front.alpha(320,700)<16);
 assert.ok(front.alpha(300,716)<16,'entry cue must not sit under an opaque post');
 assert.ok(front.alpha(295,700)>200,'left post remains solid');
 assert.ok(front.alpha(350,700)>200,'right post remains solid');
 assert.ok(front.alpha(324,650)>200,'roof remains solid');
 assert.ok(path.alpha(250,756)>80,'stepping stones must reach the main path');
 assert.ok(path.alpha(324,720)>80,'stones continue to the gate');
});

test('world scene uses the gate occluder, a single 家园 plaque, and no teleport glow on this portal',()=>{
 const c=context(),{w,rendered}=createHarness(c);
 w.init({map:'foot'});w.create();
 assert.equal(w.footHomePath.key,'foot_home_path');
 assert.equal(w.footHomePath.depth,1);
 assert.equal(w.footHomePath.originX,0);assert.equal(w.footHomePath.originY,0);
 assert.equal(w.footHomeGateOccluder.key,'foot_home_gate_front');
 assert.equal(w.footHomeGateOccluder.depth,712);
 assert.equal(w.footHomeGateOccluder.originX,0);assert.equal(w.footHomeGateOccluder.originY,0);
 assert.ok(744>w.footHomeGateOccluder.depth,'southern actor draws in front of the gate');
 assert.ok(690<w.footHomeGateOccluder.depth,'actor in the doorway draws behind the roof');
 const plaque=rendered.find(t=>t.text==='家园');
 assert.ok(plaque,'need a single 家园 plaque');
 assert.equal(plaque.x,324);
 assert.ok(Math.abs(plaque.y-666)<=2);
 assert.equal(rendered.filter(t=>t.text==='家园').length,1);
 assert.ok(!rendered.some(t=>t.text&&/前往/.test(t.text)&&/家园/.test(t.text)),'must not stack 前往我的家园');
 assert.ok(!w.signs.some(t=>t.portal&&t.portal.id==='home'));
 assert.ok(!w.portalMarks.some(m=>m.s.id==='home'),'no ground glow on the home entrance');
 assert.ok(w.portalMarks.some(m=>m.s.id==='up_left'));
 assert.ok(w.portalMarks.some(m=>m.s.id==='up_right'));
 assert.equal(w.hots.find(h=>h.id==='home').to,'home');
 assert.equal(JSON.stringify(w.hots.find(h=>h.id==='home').spawn),JSON.stringify(HOME.spawn));
});

test('triggering the foot home portal still restarts into the home scene at the authored spawn',()=>{
 const c=context(),{w}=createHarness(c);
 let waited=null,restarted=null;
 c.Game.started=true;c.Game.assetsReady=()=>true;
 c.Game.waitForAssets=(files,valid,ok)=>{waited=files;ok()};
 w.init({map:'foot'});w.create();
 c.mapAssets=id=>[{key:'map_'+id,url:'assets/map_'+id+'.webp'}];
 c.window.__world=w;
 w.scene={isActive:()=>true,restart:args=>{restarted=args}};
 w.hero.x=324;w.hero.y=700;w.hero.body={position:{x:324,y:700}};
 w.hero.setVelocity=()=>{};
 const home=w.hots.find(h=>h.id==='home');
 w.trigger(home);
 assert.ok(waited&&waited[0]&&waited[0].key==='map_home','must request the home map');
 assert.equal(JSON.stringify(restarted),JSON.stringify({map:'home',spawn:HOME.spawn}));
});
