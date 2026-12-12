// 直接执行扫叶场景逻辑，检查提示、装饰叶和扫中反馈；不依赖浏览器。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup(store = new Map(), lines = [], results = [], reject = () => false, unreadable = () => false) {
 const info = [], objects = [], tweens = [], handlers = {}, taskHits=[];
 const make = (x=0,y=0,key='') => {
  const obj={x,y,key,texture:{key},alpha:1,angle:0,scale:1};
  for(const name of ['setOrigin','setDepth','lineStyle','strokeEllipse','fillStyle','fillEllipse','setStrokeStyle'])obj[name]=()=>obj;
  obj.setAngle=v=>(obj.angle=v,obj);obj.setAlpha=v=>(obj.alpha=v,obj);obj.setScale=v=>(obj.scale=v,obj);
  obj.setPosition=(x,y)=>(obj.x=x,obj.y=y,obj);obj.destroy=()=>{obj.destroyed=true};
  objects.push(obj);return obj;
 };
 class Scene {
  constructor(){
   this.add={image:make,graphics:()=>make(),circle:(x,y)=>make(x,y,'circle'),rectangle:(x,y)=>make(x,y,'rectangle')};
   const camera={worldView:{x:0,y:0,width:480,height:856}};
   for(const method of ['setBounds','setZoom','centerOn','fadeIn'])camera[method]=()=>camera;
   this.cameras={main:camera};this.scale={width:480,height:856,on(){},off(){}};this.events={once(){}};
   this.input={on:(event,fn)=>{handlers[event]=fn},keyboard:{addKeys:()=>Object.fromEntries(['UP','DOWN','LEFT','RIGHT'].map(k=>[k,{isDown:false}]))}};
   this.tweens={add:config=>tweens.push(config)};this.scene={restart(){}};
  }
 }
 const math=Object.create(Math);math.random=()=>.5;
 const context={Phaser:{Scene,Math:{Clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),Distance:{Between:(x,y,x2,y2)=>Math.hypot(x-x2,y-y2)}}},
  Game:{ui:{mgOpen:(_title,text)=>info.push(text),mgInfo:text=>info.push(text),blocked:()=>false,mgBtns(){},result:r=>results.push(r)},pointerWorld:(_scene,p)=>p,onCanvas:()=>true},
  Store:{get:(k,d)=>store.has(k)?store.get(k):d,
   read:k=>unreadable(k)?{ok:false}:{ok:true,found:store.has(k),value:store.get(k)},
   set:(k,v)=>{if(reject(k))return false;store.set(k,v);return true},localDate:()=> '2026-11-12'},
  Sfx:{ambient(){},sweep(){},rustle(){},chime(){}},Tasks:{hit:id=>taskHits.push(id)},Dao:{daily:{lines}},Math:math,window:{}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/sweep.js'),'utf8')+'\nglobalThis.SceneUnderTest=SweepScene;',context);
 const scene=new context.SceneUnderTest();scene.create();
 return {scene,info,objects,tweens,handlers,store,results,taskHits};
}

// 扫完最后一片叶子，返回结果卡与场景文字。
function finishSweep(lines, store = new Map(), reject, unreadable) {
 const env = setup(store, lines, [], reject, unreadable);
 const {scene} = env;
 scene.got = scene.total - 1;
 scene.collect(scene.leaves[0], 5000);
 return env;
}

test('首次进入的操作提示不被计数立刻覆盖，再次进入不重复提示',()=>{
 const first=setup();
 assert.match(first.info.at(-1),/按住扫帚拖过落叶/);
 assert.match(first.info.at(-1),/16/);
 const later=setup(first.store);
 assert.doesNotMatch(later.info.at(-1),/按住扫帚拖过落叶/);
 assert.match(later.info.at(-1),/16/);
});

test('背景飘叶明显淡于待清理落叶',()=>{
 const {scene}=setup();scene.update(2000,1200);
 assert.equal(scene.drift.length,1);
 assert.ok(scene.drift[0].alpha<=.4,`背景飘叶透明度 ${scene.drift[0].alpha}`);
});

test('扫中过的落叶有短暂升起的视觉反馈',()=>{
 const {scene,tweens}=setup();
 scene.leaves=scene.leaves.slice(0,1);
 const leaf=scene.leaves[0];Object.assign(leaf,{falling:false,x:225,y:450,vx:0,vy:0,got:false});
 scene.head={x:220,y:450};scene.prev={x:210,y:450};scene.update(1000,100);
 assert.ok(tweens.some(t=>t.y<450&&t.alpha===0&&t.duration<=600),'应有向上淡出的短动画');
});

test('扫完后寄语只带一层「」，结果卡与场景文字一致',()=>{
 const {scene,results}=finishSweep([{text:'孰能浊以静之徐清'}]);
 assert.equal(results.length,1);
 const line=results[0].got.find(s=>s.startsWith('寄语：'));
 assert.equal(line,'寄语：「孰能浊以静之徐清」（只当寄语）');
 assert.ok(!line.includes('「「')&&!line.includes('」」'));
 assert.ok(scene.result.includes('「孰能浊以静之徐清」（只当寄语）'));
 assert.ok(!scene.result.includes('「「'));
});

test('没有寄语库时用兜底句，不出现空引号',()=>{
 const {scene,results}=finishSweep([]);
 const line=results[0].got.find(s=>s.startsWith('寄语：'));
 assert.equal(line,'寄语：院子清清爽爽的。（只当寄语）');
 assert.ok(!scene.result.includes('「」'));
});

test('庭院清净保存失败时保留旧成绩、不给任务进度，也不显示已刷新纪录',()=>{
 const store=new Map([['sweep_clean',3],['sweep_best',10]]);
 const {scene,results,taskHits}=finishSweep([],store,k=>k==='sweep_clean');
 scene.collect(scene.leaves[1],12000);
 assert.equal(store.get('sweep_clean'),3);
 assert.equal(store.get('sweep_best'),10);
 assert.deepEqual(taskHits,[]);
 assert.equal(results.length,1);
 assert.match(scene.result,/本轮清扫未能保存/);
 assert.doesNotMatch(scene.result,/清净 \+1|最快一次/);
 assert.equal(results[0].got[0],'本轮清扫未能保存');
});

test('成功保存清净只计一次，最快纪录写失败时显示计时保存失败',()=>{
 const store=new Map([['sweep_best',10]]);
 const {scene,results,taskHits}=finishSweep([],store,k=>k==='sweep_best');
 scene.collect(scene.leaves[1],12000);
 assert.equal(store.get('sweep_clean'),1);
 assert.equal(store.get('sweep_best'),10);
 assert.deepEqual(taskHits,['sweep']);
 assert.equal(results.length,1);
 assert.deepEqual(Array.from(results[0].got).slice(0,2),['庭院清净 +1（累计 1）','用时 1 秒（最快记录未能保存）']);
});

test('旧清净记录无法读取时保留原数据',()=>{
 const store=new Map([['sweep_clean',7]]);
 const {results,taskHits}=finishSweep([],store,undefined,k=>k==='sweep_clean');
 assert.equal(store.get('sweep_clean'),7);
 assert.deepEqual(taskHits,[]);
 assert.equal(results[0].got[0],'本轮清扫未能保存');
});
