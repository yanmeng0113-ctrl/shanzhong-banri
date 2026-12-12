// 完成条件回归：结果卡与实际每日任务必须一致；直接调用真实场景方法。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('./dom-vm.cjs');

function makeScene(file, className, taskId) {
 const values = new Map();
 const clock={now:Date.parse('2026-11-12T15:59:59.500Z')};
 class FakeDate extends Date{constructor(...args){super(...(args.length?args:[clock.now]))}static now(){return clock.now}}
 const Store = {
  P: new URLSearchParams('date=2026-11-12&days=1'),
  localDate: () => '2026-11-12',
  get(key, fallback) {return values.has(key) ? structuredClone(values.get(key)) : fallback},
  read(key) {return {ok:true,found:values.has(key),value:values.has(key)?structuredClone(values.get(key)):undefined}},
  set(key, value) {values.set(key, structuredClone(value));return true},
 };
 Store.set('daily',{date:'2026-11-12',ids:[taskId,'fish','bell'],done:{}});
 const results=[];
 const Game={ui:{blocked:()=>false,mgInfo(){},mgBtns(){},toast(){},result(value){results.push(value)}}};
 const Sfx={task(){},bowl(){},tok(){},soft(){},stopAmbient(){},setMuyuOnly(){}};
 const c=vm.createContext({window:{},URLSearchParams,Store,Game,Sfx,Date:FakeDate,Phaser:{Scene:class {}},location:{search:''},console});
 vm.runInContext('Math.random=()=>0.5',c);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/quiet-room.js'),'utf8'),c);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/tasks.js'),'utf8'),c);
 Object.assign(c,{Tasks:c.window.Tasks,Sit:c.window.Sit,Breath:c.window.Breath});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file),'utf8')+`\nglobalThis.SceneUnderTest=${className};`,c);
 const scene=new c.SceneUnderTest();
 Object.assign(scene,{state:'sitting',elapsed:0,saved:0,chant:{stop(){},play(){},setMuted(){}},rings:[],
  ring:{setVisible(){}},ringGlow:{setVisible(){}},breathTxt:{setText(){}},sub:{innerHTML:'',replaceChildren(){this.innerHTML=''}},
  tweens:{add(){}},time:{delayedCall(){}},sit:{setScale(){}},motes:[],breathOn:false});
 if(taskId==='muyu'){vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/prayer.js'),'utf8')+'\nthis.testPrayer=Prayer;',c);const p=c.testPrayer.choose('测试亲友','family').p;scene.prayer={subject:p.id,draw(){}};scene.bonk=()=>{};scene.judge=()=>{}}
 return {scene,Store,results,Tasks:c.Tasks,Sit:c.Sit,clock};
}

function prepareSitting(scene,id,fast=false,mins=0){
 const g=new Proxy({}, {get:()=>()=>g});
 Object.assign(scene,{state:'ready',man:{},_chantLoadState:'ready',mins,fast,readOn:false,
  stand:{},cushion:{},gustT:999999,nextFall:999999,gust:0,leaves:[],fall:[],drops:[],splash:[],ripples:[],puddles:[],
  shelter:{x:0,y:0,w:0,h:0},g,rip:g,shade:g,shBlobs:[],smokeT:999999,smoke:[],
  hero:{setScale(){}},tickRead(){}});
 if(id==='rain')scene.onBtn('start');else scene.sitDown();
}
function advance(scene,id,seconds){const dt=id==='zen'?1000:50,count=seconds*1000/dt;for(let n=0;n<count;n++)scene.update(n*dt,dt)}

for(const [file,cls,id,method] of [['zen.js','ZenScene','zen','rise'],['rain.js','RainScene','rain','end'],['jingshi.js','JingshiScene','jingshi','end']]){
 test(id+' 切后台保存整秒，紧接着 pagehide 不重记，恢复后保留小数余量',()=>{
  const {scene,Sit,Store}=makeScene(file,cls,id);Sit.beginSession(scene);Sit.advanceSession(scene,9.7,id);
  const main=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');
  const handler=main.slice(main.indexOf('function saveBeforeBackground()'),main.indexOf("window.addEventListener('pagehide',saveBeforeBackground)"));
  const Game={started:true,mg:id,saveLocation(){},MG:{[id]:cls},game:{scene:{getScene:()=>scene}}};
  const save=vm.runInNewContext(handler+';saveBeforeBackground',{Game});
  save();save();assert.equal(Store.get('sit_total'),9);assert.equal(Store.get('sit_by')[id],9);
  Sit.advanceSession(scene,.4,id);scene[method](false);assert.equal(Store.get('sit_total'),10);
 });
 for(const seconds of [1.65,10,59.9,60])test(`${id} 结束显示已计入的整秒 ${seconds}`,()=>{
  const {scene,results,Sit,Store}=makeScene(file,cls,id);Sit.beginSession(scene);Sit.advanceSession(scene,seconds,id);scene[method](false);
  const credited=Store.get('sit_total',0),result=results.at(-1);
  assert.equal(credited,Math.floor(seconds));assert.match(result.why+' '+result.got.join(' '),new RegExp('本次 '+Sit.fmt(credited)));
  assert.equal(result.ok,seconds>=60);
 });
 test(`${id} 模拟跨日分段提交结束显示累计计入`,()=>{
  const {scene,results,Sit,Store}=makeScene(file,cls,id);Sit.beginSession(scene);Sit.advanceSession(scene,10.7,id);
  Store.P.set('date','2026-11-13');Sit.advanceSession(scene,1.1,id);scene[method](false);
  const credited=Store.get('sit_total',0);assert.equal(credited,11);assert.match(results.at(-1).why+' '+results.at(-1).got.join(' '),new RegExp('本次 '+Sit.fmt(credited)));
 });
}

