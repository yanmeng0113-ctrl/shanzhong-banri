const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('./dom-vm.cjs'),path=require('node:path');

function boot(){
 const players=[],renders=[],infos=[],buttons=[],timers=[],sessions=[],tasks=[];
 class Player{
  constructor(base,options){assert.equal(options.silent,true);this.base=base;this.man=null;this.plays=0;this.stops=0;this.mutes=0;players.push(this)}
  load(){return new Promise((resolve,reject)=>{this.resolve=m=>{this.man=m;resolve(m)};this.reject=reject})}
  stop(){this.stops++}
  setMuted(){this.mutes++}
  play(){assert(this.man,'player must have loaded');this.plays++}
 }
 const C={Phaser:{Scene:class{}},Chant:{ChantPlayer:Player,renderSubtitle:(s,t)=>{s.innerHTML=t;renders.push(t)},highlight(){},audioNote:()=>''},
  Store:{P:{get:()=>null,has:()=>false},shanghaiHour:()=>10,get:(k,d)=>d,set(){}},
  Sit:{fmt:()=>'',total:()=>0,beginSession(){sessions.push('begin')},commitSession(){sessions.push('commit')},taskSecondsToday:z=>z.elapsed,checkMinute(z,id){if(z.elapsed>=60)tasks.push(id)}},
  Tasks:{hit:id=>tasks.push(id)},Game:{ui:{mgInfo:s=>infos.push(s),mgBtns:a=>buttons.push(a),result(){}}},
  AbortController,window:{},document:{},Sfx:{soft(){},bowl(){},muted:false},console};
 vm.createContext(C);vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/zen.js'),'utf8')+'\nglobalThis.ZenScene=ZenScene',C);
 const z=new C.ZenScene(),node={setVisible(){return this},setAlpha(){return this},setY(){return this},setText(){return this}};
 Object.assign(z,{_chantClosed:false,_chantLoadVersion:0,lesson:'morning',sutra:'xinjing',state:'ready',
  sub:{innerHTML:'',replaceChildren(){this.innerHTML=''}},breathOn:true,tweens:{add(){}},
  stand:node,sit:node,cushion:node,ring:node,ringGlow:node,breathTxt:node,time:{delayedCall(ms,fn){timers.push({ms,fn})}}});
 return {z,players,renders,infos,buttons,timers,sessions,tasks}
}
const manifest=t=>({segments:[{text:t}]});

test('换经时清除旧就绪状态，加载期间不能开始，失败后仍可重试',async()=>{
 const {z,players,buttons}=boot();const first=z.loadChant();players[0].resolve(manifest('旧经'));await first;
 assert(z.man);
 z.sutra='wangsheng';const second=z.loadChant();
 assert.equal(z.man,null);z.onBtn('sit');assert.equal(z.state,'ready');
 players[1].reject(Error('network'));await second;
 assert(buttons.at(-1).some(x=>x.id==='retry'));
 const retry=z.loadChant();players[2].resolve(manifest('新经'));await retry;
 assert.equal(z.man.segments[0].text,'新经');
});
test('经文加载失败后可静坐、起身和再坐，未加载的播放器全程不播放',async()=>{
 const {z,players,infos,buttons,timers,sessions,tasks}=boot();
 const loading=z.loadChant();players[0].reject(Error('network'));await loading;
 assert(buttons.at(-1).some(x=>x.id==='sit'&&x.label.includes('仅静坐')));
 z.onBtn('sit');assert.equal(z.state,'sitting');
 z.elapsed=60;z.onBtn('rise');assert.equal(z.state,'done');
 assert.deepEqual(sessions,['begin','commit']);assert.deepEqual(tasks,['zen']);
 assert.deepEqual(timers,[]);assert.equal(players[0].mutes,0);assert.equal(players[0].plays,0);
 z.onBtn('again');assert.match(infos.at(-1),/经文未能加载/);assert.equal(z.state,'ready');
});
test('快速起身再坐后，只用当前静坐的定时回调启动静读',async()=>{
 const {z,players,timers}=boot();const load=z.loadChant();players[0].resolve(manifest('经文'));await load;
 z.onBtn('sit');z.onBtn('rise');z.onBtn('again');z.onBtn('sit');
 timers[0].fn();assert.equal(players[0].plays,0);
 timers[1].fn();assert.equal(players[0].plays,1);
 players[0].onEnd();z.cleanup();timers[2].fn();assert.equal(players[0].plays,1);
});
test('离开后迟到的加载不能改写别的活动字幕',async()=>{
 const {z,players,renders}=boot();const loading=z.loadChant();
 z.cleanup();z.sub.innerHTML='其他活动字幕';players[0].resolve(manifest('迟到的经文'));await loading;
 assert.equal(z.sub.innerHTML,'其他活动字幕');assert.deepEqual(renders,[]);
});