for(const [file,cls,id,method] of [
 ['zen.js','ZenScene','zen','rise'],
 ['rain.js','RainScene','rain','end'],
 ['jingshi.js','JingshiScene','jingshi','end'],
]) {
 test(`${id} 未满一分钟不应完成每日任务`,()=>{
  const {scene,Store,results}=makeScene(file,cls,id);scene.elapsed=59;
  scene[method](false);
  assert.equal(results.at(-1).ok,false);
  assert.equal(!!Store.get('daily').done[id],false);
 });
 test(`${id} 满一分钟起身应完成每日任务`,()=>{
  const {scene,Store,results}=makeScene(file,cls,id);scene.elapsed=60;
  scene[method](false);
  assert.equal(results.at(-1).ok,true);
  assert.equal(!!Store.get('daily').done[id],true);
 });
}

test('禅堂静坐期间跨过一分钟时立即完成每日任务',()=>{
 const {scene,Store}=makeScene('zen.js','ZenScene','zen');scene.elapsed=59.99;scene.saved=59;
 scene.update(0,20);
 assert.equal(!!Store.get('daily').done.zen,true);
});
test('竹林听雨期间跨过一分钟时立即完成每日任务',()=>{
 const {scene,Store}=makeScene('rain.js','RainScene','rain');scene.elapsed=59.99;scene.saved=59;
 const g=new Proxy({}, {get:()=>()=>g});
 Object.assign(scene,{gustT:9999,nextFall:9999,gust:0,leaves:[],fall:[],drops:[],splash:[],ripples:[],puddles:[],
  shelter:{x:0,y:0,w:0,h:0},g,rip:g,hero:{setScale(){}},target:0});
 scene.update(0,20);
 assert.equal(!!Store.get('daily').done.rain,true);
});
test('静室打坐期间跨过一分钟时立即完成每日任务',()=>{
 const {scene,Store}=makeScene('jingshi.js','JingshiScene','jingshi');scene.elapsed=59.99;scene.saved=59;
 const shade=new Proxy({}, {get:()=>()=>shade});
 Object.assign(scene,{shade,shBlobs:[],smokeT:9999,smoke:[],target:0,tickRead(){}});
 scene.update(0,20);
 assert.equal(!!Store.get('daily').done.jingshi,true);
});

test('木鱼自由敲击不足十次不应完成每日任务',()=>{
 const {scene,Store,results}=makeScene('muyu.js','MuyuScene','muyu');
 for(let n=0;n<9;n++)scene.strike();assert.equal(Store.get('muyu_counts').today,9);assert.equal(results.length,0);
 assert.equal(!!Store.get('daily').done.muyu,false);
});
test('木鱼自由敲击满十次完成每日任务',()=>{
 const {scene,Store,results}=makeScene('muyu.js','MuyuScene','muyu');
 for(let n=0;n<10;n++)scene.strike();assert.equal(Store.get('muyu_counts').today,10);assert.equal(results.length,0);
 assert.equal(!!Store.get('daily').done.muyu,true);
});
test('木鱼第十次自由敲击时立即完成每日任务',()=>{
 const {scene,Store}=makeScene('muyu.js','MuyuScene','muyu');
 scene.running=true;scene.hit=new Set();scene.stats={perfect:0,good:0,miss:0,combo:0,best:0};
 scene.combo={setText(){}};scene.bonk=()=>{};scene.judge=()=>{};
 for(let n=0;n<10;n++){
  scene.beatsNow=()=>({i:0,beats:Array.from({length:10},(_,i)=>i),t:n});
  scene.strike();
  assert.equal(!!Store.get('daily').done.muyu,n===9);
 }
});
test('不在当日任务中的合格活动不伪造每日完成项',()=>{
 const {scene,Store}=makeScene('muyu.js','MuyuScene','muyu');
 Store.set('daily',{date:'2026-11-12',ids:['copy','fish','bell'],done:{}});
 for(let n=0;n<10;n++)scene.strike();
 assert.deepEqual(Store.get('daily').done,{});
});

for(const [file,cls,id] of [['zen.js','ZenScene','zen'],['rain.js','RainScene','rain'],['jingshi.js','JingshiScene','jingshi']]){
 test(`${id} 跨日后只用新一天时长完成新一天任务`,()=>{
  const {scene,Store}=makeScene(file,cls,id);prepareSitting(scene,id);advance(scene,id,60);
  assert.equal(!!Store.get('daily').done[id],true,'前一天应完成');
  Store.P.set('date','2026-11-13');Store.set('daily',{date:'2026-11-13',ids:[id,'fish','bell'],done:{}});
  advance(scene,id,1);assert.equal(!!Store.get('daily').done[id],false,'跨日后不能沿用前一天时长');
  advance(scene,id,59);assert.equal(!!Store.get('daily').done[id],true,'新日满一分钟才完成');
 });
 test(`${id} 跨日提交未落盘时长不将上日秒数记进今日`,()=>{
  const {scene,Store,Tasks}=makeScene(file,cls,id);prepareSitting(scene,id);advance(scene,id,5);
  assert.equal(scene._sitDay.elapsed>=5-1e-8,true);
  Store.P.set('date','2026-11-13');Store.set('daily',{date:'2026-11-13',ids:[id,'fish','bell'],done:{}});
  advance(scene,id,1);scene.commit();
  assert.equal(Store.get('sit_total',0),6,'累计时长仍包括上一天');
  assert.equal(Tasks.activityToday().sitSeconds,1,'今日只计新日的一秒');
  scene.commit();assert.equal(Store.get('sit_total',0),6,'重复提交不能重复计时');
 });
 test(`${id} 跨日小数余量不能吞掉新日最后一秒`,()=>{
  const {scene,Store,Tasks}=makeScene(file,cls,id);prepareSitting(scene,id);advance(scene,id,9);
  for(let n=0;n<16;n++)scene.update(n*50,50); // 上日 9.8 秒尚未提交
  Store.P.set('date','2026-11-13');Store.set('daily',{date:'2026-11-13',ids:[id,'fish','bell'],done:{}});
  advance(scene,id,60);
  if(id==='zen')scene.rise();else scene.end(false);
  assert.equal(Store.get('sit_total',0),69,'累计时长按整场取整');
  assert.equal(Tasks.activityToday().sitSeconds,60,'今日独立取整并保留完整一分钟');
  scene.commit();assert.equal(Tasks.activityToday().sitSeconds,60,'重复提交不应重复计数');
 });
 test(`${id} fastsit 一秒模拟一分钟并只用于测试存档`,()=>{
  const {scene,Store}=makeScene(file,cls,id);Store.P.set('fastsit','');prepareSitting(scene,id,true,0);
  advance(scene,id,1);assert.equal(!!Store.get('daily').done[id],true,'加速后一分钟阈值应同步');
  assert.ok(scene.elapsed>=60,'模拟会话时长按加速倍率计算');
 });
}

test('退出小结只读取未提交的当日时长',()=>{
 const {scene,Store,Sit}=makeScene('zen.js','ZenScene','zen');prepareSitting(scene,'zen');advance(scene,'zen',5);
 assert.equal(Sit.sessionPendingToday(scene),5,'同日小结包含尚未提交的五秒');
 Store.P.set('date','2026-11-13');
 assert.equal(Sit.sessionPendingToday(scene),0,'跨日且尚未更新帧时不把上日秒数算到今日');
 advance(scene,'zen',1);assert.equal(Sit.sessionPendingToday(scene),1,'新日未提交的一秒应出现在今日小结');
});
test('真实跨北京时间零点的一帧只将零点后部分算入新日',()=>{
 const {scene,Store,Sit,clock}=makeScene('zen.js','ZenScene','zen');Store.P.delete('date');
 let day='2026-11-12';Store.localDate=()=>day;prepareSitting(scene,'zen');scene.update(0,500);
 clock.now=Date.parse('2026-11-12T16:00:00.250Z');day='2026-11-13';scene.update(1000,1000);
 assert.ok(Math.abs(Sit.taskSecondsToday(scene)-.25)<1e-8,'跨秒帧中仅 250ms 属于新日');
 assert.ok(Math.abs(scene.elapsed-1.5)<1e-8,'整场时长仍保留完整帧');
});

test('木鱼跨日后十次任务只统计新日敲击',()=>{
 const {scene,Store}=makeScene('muyu.js','MuyuScene','muyu');
 const strike=()=>scene.strike();
 for(let n=0;n<9;n++)strike(n);
 Store.P.set('date','2026-11-13');Store.set('daily',{date:'2026-11-13',ids:['muyu','fish','bell'],done:{}});
 strike(9);assert.equal(!!Store.get('daily').done.muyu,false,'前一天的九拍不能计到今日');
 for(let n=10;n<19;n++)strike(n);
 assert.equal(!!Store.get('daily').done.muyu,true,'今日第十拍即时完成');
});
